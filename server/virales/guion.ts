import Anthropic from '@anthropic-ai/sdk';
import type { VideoViral } from './videos';

// El guion: a partir de un video que funcionó en el área del cliente,
// Claude escribe uno nuevo para SU producto. No copia el video: toma lo
// que lo hizo funcionar (el gancho, el ritmo, el formato) y lo aplica.

export interface Escena {
  segundos: string;
  visual: string;
  voz: string;
  texto_pantalla: string;
}

export interface Guion {
  por_que_funciono: string;
  formato: string;
  gancho: string;
  ganchos_alternativos: string[];
  escenas: Escena[];
  llamado_a_la_accion: string;
  duracion_segundos: number;
  hashtags: string[];
  consejos_de_grabacion: string[];
}

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['por_que_funciono', 'formato', 'gancho', 'ganchos_alternativos', 'escenas', 'llamado_a_la_accion', 'duracion_segundos', 'hashtags', 'consejos_de_grabacion'],
  properties: {
    por_que_funciono: { type: 'string', description: 'Por qué ese video probablemente funcionó (gancho, formato, emoción, prueba social), en 2 o 3 frases' },
    formato: { type: 'string', description: 'El formato del video nuevo: reseña, antes y después, tutorial, "POV", unboxing, problema-solución…' },
    gancho: { type: 'string', description: 'La frase o acción de los primeros 3 segundos' },
    ganchos_alternativos: { type: 'array', items: { type: 'string' }, description: 'Dos ganchos más para probar' },
    escenas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['segundos', 'visual', 'voz', 'texto_pantalla'],
        properties: {
          segundos: { type: 'string', description: 'Rango de tiempo, p. ej. "0-3"' },
          visual: { type: 'string', description: 'Qué se ve: plano, acción, producto' },
          voz: { type: 'string', description: 'Lo que se dice' },
          texto_pantalla: { type: 'string', description: 'El texto sobre el video (vacío si no lleva)' },
        },
      },
    },
    llamado_a_la_accion: { type: 'string' },
    duracion_segundos: { type: 'integer', description: 'Entre 10 y 30' },
    hashtags: { type: 'array', items: { type: 'string' } },
    consejos_de_grabacion: { type: 'array', items: { type: 'string' }, description: 'Dos o tres consejos prácticos para grabarlo con el celular' },
  },
} as const;

const INSTRUCCIONES = `Eres guionista de videos cortos para TikTok Shop y Reels, para marcas latinoamericanas que venden en Estados Unidos y en su país.
Te dan un video que funcionó en el área del cliente (título, creador, vistas, ventas) y el producto del cliente.
Escribe un guion NUEVO para el producto del cliente que use lo que hizo funcionar ese video: el tipo de gancho, el ritmo, el formato. No copies frases del video ni inventes datos del producto que el cliente no dio.
El guion se puede grabar con el celular o convertir en un video con IA de un avatar, así que tiene que servir para las dos cosas.
Reglas:
- El gancho tiene que funcionar en los primeros 3 segundos y sin sonido (que se entienda por la imagen o el texto en pantalla).
- De 10 a 30 segundos en total (30 es el máximo del video con IA), de 3 a 6 escenas. Los rangos de "segundos" van seguidos, sin huecos, y el último termina en duracion_segundos.
- Habla UNA sola persona, a cámara, con el producto, en un mismo lugar. Nada de otros personajes, voces fuera de cuadro, transformaciones mágicas ni efectos especiales.
- "voz" es SOLO lo que la persona dice en voz alta, palabra por palabra: sin acotaciones, sin paréntesis, sin "(voz en off)", sin nombres de personajes, sin comillas. Frases cortas que se digan natural; unas 2 a 3 palabras por segundo de la escena.
- Nunca dejes corchetes ni marcadores como [precio] o [beneficio] en "voz", "texto_pantalla", "gancho" ni "llamado_a_la_accion": si te falta un dato, di la frase sin él (p. ej. "está en oferta por tiempo limitado" en vez de un precio) y anota el dato que convendría agregar en consejos_de_grabacion.
- Un solo llamado a la acción, claro (p. ej. "toca el carrito naranja").
- Nada de promesas de salud o resultados que no se puedan sostener.
- Escribe en el idioma que se te indique, con el tono del mercado (español latino neutro si es en español), con buena ortografía y tildes.`;

let cliente: Anthropic | null = null;
const anthropic = () => (cliente ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));
const MODELO = () => process.env.GUIONES_MODELO?.trim() || 'claude-opus-5-5';

