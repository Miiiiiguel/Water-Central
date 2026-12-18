import { soloLoDicho } from '../virales/guion';
// Cómo se arma el video con IA a partir del guion.
//
// - Avatar listo: una persona descrita en texto (no hace falta foto).
// - Avatar propio: personaje entrenado con fotos del cliente (Soul ID);
//   primero se genera su retrato con SOUL V2 y ese retrato entra como
//   referencia del video.
// - El video: Seedance 2.5 "reference to video" en vertical 9:16, con
//   audio generado (la persona dice las frases del guion) y la foto del
//   producto como referencia.

export const MODELO_VIDEO = 'bytedance/seedance-2.5/reference-to-video';
export const MODELO_RETRATO = 'higgsfield-ai/soul/v2/standard';

export interface AvatarListo {
  id: string;
  nombre: string;
  emoji: string;
  descripcion: string;
  /** Cómo se le describe al modelo (en inglés, que es como mejor responde). */
  prompt: string;
}

export const AVATARES: AvatarListo[] = [
  { id: 'sofia', nombre: 'Sofía', emoji: '👩🏽', descripcion: 'Latina, 28 años, cercana y alegre, en su cocina', prompt: 'a friendly Latina woman in her late twenties, warm smile, wavy brown hair, casual top, bright home kitchen' },
  { id: 'camila', nombre: 'Camila', emoji: '👱🏻‍♀️', descripcion: 'Creadora de belleza, 25 años, en su tocador', prompt: 'a young female beauty creator in her mid twenties, natural makeup, ring-light glow, cozy vanity with soft daylight' },
  { id: 'mateo', nombre: 'Mateo', emoji: '👨🏽', descripcion: 'Latino, 32 años, práctico y directo, en su sala', prompt: 'a Latino man in his early thirties, short dark hair, trimmed beard, plain t-shirt, modern living room' },
  { id: 'lucia', nombre: 'Lucía', emoji: '👩🏼‍🦱', descripcion: 'Mamá de 38 años, confiable, en casa', prompt: 'a relatable mom in her late thirties, curly hair, cardigan, family home with natural light' },
  { id: 'andres', nombre: 'Andrés', emoji: '🧔🏻', descripcion: 'Experto de 45 años, tono profesional, en su estudio', prompt: 'a trustworthy expert man in his mid forties, glasses, button-down shirt, tidy home office with shelves' },
  { id: 'valentina', nombre: 'Valentina', emoji: '🏃🏽‍♀️', descripcion: 'Deportista de 27 años, energía alta, en el gimnasio', prompt: 'an energetic athletic woman in her late twenties, ponytail, activewear, bright gym' },
  { id: 'daniel', nombre: 'Daniel', emoji: '👨🏻‍💻', descripcion: 'Joven de 24 años, tech y relajado', prompt: 'a laid-back young man in his mid twenties, hoodie, minimalist desk setup with warm lamp light' },
  { id: 'rosa', nombre: 'Doña Rosa', emoji: '👵🏽', descripcion: 'Abuela de 65 años, cálida y tradicional', prompt: 'a warm Latina grandmother in her sixties, gray hair in a bun, apron, traditional family kitchen' },
];

/** Escenarios para elegir el fondo del video (todos los videos de una marca pueden ir en el mismo). */
export const ESCENARIOS: Array<{ id: string; es: string; en: string; emoji: string; prompt: string }> = [
  { id: 'cocina', es: 'Cocina', en: 'Kitchen', emoji: '🍳', prompt: 'a bright modern home kitchen, clean counter, warm natural window light' },
  { id: 'bano', es: 'Baño', en: 'Bathroom', emoji: '🛁', prompt: 'a clean bright bathroom with a mirror and sink, soft diffused daylight' },
  { id: 'tocador', es: 'Tocador', en: 'Vanity', emoji: '💄', prompt: 'a cozy vanity table with a mirror and ring-light glow, soft warm tones' },
  { id: 'sala', es: 'Sala', en: 'Living room', emoji: '🛋️', prompt: 'a cozy modern living room with a sofa and plants, natural daylight' },
  { id: 'habitacion', es: 'Habitación', en: 'Bedroom', emoji: '🛏️', prompt: 'a tidy bedroom with soft bedding, warm lamp and window light' },
  { id: 'gimnasio', es: 'Gimnasio', en: 'Gym', emoji: '🏋️', prompt: 'a bright modern gym with equipment in the background, energetic light' },
  { id: 'oficina', es: 'Oficina', en: 'Office', emoji: '💼', prompt: 'a tidy home office with a desk and shelves, soft daylight' },
  { id: 'tienda', es: 'Tienda', en: 'Store', emoji: '🏪', prompt: 'a small boutique store with shelves of products behind, bright even light' },
  { id: 'exterior', es: 'Exterior', en: 'Outdoors', emoji: '🌳', prompt: 'outdoors on a sunny street or park, golden-hour natural light' },
  { id: 'estudio', es: 'Estudio liso', en: 'Plain studio', emoji: '🎬', prompt: 'a clean studio with a plain seamless backdrop, soft professional lighting' },
];

