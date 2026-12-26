import type { NextFunction, Request, Response } from 'express';

// Caída de prueba en el sitio real: muestra/comprueba que, si Easycomex se
// cae, la página se recarga sola cuando vuelve.
//
// Se enciende con CAIDA_DEMO=on en Render. Entonces, para cualquier visitante:
//   - La página principal y todo lo público cargan común y corriente.
//   - Al abrir cualquier sección de Easycomex, el servidor deja de
//     responderle a ese navegador durante 2 minutos: la página espera en
//     silencio y, al pasar los 2 minutos, se recarga sola. Tras 30 s de
//     respiro, abrir otra sección vuelve a provocarla.
//   - El pago de la academia nunca se corta, para no perder ventas.
//   - Cada navegador lleva su propia cuenta de 2 minutos (en una cookie), así
//     que a uno no le afecta lo que haga otro.
//   - Para apagarla sólo en TU teléfono: abre /caida-demo/off. Para volver a
//     activarla: /caida-demo. Para apagarla para todos: quita CAIDA_DEMO.

const COOKIE = 'ecx_demo';
export const CAIDA_MS = 120_000; // 2 minutos sin responder
export const GRACIA_MS = 30_000; // respiro tras recuperarse, para mirar antes de la próxima

// Rutas que SIEMPRE responden (la home y lo público), para que la página
// principal cargue normal y la caída no se dispare en ella. El pago de la
// academia (checkout) también sigue vivo.
const PUBLICAS = ['/api/caida/', '/api/checkout', '/api/leads', '/api/csp-report', '/api/stripe-webhook', '/api/inventario/webhooks/'];

export const esPublica = (ruta: string) => PUBLICAS.some((p) => ruta.startsWith(p));
/** Una sección interna de Easycomex (lo que se "cae" en la demo). */
export const esApiInterna = (ruta: string) => ruta.startsWith('/api/') && ruta !== '/api/health' && !esPublica(ruta);

export function leerCookie(cabecera: string | undefined, nombre = COOKIE): string | null {
  if (!cabecera) return null;
  for (const parte of cabecera.split(';')) {
    const i = parte.indexOf('=');
    if (i > -1 && parte.slice(0, i).trim() === nombre) return decodeURIComponent(parte.slice(i + 1).trim());
  }
  return null;
}

export type Estado = { modo: 'on' } | { modo: 'caida'; hasta: number } | { modo: 'gracia'; hasta: number };

export function parsearEstado(valor: string | null): Estado | null {
  if (!valor) return null;
  if (valor === 'on') return { modo: 'on' };
  const [m, n] = valor.split(':');
  const hasta = Number(n);
  if (!Number.isFinite(hasta)) return null;
  if (m === 'd') return { modo: 'caida', hasta };
  if (m === 'g') return { modo: 'gracia', hasta };
  return null;
}

export const serializar = (e: Estado) => (e.modo === 'on' ? 'on' : `${e.modo === 'caida' ? 'd' : 'g'}:${e.hasta}`);

export const demoEncendida = (valor = process.env.CAIDA_DEMO) => /^(on|1|true|si|sí)$/i.test((valor || '').trim());

const OPC_COOKIE = { path: '/', maxAge: 86_400_000, sameSite: 'lax' as const };

/**
 * Middleware de la demo. No hace nada si la demo está apagada o si el
 * navegador no tiene la cookie (un cliente cualquiera). Para el navegador
 * que la activó, hace caer las secciones internas 2 minutos cada vez.
 */
export function caidaDemo(encendida = demoEncendida(), ahora: () => number = Date.now) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!encendida) return next();
    const valor = leerCookie(req.headers.cookie);
    if (valor === 'off') return next(); // este navegador se salió (/caida-demo/off)
    const estado = parsearEstado(valor) ?? { modo: 'on' }; // por defecto, activa para todos

    const t = ahora();
    const guardar = (e: Estado) => res.cookie?.(COOKIE, serializar(e), OPC_COOKIE);
    const caer = (cuerpo: unknown) => {
      res.set('Cache-Control', 'no-store');
      res.set('Retry-After', String(CAIDA_MS / 1000));
      return res.status(503).json(cuerpo);
    };

    // /api/health refleja la caída (para que la página note que el servidor
    // "volvió" y se recargue), pero nunca la inicia por sí solo.
    if (req.path === '/api/health') {
      if (estado.modo === 'caida' && t < estado.hasta) return caer({ ok: false });
      return next();
    }

    // La home, los estáticos y lo público siempre cargan.
    if (!esApiInterna(req.path)) return next();

    if (estado.modo === 'caida') {
      if (t < estado.hasta) return caer({ error: 'Servicio no disponible' });
      guardar({ modo: 'gracia', hasta: t + GRACIA_MS }); // se recuperó
      return next();
    }
    if (estado.modo === 'gracia' && t < estado.hasta) return next(); // respiro: funciona

    // 'on' o respiro vencido: abrir una sección provoca una caída de 2 min.
    guardar({ modo: 'caida', hasta: t + CAIDA_MS });
    return caer({ error: 'Servicio no disponible' });
  };
}

/** Rutas de la caída: estado (para el navegador) y apagar/activar por navegador. */
export function montarDemo(app: { get: (ruta: string, fn: (req: Request, res: Response) => void) => void }, encendida = demoEncendida()) {
  if (!encendida) return;
  // El navegador pregunta si el modo caída está activo para él. Nunca cae.
  app.get('/api/caida/estado', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ activa: leerCookie(req.headers.cookie) !== 'off' });
  });
  app.get('/caida-demo/off', (_req, res) => {
    res.cookie(COOKIE, 'off', OPC_COOKIE); // este navegador deja de caer
    res.redirect('/');
  });
  app.get('/caida-demo', (_req, res) => {
    res.clearCookie(COOKIE, { path: '/' }); // vuelve al comportamiento normal (activa)
    res.redirect('/');
  });
}
