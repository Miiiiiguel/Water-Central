// El lado del navegador del video con IA (server/videoIA): llamadas a la
// API y lo que se recuerda en este navegador (avatares propios y videos).
// Lo guardado son fichas firmadas por el servidor: sin la sesión del
// cliente no sirven para nada.

export interface AvatarListo {
  id: string;
  nombre: string;
  emoji: string;
  descripcion: string;
}

export interface Escenario {
  id: string;
  es: string;
  en: string;
  emoji: string;
}

export interface Opciones {
  disponible: boolean;
  /** Apagado a propósito: al cliente se le dice que no hay créditos. */
  sinCreditos?: boolean;
  avatares: AvatarListo[];
  tokensAvatar: number;
  escenarios?: Escenario[];
  analisisEstilo?: boolean;
  voz?: boolean;
  tokensVoz?: number;
  /** Cuenta del equipo: puede recuperar avatares perdidos. */
  equipo?: boolean;
}

/** Una voz clonada de la persona, guardada en este navegador. */
export interface VozPropia {
  ficha: string;
  nombre: string;
  creado: string;
  /** La creó otra cuenta del equipo. */
  compartido?: boolean;
}

/** El fondo del video. */
export type FondoVideo =
  | { tipo: 'auto' }
  | { tipo: 'escenario'; id: string }
  | { tipo: 'foto'; url: string }
  | { tipo: 'replicar'; ficha: string };

export interface EstiloAnalizado {
  ficha: string;
  resumen: string;
  detalle: { escenario: string; iluminacion: string; encuadre: string; camara: string; colores: string; ambiente: string };
}

export interface AvatarPropio {
  ficha: string;
  nombre: string;
  estado: string;
  miniatura: string | null;
  creado: string;
  /** Lo creó otra cuenta del equipo. */
  compartido?: boolean;
}

export interface VideoIA {
  ficha: string;
  fecha: string;
  producto: string;
  gancho: string;
  estado: 'en_proceso' | 'listo' | 'fallo';
  etapa?: 'retrato' | 'video' | 'labios';
  url?: string | null;
  vence?: string | null;
  motivo?: string | null;
  tokens?: number;
  /** El audio con la voz propia (WAV), si el video se hizo con ella. */
  audio?: string | null;
}

export interface GuionParaVideo {
  gancho: string;
  formato: string;
  escenas: Array<{ segundos: string; visual: string; voz: string; texto_pantalla: string }>;
  llamado_a_la_accion: string;
  duracion_segundos: number;
}

export type Respuesta<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

async function pedir<T>(url: string, token: string | null, init: RequestInit = {}): Promise<Respuesta<T>> {
  try {
    const res = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    const data = (await res.json().catch(() => ({}))) as T & { message?: string; tokens?: number };
    if (!res.ok) return { ok: false, status: res.status, message: data.message ?? 'Algo salió mal. Inténtalo de nuevo.' };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: 'No hubo conexión. Revisa tu internet e inténtalo de nuevo.' };
  }
}

const json = (cuerpo: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });

export const opciones = (token: string | null) => pedir<Opciones>('/api/video-ia/opciones', token);

/** Achica la foto antes de subirla (las del celular pesan varios MB). */
export async function prepararFoto(archivo: File, lado = 1600): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(archivo);
    const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    if (escala === 1 && archivo.size < 4_000_000 && /jpe?g|png|webp/.test(archivo.type)) return archivo;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * escala);
    c.height = Math.round(bmp.height * escala);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? archivo), 'image/jpeg', 0.9));
  } catch {
    return archivo;
  }
}

export async function subirFoto(token: string | null, archivo: File): Promise<Respuesta<{ url: string }>> {
  const blob = await prepararFoto(archivo);
  const tipo = blob.type && /image\/(jpeg|png|webp)/.test(blob.type) ? blob.type : 'image/jpeg';
  return pedir<{ url: string }>('/api/video-ia/subir', token, { method: 'POST', headers: { 'Content-Type': tipo }, body: blob });
}

/** Analiza la captura de un video para replicar su estilo (fondo, luz, encuadre). Cuesta una consulta. */
export async function analizarEstilo(token: string | null, archivo: File): Promise<Respuesta<EstiloAnalizado>> {
  const blob = await prepararFoto(archivo);
  const tipo = blob.type && /image\/(jpeg|png|webp)/.test(blob.type) ? blob.type : 'image/jpeg';
  return pedir<EstiloAnalizado>('/api/video-ia/estilo', token, { method: 'POST', headers: { 'Content-Type': tipo }, body: blob });
}

