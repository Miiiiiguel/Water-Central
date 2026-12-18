// "Mi voz": el avatar habla con la voz de la persona.
//
// 1. Clonar: la persona sube o graba 1 a 2 minutos hablando y ElevenLabs
//    crea su voz (Instant Voice Cloning) en segundos. Queda guardada como
//    una ficha firmada en el navegador, igual que el avatar propio.
// 2. Hablar: al generar el video, el guion se lee con esa voz. Higgsfield
//    sólo acepta audio WAV, así que se pide PCM crudo y se le pone la
//    cabecera WAV acá.
//
// La llave vive sólo en el servidor: ELEVENLABS_API_KEY.

import { soloLoDicho } from '../virales/guion';

const BASE = 'https://api.elevenlabs.io';
const MODELO = () => process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';
const HZ = 24_000;

export const TIPOS_AUDIO = ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/webm', 'audio/ogg'] as const;

export const hayVoz = () => Boolean(process.env.ELEVENLABS_API_KEY?.trim());

export class ErrorVoz extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Fetch = typeof fetch;

async function detalle(res: Response): Promise<string> {
  const t = await res.text().catch(() => '');
  try {
    const j = JSON.parse(t) as { detail?: { message?: string; status?: string } | string };
    if (typeof j.detail === 'string') return j.detail;
    return j.detail?.message || j.detail?.status || t.slice(0, 200);
  } catch {
    return t.slice(0, 200);
  }
}

const extension = (tipo: string) =>
  ({ 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'webm', 'audio/ogg': 'ogg' })[tipo] ?? 'mp3';

/**
 * ¿La llave de ElevenLabs funciona? Pregunta por la lista de voces (no gasta
 * créditos). Sirve para que el registro diga al arrancar si "Mi voz" y los
 * labios van a andar, en vez de enterarse con el primer video de un cliente.
 */
export async function revisarVoz(f: Fetch = fetch): Promise<{ conectado: boolean; detalle: string }> {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) return { conectado: false, detalle: 'sin llave (ELEVENLABS_API_KEY)' };
  try {
    const res = await f(`${BASE}/v2/voices?page_size=1`, { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(15_000) });
    if (res.ok) return { conectado: true, detalle: 'la llave responde' };
    const motivo = await detalle(res);
    if (res.status === 401) {
      return /permission/i.test(motivo)
        ? { conectado: false, detalle: `a la llave le falta un permiso (${motivo.slice(0, 160)})` }
        : { conectado: false, detalle: 'la llave fue rechazada (401)' };
    }
    return { conectado: false, detalle: `ElevenLabs respondió ${res.status}: ${motivo.slice(0, 160)}` };
  } catch (err) {
    return { conectado: false, detalle: (err as Error).message.slice(0, 160) };
  }
}

/** Crea la voz clonada a partir de una muestra. Devuelve el id de la voz. */
export async function clonarVoz(nombre: string, muestra: Buffer, tipo: string, f: Fetch = fetch): Promise<string> {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) throw new ErrorVoz('La voz no está configurada (ELEVENLABS_API_KEY)');
  const form = new FormData();
  form.append('name', nombre.slice(0, 80));
  form.append('description', 'Voz clonada desde Easycomex para videos con IA');
  form.append('remove_background_noise', 'true');
  form.append('files', new Blob([new Uint8Array(muestra)], { type: tipo }), `muestra.${extension(tipo)}`);
  const res = await f(`${BASE}/v1/voices/add`, { method: 'POST', headers: { 'xi-api-key': key }, body: form, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new ErrorVoz(`ElevenLabs /v1/voices/add respondió ${res.status}: ${await detalle(res)}`, res.status);
  const j = (await res.json()) as { voice_id?: string };
  if (!j.voice_id) throw new ErrorVoz('ElevenLabs no devolvió el id de la voz');
  return j.voice_id;
}

/** PCM de 16 bits, mono, a WAV (le pone la cabecera RIFF). Pura, para probarla. */
export function pcmAWav(pcm: Buffer, hz = HZ): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); // tamaño del bloque fmt
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(hz, 24);
  h.writeUInt32LE(hz * 2, 28); // bytes por segundo
  h.writeUInt16LE(2, 32); // bytes por muestra
  h.writeUInt16LE(16, 34); // bits
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Segundos que dura un PCM de 16 bits mono. */
export const segundosDe = (pcm: Buffer, hz = HZ) => pcm.length / (hz * 2);

/** Lee el texto con la voz y lo devuelve en WAV, con su duración. */
export async function hablar(vozId: string, texto: string, idioma: 'es' | 'en', f: Fetch = fetch): Promise<{ wav: Buffer; segundos: number }> {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) throw new ErrorVoz('La voz no está configurada (ELEVENLABS_API_KEY)');
  if (!/^[A-Za-z0-9]{8,64}$/.test(vozId)) throw new ErrorVoz('Voz inválida');
  const res = await f(`${BASE}/v1/text-to-speech/${vozId}?output_format=pcm_${HZ}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: texto.slice(0, 2500),
      model_id: MODELO(),
      language_code: idioma,
      voice_settings: { stability: 0.45, similarity_boost: 0.85, style: 0.25, use_speaker_boost: true },
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new ErrorVoz(`ElevenLabs /v1/text-to-speech respondió ${res.status}: ${await detalle(res)}`, res.status);
  const pcm = Buffer.from(await res.arrayBuffer());
  if (pcm.length < HZ) throw new ErrorVoz('El audio salió vacío');
  return { wav: pcmAWav(pcm), segundos: segundosDe(pcm) };
}

/** Lo que dice la persona en el video: las frases del guion y el cierre. */
export function textoDelGuion(g: { escenas: Array<{ voz: string }>; llamado_a_la_accion: string }): string {
  return [...g.escenas.map((e) => e.voz), g.llamado_a_la_accion]
    .map((t) => soloLoDicho(t))
    .filter(Boolean)
    .join(' ');
}
