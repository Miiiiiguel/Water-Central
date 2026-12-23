// Simulador de TikTok: un celular dibujado por Easycomex donde la persona
// toca, paso a paso, el botón correcto. La interfaz es nuestra (parecida
// a la app, no una copia ni capturas): los botones pueden cambiar de
// lugar o de nombre según la versión y el país.
//
// Las posiciones van en % de la pantalla del celular (x, y, ancho, alto).

export type TipoElemento =
  | 'texto'
  | 'boton'
  | 'icono'
  | 'nav'
  | 'mas'
  | 'campo'
  | 'fila'
  | 'interruptor'
  | 'check'
  | 'tarjeta'
  | 'grabar'
  | 'panel'
  | 'grafica'
  /** Texto grande encima del video (ganchos, subtítulos). */
  | 'rotulo';

export interface ElementoSim {
  id: string;
  tipo: TipoElemento;
  texto: string;
  x: number;
  y: number;
  w: number;
  h: number;
  emoji?: string;
  /** Botón destacado (rojo) o interruptor/casilla ya activos. */
  activo?: boolean;
  /** Para la gráfica: la altura de cada barra (0 a 100). */
  valores?: number[];
}

export interface PantallaSim {
  fondo: 'video' | 'blanco' | 'negro';
  /** Lo que «se ve» en el video de fondo. */
  emoji?: string;
  titulo?: string;
  /** Colores de la app que se dibuja (por defecto, TikTok). */
  tema?: 'tiktok' | 'amazon' | 'easycomex';
  elementos: ElementoSim[];
}

export interface PasoSim {
  instruccion: string;
  pantalla: PantallaSim;
  /** El id del elemento que hay que tocar. */
  objetivo: string;
  /** Lo que se dice al acertar. */
  bien: string;
  /** Si el objetivo es un campo: lo que se escribe solo al tocarlo. */
  escribir?: string;
  /** La narración del paso (la pone el servidor al armar la lección). */
  voz?: string;
  audio?: string;
}

export interface Simulador {
  tipo: 'simulador';
  consigna: string;
  pasos: PasoSim[];
}

export const e = (id: string, tipo: TipoElemento, texto: string, x: number, y: number, w: number, h: number, extra: Partial<ElementoSim> = {}): ElementoSim => ({
  id,
  tipo,
  texto,
  x,
  y,
  w,
  h,
  ...extra,
});

// ── Piezas que se repiten ──

export const barraInferior = (): ElementoSim[] => [
  e('nav-inicio', 'nav', 'Inicio', 0, 92, 20, 8, { emoji: '🏠' }),
  e('nav-amigos', 'nav', 'Amigos', 20, 92, 20, 8, { emoji: '👥' }),
  e('mas', 'mas', '+', 40, 92.5, 20, 7),
  e('nav-bandeja', 'nav', 'Bandeja', 60, 92, 20, 8, { emoji: '💬' }),
  e('perfil', 'nav', 'Perfil', 80, 92, 20, 8, { emoji: '👤' }),
];

export const columnaDerecha = (): ElementoSim[] => [
  e('me-gusta', 'icono', '12,4 mil', 82, 44, 16, 9, { emoji: '❤️' }),
  e('comentarios', 'icono', '318', 82, 54, 16, 9, { emoji: '💬' }),
  e('guardar', 'icono', '902', 82, 64, 16, 9, { emoji: '🔖' }),
  e('compartir', 'icono', 'Compartir', 82, 74, 16, 9, { emoji: '↪️' }),
];

export const inicio = (emoji = '🧴'): PantallaSim => ({
  fondo: 'video',
  emoji,
  elementos: [
    e('pestanas', 'texto', 'Siguiendo   Para ti', 18, 4, 64, 5),
    e('buscar', 'icono', '', 86, 3, 12, 6, { emoji: '🔍' }),
    ...columnaDerecha(),
    e('autor', 'texto', '@tumarca · Así quedó mi cocina ✨', 4, 80, 74, 8),
    ...barraInferior(),
  ],
});

