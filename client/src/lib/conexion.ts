// Vigía de la conexión con el servidor.
//
// Si Easycomex se cae (un reinicio, el servidor suspendido, sin señal), la
// página no se queda rota esperando a que alguien la recargue a mano: avisa
// «Reconectando…», pregunta cada pocos segundos si el servidor volvió y, en
// cuanto responde, se recarga sola.
//
// Una respuesta 502/503/504 o un pedido que no llega no bastan para decir
// «caído»: algunas rutas devuelven 503 a propósito (un proveedor sin
// configurar). Por eso primero se le pregunta a /api/health; sólo si eso
// tampoco responde se avisa.

export type EstadoConexion = 'ok' | 'caido' | 'volvio';

/** Respuestas que da el hosting cuando el servidor no está (o se está reiniciando). */
export const esFallaDeServidor = (status: number) => status === 502 || status === 503 || status === 504;

/** ¿Es un pedido a la API que vale la pena vigilar? (no el propio health ni los reportes del navegador). */
export function esLlamadaVigilada(url: string): boolean {
  let ruta = url;
  try {
    ruta = new URL(url, 'http://x').pathname;
  } catch {
    /* se usa tal cual */
  }
  return ruta.startsWith('/api/') && !ruta.startsWith('/api/health') && !ruta.startsWith('/api/csp-report');
}

export interface OpcionesVigia {
  /** ¿El servidor responde? (pregunta a /api/health). */
  probar: () => Promise<boolean>;
  alCambiar: (estado: EstadoConexion) => void;
  /** ¿La página está a la vista? Escondida se pregunta más despacio. */
  visible?: () => boolean;
  programar?: (fn: () => void, ms: number) => unknown;
  /** Primera espera entre preguntas; después crece hasta `esperaMax`. */
  espera?: number;
  esperaMax?: number;
}

export function crearVigia(o: OpcionesVigia) {
  const programar = o.programar ?? ((fn, ms) => setTimeout(fn, ms));
  const visible = o.visible ?? (() => true);
  const esperaMax = o.esperaMax ?? 15_000;
  let estado: EstadoConexion = 'ok';
  let revisando = false;
  let vigilando = false;

  const cambiar = (e: EstadoConexion) => {
    if (e === estado) return;
    estado = e;
    o.alCambiar(e);
  };

  const vigilar = () => {
    if (vigilando) return;
    vigilando = true;
    let espera = o.espera ?? 3_000;
    const paso = async () => {
      if (!visible()) {
        programar(paso, Math.max(espera, 10_000));
        return;
      }
      if (await o.probar().catch(() => false)) {
        vigilando = false;
        cambiar('volvio');
        return;
      }
      espera = Math.min(Math.round(espera * 1.5), esperaMax);
      programar(paso, espera);
    };
    programar(paso, espera);
  };

  /** Algo falló: se confirma con /api/health antes de avisar. */
  const sospechar = async () => {
    if (estado !== 'ok' || revisando) return;
    revisando = true;
    const responde = await o.probar().catch(() => false);
    revisando = false;
    if (responde || estado !== 'ok') return;
    cambiar('caido');
    vigilar();
  };

  return {
    sospechar,
    /** El teléfono avisó que se quedó sin internet. */
    sinInternet() {
      if (estado !== 'ok') return;
      cambiar('caido');
      vigilar();
    },
    /** Quien ve el aviso «volvió» decidió no recargar. */
    descartar() {
      if (estado === 'volvio') cambiar('ok');
    },
    get estado() {
      return estado;
    },
  };
}

// ── Lo que conecta el vigía con el navegador ──
type Oyente = (e: EstadoConexion) => void;
const oyentes = new Set<Oyente>();
let vigia: ReturnType<typeof crearVigia> | null = null;

export function escucharConexion(fn: Oyente): () => void {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

export const descartarRecarga = () => vigia?.descartar();

/**
 * Envuelve fetch para notar cuando la API no responde. Se instala una vez al
 * arrancar, después de `instalarServidor` (así en la app nativa también
 * pregunta al servidor de verdad).
 */
export function instalarVigiaConexion(): void {
  if (typeof window === 'undefined' || vigia) return;
  const original = window.fetch.bind(window);
  vigia = crearVigia({
    probar: async () => {
      try {
        const r = await original('/api/health', { cache: 'no-store' });
        return r.ok;
      } catch {
        return false;
      }
    },
    alCambiar: (e) => oyentes.forEach((fn) => fn(e)),
    visible: () => document.visibilityState !== 'hidden',
  });
  const v = vigia;
  window.fetch = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const vigilada = esLlamadaVigilada(url);
    try {
      const r = await original(entrada, init);
      if (vigilada && esFallaDeServidor(r.status)) void v.sospechar();
      return r;
    } catch (err) {
      if (vigilada && (err as { name?: string })?.name !== 'AbortError') void v.sospechar();
      throw err;
    }
  };
  window.addEventListener('offline', () => v.sinInternet());
  window.addEventListener('online', () => void v.sospechar());
}
