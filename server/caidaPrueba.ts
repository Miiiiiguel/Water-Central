import type { NextFunction, Request, Response } from 'express';

// Caídas de prueba programadas, para revisar cómo se recupera la página
// (que se recargue sola cuando el servidor vuelve). Se encienden con la
// variable CAIDA_PRUEBA en Render, por ejemplo:
//
//   CAIDA_PRUEBA="2026-12-26T16:40:00Z cada=480 dura=40 veces=4"
//
// = desde esa hora, cada 480 s (8 min) el servidor deja de responder 40 s,
// 4 veces (tope: 200). Después de la última no pasa nada más aunque la
// variable siga.
//
// Mientras dura, todo responde 503, como cuando el servidor no está, salvo:
//  - los webhooks de pagos y de tiendas (Stripe, Shopify, WooCommerce): una
//    venta no se pierde por una prueba;
//  - el chequeo de salud interno de Render, que llega directo sin pasar por
//    su proxy: si fallara, Render reiniciaría el servidor.

export interface PlanCaida {
  inicio: number;
  cada: number;
  dura: number;
  veces: number;
}

export function leerPlanCaida(valor?: string): PlanCaida | null {
  if (!valor || !valor.trim()) return null;
  const [fecha, ...resto] = valor.trim().split(/\s+/);
  const inicio = Date.parse(fecha);
  if (!Number.isFinite(inicio)) return null;
  const num = (clave: string, def: number) => {
    const par = resto.find((x) => x.startsWith(`${clave}=`));
    const n = par ? Number(par.slice(clave.length + 1)) : def;
    return Number.isFinite(n) && n > 0 ? n : def;
  };
  const cada = num('cada', 480) * 1000;
  const dura = Math.min(num('dura', 40), 120) * 1000; // nunca más de 2 min seguidos
  const veces = Math.min(Math.round(num('veces', 4)), 200); // un día entero cada 8 min son 180
  if (dura >= cada) return null;
  return { inicio, cada, dura, veces };
}

/** Milisegundos que faltan para que termine la caída en curso (0 = no hay caída). */
export function restanteCaida(plan: PlanCaida | null, ahora: number): number {
  if (!plan || ahora < plan.inicio) return 0;
  const pasado = ahora - plan.inicio;
  if (Math.floor(pasado / plan.cada) >= plan.veces) return 0;
  const dentro = pasado % plan.cada;
  return dentro < plan.dura ? plan.dura - dentro : 0;
}

const EXENTAS = ['/api/stripe-webhook', '/api/inventario/webhooks/'];

export function exentaDeCaida(req: Pick<Request, 'path' | 'headers'>): boolean {
  if (EXENTAS.some((p) => req.path.startsWith(p))) return true;
  if (req.path === '/api/health') {
    const ua = String(req.headers['user-agent'] || '');
    if (!req.headers['x-forwarded-for'] || /^Render/i.test(ua)) return true;
  }
  return false;
}

/** Página en blanco que se recarga sola cada 10 s, sin ningún aviso. */
const PAGINA = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="refresh" content="10"><meta name="viewport" content="width=device-width"><title>Easycomex</title></head><body></body></html>';

export function caidaDePrueba(plan = leerPlanCaida(process.env.CAIDA_PRUEBA), reloj: () => number = Date.now) {
  if (plan) {
    console.log(`[caida-prueba] programadas ${plan.veces} caídas de ${plan.dura / 1000} s cada ${plan.cada / 1000} s desde ${new Date(plan.inicio).toISOString()}`);
    // Deja constancia en el log de cuándo empieza y termina cada una.
    let antes = false;
    const t = setInterval(() => {
      const ahora = restanteCaida(plan, reloj()) > 0;
      if (ahora !== antes) console.log(`[caida-prueba] ${ahora ? 'empieza' : 'termina'} una caída`);
      antes = ahora;
      if (reloj() > plan.inicio + plan.cada * plan.veces) clearInterval(t);
    }, 1000);
    t.unref?.();
  }
  return (req: Request, res: Response, next: NextFunction) => {
    const resta = restanteCaida(plan, reloj());
    if (!resta || exentaDeCaida(req)) return next();
    res.set('Retry-After', String(Math.ceil(resta / 1000)));
    res.set('Cache-Control', 'no-store');
    if (req.path.startsWith('/api/')) return res.status(503).json({ error: 'Servicio no disponible' });
    return res.status(503).type('html').send(PAGINA);
  };
}