export const camara = (): PantallaSim => ({
  fondo: 'negro',
  emoji: '🙂',
  elementos: [
    e('cerrar', 'icono', '', 3, 3, 12, 6, { emoji: '✕' }),
    e('sonidos', 'boton', '♪ Agregar sonido', 26, 3.5, 48, 6),
    e('voltear', 'icono', 'Voltear', 84, 12, 14, 8, { emoji: '🔄' }),
    e('velocidad', 'icono', 'Velocidad', 84, 21, 14, 8, { emoji: '⏩' }),
    e('filtros', 'icono', 'Filtros', 84, 30, 14, 8, { emoji: '🎨' }),
    e('temporizador', 'icono', 'Tiempo', 84, 39, 14, 8, { emoji: '⏱️' }),
    e('duraciones', 'texto', '10 min    60 s    15 s', 15, 70, 70, 5),
    e('efectos', 'icono', 'Efectos', 6, 78, 18, 10, { emoji: '✨' }),
    e('grabar', 'grabar', '', 39, 77, 22, 12),
    e('subir', 'icono', 'Subir', 76, 78, 18, 10, { emoji: '🖼️' }),
    e('modo-publicacion', 'texto', 'Publicación', 30, 92, 28, 6),
    e('modo-live', 'boton', 'LIVE', 62, 92, 20, 6),
  ],
});

export const edicion = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🧴',
  elementos: [
    e('atras', 'icono', '', 3, 3, 12, 6, { emoji: '‹' }),
    e('sonidos', 'boton', '♪ Agregar sonido', 26, 3.5, 48, 6),
    e('texto', 'icono', 'Texto', 84, 12, 14, 8, { emoji: 'Aa' }),
    e('stickers', 'icono', 'Stickers', 84, 21, 14, 8, { emoji: '😊' }),
    e('efectos', 'icono', 'Efectos', 84, 30, 14, 8, { emoji: '✨' }),
    e('subtitulos', 'icono', 'Subtítulos', 84, 39, 14, 8, { emoji: '💬' }),
    e('historias', 'boton', 'Tu historia', 4, 90, 44, 7),
    e('siguiente', 'boton', 'Siguiente', 52, 90, 44, 7, { activo: true }),
  ],
});

const publicar = (conProducto = false, divulgado = false): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Publicar',
  elementos: [
    e('descripcion', 'campo', 'Describe tu video… #hashtags @menciones', 4, 9, 66, 15),
    e('portada', 'tarjeta', 'Portada', 73, 9, 23, 15, { emoji: '🧴' }),
    e('agregar-producto', 'fila', conProducto ? 'Termo de acero 1 L ✓' : 'Agregar producto', 4, 28, 92, 7, { emoji: '🛍️' }),
    e('ubicacion', 'fila', 'Ubicación', 4, 36, 92, 7, { emoji: '📍' }),
    e('privacidad', 'fila', 'Todos pueden ver esta publicación', 4, 44, 92, 7, { emoji: '🌎' }),
    e('divulgacion', 'fila', divulgado ? 'Contenido de marca ✓' : 'Divulgación de contenido', 4, 52, 92, 7, { emoji: '📣' }),
    e('mas-opciones', 'fila', 'Más opciones', 4, 60, 92, 7, { emoji: '⋯' }),
    e('borradores', 'boton', 'Borradores', 4, 90, 44, 7),
    e('publicar', 'boton', 'Publicar', 52, 90, 44, 7, { activo: true }),
  ],
});

export const productos = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Agregar producto',
  elementos: [
    e('buscar-producto', 'campo', '🔍 Buscar productos', 4, 9, 92, 6),
    e('p1', 'tarjeta', 'Termo de acero 1 L\nUS$19,90 · gana 15 %', 4, 18, 66, 12, { emoji: '🥤' }),
    e('agregar-1', 'boton', 'Agregar', 72, 21, 24, 6, { activo: true }),
    e('p2', 'tarjeta', 'Crema de manos\nUS$12,50 · gana 20 %', 4, 32, 66, 12, { emoji: '🧴' }),
    e('agregar-2', 'boton', 'Agregar', 72, 35, 24, 6, { activo: true }),
    e('p3', 'tarjeta', 'Café de origen 340 g\nUS$16,00 · gana 12 %', 4, 46, 66, 12, { emoji: '☕' }),
    e('agregar-3', 'boton', 'Agregar', 72, 49, 24, 6, { activo: true }),
  ],
});

