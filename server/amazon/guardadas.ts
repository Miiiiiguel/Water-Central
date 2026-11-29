import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizar as normalizarTexto } from '../hts/glosario';
import type { ProductoAmazon } from './base';

// Las búsquedas en vivo de Amazon, guardadas para reutilizarlas.
//
// Cada búsqueda en vivo gasta tokens del plan de datos (10 por búsqueda,
// con 1 token por minuto en el plan de hoy). Lo que trae se guarda en
// Supabase (amazon_busquedas + amazon_productos, ver supabase/schema.sql)
// y sirve VIGENCIA_DIAS para cualquiera que busque lo mismo. Además queda
// en memoria, así que aun sin la base de datos el servidor no repite una
// búsqueda mientras está prendido.
//
// Si la tabla no existe todavía o Supabase no responde, se sigue como si
// no hubiera nada guardado: guardar es una ayuda, nunca un requisito.

export const VIGENCIA_DIAS = 30;
const MAX_MEMORIA = 500;

/** La clave de una búsqueda: los mismos términos en otro orden o con tildes son la misma. */
export function claveDe(termino: string): string {
  return normalizarTexto(termino).split(' ').filter(Boolean).sort().join(' ');
}

const memoria = new Map<string, { productos: ProductoAmazon[]; hasta: number }>();

/** Sólo para las pruebas. */
export function olvidarGuardadas(): void {
  memoria.clear();
}

const vigente = (fecha: string | number) => new Date(fecha).getTime() > Date.now() - VIGENCIA_DIAS * 86_400_000;

export async function leerGuardada(termino: string, db: SupabaseClient | null): Promise<ProductoAmazon[] | null> {
  const clave = claveDe(termino);
  if (!clave) return null;
  const enMemoria = memoria.get(clave);
  if (enMemoria && enMemoria.hasta > Date.now()) return enMemoria.productos;
  if (!db) return null;
  try {
    const { data: b, error } = await db.from('amazon_busquedas').select('asins, creado').eq('clave', clave).maybeSingle();
    if (error || !b || !vigente(b.creado as string)) return null;
    const asins = (b.asins as string[]) ?? [];
    if (!asins.length) return [];
    const { data: filas, error: e2 } = await db.from('amazon_productos').select('asin, datos').in('asin', asins);
    if (e2 || !filas) return null;
    const porAsin = new Map(filas.map((f) => [f.asin as string, f.datos as ProductoAmazon]));
    const productos = asins.map((a) => porAsin.get(a)).filter((p): p is ProductoAmazon => Boolean(p));
    recordar(clave, productos, new Date(b.creado as string).getTime());
    return productos;
  } catch (err) {
    console.error('[amazon] no se pudo leer lo guardado:', (err as Error).message);
    return null;
  }
}

function recordar(clave: string, productos: ProductoAmazon[], desde = Date.now()) {
  if (memoria.size >= MAX_MEMORIA) memoria.delete(memoria.keys().next().value as string);
  memoria.set(clave, { productos, hasta: desde + VIGENCIA_DIAS * 86_400_000 });
}

export async function guardar(termino: string, productos: ProductoAmazon[], db: SupabaseClient | null): Promise<void> {
  const clave = claveDe(termino);
  if (!clave) return;
  recordar(clave, productos);
  if (!db) return;
  try {
    if (productos.length) {
      const { error } = await db
        .from('amazon_productos')
        .upsert(productos.map((p) => ({ asin: p.asin, datos: p, actualizado: new Date().toISOString() })));
      if (error) throw new Error(error.message);
    }
    const { error } = await db
      .from('amazon_busquedas')
      .upsert({ clave, asins: productos.map((p) => p.asin), creado: new Date().toISOString() });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error('[amazon] no se pudo guardar la búsqueda:', (err as Error).message);
  }
}