/** El fondo del video ya resuelto: texto para el modelo y, si hay, la foto del lugar. */
export interface FondoResuelto {
  /** Descripción en inglés del escenario o del estilo a replicar. */
  texto: string | null;
  /** Foto del lugar del cliente (referencia de imagen para el video). */
  lugar: string | null;
  /** true si es el estilo copiado de un video: luz, encuadre y cámara además del fondo. */
  estilo: boolean;
}

export interface EscenaGuion {
  segundos: string;
  visual: string;
  voz: string;
  texto_pantalla: string;
}

export interface GuionVideo {
  gancho: string;
  formato: string;
  escenas: EscenaGuion[];
  llamado_a_la_accion: string;
  duracion_segundos: number;
}

const limpia = (s: string, max = 400) => s.replace(/\s+/g, ' ').replace(/"/g, "'").trim().slice(0, max);

/** Acentos de la voz que genera el modelo. Sin decirlo, tiende a hablar como en España. */
export const ACENTOS = {
  colombia: "Latin American Spanish with a natural Colombian accent (like a creator from Bogotá or Medellín). It must NOT sound like Spain: no Castilian 'th' sound for z/c (use seseo), no 'vosotros', no Spain slang",
  mexico: "Latin American Spanish with a natural Mexican accent (like a creator from Mexico City). It must NOT sound like Spain: no Castilian 'th' sound for z/c, no 'vosotros', no Spain slang",
  neutro: "neutral Latin American Spanish, the kind used in Latin American TV ads. It must NOT sound like Spain: no Castilian 'th' sound for z/c, no 'vosotros'",
  eeuu: 'natural American English, like a creator from the United States',
} as const;
export type Acento = keyof typeof ACENTOS;

/** El prompt del video, escena por escena, con las frases que dice la persona. */
export function promptVideo(opts: {
  guion: GuionVideo;
  presentador: string;
  conRetrato: boolean;
  conProducto: boolean;
  producto: string;
  idioma: 'es' | 'en';
  fondo?: FondoResuelto | null;
  /** Hay audio de referencia con la voz propia de la persona. */
  conVoz?: boolean;
  /** Acento de la voz que genera el modelo (sin voz propia). */
  acento?: Acento;
}): string {
  const { guion: g } = opts;
  const quien = opts.conRetrato ? 'the person shown in reference image 1' : opts.presentador;
  const indiceProducto = opts.conRetrato ? 2 : 1;
  const prod = opts.conProducto ? `the product shown in reference image ${indiceProducto} (${limpia(opts.producto, 160)})` : limpia(opts.producto, 200);
  const indiceLugar = (opts.conRetrato ? 1 : 0) + (opts.conProducto ? 1 : 0) + 1;
  const f = opts.fondo;
  const lineaFondo = f?.lugar
    ? `Location: film it in the place shown in reference image ${indiceLugar}; keep that same space, furniture, colors and light as the background.${f.texto ? ` ${limpia(f.texto, 300)}` : ''}`
    : f?.texto
      ? f.estilo
        ? `Visual style to match (setting, lighting, framing, camera and colors): ${limpia(f.texto, 600)}.`
        : `Setting: ${limpia(f.texto, 300)}. Keep the same background in every scene.`
      : null;
  const lengua = opts.idioma === 'en' ? ACENTOS.eeuu : ACENTOS[opts.acento && opts.acento !== 'eeuu' ? opts.acento : 'colombia'];
  const escenas = g.escenas
    .slice(0, 8)
    .map((e, i) => `Scene ${i + 1} (${limpia(e.segundos, 12)} s): ${limpia(e.visual, 240)}. ${soloLoDicho(e.voz) ? `The presenter says: "${limpia(soloLoDicho(e.voz), 260)}"` : 'No speech in this scene.'}`)
    .join('\n');
  return [
    `Vertical 9:16 UGC-style TikTok Shop ad, shot handheld on a modern smartphone: authentic like a real creator, but with good production — sharp focus on the face and the product, the face well lit with soft natural light, steady framing, clean audio.`,
    `Continuity: the same person, outfit, hair and location in every scene unless a scene says otherwise. Every shot shows the presenter or the product; no empty or dark shots.`,
    `Presenter: ${quien}, talking directly to the camera with natural lip sync.`,
    `Product: ${prod}. Keep the product's shape, colors and label faithful to the reference, with the label facing the camera and readable when it is shown. Do not invent other branded objects or write the product name on other props.`,
    ...(lineaFondo ? [lineaFondo] : []),
    `Format: ${limpia(g.formato, 120)}. Opening hook in the first 3 seconds.`,
    escenas,
    `Final line said by the presenter: "${limpia(soloLoDicho(g.llamado_a_la_accion), 200)}"`,
    `Only the presenter speaks; no other voices or characters.`,
    opts.conVoz
      ? `The presenter's voice is the provided reference audio (their own voice): they say exactly those words, in that order, with precise lip sync. Do not add other speech. No background music over the voice, no captions or subtitles.`
      : `All speech in ${lengua}. Clear, natural, conversational delivery, like a real person recommending something to a friend; no background music over the voice, no captions or subtitles.`,
  ].join('\n').slice(0, 3800);
}

/** El retrato que abre el video: si hay escenario o estilo elegido, ya va en ese lugar y con esa luz. */
export function promptRetrato(descripcion: string, fondo?: FondoResuelto | null): string {
  const lugar = fondo?.texto && !fondo.lugar ? limpia(fondo.texto, 400) : 'natural daylight, casual setting';
  return `Smartphone selfie-style portrait of the person, looking at the camera, waist up, 9:16. ${limpia(descripcion, 300)}. Background and light (this overrides any other setting): ${lugar}.`;
}

/** Duración del video: la del guion, entre 5 y 30 s (el máximo del modelo). */
export const duracionDe = (pedida: number | undefined, guion: GuionVideo) =>
  Math.round(Math.min(30, Math.max(5, pedida ?? guion.duracion_segundos ?? 15)));

export function entradaVideo(opts: { prompt: string; imagenes: string[]; duracion: number; resolucion: '480p' | '720p' | '1080p'; audios?: string[] }) {
  return {
    prompt: opts.prompt,
    duration: opts.duracion,
    aspect_ratio: '9:16',
    resolution: opts.resolucion,
    generate_audio: true,
    ...(opts.imagenes.length ? { image_urls: opts.imagenes } : {}),
    ...(opts.audios?.length ? { audio_urls: opts.audios } : {}),
  };
}

/** Con voz propia, el video dura lo que dura el audio (más un respiro), entre 4 y 30 s. */
export const duracionConVoz = (segundos: number) => Math.min(30, Math.max(4, Math.ceil(segundos + 0.5)));

/** Clonar una voz: precio fijo en tokens. */
export const tokensVoz = (env: NodeJS.ProcessEnv = process.env) => (Number(env.VOZ_IA_TOKENS) > 0 ? Math.round(Number(env.VOZ_IA_TOKENS)) : 3);

/** El retrato que hace de referencia del video: con el personaje propio (Soul ID) o, sin él, el avatar listo descrito en texto. */
export function entradaRetrato(prompt: string, referencia?: string | null) {
  return { prompt, aspect_ratio: '9:16', resolution: '1080p', ...(referencia ? { custom_reference_id: referencia, custom_reference_strength: 0.9 } : {}), batch_size: 1 };
}

/**
 * Seedance 2.5 "reference to video" exige al menos una imagen de
 * referencia. Para cotizar antes de que exista el retrato se usa una
 * imagen pública cualquiera (el precio no depende de la imagen).
 */
export const IMAGEN_DE_MUESTRA = () => `${(process.env.PUBLIC_APP_URL || 'https://easycomex.onrender.com').replace(/\/$/, '')}/icons/icon-512.png`;

/** Dólares → tokens del cliente, con el margen de la app. */
export function aTokens(usd: number, env: NodeJS.ProcessEnv = process.env): number {
  const porToken = Number(env.VIDEO_IA_USD_POR_TOKEN) > 0 ? Number(env.VIDEO_IA_USD_POR_TOKEN) : 0.25;
  const margen = Number(env.VIDEO_IA_MARGEN) > 0 ? Number(env.VIDEO_IA_MARGEN) : 1.5;
  return Math.max(1, Math.ceil((usd * margen) / porToken));
}

/** Entrenar un avatar propio: precio fijo en tokens (la API no da estimado). */
export const tokensAvatar = (env: NodeJS.ProcessEnv = process.env) => (Number(env.AVATAR_IA_TOKENS) > 0 ? Math.round(Number(env.AVATAR_IA_TOKENS)) : 8);