const divulgacion = (encendido: boolean, marca: boolean): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Divulgación de contenido',
  elementos: [
    e('explicacion', 'texto', 'Avisa si este video promociona una marca, un producto o un servicio a cambio de algo.', 4, 9, 92, 11),
    e('interruptor', 'interruptor', 'Divulgar contenido de la publicación', 4, 22, 92, 7, { activo: encendido }),
    e('tu-marca', 'check', 'Tu marca (te promocionas a ti mismo)', 4, 32, 92, 7),
    e('contenido-marca', 'check', 'Contenido de marca (te pagó o regaló una marca)', 4, 40, 92, 9, { activo: marca }),
    e('listo', 'boton', 'Listo', 4, 90, 92, 7, { activo: true }),
  ],
});

export const live = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🙂',
  elementos: [
    e('titulo-live', 'campo', 'Agrega un título para tu LIVE', 4, 8, 70, 7),
    e('voltear', 'icono', 'Voltear', 6, 66, 20, 9, { emoji: '🔄' }),
    e('mejorar', 'icono', 'Mejorar', 28, 66, 20, 9, { emoji: '✨' }),
    e('live-productos', 'icono', 'Productos', 52, 66, 20, 9, { emoji: '🛍️' }),
    e('ajustes', 'icono', 'Ajustes', 76, 66, 20, 9, { emoji: '⚙️' }),
    e('transmitir', 'boton', 'Transmitir en vivo', 8, 80, 84, 8, { activo: true }),
    e('modos', 'texto', 'Publicación    LIVE', 25, 92, 50, 6),
  ],
});

export const productosLive = (marcado: boolean): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Productos para el LIVE',
  elementos: [
    e('sel-1', 'check', 'Termo de acero 1 L · US$19,90', 4, 12, 92, 9, { activo: marcado }),
    e('sel-2', 'check', 'Crema de manos · US$12,50', 4, 23, 92, 9),
    e('sel-3', 'check', 'Café de origen 340 g · US$16,00', 4, 34, 92, 9),
    e('agregar-live', 'boton', marcado ? 'Agregar (1)' : 'Agregar', 4, 90, 92, 7, { activo: true }),
  ],
});

export const perfil = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('menu', 'icono', '', 86, 2, 12, 6, { emoji: '☰' }),
    e('avatar', 'tarjeta', '@tumarca', 32, 9, 36, 14, { emoji: '🙂' }),
    e('cifras', 'texto', '120 Siguiendo   8.540 Seguidores   96 mil Me gusta', 2, 25, 96, 6),
    e('editar-perfil', 'boton', 'Editar perfil', 8, 33, 40, 6),
    e('compartir-perfil', 'boton', 'Compartir perfil', 52, 33, 40, 6),
    e('videos', 'panel', '', 0, 44, 100, 48),
    ...barraInferior(),
  ],
});

const menu = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Menú',
  elementos: [
    e('centro', 'fila', 'Centro de creadores', 4, 10, 92, 7, { emoji: '⭐' }),
    e('negocios', 'fila', 'Herramientas para empresas', 4, 18, 92, 7, { emoji: '💼' }),
    e('billetera', 'fila', 'Saldo', 4, 26, 92, 7, { emoji: '💰' }),
    e('qr', 'fila', 'Mi código QR', 4, 34, 92, 7, { emoji: '🔳' }),
    e('ajustes', 'fila', 'Configuración y privacidad', 4, 42, 92, 7, { emoji: '⚙️' }),
  ],
});

const centro = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Centro de creadores',
  elementos: [
    e('analiticas', 'tarjeta', 'Analíticas', 4, 10, 44, 14, { emoji: '📊' }),
    e('afiliados', 'tarjeta', 'Afiliados', 52, 10, 44, 14, { emoji: '🛍️' }),
    e('centro-live', 'tarjeta', 'LIVE', 4, 27, 44, 14, { emoji: '🔴' }),
    e('promocionar', 'tarjeta', 'Promocionar', 52, 27, 44, 14, { emoji: '📣' }),
  ],
});

