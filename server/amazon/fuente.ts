import type { ResearchResult, ResearchRow } from '../connectors';
import { buscarEnBase, cargarBase, masVendidosEnBase, type ProductoAmazon } from './base';
import { palabraClave } from '../junglescout';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '../supabaseAdmin';
import { guardar, leerGuardada } from './guardadas';

// La inteligencia de Amazon EE. UU. con la API de datos de Amazon que
// tiene contratada Easycomex (llave en KEEPA_API_KEY). Este archivo es el
// único que sabe hablar con ella; el cliente ve "Amazon", nunca el nombre
// del proveedor.
//
// Primero se busca en la base guardada con la app (server/amazon/base.ts),
// que no gasta nada. Sólo si ahí hay poco, y la cuenta tiene tokens, se
// busca en vivo: el plan de hoy da 1 token por minuto y una búsqueda
// cuesta varios, así que lo en vivo es el último recurso, no la regla.

const API = 'https://api.keepa.com';
const ESPERA_MS = 20_000;
/** Lo que cuesta, en tokens, una búsqueda en vivo (una página de resultados). */
export const COSTO_BUSQUEDA = 10;

type Fetch = typeof fetch;

export function llave(env: NodeJS.ProcessEnv = process.env): string | null {
  return env.KEEPA_API_KEY?.trim() || null;
}

export function isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return llave(env) !== null;
}

export function missingConfig(env: NodeJS.ProcessEnv = process.env): string[] {
  return isConfigured(env) ? [] : ['KEEPA_API_KEY'];
}

async function pedir(ruta: string, params: Record<string, string | number>, hacer: Fetch, env: NodeJS.ProcessEnv): Promise<Record<string, unknown>> {
  const k = llave(env);
  if (!k) throw new Error('amazon: falta KEEPA_API_KEY');
  const q = new URLSearchParams({ ...Object.fromEntries(Object.entries(params).map(([a, b]) => [a, String(b)])), key: k });
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MS);
  try {
    const res = await hacer(`${API}/${ruta}?${q.toString()}`, { signal: control.signal });
    const cuerpo = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    // La llave nunca va en un mensaje: viaja en la URL.
    if (!res.ok) throw new Error(`amazon: la API respondió ${res.status}${cuerpo.error ? ` (${JSON.stringify(cuerpo.error).slice(0, 120)})` : ''}`);
    return cuerpo;
  } finally {
    clearTimeout(reloj);
  }
}

/** Cuántos tokens quedan (no gasta ninguno). */
export async function tokens(hacer: Fetch = fetch, env: NodeJS.ProcessEnv = process.env): Promise<{ quedan: number; porMinuto: number }> {
  const r = await pedir('token', {}, hacer, env);
  return { quedan: Number(r.tokensLeft ?? 0), porMinuto: Number(r.refillRate ?? 0) };
}

// ---------------------------------------------------------------------
// Un producto de la API, en el formato de la base.
// ---------------------------------------------------------------------

/** La API guarda el tiempo en minutos desde el 1 de enero de 2011. */
export const fechaDe = (minutos: unknown): string | null =>
  typeof minutos === 'number' && minutos > 0 ? new Date((minutos + 21_564_000) * 60_000).toISOString().slice(0, 10) : null;

const valor = (x: unknown, div = 1): number | null =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0 ? (div === 1 ? x : Math.round((x / div) * 100) / 100) : null;

export function normalizar(p: Record<string, unknown>, cat = ''): ProductoAmazon {
  const s = (p.stats ?? {}) as Record<string, unknown>;
  const cur = (Array.isArray(s.current) ? s.current : []) as number[];
  const avg = (Array.isArray(s.avg90) ? s.avg90 : []) as number[];
  const en = (arr: number[], i: number) => (arr.length > i ? arr[i] : -1);
  const precio = [s.buyBoxPrice, en(cur, 1), en(cur, 0)].find((v) => typeof v === 'number' && v > 0) as number | undefined;
  const imagenes = Array.isArray(p.images) ? (p.images as Array<{ m?: string; l?: string }>) : [];
  const img = imagenes.map((i) => i?.m || i?.l).find(Boolean);
  const ventas = typeof p.monthlySold === 'number' && p.monthlySold > 0 ? p.monthlySold : null;
  const comision = typeof p.referralFeePercentage === 'number' && p.referralFeePercentage > 0 ? p.referralFeePercentage : null;
  return {
    asin: String(p.asin ?? ''),
    cat,
    titulo: String(p.title ?? '').trim().slice(0, 300),
    marca: String(p.brand ?? p.manufacturer ?? '').trim().slice(0, 80) || null,
    precio: valor(precio, 100),
    precio90: valor(en(avg, 1) > 0 ? en(avg, 1) : en(avg, 0), 100),
    rank: valor(en(cur, 3)),
    rank90: valor(en(avg, 3)),
    ventasMes: ventas,
    calificacion: valor(en(cur, 16), 10),
    resenas: valor(en(cur, 17)),
    vendedores: valor(s.totalOfferCount),
    vendedoresFba: valor(s.offerCountFBA),
    desde: fechaDe(p.listedSince),
    comisionPct: comision,
    feeFba: valor((p.fbaFees as { pickAndPackFee?: unknown } | undefined)?.pickAndPackFee, 100),
    pesoG: valor(p.packageWeight),
    imagen: img ? `https://m.media-amazon.com/images/I/${img}` : null,
    actualizado: new Date().toISOString().slice(0, 10),
  };
}

