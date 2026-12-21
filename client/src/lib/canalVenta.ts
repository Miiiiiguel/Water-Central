// El canal de ventas en la calculadora ROI: e-commerce (Amazon, TikTok
// Shop y/o la tienda propia) o distribuidores. De aquí sale lo que la
// plataforma se queda de cada venta (porcentaje + cargo fijo por pedido)
// y lo que cuesta al mes tener la cuenta o la tienda; el servidor lo suma
// al costo por unidad (server/roi).
//
// Tarifas de referencia en EE. UU. (dic. 2026), todas editables:
// - Amazon: comisión por referencia del 15 % en la mayoría de categorías
//   (8 %–15 % según categoría) y plan Profesional de US$ 39,99 al mes. El
//   envío y el almacenamiento (FBA o 3PL) ya están en la calculadora.
// - TikTok Shop: comisión por referencia del 6 % en la mayoría de
//   categorías (algunas al 5 %; hay reportes de alzas al 8 %). Sin
//   mensualidad. Incluye el procesamiento del pago.
// - Shopify: plan Basic de US$ 39 al mes (29 pagando el año) y Shopify
//   Payments a 2,9 % + US$ 0,30 por pedido.
// - Otra página (WooCommerce, Wix, Tiendanube…): la pasarela de pagos,
//   típicamente 2,9 % + US$ 0,30, más lo que cueste la página al mes.

export type TipoCanal = 'ecommerce' | 'distribuidores';
export type TipoTienda = 'shopify' | 'otra' | 'ninguna';

export interface Plataforma {
  activa: boolean;
  /** Comisión sobre el precio, fracción (0.15 = 15 %). */
  pct: number;
  /** Cargo fijo por pedido, US$. */
  fijo: number;
  /** Mensualidad, US$. */
  mensual: number;
  /** Parte de las ventas que van por aquí, fracción. Null: partes iguales. */
  parte: number | null;
}

export interface EstadoCanal {
  /** Null mientras el cliente no responda. */
  tipo: TipoCanal | null;
  amazon: Plataforma;
  tiktok: Plataforma;
  tienda: Plataforma & { cual: TipoTienda };
  /** Descuento al distribuidor sobre el precio de venta, fracción. */
  descuentoDistribuidor: number;
}

export const TARIFAS = {
  amazon: { pct: 0.15, fijo: 0, mensual: 39.99 },
  tiktok: { pct: 0.06, fijo: 0, mensual: 0 },
  shopify: { pct: 0.029, fijo: 0.3, mensual: 39 },
  otra: { pct: 0.029, fijo: 0.3, mensual: 25 },
} as const;

const BASE: EstadoCanal = {
  tipo: 'ecommerce',
  amazon: { activa: false, ...TARIFAS.amazon, parte: 0 },
  tiktok: { activa: false, ...TARIFAS.tiktok, parte: 0 },
  tienda: { activa: false, cual: 'shopify', ...TARIFAS.shopify, parte: 0 },
  descuentoDistribuidor: 0.3,
};

/**
 * El canal de partida según el país de destino (siempre e-commerce):
 * - Con TikTok Shop: TikTok Shop con el 100 %. La página propia y Amazon
 *   son opcionales: quedan sin marcar y, si se marcan, arrancan en 0 %.
 * - Sin TikTok Shop: la página propia con el 100 % (Amazon, opcional).
 * Guarda las comisiones que el cliente ya haya cambiado, y los canales
 * opcionales que ya haya marcado (en 0 %).
 */
export function canalDelPais(iso: string, e: EstadoCanal = BASE): EstadoCanal {
  const d = disponibles(iso);
  const cual = e.tienda.cual === 'ninguna' ? 'shopify' : e.tienda.cual;
  const tarifaTienda = e.tienda.cual === 'ninguna' ? TARIFAS.shopify : {};
  return {
    ...e,
    tipo: 'ecommerce',
    tiktok: { ...e.tiktok, activa: d.tiktok, parte: d.tiktok ? 1 : 0 },
    amazon: { ...e.amazon, activa: d.amazon && e.amazon.activa, parte: 0 },
    tienda: { ...e.tienda, ...tarifaTienda, cual, activa: !d.tiktok || e.tienda.activa, parte: d.tiktok ? 0 : 1 },
  };
}

export type IdPlataforma = 'amazon' | 'tiktok' | 'tienda';
/** En el orden en que se muestran: TikTok Shop, Amazon y la tienda propia. */
export const PLATAFORMAS: IdPlataforma[] = ['tiktok', 'amazon', 'tienda'];

/** Las plataformas que cuentan: activas (y la tienda, sólo si tiene una). */
export function activas(e: EstadoCanal): IdPlataforma[] {
  return PLATAFORMAS.filter((id) => e[id].activa && (id !== 'tienda' || e.tienda.cual !== 'ninguna'));
}