export const analiticas = (pestana: 'resumen' | 'contenido'): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Analíticas',
  elementos: [
    e('tab-resumen', 'boton', 'Resumen', 2, 9, 30, 6, { activo: pestana === 'resumen' }),
    e('tab-contenido', 'boton', 'Contenido', 34, 9, 32, 6, { activo: pestana === 'contenido' }),
    e('tab-seguidores', 'boton', 'Seguidores', 68, 9, 30, 6),
    ...(pestana === 'resumen'
      ? [
          e('m-vistas', 'tarjeta', 'Vistas\n48,2 mil', 4, 19, 44, 12),
          e('m-perfil', 'tarjeta', 'Visitas al perfil\n1.920', 52, 19, 44, 12),
          e('g-resumen', 'grafica', '', 4, 35, 92, 26),
        ]
      : [
          e('v1', 'tarjeta', 'Video del termo\n22 mil vistas · 31 ventas', 4, 19, 92, 11, { emoji: '🥤' }),
          e('v2', 'tarjeta', 'Unboxing de la crema\n9 mil vistas · 4 ventas', 4, 32, 92, 11, { emoji: '🧴' }),
          e('retencion', 'texto', 'Toca un video para ver en qué segundo se va la gente.', 4, 46, 92, 8),
        ]),
  ],
});

export const hojaComentarios = (): PantallaSim => ({
  fondo: 'video',
  emoji: '👗',
  elementos: [
    e('hoja', 'panel', '', 0, 40, 100, 60),
    e('titulo-hoja', 'texto', '318 comentarios', 30, 42, 40, 5),
    e('c1', 'tarjeta', 'ana.co\n¿La talla es grande o pequeña?', 4, 49, 74, 10, { emoji: '👩' }),
    e('responder-video', 'icono', 'Video', 80, 50, 16, 8, { emoji: '🎥' }),
    e('c2', 'tarjeta', 'juli_m\nMe llegó en 3 días 😍', 4, 61, 74, 10, { emoji: '🧑' }),
    e('responder-c2', 'icono', 'Video', 80, 62, 16, 8, { emoji: '🎥' }),
    e('escribir', 'campo', 'Agrega un comentario…', 4, 90, 92, 7),
  ],
});

export const camaraRespuesta = (): PantallaSim => {
  const p = camara();
  return {
    ...p,
    elementos: [
      ...p.elementos.filter((x) => x.id !== 'modo-live'),
      e('sticker', 'tarjeta', 'Respuesta a ana.co\n¿La talla es grande o pequeña?', 12, 30, 62, 12),
    ],
  };
};

const hojaCompartir = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🧴',
  elementos: [
    e('hoja', 'panel', '', 0, 55, 100, 45),
    e('titulo-hoja', 'texto', 'Compartir en', 30, 57, 40, 5),
    e('copiar', 'icono', 'Copiar enlace', 4, 64, 22, 10, { emoji: '🔗' }),
    e('mensaje', 'icono', 'Mensaje', 28, 64, 22, 10, { emoji: '✉️' }),
    e('descargar', 'icono', 'Guardar', 52, 64, 22, 10, { emoji: '⬇️' }),
    e('ajustes-anuncio', 'icono', 'Ajustes de anuncios', 76, 64, 22, 12, { emoji: '📣' }),
    e('cancelar', 'boton', 'Cancelar', 4, 90, 92, 7),
  ],
});

const ajustesAnuncio = (autorizado: boolean): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Ajustes de anuncios',
  elementos: [
    e('autorizacion', 'interruptor', 'Autorización de anuncios', 4, 10, 92, 7, { activo: autorizado }),
    e('explicacion', 'texto', 'Permite que una marca use este video como anuncio, desde tu cuenta y con tus «me gusta».', 4, 19, 92, 11),
    e('generar', 'boton', 'Generar código', 4, 33, 92, 7, { activo: true }),
    e('plazo', 'fila', 'Vigencia del código: 30 días', 4, 43, 92, 7, { emoji: '📅' }),
  ],
});

// ── Las prácticas ──