// ---------------------------------------------------------------------
// Lo que lee el cliente.
// ---------------------------------------------------------------------

const usd = (n: number) => `US$${n >= 100 ? Math.round(n).toLocaleString('es-CO') : n.toFixed(2).replace('.', ',')}`;
const entero = (n: number) => Math.round(n).toLocaleString('es-CO');

/** "USD 9 a 49": el más barato hacia abajo y el más caro hacia arriba, sin centavos. */
export function rangoUsd(min: number, max: number): string {
  const a = Math.floor(min);
  const b = Math.ceil(max);
  return a === b ? `USD ${entero(a)}` : `USD ${entero(a)} a ${entero(b)}`;
}

export function fila(p: ProductoAmazon): ResearchRow {
  const datos = [
    p.marca,
    p.precio !== null ? usd(p.precio) : null,
    p.ventasMes !== null ? `${entero(p.ventasMes)}+ compras al mes` : null,
    p.calificacion !== null ? `★ ${p.calificacion.toFixed(1).replace('.', ',')}${p.resenas !== null ? ` (${entero(p.resenas)} reseñas)` : ''}` : null,
    p.vendedores !== null ? `${p.vendedores} vendedor${p.vendedores === 1 ? '' : 'es'}` : null,
    p.rank !== null ? `puesto #${entero(p.rank)} en ventas` : null,
  ].filter(Boolean);
  return {
    label: p.titulo.slice(0, 80) || p.asin,
    value: datos.join(' · ') || '—',
    ...(p.imagen ? { imagen: p.imagen } : {}),
    url: `https://www.amazon.com/dp/${p.asin}`,
  };
}

export function resultado(consulta: string, productos: ProductoAmazon[], enVivo: boolean, actualizado: string | null): ResearchResult {
  if (!productos.length) {
    return { summary: `Sin productos para "${consulta}" en Amazon US. Prueba con otra palabra (por ejemplo, el producto en inglés).`, rows: [] };
  }
  const conVentas = productos.filter((p) => p.ventasMes !== null);
  const precios = productos.map((p) => p.precio).filter((x): x is number => x !== null).sort((a, b) => a - b);
  const extra: ResearchRow[] = [];
  if (precios.length >= 3) {
    // El rango en dólares enteros y con "a": "USD 9 a 49". Con centavos y coma
    // ("US$9,49 – US$48,99") se leía como si 9,49 fuera el rango y no cabía.
    extra.push({ tipo: 'resumen', label: 'Precios', value: rangoUsd(precios[0], precios[precios.length - 1]) });
    extra.push({ tipo: 'resumen', label: 'Precio típico', value: usd(precios[Math.floor((precios.length - 1) / 2)]) });
  }
  if (conVentas.length) {
    extra.push({ tipo: 'resumen', label: 'Compras al mes', value: `${entero(conVentas.reduce((s, p) => s + (p.ventasMes ?? 0), 0))}+` });
  }
  const cuando = enVivo ? 'de hoy' : actualizado ? `del ${actualizado.split('-').reverse().join('/')}` : 'guardados';
  return {
    summary: `Los más vendidos en Amazon EE. UU. · datos ${cuando}. "Compras al mes" es lo que Amazon muestra como comprado el último mes.`,
    rows: [...productos.map(fila), ...extra],
    total: productos.length,
  };
}

function resultadoGeneral(productos: ProductoAmazon[], actualizado: string | null): ResearchResult {
  if (!productos.length) return resultado('lo más vendido', productos, false, actualizado);
  const r = resultado('lo más vendido', productos, false, actualizado);
  return { ...r, summary: `Lo más comprado en Amazon EE. UU. entre las categorías que seguimos · datos ${actualizado ? `del ${actualizado.split('-').reverse().join('/')}` : 'guardados'}. Pregúntame por un producto (por ejemplo "café en Amazon") para ver su categoría.` };
}