/** La parte de las ventas de cada plataforma activa, normalizada a 100 %. */
export function partes(e: EstadoCanal): Record<IdPlataforma, number> {
  const ids = activas(e);
  const r: Record<IdPlataforma, number> = { amazon: 0, tiktok: 0, tienda: 0 };
  if (!ids.length) return r;
  const crudas = ids.map((id) => e[id].parte ?? 1 / ids.length);
  const suma = crudas.reduce((a, b) => a + b, 0);
  ids.forEach((id, i) => (r[id] = suma > 0 ? crudas[i] / suma : 1 / ids.length));
  return r;
}

/** La parte de cada plataforma activa tal como la escribió el cliente (sin normalizar). */
export function partesEscritas(e: EstadoCanal): Record<IdPlataforma, number> {
  const ids = activas(e);
  const r: Record<IdPlataforma, number> = { amazon: 0, tiktok: 0, tienda: 0 };
  ids.forEach((id) => (r[id] = e[id].parte ?? 1 / ids.length));
  return r;
}

/** Lo que suman las partes escritas (1 = 100 %). */
export const sumaPartes = (e: EstadoCanal) => activas(e).reduce((s, id) => s + partesEscritas(e)[id], 0);

/**
 * El paso está completo: distribuidores, o e-commerce con al menos un
 * canal y las partes sumando 100 % (entre la página y los marketplaces).
 */
export function canalListo(e: EstadoCanal): boolean {
  if (e.tipo === 'distribuidores') return true;
  if (e.tipo !== 'ecommerce' || !activas(e).length) return false;
  return Math.abs(sumaPartes(e) - 1) < 0.005;
}

/**
 * Prender o apagar un canal sin desarmar lo que ya suma 100 %: el que se
 * prende arranca en 0 % (o 100 % si es el único); el que se apaga le pasa
 * su parte a TikTok Shop, o si no está, a la página propia o a Amazon.
 */
export function prender(e: EstadoCanal, id: IdPlataforma, on: boolean, cambio: Partial<EstadoCanal['tienda']> = {}): EstadoCanal {
  const antes = partesEscritas(e);
  const antesIds = activas(e);
  const r: EstadoCanal = { ...e, [id]: { ...e[id], ...cambio, activa: on } };
  const ids = activas(r);
  const nuevas: Record<IdPlataforma, number> = { amazon: 0, tiktok: 0, tienda: 0 };
  for (const x of ids) nuevas[x] = antesIds.includes(x) ? antes[x] : 0;
  if (antesIds.includes(id) && !ids.includes(id)) {
    const heredero = (['tiktok', 'tienda', 'amazon'] as IdPlataforma[]).find((x) => ids.includes(x));
    if (heredero) nuevas[heredero] += antes[id];
  }
  if (ids.length === 1) nuevas[ids[0]] = 1;
  for (const x of PLATAFORMAS) (r[x] as Plataforma) = { ...r[x], parte: ids.includes(x) ? nuevas[x] : 0 };
  return r;
}

/** Vuelve a partes iguales (al prender o apagar un canal). */
export function partesIguales(e: EstadoCanal): EstadoCanal {
  return { ...e, amazon: { ...e.amazon, parte: null }, tiktok: { ...e.tiktok, parte: null }, tienda: { ...e.tienda, parte: null } };
}

/**
 * El cliente escribe la parte de un canal. Con dos canales, el otro se
 * lleva el resto (siempre suman 100 %); con tres, cada uno queda como lo
 * escriba y la suma se muestra para que la cuadre.
 */
export function ponerParte(e: EstadoCanal, id: IdPlataforma, pct: number): EstadoCanal {
  const nueva = Math.min(Math.max(pct, 0), 100) / 100;
  const ids = activas(e);
  const escritas = partesEscritas(e);
  const r: EstadoCanal = { ...e };
  for (const x of ids) (r[x] as Plataforma) = { ...e[x], parte: x === id ? nueva : escritas[x] };
  if (ids.length === 2) {
    const otro = ids.find((x) => x !== id)!;
    (r[otro] as Plataforma) = { ...r[otro], parte: 1 - nueva };
  }
  return r;
}

/** Lo que una plataforma se queda de una venta a `precio`. */
export const costoPorVenta = (p: Pick<Plataforma, 'pct' | 'fijo'>, precio: number) => precio * p.pct + p.fijo;

export interface CanalParaServidor {
  tipo: TipoCanal;
  platformPct: number;
  platformFijo: number;
  platformMensual: number;
}

/**
 * Lo que va al servidor. E-commerce: la comisión promedio ponderada por
 * la parte de las ventas de cada plataforma, el cargo fijo promedio y la
 * suma de las mensualidades (se pagan todas). Distribuidores: sin
 * plataforma; el descuento va como la comisión de la red comercial.
 */