/** Clona la voz de la persona con una muestra de audio (grabada o subida). */
export async function crearVoz(token: string | null, nombre: string, audio: Blob): Promise<Respuesta<{ ficha: string; nombre: string; tokens: number }>> {
  const tipo = (audio.type || 'audio/webm').split(';')[0];
  const q = new URLSearchParams({ nombre, consentimiento: '1' });
  return pedir<{ ficha: string; nombre: string; tokens: number }>(`/api/video-ia/voz?${q}`, token, { method: 'POST', headers: { 'Content-Type': tipo }, body: audio });
}

export const crearAvatar = (token: string | null, nombre: string, fotos: string[]) =>
  pedir<{ ficha: string; nombre: string; estado: string; tokens: number }>('/api/video-ia/avatar', token, json({ nombre, fotos }));

/** Une los avatares y voces de este dispositivo con los guardados en la cuenta. */
export const sincronizarMios = (token: string | null, avatares: AvatarPropio[], voces: VozPropia[], quitar: string[] = []) =>
  pedir<{ avatares: Array<Partial<AvatarPropio> & { ficha: string; nombre: string }>; voces: VozPropia[] }>(
    '/api/video-ia/mios',
    token,
    json({ avatares: avatares.filter((a) => !a.compartido), voces: voces.filter((v) => !v.compartido), quitar }),
  );

/** Equipo: los avatares entrenados que no están en ninguna lista (perdidos de un celular). */
export const avataresPerdidos = (token: string | null) =>
  pedir<{ avatares: Array<{ ref: string; nombre: string; estado: string; miniatura: string | null; creado: string | null }> }>('/api/video-ia/recuperar', token);

export const recuperarAvatar = (token: string | null, ref: string) => pedir<{ ok: boolean }>('/api/video-ia/recuperar', token, json({ ref }));

export const estadoAvatar = (token: string | null, ficha: string) =>
  pedir<{ estado: string; miniatura: string | null; motivo: string | null }>(`/api/video-ia/avatar?ficha=${encodeURIComponent(ficha)}`, token);

export interface PedidoVideo {
  guion: GuionParaVideo;
  producto: string;
  idioma: 'es' | 'en';
  avatar: { tipo: 'listo'; id: string } | { tipo: 'propio'; ficha: string };
  fotoProducto: string | null;
  fondo: FondoVideo;
  /** Ficha de la voz propia, o null para la voz que pone la IA. */
  voz: string | null;
  duracion: number;
  resolucion: '720p' | '1080p';
  /** Acento de la voz que pone el modelo (cuando no es la voz propia). */
  acento?: 'colombia' | 'mexico' | 'neutro' | 'eeuu';
}

export const cotizar = (token: string | null, p: PedidoVideo) => pedir<{ tokens: number; duracion: number; usd?: number }>('/api/video-ia/cotizar', token, json(p));

export const generar = (token: string | null, p: PedidoVideo, tokens: number) =>
  pedir<{ ficha: string; etapa: 'retrato' | 'video'; tokens: number }>('/api/video-ia/generar', token, json({ ...p, tokens }));

export const trabajo = (token: string | null, ficha: string) =>
  pedir<{ estado: 'en_proceso' | 'listo' | 'fallo'; etapa?: 'retrato' | 'video' | 'labios'; ficha?: string; url?: string; vence?: string | null; motivo?: string; retrato?: string; audio?: string | null }>(
    `/api/video-ia/trabajo?ficha=${encodeURIComponent(ficha)}`,
    token,
  );

/** Descarga el video como archivo (el enlace directo sólo lo abriría). */
export async function descargarVideo(token: string | null, ficha: string, nombre = 'video-easycomex.mp4'): Promise<boolean> {
  try {
    const res = await fetch(`/api/video-ia/descargar?ficha=${encodeURIComponent(ficha)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) return false;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch {
    return false;
  }
}

// ---- Lo guardado en este navegador ----------------------------------------

function leer<T>(clave: string): T[] {
  try {
    const x = JSON.parse(localStorage.getItem(clave) ?? '[]') as T[];
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}
function escribir<T>(clave: string, lista: T[]) {
  try {
    localStorage.setItem(clave, JSON.stringify(lista.slice(0, 40)));
  } catch {
    /* sin almacenamiento */
  }
}

export const misAvatares = () => leer<AvatarPropio>('videoia.avatares');
export const guardarAvatares = (l: AvatarPropio[]) => escribir('videoia.avatares', l);
export const misVoces = () => leer<VozPropia>('videoia.voces');
export const guardarVoces = (l: VozPropia[]) => escribir('videoia.voces', l);
export const misVideos = () => leer<VideoIA>('videoia.videos');
export const guardarVideos = (l: VideoIA[]) => escribir('videoia.videos', l);

/** Descarga un objeto como archivo .json. */
export function descargarJSON(datos: unknown, nombre: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
