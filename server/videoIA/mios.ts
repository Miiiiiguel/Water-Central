import type { SupabaseClient, User } from '@supabase/supabase-js';
import { correosMaestros, esCuentaMaestra } from '../maestros';
import { getSupabaseAdmin } from '../supabaseAdmin';
import { leerFicha } from './fichas';

// Los avatares y las voces propias de cada cuenta. Antes vivían sólo en el
// navegador donde se crearon: en otro celular la lista salía vacía. Ahora
// se guardan también en el servidor (un archivo privado por cuenta en el
// almacenamiento de Supabase, sin tabla nueva) y cada dispositivo los
// recupera al abrir. Las cuentas maestras (el equipo) ven además los de
// las otras cuentas maestras.

export type Clase = 'avatares' | 'voces';

export interface Guardado {
  ficha: string;
  nombre: string;
  creado: string;
  estado?: string;
  miniatura?: string | null;
}

export interface ConDueno extends Guardado {
  /** Lo creó otra cuenta del equipo. */
  compartido?: boolean;
}

interface Archivo {
  avatares: Guardado[];
  voces: Guardado[];
  /** Fichas de otras cuentas del equipo que esta cuenta quitó de su lista. */
  ocultos: string[];
}

const BUCKET = 'videoia-privado';
const MAX = 40;
const TIPO: Record<Clase, string> = { avatares: 'avatar', voces: 'voz' };

let bucketListo = false;
async function conBucket(admin: SupabaseClient) {
  if (bucketListo) return;
  const { error } = await admin.storage.createBucket(BUCKET, { public: false });
  // Ya existe: también sirve.
  if (error && !/exist|duplicate/i.test(error.message)) throw new Error(`No se pudo preparar el almacenamiento: ${error.message}`);
  bucketListo = true;
}

const vacio = (): Archivo => ({ avatares: [], voces: [], ocultos: [] });

function limpiar(x: unknown): Guardado | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.ficha !== 'string' || typeof o.nombre !== 'string') return null;
  return {
    ficha: o.ficha.slice(0, 4000),
    nombre: o.nombre.slice(0, 80),
    creado: typeof o.creado === 'string' ? o.creado.slice(0, 40) : new Date().toISOString(),
    ...(typeof o.estado === 'string' ? { estado: o.estado.slice(0, 20) } : {}),
    ...(typeof o.miniatura === 'string' && o.miniatura.startsWith('https://') ? { miniatura: o.miniatura.slice(0, 2083) } : {}),
  };
}

async function leer(admin: SupabaseClient, userId: string): Promise<Archivo> {
  await conBucket(admin);
  const { data, error } = await admin.storage.from(BUCKET).download(`${userId}.json`);
  if (error || !data) return vacio();
  try {
    const j = JSON.parse(await data.text()) as Partial<Archivo>;
    const lista = (l: unknown) => (Array.isArray(l) ? l.map(limpiar).filter((g): g is Guardado => g !== null).slice(0, MAX) : []);
    return { avatares: lista(j.avatares), voces: lista(j.voces), ocultos: Array.isArray(j.ocultos) ? j.ocultos.filter((s): s is string => typeof s === 'string').slice(0, 200) : [] };
  } catch {
    return vacio();
  }
}

async function escribir(admin: SupabaseClient, userId: string, a: Archivo) {
  await conBucket(admin);
  const { error } = await admin.storage.from(BUCKET).upload(`${userId}.json`, Buffer.from(JSON.stringify(a)), { upsert: true, contentType: 'application/json' });
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
}

// Los ids de las cuentas maestras (se buscan por correo y se guardan 10 minutos).
let maestros: { hasta: number; ids: Set<string> } | null = null;
export async function idsMaestros(): Promise<Set<string>> {
  if (maestros && maestros.hasta > Date.now()) return maestros.ids;
  const admin = getSupabaseAdmin();
  const ids = new Set<string>();
  if (admin && correosMaestros().length) {
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) break;
      for (const u of data.users) if (esCuentaMaestra(u)) ids.add(u.id);
      if (data.users.length < 1000) break;
    }
  }
  maestros = { hasta: Date.now() + 10 * 60_000, ids };
  return ids;
}

