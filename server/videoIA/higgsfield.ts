// Cliente de la API de Higgsfield (https://api.higgsfield.ai): generación
// asíncrona de imágenes y videos, personajes propios entrenados con fotos
// (Soul ID) y subida de archivos. Las llaves viven sólo en el servidor:
//
//   HIGGSFIELD_API_KEY: la llave tal como la copia la consola nueva
//     (open.higgsfield.ai → API keys → "Copy API key"). Si trae "id:secreto"
//     se manda así; si es una sola cadena, también.
//   o el par viejo HIGGSFIELD_KEY_ID / HIGGSFIELD_KEY_SECRET.
//
// Todo pedido de generación devuelve un request_id; se consulta su estado
// hasta que termina (completed, failed, nsfw o canceled). Lo que falla o
// se modera no se cobra.

const BASE = () => process.env.HIGGSFIELD_API_URL?.trim().replace(/\/$/, '') || 'https://api.higgsfield.ai';

/** La credencial para "Authorization: Key …", o null si no hay. */
export function credencial(env: NodeJS.ProcessEnv = process.env): string | null {
  // Interruptor para apagar los videos con IA sin borrar la llave.
  if (enPausa(env)) return null;
  const una = env.HIGGSFIELD_API_KEY?.trim().replace(/^Key\s+/i, '');
  if (una) return una;
  const id = env.HIGGSFIELD_KEY_ID?.trim();
  const secreto = env.HIGGSFIELD_KEY_SECRET?.trim();
  return id && secreto ? `${id}:${secreto}` : null;
}

/** VIDEO_IA_PAUSADO=1 en Render apaga los videos y avatares con IA (la llave queda guardada). */
export const enPausa = (env: NodeJS.ProcessEnv = process.env) => /^(1|true|si|sí)$/i.test(env.VIDEO_IA_PAUSADO?.trim() ?? '');

export function hfConfigurado(): boolean {
  return credencial() !== null;
}

export class ErrorHiggsfield extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Fetch = typeof fetch;

async function hf<T>(ruta: string, init: RequestInit & { json?: unknown } = {}, f: Fetch = fetch): Promise<T> {
  const llave = credencial();
  if (!llave) throw new ErrorHiggsfield('Higgsfield no está configurado (HIGGSFIELD_API_KEY)');
  const headers: Record<string, string> = {
    Authorization: `Key ${llave}`,
    Accept: 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  let body = init.body;
  if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.json);
  }
  const res = await f(ruta.startsWith('http') ? ruta : `${BASE()}${ruta}`, { ...init, headers, body, signal: AbortSignal.timeout(30_000) });
  const texto = await res.text();
  let datos: unknown = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* no JSON */
  }
  if (!res.ok) {
    const d = datos as { detail?: unknown; message?: string; code?: string } | null;
    const detalle = typeof d?.detail === 'string' ? d.detail : d?.message ?? d?.code ?? texto.slice(0, 200);
    throw new ErrorHiggsfield(`Higgsfield ${ruta.replace(BASE(), '')} respondió ${res.status}: ${detalle}`, res.status);
  }
  return datos as T;
}

export interface Envio {
  request_id: string;
  status: string;
}

/** Manda a generar. `endpoint` es el id del modelo, p. ej. "bytedance/seedance-2.5/reference-to-video". */
export function enviar(endpoint: string, entrada: Record<string, unknown>, idempotencia?: string, f?: Fetch): Promise<Envio> {
  return hf<Envio>(`/${endpoint}`, { method: 'POST', json: entrada, headers: idempotencia ? { 'Idempotency-Key': idempotencia } : undefined }, f);
}

export interface Estado {
  status: 'queued' | 'in_progress' | 'completed' | 'failed' | 'nsfw' | 'canceled' | string;
  video?: { url: string } | null;
  images?: Array<{ url: string }> | null;
  error?: string | null;
  expires_at?: string | null;
}

export function estado(requestId: string, f?: Fetch): Promise<Estado> {
  if (!/^[\w-]{8,80}$/.test(requestId)) throw new ErrorHiggsfield('request_id inválido');
  return hf<Estado>(`/requests/${requestId}/status`, { method: 'GET' }, f);
}

/** Busca el precio en dólares en la respuesta del estimado, venga como venga. Pura, para probarla. */
export function leerUsd(r: unknown): number | null {
  const n = (v: unknown) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN);
  if (typeof r === 'number' || typeof r === 'string') return Number.isFinite(n(r)) && n(r) >= 0 ? n(r) : null;
  if (!r || typeof r !== 'object') return null;
  const o = r as Record<string, unknown>;
  for (const k of ['usd', 'cost_usd', 'price_usd', 'usd_cost', 'cost', 'price', 'amount', 'total']) {
    const v = n(o[k]);
    if (Number.isFinite(v) && v >= 0) return v;
  }
  for (const k of ['estimate', 'data', 'result', 'pricing']) {
    const v = leerUsd(o[k]);
    if (v !== null) return v;
  }
  return null;
}

/**
 * Algunos modelos (Seedance) no dan un precio sino la tarifa en texto:
 * "Without video input: 480p: $0.1177; 720p: $0.2647; 1080p: $0.6518."
 * dólares por segundo. Se toma la de la resolución pedida, sin video de
 * entrada (sólo mandamos imágenes), por la duración. Pura, para probarla.
 */
