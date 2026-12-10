import Anthropic from '@anthropic-ai/sdk';

// "Replicar el video": el cliente sube una captura de pantalla del video
// viral y Claude describe su estilo visual (tipo de fondo, iluminación,
// encuadre, cámara, colores, ambiente). Esa descripción —no la imagen—
// es lo que llega al modelo de video, así que el resultado se parece en
// estilo sin copiar las imágenes del otro creador ni su cara.

export interface Estilo {
  escenario: string;
  iluminacion: string;
  encuadre: string;
  camara: string;
  colores: string;
  ambiente: string;
  /** Resumen en español para mostrarle al cliente. */
  resumen: string;
  /** La descripción para el modelo de video, en inglés. */
  prompt: string;
}

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['es_video_vertical', 'escenario', 'iluminacion', 'encuadre', 'camara', 'colores', 'ambiente', 'resumen', 'prompt'],
  properties: {
    es_video_vertical: { type: 'boolean', description: 'true si la imagen parece un fotograma o captura de un video (de redes o similar)' },
    escenario: { type: 'string', description: 'Qué tipo de lugar es: baño, cocina, tocador, estudio con fondo liso, exterior... y lo que se ve detrás (en español)' },
    iluminacion: { type: 'string', description: 'Tipo de luz: natural de ventana, aro de luz, cálida, fría, contraluz, dura o suave (en español)' },
    encuadre: { type: 'string', description: 'Plano y posición: primer plano, medio, cuerpo entero, selfie, el producto en mano, centrado o no (en español)' },
    camara: { type: 'string', description: 'Cámara: en mano, fija en trípode, selfie con el brazo, ángulo (en español)' },
    colores: { type: 'string', description: 'Paleta y tono de color dominantes (en español)' },
    ambiente: { type: 'string', description: 'Objetos y estilo del espacio, sin marcas ni textos (en español)' },
    resumen: { type: 'string', description: 'Una o dos frases en español para el cliente: cómo se va a ver su video' },
    prompt: { type: 'string', description: 'La descripción del estilo visual en inglés para un modelo de video: escenario, luz, encuadre, cámara, colores y ambiente; máximo 600 caracteres' },
  },
} as const;

const INSTRUCCIONES = `Analizas una captura de pantalla de un video corto (TikTok, Reels) para que una marca grabe SU PROPIO video con el mismo estilo visual.
Describe sólo lo que se puede recrear en otro lugar con otra persona: tipo de escenario y fondo, iluminación, encuadre, cámara, paleta de colores y ambiente.
Nunca describas quién es la persona (cara, rasgos, nombre, usuario), ni marcas, logotipos, textos en pantalla o productos de terceros: el video nuevo es de otra persona con otro producto.
Si la imagen no es una captura de un video o no se distingue nada útil, igual da una descripción neutra y marca es_video_vertical en false.`;

let cliente: Anthropic | null = null;
const anthropic = () => (cliente ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));
const MODELO = () => process.env.GUIONES_MODELO?.trim() || 'claude-opus-5-5';

export const hayAnalisis = () => Boolean(process.env.ANTHROPIC_API_KEY);

type TipoImagen = 'image/jpeg' | 'image/png' | 'image/webp';

async function pedir(modelo: string, conEsfuerzo: boolean, imagen: Buffer, tipo: TipoImagen) {
  return anthropic().messages.create({
    model: modelo,
    max_tokens: 4000,
    output_config: {
      ...(conEsfuerzo ? { effort: 'low' as const } : {}),
      format: { type: 'json_schema', schema: ESQUEMA as unknown as Record<string, unknown> },
    },
    system: INSTRUCCIONES,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: tipo, data: imagen.toString('base64') } },
          { type: 'text', text: 'Describe el estilo visual de este video para recrearlo.' },
        ],
      },
    ],
  });
}

/** Limpia el texto que va al modelo de video: una línea, sin comillas, con tope. */
export const limpiarPrompt = (s: string) => s.replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, 600);

export async function analizarEstilo(imagen: Buffer, tipo: TipoImagen): Promise<Estilo> {
  let r: Anthropic.Message;
  try {
    r = await pedir(MODELO(), true, imagen, tipo);
    if (r.stop_reason === 'refusal') throw new Error('refusal');
  } catch (err) {
    const otro = process.env.ANTHROPIC_MODEL?.trim();
    const reintentable = err instanceof Anthropic.NotFoundError || err instanceof Anthropic.BadRequestError || (err as Error).message === 'refusal';
    if (!otro || otro === MODELO() || !reintentable) throw err;
    r = await pedir(otro, false, imagen, tipo);
  }
  if (r.stop_reason === 'refusal') throw new Error('No se pudo analizar esa imagen');
  const t = r.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '';
  const e = JSON.parse(t) as Estilo & { es_video_vertical: boolean };
  return {
    escenario: e.escenario,
    iluminacion: e.iluminacion,
    encuadre: e.encuadre,
    camara: e.camara,
    colores: e.colores,
    ambiente: e.ambiente,
    resumen: e.resumen,
    prompt: limpiarPrompt(e.prompt),
  };
}