/** De quién puede usar avatares y voces esta cuenta: los suyos y, si es del equipo, los del equipo. */
export async function duenosPermitidos(user: Pick<User, 'id' | 'email' | 'email_confirmed_at'>): Promise<Set<string>> {
  const s = new Set([user.id]);
  if (esCuentaMaestra(user)) {
    try {
      (await idsMaestros()).forEach((id) => s.add(id));
    } catch {
      /* sin la lista del equipo, sólo los propios */
    }
  }
  return s;
}

function esDe(g: Guardado, clase: Clase, userId: string): boolean {
  const f = leerFicha<{ t?: string; u?: string }>(g.ficha);
  return Boolean(f && f.t === TIPO[clase] && f.u === userId);
}

function unir(base: Guardado[], nuevos: Guardado[]): Guardado[] {
  const lista = [...base];
  for (const n of nuevos) {
    const i = lista.findIndex((x) => x.ficha === n.ficha);
    if (i < 0) lista.push(n);
    else lista[i] = { ...lista[i], ...(n.estado ? { estado: n.estado } : {}), ...(n.miniatura ? { miniatura: n.miniatura } : {}) };
  }
  return lista.sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, MAX);
}

/** Guarda en la cuenta un avatar o voz recién creado. */
export async function agregar(userId: string, clase: Clase, g: Guardado): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  const a = await leer(admin, userId);
  a[clase] = unir(a[clase], [g]);
  await escribir(admin, userId, a);
}

/**
 * Une lo que trae el dispositivo con lo guardado en la cuenta, quita lo
 * pedido y devuelve la lista completa (con lo del equipo si es maestra).
 */
export async function sincronizar(
  user: Pick<User, 'id' | 'email' | 'email_confirmed_at'>,
  locales: Record<Clase, unknown[]>,
  quitar: string[],
): Promise<Record<Clase, ConDueno[]>> {
  const admin = getSupabaseAdmin();
  if (!admin) throw new Error('Sin almacenamiento');
  const a = await leer(admin, user.id);
  const antes = JSON.stringify(a);
  for (const clase of ['avatares', 'voces'] as Clase[]) {
    const propios = (locales[clase] ?? []).map(limpiar).filter((g): g is Guardado => g !== null && esDe(g, clase, user.id));
    a[clase] = unir(a[clase], propios).filter((g) => !quitar.includes(g.ficha));
  }
  const ajenos = quitar.filter((q) => !a.avatares.some((g) => g.ficha === q) && !a.voces.some((g) => g.ficha === q));
  a.ocultos = Array.from(new Set([...ajenos, ...a.ocultos])).slice(0, 200);
  if (JSON.stringify(a) !== antes) await escribir(admin, user.id, a);

  const salida: Record<Clase, ConDueno[]> = { avatares: [...a.avatares], voces: [...a.voces] };
  if (esCuentaMaestra(user)) {
    const otros = Array.from(await idsMaestros()).filter((id) => id !== user.id);
    for (const id of otros) {
      const b = await leer(admin, id);
      for (const clase of ['avatares', 'voces'] as Clase[]) {
        for (const g of b[clase]) {
          if (a.ocultos.includes(g.ficha) || quitar.includes(g.ficha) || salida[clase].some((x) => x.ficha === g.ficha)) continue;
          salida[clase].push({ ...g, compartido: true });
        }
      }
    }
  }
  return salida;
}

/** Los ids de personaje (ref) que ya tiene guardados el equipo o esta cuenta. */
export async function refsConocidas(user: Pick<User, 'id' | 'email' | 'email_confirmed_at'>): Promise<Set<string>> {
  const admin = getSupabaseAdmin();
  const refs = new Set<string>();
  if (!admin) return refs;
  const ids = await duenosPermitidos(user);
  for (const id of Array.from(ids)) {
    const a = await leer(admin, id);
    for (const g of a.avatares) {
      const f = leerFicha<{ ref?: string }>(g.ficha);
      if (f?.ref) refs.add(f.ref);
    }
  }
  return refs;
}
