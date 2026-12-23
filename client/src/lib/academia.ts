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
  | { tipo: 'tarjetas'; consigna: string; tarjetas: { frente: string; reverso: string }[] }
  | { tipo: 'simulador'; consigna: string; pasos: PasoSim[] };

// El simulador de TikTok (mismo formato que en el servidor).
export type TipoElemento = 'texto' | 'boton' | 'icono' | 'nav' | 'mas' | 'campo' | 'fila' | 'interruptor' | 'check' | 'tarjeta' | 'grabar' | 'panel' | 'grafica' | 'rotulo';
export interface ElementoSim {
  id: string;
  tipo: TipoElemento;
  texto: string;
  x: number;
  y: number;
  w: number;
  h: number;
  emoji?: string;
  activo?: boolean;
  valores?: number[];
}
export interface Maqueta {
  pantallas: PantallaSim[];
  toques: (string | null)[];
  notas?: (string | null)[];
}

export interface PantallaSim {
  fondo: 'video' | 'blanco' | 'negro';
  emoji?: string;
  titulo?: string;
  tema?: 'tiktok' | 'amazon' | 'easycomex';
  elementos: ElementoSim[];
}
export interface PasoSim {
  instruccion: string;
  pantalla: PantallaSim;
  objetivo: string;
  bien: string;
  escribir?: string;
  voz?: string;
  audio?: string;
}

export type EscenaVoz = (
  | { tipo: 'portada'; titulo: string; subtitulo: string }
  | { tipo: 'idea'; texto: string; maqueta?: Maqueta }
  | { tipo: 'lista'; titulo: string | null; items: string[]; maquetas?: (Maqueta | null)[] }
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
  progreso: { hechas: string[]; intentosHoy: Record<string, number>; puntos: number; racha: number; hoy?: boolean } | null;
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
): Promise<{ hechas: string[]; puntos: number; racha: number; hoy: boolean }> {
  const r = await fetch('/api/academia/leccion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ modulo, leccion, hecha, ...(puntos !== undefined ? { puntos } : {}) }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? 'No se pudo guardar tu avance. Intenta de nuevo.');
  return { hechas: j.hechas, puntos: j.puntos ?? 0, racha: j.racha ?? 0, hoy: Boolean(j.hoy) };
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

/** Cuándo empieza cada palabra de la narración (si el audio se generó con tiempos). */
const tiempos = new Map<string, Promise<number[] | null>>();
export function obtenerTiempos(token: string | null, clave: string): Promise<number[] | null> {
  let p = tiempos.get(clave);
  if (!p) {
    p = fetch(`/api/academia/voz/${clave}/tiempos`, { headers: auth(token) })
      .then(async (r) => (r.ok ? ((await r.json()) as number[]) : null))
      .catch(() => null);
    tiempos.set(clave, p);
  }
  return p;
}

export async function enviarRepaso(token: string, aciertos: number, total: number): Promise<{ hechas: string[]; puntos: number; racha: number; hoy: boolean }> {
  const r = await fetch('/api/academia/repaso', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ aciertos, total }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('No se pudo guardar tu repaso.');
  return { hechas: j.hechas, puntos: j.puntos ?? 0, racha: j.racha ?? 0, hoy: Boolean(j.hoy) };
}

// ── Logros ──

export interface Logro {
  id: string;
  emoji: string;
  titulo: string;
  detalle: string;
  logrado: boolean;
}

export function logrosDe(d: Academia): Logro[] {
  const hechas = new Set(d.progreso?.hechas ?? []);
  const puntos = d.progreso?.puntos ?? 0;
  const racha = d.progreso?.racha ?? 0;
  const modulos = d.modulos.filter((m) => m.lecciones.length && m.lecciones.every((l) => hechas.has(l.id))).length;
  const certificados = Object.keys(d.certificados ?? {}).length;
  return [
    { id: 'primera', emoji: '🎬', titulo: 'Primera lección', detalle: 'Terminaste tu primera lección', logrado: hechas.size >= 1 },
    { id: 'cinco', emoji: '📚', titulo: 'Cinco lecciones', detalle: 'Terminaste 5 lecciones', logrado: hechas.size >= 5 },
    { id: 'racha3', emoji: '🔥', titulo: 'En racha', detalle: '3 días seguidos aprendiendo', logrado: racha >= 3 },
    { id: 'racha7', emoji: '⚡', titulo: 'Imparable', detalle: '7 días seguidos aprendiendo', logrado: racha >= 7 },
    { id: 'p100', emoji: '⭐', titulo: '100 puntos', detalle: 'Sumaste 100 puntos', logrado: puntos >= 100 },
    { id: 'p500', emoji: '🌟', titulo: '500 puntos', detalle: 'Sumaste 500 puntos', logrado: puntos >= 500 },
    { id: 'modulo', emoji: '🏅', titulo: 'Módulo completo', detalle: 'Terminaste todas las lecciones de un módulo', logrado: modulos >= 1 },
    { id: 'cert', emoji: '🎓', titulo: 'Certificado', detalle: 'Aprobaste una evaluación', logrado: certificados >= 1 },
    { id: 'global', emoji: '🌎', titulo: 'Exportador global', detalle: 'Certificado en todos los módulos', logrado: certificados >= Math.max(1, d.modulos.length) },
  ];
}