/** Une lo de la base con lo de otra fuente, sin repetir, el que más vende primero. */
function unir(a: ProductoAmazon[], b: ProductoAmazon[]): ProductoAmazon[] {
  const vistos = new Set(a.map((p) => p.asin));
  return [...a, ...b.filter((p) => !vistos.has(p.asin))].sort((x, y) => (x.rank ?? Infinity) - (y.rank ?? Infinity)).slice(0, 10);
}

/**
 * La búsqueda que ve el cliente. Sólo Amazon EE. UU. por ahora. Busca en
 * este orden, del que no gasta nada al que gasta tokens:
 *   1. la base guardada con la app;
 *   2. una búsqueda en vivo que alguien ya hizo (guardada 30 días);
 *   3. en vivo, si hay tokens, y se guarda para la próxima.
 * Falla con el detalle para el log; el mensaje al cliente lo arma quien llama.
 */
export async function runAmazonDatos(
  consulta: string,
  pais?: string,
  hacer: Fetch = fetch,
  env: NodeJS.ProcessEnv = process.env,
  db: SupabaseClient | null = getSupabaseAdmin()
): Promise<ResearchResult> {
  const mercado = (pais || 'US').toUpperCase();
  if (mercado !== 'US') {
    return { summary: `Por ahora la inteligencia de Amazon cubre Amazon EE. UU. Busca "${consulta}" con Estados Unidos como mercado.`, rows: [] };
  }
  const fechaBase = cargarBase()?.meta.actualizado || null;
  // Sin producto ("¿qué se vende más en Amazon?"): lo más vendido de la base.
  if (!consulta.trim()) return resultadoGeneral(masVendidosEnBase(10), fechaBase);
  // Los que coinciden con todo lo buscado; si son pocos, se busca en vivo
  // y, si no se puede, se completa con los que coinciden en parte.
  const completos = buscarEnBase(consulta, 10, true);
  const guardados = completos.length >= 5 ? completos : buscarEnBase(consulta, 10);
  if (completos.length >= 5 || !isConfigured(env)) return resultado(consulta, guardados, false, fechaBase);

  const clave = palabraClave(consulta, true);
  const yaBuscada = await leerGuardada(clave, db);
  if (yaBuscada !== null) {
    const fecha = yaBuscada.map((p) => p.actualizado).sort()[0] ?? fechaBase;
    return resultado(consulta, unir(yaBuscada.length ? completos : guardados, yaBuscada), false, fecha);
  }

  // En vivo, si alcanzan los tokens. Si no, lo guardado.
  try {
    const { quedan } = await tokens(hacer, env);
    if (quedan < COSTO_BUSQUEDA) return resultado(consulta, guardados, false, fechaBase);
    const r = await pedir('search', { domain: 1, type: 'product', term: clave, stats: 90, page: 0 }, hacer, env);
    const vivos = ((r.products as Array<Record<string, unknown>> | undefined) ?? []).map((p) => normalizar(p)).filter((p) => p.asin);
    await guardar(clave, vivos, db);
    return resultado(consulta, unir(vivos.length ? completos : guardados, vivos), vivos.length > 0, fechaBase);
  } catch (err) {
    if (guardados.length) return resultado(consulta, guardados, false, fechaBase);
    throw err;
  }
}

/** Para el panel del equipo: si la llave sirve y cuántos tokens quedan. */
export async function probar(hacer: Fetch = fetch, env: NodeJS.ProcessEnv = process.env) {
  const base = cargarBase();
  const enBase = { productos: base?.productos.length ?? 0, actualizado: base?.meta.actualizado ?? null };
  if (!isConfigured(env)) {
    return { ok: false, status: null, tipo: null, productos: enBase.productos, detalle: 'falta KEEPA_API_KEY', explicacion: 'Agrega KEEPA_API_KEY en Render (Environment) y vuelve a desplegar.', base: enBase };
  }
  try {
    const t = await tokens(hacer, env);
    return {
      ok: true,
      status: 200,
      tipo: null,
      productos: enBase.productos,
      detalle: `${t.quedan} tokens disponibles · ${t.porMinuto} por minuto`,
      explicacion: 'Funciona.',
      base: enBase,
    };
  } catch (err) {
    return { ok: false, status: null, tipo: null, productos: enBase.productos, detalle: (err as Error).message.slice(0, 200), explicacion: 'La llave no responde: revisa que KEEPA_API_KEY esté bien copiada en Render.', base: enBase };
  }
}
