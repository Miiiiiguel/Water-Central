// La Academia Easycomex, del lado del navegador. El contenido viene del
// servidor (ver server/academia): así el módulo de pago y las respuestas
// de la evaluación no viajan a quien no los tiene.

export type Bloque =
  | { t: 'p'; texto: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tip'; texto: string }
  | { t: 'accion'; texto: string; href: string };

/** Un producto real de Amazon EE. UU. (retos con datos de verdad). */
export interface ProductoMini {
  titulo: string;
  marca: string | null;
  imagen: string | null;
  precio: number;
  calificacion: number | null;
  resenas: number | null;
  ventasMes: number;
}

export type Actividad =
  | { tipo: 'pregunta'; pregunta: string; opciones: string[]; correcta: number; explicacion: string }
  | { tipo: 'ordenar'; consigna: string; items: string[]; explicacion: string }
  | { tipo: 'vf'; consigna: string; tarjetas: { texto: string; verdadero: boolean; porque: string }[] }
  | {
      tipo: 'margen';
      consigna: string;
      precio: number;
      costo: number;
      comisionPlataforma: number;
      comisionCreador: number;
      envio: number;
      etiquetaEnvio?: string;
      pauta: number;
      meta: number;
      producto?: ProductoMini;
    }
  | { tipo: 'duelo'; consigna: string; rondas: { a: ProductoMini; b: ProductoMini; explicacion: string }[] }
  | {
      tipo: 'mercado';
      consigna: string;
      categorias: { id: string; nombre: string; top: ProductoMini[]; marcas: number; liderPct: number; lider: string }[];
    }
  | { tipo: 'acos'; consigna: string; precio: number; margenAntes: number; cpc: number; conversion: number }
  | { tipo: 'reposicion'; consigna: string; ventasSemana: number; semanasReposicion: number; stock: number; pedido: number }
  | { tipo: 'tarjetas'; consigna: string; tarjetas: { frente: string; reverso: string }[] };

export type EscenaVoz = (
  | { tipo: 'portada'; titulo: string; subtitulo: string }
  | { tipo: 'idea'; texto: string }
  | { tipo: 'lista'; titulo: string | null; items: string[] }
  | { tipo: 'tip'; texto: string }
  | { tipo: 'cierre'; puntos: string[]; accion: { texto: string; href: string } | null }
) & { voz: string; audio: string };

/** Una escena del «video» interactivo de la lección. */
export type Escena = EscenaVoz | (Actividad & { voz?: string; audio?: string });

const TIPOS_VOZ = new Set(['portada', 'idea', 'lista', 'tip', 'cierre']);
export const esActividad = (e: Escena): e is Actividad & { voz?: string; audio?: string } => !TIPOS_VOZ.has(e.tipo);

// Dónde quedó cada video, en este dispositivo: para «seguir viendo».
const CLAVE_VIDEO = 'easycomex-academia-videos';
type AvanceVideos = Record<string, { escena: number; total: number; fecha: number }>;
function leerAvances(): AvanceVideos {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_VIDEO) ?? '{}') as AvanceVideos;
  } catch {
    return {};
  }
}
export function avanceVideo(leccion: string): { escena: number; total: number } | null {
  return leerAvances()[leccion] ?? null;
}
export function guardarAvanceVideo(leccion: string, escena: number, total: number) {
  try {
    const t = leerAvances();
    if (escena <= 0 || escena >= total - 1) delete t[leccion];
    else t[leccion] = { escena, total, fecha: Date.now() };
    localStorage.setItem(CLAVE_VIDEO, JSON.stringify(t));
  } catch {
    // Sin almacenamiento (modo privado): no pasa nada.
  }
}
/** La lección que se vio más recientemente sin terminar. */
export function ultimoVideo(): string | null {
  const t = leerAvances();
  return Object.entries(t).sort((a, b) => b[1].fecha - a[1].fecha)[0]?.[0] ?? null;
}

