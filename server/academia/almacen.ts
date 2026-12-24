import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

// Dónde vive la Academia: archivos privados en el almacenamiento de
// Supabase, sin tablas nuevas (la base de producción se cambia a mano).
//   progreso/<userId>.json     lecciones hechas, intentos y su certificado
//   certificados/<codigo>.json lo que se muestra al verificar un certificado

export interface Progreso {
  hechas: string[];
  intentos: { fecha: string; aciertos: number; modulo?: string }[];
  /** Código del certificado de cada módulo aprobado. */
  certificados: Record<string, string>;
  /** Puntos de práctica por lección (el mejor intento). */
  puntos: Record<string, number>;
  /** Días (AAAA-MM-DD) en que completó alguna lección: para la racha. */
  dias: string[];
}

export interface Certificado {
  codigo: string;
  modulo?: string;
  nombre: string;
  curso: string;
  fecha: string;
  aciertos: number;
  total: number;
}

const BUCKET = 'academia-privado';

let bucketListo = false;
async function conBucket(admin: SupabaseClient) {
  if (bucketListo) return;
  const { error } = await admin.storage.createBucket(BUCKET, { public: false });
  if (error && !/exist|duplicate/i.test(error.message)) throw new Error(`No se pudo preparar el almacenamiento: ${error.message}`);
  bucketListo = true;
}

async function leerJson(admin: SupabaseClient, ruta: string): Promise<unknown> {
  await conBucket(admin);
  // El almacenamiento pone los archivos detrás de una caché: sin un valor
  // distinto en cada lectura, devolvía el progreso viejo y, al guardar
  // encima, se perdía lo que la persona había avanzado.
  const { data, error } = await admin.storage.from(BUCKET).download(ruta, { cacheNonce: `${Date.now()}-${randomBytes(4).toString('hex')}` });
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text());
  } catch {
    return null;
  }
}

async function escribirJson(admin: SupabaseClient, ruta: string, x: unknown) {
  await conBucket(admin);
  const { error } = await admin.storage.from(BUCKET).upload(ruta, Buffer.from(JSON.stringify(x)), { upsert: true, contentType: 'application/json', cacheControl: '0' });
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
}

const vacio = (): Progreso => ({ hechas: [], intentos: [], certificados: {}, puntos: {}, dias: [] });

// Lo último que se guardó de cada persona, en memoria: aunque la caché del
// almacenamiento tarde en enterarse, la siguiente lectura parte de ahí.
const recientes = new Map<string, { p: Progreso; hasta: number }>();
const copia = (p: Progreso): Progreso => JSON.parse(JSON.stringify(p)) as Progreso;

export async function leerProgreso(admin: SupabaseClient, userId: string): Promise<Progreso> {
  const r = recientes.get(userId);
  if (r && r.hasta > Date.now()) return copia(r.p);
  const j = (await leerJson(admin, `progreso/${userId}.json`)) as (Partial<Progreso> & { certificado?: unknown }) | null;
  if (!j) return vacio();
  const certificados: Record<string, string> = {};
  if (j.certificados && typeof j.certificados === 'object') {
    for (const [k, v] of Object.entries(j.certificados)) if (typeof v === 'string') certificados[k] = v;
  }
  // Antes había un solo certificado: el de «Qué vender».
  if (typeof j.certificado === 'string' && !certificados['que-vender']) certificados['que-vender'] = j.certificado;
  return {
    hechas: Array.isArray(j.hechas) ? j.hechas.filter((s): s is string => typeof s === 'string').slice(0, 200) : [],
    intentos: Array.isArray(j.intentos) ? j.intentos.filter((i) => i && typeof i.fecha === 'string' && typeof i.aciertos === 'number').slice(-50) : [],
    certificados,
    puntos: Object.fromEntries(
      Object.entries(j.puntos && typeof j.puntos === 'object' ? j.puntos : {}).filter((e): e is [string, number] => typeof e[1] === 'number').slice(0, 200)
    ),
    dias: Array.isArray(j.dias) ? j.dias.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-120) : [],
  };
}

export async function guardarProgreso(admin: SupabaseClient, userId: string, p: Progreso) {
  await escribirJson(admin, `progreso/${userId}.json`, p);
  if (recientes.size > 2000) recientes.delete(recientes.keys().next().value as string);
  recientes.set(userId, { p: copia(p), hasta: Date.now() + 6 * 3600_000 });
}

// Dos avances de la misma persona a la vez (terminar el video y marcar la
// lección) no deben pisarse: se hacen uno detrás del otro.
const colas = new Map<string, Promise<unknown>>();
export function enCola<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const antes = colas.get(userId) ?? Promise.resolve();
  const ahora = antes.catch(() => undefined).then(fn);
  colas.set(userId, ahora);
  void ahora
    .catch(() => undefined)
    .finally(() => {
      if (colas.get(userId) === ahora) colas.delete(userId);
    });
  return ahora;
}

// Sin letras que se confunden al copiarlo a mano (0/O, 1/I/L).
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function nuevoCodigo(): string {
  const b = randomBytes(8);
  const s = Array.from(b, (x) => ALFABETO[x % ALFABETO.length]).join('');
  return `EC-${s.slice(0, 4)}-${s.slice(4)}`;
}
export const codigoValido = (c: string) => /^EC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c);

export async function leerCertificado(admin: SupabaseClient, codigo: string): Promise<Certificado | null> {
  if (!codigoValido(codigo)) return null;
  const j = (await leerJson(admin, `certificados/${codigo}.json`)) as Certificado | null;
  return j && j.codigo === codigo ? j : null;
}

export const guardarCertificado = (admin: SupabaseClient, c: Certificado) => escribirJson(admin, `certificados/${c.codigo}.json`, c);

/** Audios de la narración, cacheados para no volver a generarlos. */
export async function leerAudio(admin: SupabaseClient, ruta: string): Promise<Buffer | null> {
  await conBucket(admin);
  const { data, error } = await admin.storage.from(BUCKET).download(ruta);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function guardarAudio(admin: SupabaseClient, ruta: string, mp3: Buffer, contentType = 'audio/mpeg') {
  await conBucket(admin);
  const { error } = await admin.storage.from(BUCKET).upload(ruta, mp3, { upsert: true, contentType });
  if (error) throw new Error(`No se pudo guardar el audio: ${error.message}`);
}
