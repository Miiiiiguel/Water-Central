import { getSupabase } from './supabase';

// El lado del navegador del programa de revendedores: entrar con el
// número de serie, leer el portal y, para las cuentas maestras,
// administrar. Todo pasa por /api/revendedores; las tablas no se leen
// desde acá (no tienen políticas para el navegador).

export interface Movimiento {
  id: string;
  tipo: 'comision' | 'pago';
  monto_usd: number;
  cliente: string | null;
  nota: string | null;
  fecha: string;
  created_at: string;
}

export interface Billetera {
  saldo: number;
  comisiones: number;
  pagado: number;
  clientes: number;
}

export interface Portal {
  revendedor: { nombre: string; empresa: string | null; activo: boolean; desde: string };
  billetera: Billetera;
  movimientos: Movimiento[];
  tokens: number;
  referido: { codigo: string | null; clientes: number };
}

export interface RevendedorAdmin {
  id: string;
  nombre: string;
  empresa: string | null;
  contacto: string | null;
  serial_pista: string;
  activo: boolean;
  tokens_regalados: number;
  tokens: number;
  created_at: string;
  billetera: Billetera;
  movimientos: Movimiento[];
}

type Resultado<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

async function pedir<T>(ruta: string, token: string | null, init: RequestInit = {}): Promise<Resultado<T>> {
  try {
    const res = await fetch(`/api/revendedores${ruta}`, {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, message: (data as { message?: string }).message || 'No se pudo completar. Intenta de nuevo.' };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, message: 'Sin conexión. Intenta de nuevo.' };
  }
}

/** Valida el serial en el servidor y deja abierta la sesión en este navegador. */
export async function entrarConSerial(serial: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const r = await pedir<{ session: { access_token: string; refresh_token: string } }>('/entrar', null, {
    method: 'POST',
    body: JSON.stringify({ serial }),
  });
  if (!r.ok) return { ok: false, message: r.message };
  const { error } = await (await getSupabase()).auth.setSession(r.data.session);
  if (error) return { ok: false, message: 'No pudimos abrir tu sesión en este navegador. Intenta de nuevo.' };
  return { ok: true };
}

export const leerAcceso = (token: string | null) => pedir<{ maestra: boolean; revendedor: boolean }>('/acceso', token);
export const leerPortal = (token: string | null) => pedir<Portal>('/yo', token);

export const listarRevendedores = (token: string | null) => pedir<{ revendedores: RevendedorAdmin[] }>('/admin', token);

export const crearRevendedor = (token: string | null, datos: { nombre: string; empresa: string; contacto: string; tokens: number }) =>
  pedir<{ id: string; serial: string }>('/admin', token, { method: 'POST', body: JSON.stringify(datos) });

export const cargarMovimiento = (
  token: string | null,
  id: string,
  datos: { tipo: 'comision' | 'pago'; monto: number; cliente: string; nota: string; fecha?: string }
) => pedir<{ ok: true }>(`/admin/${id}/movimientos`, token, { method: 'POST', body: JSON.stringify(datos) });

export const borrarMovimiento = (token: string | null, id: string, mov: string) =>
  pedir<{ ok: true }>(`/admin/${id}/movimientos/${mov}`, token, { method: 'DELETE' });

export const darTokens = (token: string | null, id: string, cantidad: number) =>
  pedir<{ ok: true }>(`/admin/${id}/tokens`, token, { method: 'POST', body: JSON.stringify({ cantidad }) });

export const nuevoSerial = (token: string | null, id: string) => pedir<{ serial: string }>(`/admin/${id}/serial`, token, { method: 'POST' });

export const cambiarEstado = (token: string | null, id: string, activo: boolean) =>
  pedir<{ ok: true }>(`/admin/${id}/estado`, token, { method: 'POST', body: JSON.stringify({ activo }) });