export interface Leccion {
  id: string;
  titulo: string;
  minutos: number;
  /** Falta cuando el módulo está bloqueado. */
  bloques?: Bloque[];
  /** El «video» interactivo; falta cuando el módulo está bloqueado. */
  escenas?: Escena[];
}

export interface Modulo {
  id: string;
  titulo: string;
  descripcion: string;
  gratis: boolean;
  certifica: boolean;
  /** El nombre del programa que sale en el certificado. */
  certificado: string;
  bloqueado: boolean;
  lecciones: Leccion[];
  /** Preguntas de la evaluación (sin respuestas); null si está bloqueado. */
  examen: { id: string; texto: string; opciones: string[] }[] | null;
  /** Lo que sigue al aprobar (la certificación oficial de TikTok, que entrega TikTok). */
  siguiente?: { titulo: string; texto: string; puntos: string[]; boton: string; href: string };
}

export interface Certificado {
  codigo: string;
  modulo?: string;
  nombre: string;
  curso: string;
  fecha: string;
  aciertos: number;
  total: number;
}

export interface Academia {
  modulos: Modulo[];
  desbloqueada: boolean;
  progreso: { hechas: string[]; intentosHoy: Record<string, number>; puntos: number; racha: number } | null;
  aprobarCon: number;
  maxIntentosDia: number;
  /** El certificado de cada módulo aprobado, por id de módulo. */
  certificados: Record<string, Certificado>;
}

export interface ResultadoExamen {
  aciertos: number;
  total: number;
  aprobado: boolean;
  falladas: string[];
  certificado: Certificado | null;
}

const auth = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

export async function cargarAcademia(token: string | null): Promise<Academia> {
  const r = await fetch('/api/academia', { headers: auth(token) });
  if (!r.ok) throw new Error('No se pudo cargar la academia.');
  return r.json();
}

export async function marcarLeccion(
  token: string,
  modulo: string,
  leccion: string,
  hecha: boolean,
  puntos?: number
): Promise<{ hechas: string[]; puntos: number; racha: number }> {
  const r = await fetch('/api/academia/leccion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ modulo, leccion, hecha, ...(puntos !== undefined ? { puntos } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? 'No se pudo guardar tu avance. Intenta de nuevo.');
  return { hechas: j.hechas, puntos: j.puntos ?? 0, racha: j.racha ?? 0 };
}

// La voz en off: el audio se pide con la sesión (el del módulo de pago
// exige tenerlo desbloqueado) y se guarda en memoria mientras dure la visita.
const voces = new Map<string, Promise<string | null>>();
export function obtenerVoz(token: string | null, clave: string): Promise<string | null> {
  let p = voces.get(clave);
  if (!p) {
    p = fetch(`/api/academia/voz/${clave}`, { headers: auth(token) })
      .then(async (r) => (r.ok ? URL.createObjectURL(await r.blob()) : null))
      .catch(() => null);
    voces.set(clave, p);
    // Si falló, que se pueda reintentar en la próxima escena.
    void p.then((u) => {
      if (!u) voces.delete(clave);
    });
  }
  return p;
}

export async function enviarExamen(token: string, modulo: string, respuestas: Record<string, number>, nombre: string): Promise<ResultadoExamen> {
  const r = await fetch('/api/academia/examen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ modulo, respuestas, nombre }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? 'No se pudo enviar la evaluación. Intenta de nuevo.');
  return j;
}

export async function verificarCertificado(codigo: string): Promise<Certificado | null> {
  const r = await fetch(`/api/academia/certificado/${encodeURIComponent(codigo)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('No se pudo verificar el certificado.');
  return r.json();
}

export const urlCertificado = (codigo: string) => `${window.location.origin}/academia/certificado/${codigo}`;

/** Botón «Agregar a LinkedIn»: abre el formulario de licencias y certificaciones ya lleno. */
export function linkedinUrl(c: Certificado): string {
  const f = new Date(c.fecha);
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: c.curso,
    organizationName: 'Easycomex',
    issueYear: String(f.getFullYear()),
    issueMonth: String(f.getMonth() + 1),
    certUrl: urlCertificado(c.codigo),
    certId: c.codigo,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}