export function aServidor(e: EstadoCanal): { canal: CanalParaServidor | null; ugcPct: number | null } {
  if (e.tipo === 'distribuidores') return { canal: { tipo: 'distribuidores', platformPct: 0, platformFijo: 0, platformMensual: 0 }, ugcPct: e.descuentoDistribuidor };
  if (e.tipo !== 'ecommerce') return { canal: null, ugcPct: null };
  const p = partes(e);
  const ids = activas(e);
  return {
    canal: {
      tipo: 'ecommerce',
      platformPct: ids.reduce((s, id) => s + p[id] * e[id].pct, 0),
      platformFijo: ids.reduce((s, id) => s + p[id] * e[id].fijo, 0),
      platformMensual: ids.reduce((s, id) => s + e[id].mensual, 0),
    },
    ugcPct: null,
  };
}

// ---- Dónde existen Amazon y TikTok Shop -----------------------------------
//
// Si el país de destino no tiene tienda de Amazon o de TikTok Shop para
// vendedores, ese canal no se puede elegir: queda la página propia.
// Listas de dic. 2026 (actualizar cuando abran países nuevos):
// - Amazon: las tiendas donde venden terceros (sell.amazon.com/global-selling).
// - TikTok Shop: los 20 mercados con tienda local para vendedores. Portugal,
//   Chequia, Grecia y Hungría sólo reciben ventas de otros países de la UE;
//   Canadá y Australia, anunciados para 2027.

export const PAISES_AMAZON = new Set([
  'US', 'CA', 'MX', 'BR', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'SE', 'PL', 'BE', 'IE', 'TR', 'AE', 'SA', 'EG', 'IN', 'JP', 'AU', 'SG', 'ZA',
]);
export const PAISES_TIKTOK = new Set([
  'US', 'MX', 'BR', 'GB', 'DE', 'FR', 'IT', 'ES', 'IE', 'NL', 'PL', 'BE', 'AT', 'JP', 'ID', 'MY', 'PH', 'TH', 'VN', 'SG',
]);

export function disponibles(iso: string): { amazon: boolean; tiktok: boolean } {
  const i = iso.toUpperCase();
  return { amazon: PAISES_AMAZON.has(i), tiktok: PAISES_TIKTOK.has(i) };
}

/** El canal con que arranca la calculadora (destino: Estados Unidos). */
export const ESTADO_INICIAL: EstadoCanal = canalDelPais('US');

/**
 * El canal ajustado al país: apaga Amazon o TikTok Shop donde no existen
 * (y reparte las ventas de nuevo). Si no cambia nada, devuelve el mismo objeto.
 */
export function ajustarAlPais(e: EstadoCanal, iso: string): EstadoCanal {
  const n = canalDelPais(iso, e);
  const igual = PLATAFORMAS.every((id) => n[id].activa === e[id].activa && n[id].parte === e[id].parte) && n.tipo === e.tipo;
  return igual ? e : n;
}

// ---- La publicidad recomendada para la meta -------------------------------
//
// Cuánto invertir en publicidad al mes para llegar a la meta de ventas
// (las unidades al mes que el cliente quiere vender al cumplir el año),
// como porcentaje de esas ventas según el canal (TACoS: lo que se gasta
// en publicidad sobre el total vendido). Referencias para una marca nueva
// en su primer año:
// - Amazon: ~12 % (anuncios patrocinados; baja cuando hay reseñas y ventas orgánicas).
// - TikTok Shop: ~15 % (GMV Max y anuncios de videos; la comisión de las
//   creadoras va aparte).
// - Página propia: ~25 % (Meta y Google; sin tráfico propio, todo se compra).
// - Distribuidores: ~5 % (mercadeo de punto de venta y apoyo al distribuidor).

export const TACOS = { amazon: 0.12, tiktok: 0.15, tienda: 0.25, distribuidores: 0.05 } as const;

export interface AdsRecomendado {
  /** Dólares al mes, redondeados a 50. */
  usd: number;
  /** Porcentaje de las ventas meta que va a publicidad. */
  pct: number;
  /** Las ventas meta al mes, en dólares. */
  ventasMeta: number;
}

export function adsRecomendado(e: EstadoCanal, precio: number, unidadesMes: number | null): AdsRecomendado | null {
  if (!unidadesMes || unidadesMes <= 0 || !(precio > 0) || !e.tipo) return null;
  const ventasMeta = precio * unidadesMes;
  let pct: number;
  if (e.tipo === 'distribuidores') {
    // El distribuidor paga con descuento: la publicidad se calcula sobre lo que de verdad entra.
    pct = TACOS.distribuidores;
    const neto = ventasMeta * (1 - e.descuentoDistribuidor);
    return { usd: Math.max(50, Math.round((neto * pct) / 50) * 50), pct, ventasMeta: neto };
  }
  const ids = activas(e);
  if (!ids.length) return null;
  const p = partes(e);
  pct = ids.reduce((s, id) => s + p[id] * TACOS[id], 0);
  return { usd: Math.max(50, Math.round((ventasMeta * pct) / 50) * 50), pct, ventasMeta };
}