export const usd = (n: number) => `USD ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** El enlace de un plan con el código del revendedor, antes del #ancla. */
export function enlaceReferido(origen: string, ruta: string, codigo: string | null): string {
  const [camino, ancla] = ruta.split('#');
  if (!codigo) return `${origen}${ruta}`;
  const sep = camino.includes('?') ? '&' : '?';
  return `${origen}${camino}${sep}ref=${encodeURIComponent(codigo)}${ancla !== undefined ? `#${ancla}` : ''}`;
}

export interface ItemPortafolio {
  plan: string;
  grupo: 'servicios' | 'tokens';
  nombre: { es: string; en: string };
  descripcion: { es: string; en: string };
  /** Dónde lo compra el cliente: el enlace que comparte el revendedor. */
  ruta: string;
  /** Precio a mostrar si el catálogo no contesta. */
  respaldo: string;
}

// Lo que un revendedor ofrece. Los precios de verdad los dice el
// catálogo del servidor (/api/checkout/catalog); acá van el texto de
// venta y adónde lleva el enlace.
export const PORTAFOLIO: ItemPortafolio[] = [
  {
    plan: 'diagnostico_madurez',
    grupo: 'servicios',
    nombre: { es: 'Diagnóstico con pasos a seguir', en: 'Diagnosis with next steps' },
    descripcion: {
      es: 'El diagnóstico básico es gratis. Con pasos a seguir para cada brecha y una llamada con un especialista, USD 69.',
      en: 'The basic diagnosis is free. With next steps for every gap and a call with a specialist, USD 69.',
    },
    ruta: '/ruta',
    respaldo: 'USD 69',
  },
  {
    plan: 'analisis_mercado',
    grupo: 'servicios',
    nombre: { es: 'Investigación de mercado (Amazon y TikTok Shop)', en: 'Market research (Amazon and TikTok Shop)' },
    descripcion: {
      es: 'Analizamos 5 marcas en tendencia o referentes en TikTok Shop y Amazon: sus productos más vendidos, sus videos más exitosos y los creadores que sí impactan.',
      en: 'We analyze 5 trending or benchmark brands on TikTok Shop and Amazon: best-selling products, most successful videos and the creators who drive sales.',
    },
    ruta: '/#planes',
    respaldo: 'USD 499',
  },
  {
    plan: 'estructuracion_canal',
    grupo: 'servicios',
    nombre: { es: 'Estructuración del canal comercial', en: 'Sales-channel setup' },
    descripcion: {
      es: 'Estructura del canal comercial, retorno de inversión, flujo de caja e inversiones recomendadas.',
      en: 'Sales-channel structure, return on investment, cash flow and recommended investments.',
    },
    ruta: '/#planes',
    respaldo: 'USD 499',
  },
  {
    plan: 'plan_completo',
    grupo: 'servicios',
    nombre: { es: 'Nuevos canales de venta: todo incluido', en: 'New sales channels: all included' },
    descripcion: {
      es: 'Investigación + estructuración, plan de contenido con 3 videos diarios con IA durante un mes y un mes de Marco Polo IA.',
      en: 'Research + setup, content plan with 3 AI videos a day for one month and one month of Marco Polo AI.',
    },
    ruta: '/#planes',
    respaldo: 'USD 1200',
  },
  ...(['tiktok', 'amazon', 'shopify'] as const).map((c) => ({
    plan: `apertura_${c}` as const,
    grupo: 'servicios' as const,
    nombre: { es: `Apertura de ${c === 'tiktok' ? 'TikTok Shop' : c === 'amazon' ? 'Amazon' : 'Shopify'}`, en: `${c === 'tiktok' ? 'TikTok Shop' : c === 'amazon' ? 'Amazon' : 'Shopify'} opening` },
    descripcion: {
      es: 'La apertura del canal con capacitación y acompañamiento personalizado: 4 sesiones durante un mes.',
      en: 'Opening the channel with personalized training and support: 4 sessions over a month.',
    },
    ruta: '/#planes',
    respaldo: 'USD 999',
  })),
  {
    plan: 'acompanamiento',
    grupo: 'servicios',
    nombre: { es: 'Plan de crecimiento a medida', en: 'Custom growth plan' },
    descripcion: {
      es: 'Cuánto puede facturar y en qué países, logística, Prep Center y canales. Se cotiza con el equipo.',
      en: 'How much they can sell and where, logistics, Prep Center and channels. Quoted with the team.',
    },
    ruta: '/#contacto',
    respaldo: 'A medida',
  },
  {
    plan: 'reporte_detalle',
    grupo: 'servicios',
    nombre: { es: 'Desglose de costos mes a mes', en: 'Month-by-month cost breakdown' },
    descripcion: {
      es: 'Del análisis financiero: el costo por unidad y la utilidad de cada mes del primer año.',
      en: 'From the financial analysis: unit cost and profit for every month of year one.',
    },
    ruta: '/roi',
    respaldo: 'USD 39.90',
  },
  {
    plan: 'reporte_pronostico',
    grupo: 'servicios',
    nombre: { es: 'Pronóstico completo a 2 años', en: 'Full 2-year forecast' },
    descripcion: {
      es: 'Del análisis financiero: los dos escenarios a dos años, inversión y retorno.',
      en: 'From the financial analysis: both scenarios over two years, investment and return.',
    },
    ruta: '/roi',
    respaldo: 'USD 99.90',
  },
  {
    plan: 'academia',
    grupo: 'servicios',
    nombre: { es: 'Academia Easycomex: todos los módulos', en: 'Easycomex Academy: every module' },
    descripcion: {
      es: 'Seis módulos prácticos (creadores, comercio internacional, oportunidades, qué vender, Amazon y casos de éxito) con certificado verificable. De regalo: 29 tokens y el flujo de caja completo.',
      en: 'Six hands-on modules (creators, international trade, opportunities, what to sell, Amazon and success stories) with a verifiable certificate. Bonus: 29 tokens and the full cash flow.',
    },
    ruta: '/academia',
    respaldo: 'USD 49',
  },
  {
    plan: 'tokens_10',
    grupo: 'tokens',
    nombre: { es: '10 tokens · Mini', en: '10 tokens · Mini' },
    descripcion: { es: 'Inteligencia de mercado y de aduanas. No vencen. No sirven para el análisis financiero.', en: 'Market and customs intelligence. Never expire. Not valid for the financial analysis.' },
    ruta: '/tokens',
    respaldo: 'USD 19.90',
  },
  {
    plan: 'creditos_marco_polo',
    grupo: 'tokens',
    nombre: { es: '50 tokens · Básico', en: '50 tokens · Basic' },
    descripcion: { es: 'Inteligencia de mercado y de aduanas. No vencen. No sirven para el análisis financiero.', en: 'Market and customs intelligence. Never expire. Not valid for the financial analysis.' },
    ruta: '/tokens',
    respaldo: 'USD 85',
  },
  {
    plan: 'tokens_100',
    grupo: 'tokens',
    nombre: { es: '100 tokens · Pro', en: '100 tokens · Pro' },
    descripcion: { es: 'Inteligencia de mercado y de aduanas. No vencen. No sirven para el análisis financiero.', en: 'Market and customs intelligence. Never expire. Not valid for the financial analysis.' },
    ruta: '/tokens',
    respaldo: 'USD 150',
  },
];