export function usdDeDescripcion(texto: string, resolucion: string, segundos: number): number | null {
  const linea = texto.split(/\n/).find((l) => /without video input/i.test(l)) ?? texto;
  const m = linea.match(new RegExp(`${resolucion.replace(/[^0-9a-z]/gi, '')}\\s*:\\s*\\$\\s*([0-9]+(?:\\.[0-9]+)?)`, 'i'));
  const porSegundo = m ? Number(m[1]) : NaN;
  return Number.isFinite(porSegundo) && porSegundo > 0 && segundos > 0 ? porSegundo * segundos : null;
}

/** Lo que costaría en dólares, para la cuenta autenticada. */
export async function estimar(endpoint: string, entrada: Record<string, unknown>, f?: Fetch): Promise<number> {
  const r = await hf<unknown>(`/estimate/${endpoint}`, { method: 'POST', json: entrada }, f);
  let usd = leerUsd(r);
  const desc = (r as { pricing_description?: unknown } | null)?.pricing_description;
  if (usd === null && typeof desc === 'string') {
    usd = usdDeDescripcion(desc, String(entrada.resolution ?? '720p'), Number(entrada.duration ?? 5));
  }
  if (usd === null) throw new ErrorHiggsfield(`Higgsfield no devolvió un estimado válido: ${JSON.stringify(r).slice(0, 300)}`);
  return usd;
}

export const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Sube una imagen al almacenamiento de Higgsfield y devuelve su URL pública (temporal). */
export async function subirImagen(datos: Buffer, contentType: string, f: Fetch = fetch): Promise<string> {
  if (!(TIPOS_IMAGEN as readonly string[]).includes(contentType)) throw new ErrorHiggsfield('Tipo de imagen no admitido');
  return subirArchivo(datos, contentType, f);
}

/** Sube el audio de la voz (WAV, el único formato de audio que acepta). */
export function subirAudio(wav: Buffer, f: Fetch = fetch): Promise<string> {
  return subirArchivo(wav, 'audio/wav', f);
}

async function subirArchivo(datos: Buffer, contentType: string, f: Fetch = fetch): Promise<string> {
  const u = await hf<{ public_url: string; upload_url: string; upload_headers?: Record<string, string> }>(
    '/files/generate-upload-url',
    { method: 'POST', json: { content_type: contentType } },
    f,
  );
  // Al almacenamiento NO se le mandan las llaves de Higgsfield: sólo sus propios encabezados.
  const res = await f(u.upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, ...(u.upload_headers ?? {}) },
    body: new Uint8Array(datos),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new ErrorHiggsfield(`La subida de la imagen falló (${res.status})`, res.status);
  return u.public_url;
}

export interface Referencia {
  id: string;
  name: string;
  status: 'not_ready' | 'queued' | 'in_progress' | 'completed' | 'failed' | string;
  thumbnail_url?: string | null;
  fail_reason?: string | null;
}

/** Entrena un personaje propio (Soul ID) con fotos de la persona. */
export function crearReferencia(nombre: string, fotos: string[], f?: Fetch): Promise<Referencia> {
  return hf<Referencia>(
    '/v1/custom-references',
    { method: 'POST', json: { name: nombre.slice(0, 100), model_version: 'v2', input_images: fotos.map((u) => ({ type: 'image_url', image_url: u })) } },
    f,
  );
}

/**
 * El estado del entrenamiento en tres: listo, falló o sigue. La API no
 * publica la lista de estados del personaje propio: se aceptan los nombres
 * usuales de "terminado" (y una miniatura ya hecha cuenta como listo).
 */
export function estadoReferencia(r: Partial<Referencia> & Record<string, unknown>): 'completed' | 'failed' | 'en_curso' {
  const st = String(r.status ?? r.state ?? '').toLowerCase();
  if (/^(failed|failure|error|errored|nsfw|canceled|cancelled|rejected)$/.test(st)) return 'failed';
  if (/^(completed|complete|ready|succeeded|success|done|finished|trained|active)$/.test(st)) return 'completed';
  if (r.thumbnail_url && !/^(queued|in_progress|not_ready|pending|processing|training)$/.test(st)) return 'completed';
  return 'en_curso';
}

/** Los personajes propios entrenados en la cuenta del proveedor (para recuperar los que se perdieron del celular). */
export async function listarReferencias(f?: Fetch): Promise<Array<Referencia & { created_at?: string }>> {
  const r = await hf<unknown>('/v1/custom-references?page=1&page_size=100', { method: 'GET' }, f);
  const o = (r ?? {}) as Record<string, unknown>;
  const lista = Array.isArray(r) ? r : [o.items, o.data, o.references, o.results, o.custom_references].find(Array.isArray) ?? [];
  return (lista as Array<Record<string, unknown>>)
    .filter((x) => x && typeof x.id === 'string')
    .map((x) => ({ ...(x as unknown as Referencia), name: typeof x.name === 'string' ? x.name : 'Avatar' }));
}

export function leerReferencia(id: string, f?: Fetch): Promise<Referencia> {
  if (!/^[\w-]{8,80}$/.test(id)) throw new ErrorHiggsfield('id de personaje inválido');
  return hf<Referencia>(`/v1/custom-references/${id}`, { method: 'GET' }, f);
}
