// La Academia Easycomex, del lado del navegador. El contenido viene del
// servidor (ver server/academia): así el módulo de pago y las respuestas
// de la evaluación no viajan a quien no los tiene.

export type Bloque =
  | { t: 'p'; texto: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tip'; texto: string }
  | { t: 'accion'; texto: string; href: string }
  | { t: 'captura'; src: string; pie: string; fuente: string; fecha: string };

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
  | { tipo: 'captura'; src: string; pie: string; fuente: string; fecha: string }
  | { tipo: 'cierre'; puntos: string[]; accion: { texto: string; href: string } | null }
) & { voz: string; audio: string };

/** Una escena del «video» interactivo de la lección. */
export type Escena = EscenaVoz | (Actividad & { voz?: string; audio?: string });

const TIPOS_VOZ = new Set(['portada', 'idea', 'lista', 'tip', 'captura', 'cierre']);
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

// ── Última academia que cargó bien ──
// Si un día el servidor no responde (sin señal, un reinicio, demasiadas
// peticiones), se muestra la última versión guardada en este teléfono en vez
// de una pantalla vacía. Se guarda por persona, para que otra cuenta en el
// mismo teléfono no vea un avance ajeno.
const CLAVE_GUARDADA = 'easycomex-academia-guardada';

/** Quién es la sesión (el `sub` del token), sin validar nada: sólo para separar lo guardado. */
export function personaDe(token: string | null): string {
  if (!token) return 'sin-cuenta';
  try {
    const parte = token.split('.')[1] ?? '';
    const json = JSON.parse(atob(parte.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: unknown };
    return typeof json.sub === 'string' && json.sub ? json.sub : 'con-cuenta';
  } catch {
    return 'con-cuenta';
  }
}

function guardarAcademia(token: string | null, datos: Academia) {
  try {
    localStorage.setItem(CLAVE_GUARDADA, JSON.stringify({ persona: personaDe(token), datos }));
  } catch {
    /* sin espacio o modo privado: no pasa nada */
  }
}

export function academiaGuardada(token: string | null): Academia | null {
  try {
    const j = JSON.parse(localStorage.getItem(CLAVE_GUARDADA) ?? 'null') as { persona?: string; datos?: Academia } | null;
    return j?.persona === personaDe(token) && Array.isArray(j.datos?.modulos) ? j.datos : null;
  } catch {
    return null;
  }
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Carga la academia. Si el servidor falla o no hay conexión, reintenta dos
 * veces; si sigue sin responder, devuelve la última versión guardada en el
 * teléfono con `guardada: true`. Sólo falla si nunca cargó en este teléfono.
 */
export async function cargarAcademia(token: string | null, f: typeof fetch = fetch, pausa = 900): Promise<Academia & { guardada?: boolean }> {
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await f('/api/academia', { headers: auth(token) });
      if (r.ok) {
        const datos = (await r.json()) as Academia;
        guardarAcademia(token, datos);
        return datos;
      }
      // Reintentar sirve con un servidor caído o reiniciando; con «demasiadas
      // peticiones» o un error del pedido, no.
      if (r.status < 500) break;
    } catch {
      /* sin conexión: se reintenta */
    }
    if (intento < 2) await esperar(pausa * (intento + 1) * (intento + 1));
  }
  const guardada = academiaGuardada(token);
  if (guardada) return { ...guardada, guardada: true };
  throw new Error('No se pudo cargar la academia. Revisa tu conexión y toca Reintentar.');
}

export type Resumen = { hechas: string[]; puntos: number; racha: number; hoy: boolean };

/** Error al guardar: `reintentable` si vale la pena guardarlo y volver a intentar (sin internet, servidor caído, sesión vencida). */
export class ErrorGuardado extends Error {
  constructor(message: string, readonly reintentable: boolean) {
    super(message);
  }
}

