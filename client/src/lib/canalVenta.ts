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

export const ESTADO_INICIAL: EstadoCanal = {
  tipo: null,
  amazon: { activa: true, ...TARIFAS.amazon, parte: null },
  tiktok: { activa: true, ...TARIFAS.tiktok, parte: null },
  tienda: { activa: true, cual: 'shopify', ...TARIFAS.shopify, parte: null },
  descuentoDistribuidor: 0.3,
};

export type IdPlataforma = 'amazon' | 'tiktok' | 'tienda';
export const PLATAFORMAS: IdPlataforma[] = ['amazon', 'tiktok', 'tienda'];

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