export const SIM_PUBLICAR_PRODUCTO: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: publica un video con tu producto enlazado.',
  pasos: [
    { instruccion: 'Empieza a crear un video nuevo.', pantalla: inicio(), objetivo: 'mas', bien: 'El «+» de abajo abre la cámara.' },
    { instruccion: 'Ya lo grabaste: súbelo desde tu galería.', pantalla: camara(), objetivo: 'subir', bien: 'Muchos creadores graban y editan aparte, y lo suben listo.' },
    { instruccion: 'Ya le pusiste subtítulos. Sigue.', pantalla: edicion(), objetivo: 'siguiente', bien: 'Siguiente te lleva a la pantalla de publicar.' },
    {
      instruccion: 'Escribe una descripción corta.',
      pantalla: publicar(),
      objetivo: 'descripcion',
      escribir: 'Mi termo para todo el día ☕ #termo #regalo',
      bien: 'Corta, con lo que es y dos o tres hashtags.',
    },
    { instruccion: 'Enlaza el producto que muestras en el video.', pantalla: publicar(), objetivo: 'agregar-producto', bien: 'Sin producto enlazado, el video no vende.' },
    { instruccion: 'Agrega el termo, que es el producto del video.', pantalla: productos(), objetivo: 'agregar-1', bien: 'Siempre el mismo producto que se ve en el video.' },
    { instruccion: 'Todo listo: publícalo.', pantalla: publicar(true), objetivo: 'publicar', bien: '¡Publicado! Ahora el video tiene la canasta para comprar.' },
  ],
};

export const SIM_CONTENIDO_MARCA: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: una marca te regaló el producto. Márcalo como contenido de marca antes de publicar.',
  pasos: [
    { instruccion: 'Busca dónde se avisa que el video es promocionado.', pantalla: publicar(true), objetivo: 'divulgacion', bien: 'Divulgación de contenido es donde se avisa.' },
    { instruccion: 'Activa la divulgación.', pantalla: divulgacion(false, false), objetivo: 'interruptor', bien: 'Activado.' },
    { instruccion: 'Te lo regaló una marca: elige la opción correcta.', pantalla: divulgacion(true, false), objetivo: 'contenido-marca', bien: 'Es contenido de marca: lo pagó o lo regaló otra marca.' },
    { instruccion: 'Guarda el cambio.', pantalla: divulgacion(true, true), objetivo: 'listo', bien: 'Listo.' },
    { instruccion: 'Ahora sí, publica.', pantalla: publicar(true, true), objetivo: 'publicar', bien: 'Publicado y transparente con tu comunidad.' },
  ],
};

export const SIM_LIVE: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: prepara un en vivo con productos y sal a transmitir.',
  pasos: [
    { instruccion: 'Abre la cámara.', pantalla: inicio('👗'), objetivo: 'mas', bien: 'Desde el «+» también se sale en vivo.' },
    { instruccion: 'Cambia al modo de transmisión en vivo.', pantalla: camara(), objetivo: 'modo-live', bien: 'Abajo eliges el modo: publicación o LIVE.' },
    { instruccion: 'Antes de salir, agrega los productos que vas a vender.', pantalla: live(), objetivo: 'live-productos', bien: 'Sin productos en la vitrina, nadie puede comprar.' },
    { instruccion: 'Marca el termo.', pantalla: productosLive(false), objetivo: 'sel-1', bien: 'Marcado.' },
    { instruccion: 'Agrégalo a la vitrina del LIVE.', pantalla: productosLive(true), objetivo: 'agregar-live', bien: 'Ya está en la vitrina.' },
    { instruccion: '¡A transmitir!', pantalla: live(), objetivo: 'transmitir', bien: 'Estás en vivo. Saluda a quien entra por su nombre.' },
  ],
};

export const SIM_ANALITICAS: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: encuentra cuál de tus videos vende más.',
  pasos: [
    { instruccion: 'Ve a tu perfil.', pantalla: inicio(), objetivo: 'perfil', bien: 'Tu perfil está abajo a la derecha.' },
    { instruccion: 'Abre el menú.', pantalla: perfil(), objetivo: 'menu', bien: 'Las tres rayas de arriba abren el menú.' },
    { instruccion: 'Entra a las herramientas para creadores.', pantalla: menu(), objetivo: 'centro', bien: 'Ahí están tus analíticas.' },
    { instruccion: 'Abre las analíticas.', pantalla: centro(), objetivo: 'analiticas', bien: 'Analíticas abiertas.' },
    { instruccion: 'Mira el rendimiento de cada video.', pantalla: analiticas('resumen'), objetivo: 'tab-contenido', bien: 'En Contenido ves cada video por separado.' },
    { instruccion: '¿Cuál vendió más? Tócalo para ver su retención.', pantalla: analiticas('contenido'), objetivo: 'v1', bien: 'El del termo: 31 ventas. Repite lo que hiciste en ese video.' },
  ],
};

