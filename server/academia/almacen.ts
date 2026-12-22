import { randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

// Dónde vive la Academia: archivos privados en el almacenamiento de
// Supabase, sin tablas nuevas (la base de producción se cambia a mano).
//   progreso/<userId>.json     lecciones hechas, intentos y su certificado
//   certificados/<codigo>.json lo que se muestra al verificar un certificado

export interface Progreso {
  hechas: string[];
  intentos: { fecha: string; aciertos: number }[];
  certificado: string | null;
}

export interface Certificado {
  codigo: string;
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
  const { data, error } = await admin.storage.from(BUCKET).download(ruta);
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text());
  } catch {
    return null;
  }
}

async function escribirJson(admin: SupabaseClient, ruta: string, x: unknown) {
  await conBucket(admin);
  const { error } = await admin.storage.from(BUCKET).upload(ruta, Buffer.from(JSON.stringify(x)), { upsert: true, contentType: 'application/json' });
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
}

const vacio = (): Progreso => ({ hechas: [], intentos: [], certificado: null });

export async function leerProgreso(admin: SupabaseClient, userId: string): Promise<Progreso> {
  const j = (await leerJson(admin, `progreso/${userId}.json`)) as Partial<Progreso> | null;
  if (!j) return vacio();
  return {
    hechas: Array.isArray(j.hechas) ? j.hechas.filter((s): s is string => typeof s === 'string').slice(0, 200) : [],
    intentos: Array.isArray(j.intentos) ? j.intentos.filter((i) => i && typeof i.fecha === 'string' && typeof i.aciertos === 'number').slice(-50) : [],
    certificado: typeof j.certificado === 'string' ? j.certificado : null,
  };
}

export const guardarProgreso = (admin: SupabaseClient, userId: string, p: Progreso) => escribirJson(admin, `progreso/${userId}.json`, p);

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