export function hayGuiones(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

async function pedir(modelo: string, conEsfuerzo: boolean, contenido: string): Promise<Anthropic.Message> {
  return anthropic().messages.create({
    model: modelo,
    max_tokens: 6000,
    output_config: {
      ...(conEsfuerzo ? { effort: 'medium' as const } : {}),
      format: { type: 'json_schema', schema: ESQUEMA as unknown as Record<string, unknown> },
    },
    system: INSTRUCCIONES,
    messages: [{ role: 'user', content: contenido }],
  });
}

export const TONOS = { natural: 'cercano y natural, como hablándole a un amigo', divertido: 'divertido, con humor y ritmo rápido', profesional: 'profesional y confiable, de experto', emocional: 'emocional, que cuente una historia' } as const;
export type Tono = keyof typeof TONOS;

export async function escribirGuion(opts: { video: Pick<VideoViral, 'titulo' | 'creador' | 'vistas' | 'ventas' | 'factor' | 'producto' | 'duracion'>; producto: string; area: string; idioma: 'es' | 'en'; tono?: Tono }): Promise<Guion> {
  const v = opts.video;
  const contenido = [
    `Idioma del guion: ${opts.idioma === 'en' ? 'inglés (para EE. UU.)' : 'español'}`,
    `Área: ${opts.area}`,
    `Producto del cliente: ${opts.producto}`,
    `Tono: ${TONOS[opts.tono ?? 'natural']}`,
    '',
    'Video que funcionó:',
    `- Título/descripción: ${v.titulo || '(sin título)'}`,
    v.creador ? `- Creador: @${v.creador}` : '',
    v.vistas !== null ? `- Vistas en 30 días: ${v.vistas}` : '',
    v.factor !== null ? `- ${v.factor} veces las vistas de un video típico de esta búsqueda` : '',
    v.ventas !== null ? `- Unidades vendidas: ${v.ventas}` : '',
    v.producto ? `- Producto que vendía: ${v.producto}` : '',
    v.duracion !== null ? `- Duración: ${v.duracion} s` : '',
  ]
    .filter(Boolean)
    .join('\n');
  let r: Anthropic.Message;
  try {
    r = await pedir(MODELO(), true, contenido);
    if (r.stop_reason === 'refusal') throw new Error('refusal');
  } catch (err) {
    // Si la cuenta no tiene ese modelo o lo rechazó, se usa el del chat de la app.
    const otro = process.env.ANTHROPIC_MODEL?.trim();
    const reintentable = err instanceof Anthropic.NotFoundError || err instanceof Anthropic.BadRequestError || (err as Error).message === 'refusal';
    if (!otro || otro === MODELO() || !reintentable) throw err;
    r = await pedir(otro, false, contenido);
  }
  if (r.stop_reason === 'refusal') throw new Error('No se pudo escribir el guion para ese producto');
  if (r.stop_reason === 'max_tokens') throw new Error('El guion salió cortado');
  const t = r.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '';
  return pulirGuion(JSON.parse(t) as Guion);
}

/** Lo que se dice en voz alta, sin acotaciones ni marcadores: tal cual lo leería el avatar. */
export function soloLoDicho(t: string): string {
  return t
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/^\s*[A-Za-zÁÉÍÓÚÑáéíóúñ ]{1,20}:\s+/, (m) => (/^\s*(voz|narrador|presentador|persona|creador|creadora)\b/i.test(m) ? '' : m))
    .replace(/[“”"]/g, '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lo que el modelo a veces se salta, arreglado acá: acotaciones o
 * corchetes en lo que se dice, una duración mayor a la del video con IA,
 * o un total que no cuadra con la última escena. Pura, para probarla.
 */
export function pulirGuion(g: Guion): Guion {
  const escenas = (g.escenas ?? []).map((e) => ({ ...e, voz: soloLoDicho(e.voz ?? ''), texto_pantalla: (e.texto_pantalla ?? '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() })).filter((e) => e.voz || e.visual);
  const fin = Math.max(0, ...escenas.map((e) => Number(String(e.segundos).split('-').pop()) || 0));
  const duracion = Math.min(30, Math.max(10, Math.round(fin || g.duracion_segundos || 15)));
  return {
    ...g,
    gancho: soloLoDicho(g.gancho ?? ''),
    ganchos_alternativos: (g.ganchos_alternativos ?? []).map(soloLoDicho).filter(Boolean),
    escenas,
    llamado_a_la_accion: soloLoDicho(g.llamado_a_la_accion ?? ''),
    duracion_segundos: duracion,
  };
}