export const SIM_RESPONDER: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: responde con un video la pregunta de una clienta.',
  pasos: [
    { instruccion: 'Abre los comentarios del video.', pantalla: inicio('👗'), objetivo: 'comentarios', bien: 'Comentarios abiertos.' },
    { instruccion: 'Ana pregunta por la talla. Respóndele con video.', pantalla: hojaComentarios(), objetivo: 'responder-video', bien: 'Su pregunta queda pegada en tu nuevo video.' },
    { instruccion: 'Graba tu respuesta mostrando la prenda puesta.', pantalla: camaraRespuesta(), objetivo: 'grabar', bien: 'Un video útil que además vende.' },
  ],
};

export const SIM_AUTORIZACION: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: la marca quiere usar tu video como anuncio. Genera el código de autorización.',
  pasos: [
    { instruccion: 'En tu video, abre las opciones para compartir.', pantalla: inicio(), objetivo: 'compartir', bien: 'Ahí están las opciones del video.' },
    { instruccion: 'Busca los ajustes de anuncios.', pantalla: hojaCompartir(), objetivo: 'ajustes-anuncio', bien: 'Ajustes de anuncios abiertos.' },
    { instruccion: 'Activa la autorización.', pantalla: ajustesAnuncio(false), objetivo: 'autorizacion', bien: 'Activada.' },
    { instruccion: 'Genera el código para mandárselo a la marca.', pantalla: ajustesAnuncio(true), objetivo: 'generar', bien: 'Copia el código y envíaselo. Acuerda por escrito el pago y el plazo.' },
  ],
};

// ── Música comercial ──

export const sonidos = (pestana: 'para-ti' | 'comercial', elegida: boolean): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Sonidos',
  elementos: [
    e('buscar-sonido', 'campo', '🔍 Buscar sonidos', 4, 9, 92, 6),
    e('tab-para-ti', 'boton', 'Para ti', 4, 17, 28, 6, { activo: pestana === 'para-ti' }),
    e('tab-favoritos', 'boton', 'Favoritos', 35, 17, 28, 6),
    e('tab-comercial', 'boton', 'Comercial', 66, 17, 30, 6, { activo: pestana === 'comercial' }),
    ...(pestana === 'para-ti'
      ? [
          e('s1', 'fila', 'La canción del momento', 4, 26, 92, 8, { emoji: '🔥' }),
          e('s2', 'fila', 'Remix viral', 4, 35, 92, 8, { emoji: '🎧' }),
          e('aviso', 'texto', 'Algunas canciones populares no están permitidas en videos que venden.', 4, 46, 92, 10),
        ]
      : [
          e('cancion-1', 'check', 'Ritmo tropical · uso comercial', 4, 26, 92, 8, { activo: elegida }),
          e('cancion-2', 'check', 'Mañana tranquila · uso comercial', 4, 35, 92, 8),
          e('cancion-3', 'check', 'Energía pop · uso comercial', 4, 44, 92, 8),
          ...(elegida ? [e('usar', 'boton', 'Usar este sonido', 4, 90, 92, 7, { activo: true })] : []),
        ]),
  ],
});

export const SIM_MUSICA: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: ponle música a tu video sin romper las reglas.',
  pasos: [
    { instruccion: 'Agrega música a tu video.', pantalla: camara(), objetivo: 'sonidos', bien: 'Arriba está la música.' },
    { instruccion: 'Tu video vende: busca la música permitida para eso.', pantalla: sonidos('para-ti', false), objetivo: 'tab-comercial', bien: 'La biblioteca comercial es la que se puede usar en videos que venden.' },
    { instruccion: 'Elige una canción.', pantalla: sonidos('comercial', false), objetivo: 'cancion-1', bien: 'Elegida.' },
    { instruccion: 'Úsala en tu video.', pantalla: sonidos('comercial', true), objetivo: 'usar', bien: 'Listo: música que no te bloquea el video.' },
  ],
};

// ── Subtítulos automáticos ──