export async function marcarLeccion(token: string, modulo: string, leccion: string, hecha: boolean, puntos?: number): Promise<Resumen> {
  let r: Response;
  try {
    r = await fetch('/api/academia/leccion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth(token) },
      body: JSON.stringify({ modulo, leccion, hecha, ...(puntos !== undefined ? { puntos } : {}) }),
    });
  } catch {
    throw new ErrorGuardado('Sin conexión: tu avance quedó guardado en este dispositivo y se sube solo.', true);
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reintentable = r.status >= 500 || r.status === 401 || r.status === 429 || r.status === 408;
    throw new ErrorGuardado(j.message ?? (reintentable ? 'Tu avance quedó guardado en este dispositivo y se sube solo.' : 'No se pudo guardar tu avance.'), reintentable);
  }
  return { hechas: j.hechas, puntos: j.puntos ?? 0, racha: j.racha ?? 0, hoy: Boolean(j.hoy) };
}

// ── Avance pendiente de subir ──
// Lo que se marcó sin cuenta o sin conexión queda en este dispositivo y se
// sube solo al entrar a la cuenta o al volver la conexión. Así nunca se
// pierde una lección terminada.
const CLAVE_PENDIENTES = 'easycomex-academia-pendientes';
export interface Pendiente {
  modulo: string;
  leccion: string;
  hecha: boolean;
  puntos?: number;
  fecha: number;
}
export function leerPendientes(): Pendiente[] {
  try {
    const t = JSON.parse(localStorage.getItem(CLAVE_PENDIENTES) ?? '[]') as Pendiente[];
    return Array.isArray(t) ? t.filter((x) => x && typeof x.leccion === 'string' && typeof x.modulo === 'string') : [];
  } catch {
    return [];
  }
}
function escribirPendientes(t: Pendiente[]) {
  try {
    if (t.length) localStorage.setItem(CLAVE_PENDIENTES, JSON.stringify(t.slice(-300)));
    else localStorage.removeItem(CLAVE_PENDIENTES);
  } catch {
    // Sin almacenamiento (modo privado): se queda solo en pantalla.
  }
}
export function guardarPendiente(p: Omit<Pendiente, 'fecha'>): Pendiente[] {
  const t = leerPendientes();
  const antes = t.find((x) => x.leccion === p.leccion);
  const puntos = p.hecha ? Math.max(antes?.hecha ? (antes.puntos ?? 0) : 0, p.puntos ?? 0) : undefined;
  const nuevo: Pendiente = { ...p, ...(puntos ? { puntos } : { puntos: undefined }), fecha: Date.now() };
  const resto = t.filter((x) => x.leccion !== p.leccion);
  const todo = [...resto, nuevo];
  escribirPendientes(todo);
  return todo;
}
/** Ya quedó en el servidor: se quita lo pendiente de esa lección. */
export function quitarPendiente(leccion: string): Pendiente[] {
  const t = leerPendientes().filter((x) => x.leccion !== leccion);
  escribirPendientes(t);
  return t;
}
/** Lecciones hechas según el servidor más lo pendiente de este dispositivo. */
export function unirHechas(servidor: string[], pendientes: Pendiente[]): Set<string> {
  const s = new Set(servidor);
  for (const p of pendientes) {
    if (p.hecha) s.add(p.leccion);
    else s.delete(p.leccion);
  }
  return s;
}
let subiendo: Promise<Resumen | null> | null = null;
/** Sube lo pendiente, en orden. Devuelve el último resumen del servidor (o null si no subió nada). */
export function subirPendientes(token: string): Promise<Resumen | null> {
  if (subiendo) return subiendo;
  subiendo = (async () => {
    let ultimo: Resumen | null = null;
    for (const p of leerPendientes().sort((a, b) => a.fecha - b.fecha)) {
      try {
        ultimo = await marcarLeccion(token, p.modulo, p.leccion, p.hecha, p.puntos);
      } catch (e) {
        // Si se puede reintentar, se deja para la próxima; si no (lección que
        // ya no existe o módulo sin pagar), se descarta para no trabarse.
        if (e instanceof ErrorGuardado && e.reintentable) break;
      }
      escribirPendientes(leerPendientes().filter((x) => !(x.leccion === p.leccion && x.fecha === p.fecha)));
    }
    return ultimo;
  })().finally(() => {
    subiendo = null;
  });
  return subiendo;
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