const panelSubtitulos = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🧴',
  elementos: [
    e('hoja', 'panel', '', 0, 60, 100, 40),
    e('titulo-hoja', 'texto', 'Subtítulos', 34, 62, 32, 5),
    e('idioma', 'fila', 'Idioma: español', 4, 69, 92, 7, { emoji: '🌐' }),
    e('generar', 'boton', 'Generar subtítulos', 4, 79, 92, 7, { activo: true }),
  ],
});

export const conSubtitulos = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🧴',
  elementos: [
    e('subtitulo', 'tarjeta', 'Mira cómo quedó mi cocina con esto', 10, 62, 80, 7),
    e('editar-sub', 'boton', 'Editar texto', 4, 90, 44, 7),
    e('guardar', 'boton', 'Guardar', 52, 90, 44, 7, { activo: true }),
  ],
});

export const SIM_SUBTITULOS: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: agrega subtítulos para quienes ven sin sonido.',
  pasos: [
    { instruccion: 'Busca los subtítulos.', pantalla: edicion(), objetivo: 'subtitulos', bien: 'Están en la columna de la derecha.' },
    { instruccion: 'Genéralos automáticamente.', pantalla: panelSubtitulos(), objetivo: 'generar', bien: 'La app escribe lo que dices.' },
    { instruccion: 'Revisa que estén bien escritos y guárdalos.', pantalla: conSubtitulos(), objetivo: 'guardar', bien: 'Revisa siempre: a veces se equivoca con marcas y nombres.' },
    { instruccion: 'Sigue para publicar.', pantalla: edicion(), objetivo: 'siguiente', bien: 'Con subtítulos, más gente ve el video completo.' },
  ],
};

// ── Afiliados: pedir muestra y agregar a la vitrina ──

const catalogoAfiliados = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Productos para afiliados',
  elementos: [
    e('buscar-afiliado', 'campo', '🔍 Buscar productos para promocionar', 4, 9, 92, 6),
    e('p-termo', 'tarjeta', 'Termo de acero 1 L\nGanas 15 % · 1,2 mil vendidos', 4, 18, 92, 12, { emoji: '🥤' }),
    e('p-crema', 'tarjeta', 'Crema de manos\nGanas 20 % · 640 vendidos', 4, 32, 92, 12, { emoji: '🧴' }),
    e('p-cafe', 'tarjeta', 'Café de origen 340 g\nGanas 12 % · 2,3 mil vendidos', 4, 46, 92, 12, { emoji: '☕' }),
  ],
});

const detalleAfiliado = (pedida: boolean): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Café de origen 340 g',
  elementos: [
    e('foto-producto', 'tarjeta', '', 25, 9, 50, 24, { emoji: '☕' }),
    e('datos', 'texto', 'US$16,00 · ganas 12 % por venta (US$1,92)\n4,7 ★ · 2,3 mil vendidos', 4, 36, 92, 10),
    e('muestra', 'boton', pedida ? 'Muestra solicitada ✓' : 'Solicitar muestra gratis', 4, 82, 44, 7),
    e('vitrina', 'boton', 'Agregar a vitrina', 52, 82, 44, 7, { activo: true }),
  ],
});

export const SIM_MUESTRA: Simulador = {
  tipo: 'simulador',
  consigna: 'Simulador: encuentra un producto para promocionar, pide la muestra y agrégalo a tu vitrina.',
  pasos: [
    { instruccion: 'Entra al programa de afiliados.', pantalla: centro(), objetivo: 'afiliados', bien: 'Ahí están los productos que pagan comisión.' },
    { instruccion: 'Elige el producto que más se vende.', pantalla: catalogoAfiliados(), objetivo: 'p-cafe', bien: 'El café: 2,3 mil vendidos. La demanda ya está probada.' },
    { instruccion: 'Pide una muestra para probarlo antes de grabar.', pantalla: detalleAfiliado(false), objetivo: 'muestra', bien: 'Probarlo de verdad hace que tu video sea creíble.' },
    { instruccion: 'Agrégalo a tu vitrina para poder venderlo.', pantalla: detalleAfiliado(true), objetivo: 'vitrina', bien: 'Ya puedes enlazarlo en tus videos y en vivos.' },
  ],
};
