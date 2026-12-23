// Celulares de demostración dentro de las lecciones: cuando la voz
// explica algo de la app (un formulario, la tienda, un anuncio), se ve
// cómo es, con una mano que toca sola. Son dibujos de Easycomex con una
// interfaz parecida a la app, no capturas.

import { barraInferior, columnaDerecha, e, inicio, live, type ElementoSim, type PantallaSim } from './simulador';

export interface Maqueta {
  pantallas: PantallaSim[];
  /** Qué se toca en cada pantalla antes de pasar a la siguiente. */
  toques: (string | null)[];
}

const m = (...pasos: [PantallaSim, string | null][]): Maqueta => ({ pantallas: pasos.map((p) => p[0]), toques: pasos.map((p) => p[1]) });

// ── Pantallas ──

/** Un anuncio en el feed con su etiqueta y su botón. */
const anuncio = (boton: string, emoji = '🧴', extra: ElementoSim[] = []): PantallaSim => ({
  fondo: 'video',
  emoji,
  elementos: [
    e('pestanas', 'texto', 'Siguiendo   Para ti', 18, 5, 64, 5),
    ...columnaDerecha(),
    e('autor', 'texto', '@tumarca · Patrocinado', 4, 73, 70, 5),
    e('copy', 'texto', 'Pide tu cotización hoy ✨', 4, 78, 70, 5),
    e('cta', 'boton', boton, 4, 84, 74, 6, { activo: true }),
    ...extra,
    ...barraInferior(),
  ],
});

const formularioInstantaneo = (): PantallaSim => ({
  fondo: 'video',
  emoji: '🧴',
  elementos: [
    e('hoja', 'panel', '', 0, 30, 100, 70),
    e('titulo-hoja', 'texto', 'Pide tu cotización', 25, 32, 50, 5),
    e('aviso', 'texto', 'Tus datos ya vienen llenos', 22, 37, 56, 5),
    e('nombre', 'campo', 'Laura Gómez', 6, 44, 88, 7),
    e('telefono', 'campo', '+57 300 555 0101', 6, 53, 88, 7),
    e('correo', 'campo', 'laura@correo.com', 6, 62, 88, 7),
    e('enviar', 'boton', 'Enviar', 6, 86, 88, 7, { activo: true }),
  ],
});

const gracias = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('ok', 'tarjeta', '', 30, 30, 40, 20, { emoji: '✅' }),
    e('texto', 'texto', '¡Listo! La marca te contactará pronto.', 10, 54, 80, 8),
  ],
});

const navegador = (campos: [string, string][], boton = 'Enviar'): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('url', 'campo', '🔒 tumarca.com/cotizar', 4, 5, 92, 6),
    e('titulo-web', 'texto', 'Cotiza al por mayor', 4, 14, 92, 6),
    ...campos.map(([id, t], k) => e(id, 'campo', t, 4, 22 + k * 9, 92, 7)),
    e('enviar', 'boton', boton, 4, 22 + campos.length * 9 + 2, 92, 7, { activo: true }),
  ],
});

const chat = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: '@tumarca',
  elementos: [
    e('m1', 'tarjeta', 'Hola 👋 ¿En qué te ayudamos?', 4, 12, 70, 8),
    e('m2', 'tarjeta', 'Quiero cotizar 500 unidades', 26, 23, 70, 8, { emoji: '🙋' }),
    e('m3', 'tarjeta', '¡Claro! Te mando el catálogo y precios', 4, 34, 74, 8),
    e('escribir', 'campo', 'Escribe un mensaje…', 4, 90, 92, 7),
  ],
});

const contactos = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Clientes potenciales',
  elementos: [
    e('c1', 'fila', 'Laura Gómez · 500 unidades', 4, 11, 92, 7, { emoji: '👩' }),
    e('c2', 'fila', 'Pedro Ruiz · distribuidor', 4, 19, 92, 7, { emoji: '🧑' }),
    e('c3', 'fila', 'Tiendas Sol · 3 locales', 4, 27, 92, 7, { emoji: '🏪' }),
    e('descargar', 'boton', '⬇ Descargar', 4, 38, 44, 7),
    e('crm', 'boton', 'Conectar a tu CRM', 52, 38, 44, 7, { activo: true }),
  ],
});

const administrador = (nivel: 'campana' | 'grupo' | 'anuncio'): PantallaSim => {
  const pasos: ElementoSim[] = [
    e('n-campana', 'boton', '1 Campaña', 2, 9, 31, 6, { activo: nivel === 'campana' }),
    e('n-grupo', 'boton', '2 Grupo', 35, 9, 30, 6, { activo: nivel === 'grupo' }),
    e('n-anuncio', 'boton', '3 Anuncio', 67, 9, 31, 6, { activo: nivel === 'anuncio' }),
  ];
  const cuerpo: Record<typeof nivel, ElementoSim[]> = {
    campana: [
      e('objetivo', 'fila', 'Objetivo: Ventas', 4, 19, 92, 7, { emoji: '🎯' }),
      e('presupuesto', 'fila', 'Presupuesto de campaña: US$50/día', 4, 27, 92, 7, { emoji: '💵' }),
      e('nombre', 'campo', 'Nombre: Lanzamiento termo', 4, 36, 92, 7),
    ],
    grupo: [
      e('ubicacion', 'fila', 'Ubicación: México', 4, 19, 92, 7, { emoji: '📍' }),
      e('edad', 'fila', 'Edad: 25 a 44', 4, 27, 92, 7, { emoji: '👥' }),
      e('intereses', 'fila', 'Intereses: hogar, cocina', 4, 35, 92, 7, { emoji: '🏠' }),
      e('puja', 'fila', 'Presupuesto y puja', 4, 43, 92, 7, { emoji: '⚙️' }),
    ],
    anuncio: [
      e('video', 'tarjeta', 'Tu video', 30, 18, 40, 26, { emoji: '🎬' }),
      e('texto', 'campo', 'Texto: El termo que te dura todo el día', 4, 47, 92, 7),
      e('identidad', 'fila', 'Identidad: @tumarca', 4, 56, 92, 7, { emoji: '👤' }),
      e('cta', 'fila', 'Botón: Comprar ahora', 4, 64, 92, 7, { emoji: '🔘' }),
    ],
  };
  return { fondo: 'blanco', titulo: 'Administrador de anuncios', elementos: [...pasos, ...cuerpo[nivel], e('siguiente', 'boton', 'Siguiente', 52, 90, 44, 7, { activo: true })] };
};

const objetivos = (etapa: 'rec' | 'con' | 'conv'): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Elige el objetivo',
  elementos: [
    e('g1', 'texto', 'RECONOCIMIENTO', 4, 10, 92, 4),
    e('alcance', 'check', 'Alcance', 4, 14, 92, 6, { activo: etapa === 'rec' }),
    e('g2', 'texto', 'CONSIDERACIÓN', 4, 22, 92, 4),
    e('trafico', 'check', 'Tráfico', 4, 26, 92, 6, { activo: etapa === 'con' }),
    e('reproducciones', 'check', 'Reproducciones de video', 4, 32, 92, 6),
    e('interaccion', 'check', 'Interacción con la comunidad', 4, 38, 92, 6),
    e('clientes', 'check', 'Clientes potenciales', 4, 44, 92, 6),
    e('g3', 'texto', 'CONVERSIÓN', 4, 52, 92, 4),
    e('ventas', 'check', 'Ventas (web, app o TikTok Shop)', 4, 56, 92, 6, { activo: etapa === 'conv' }),
    e('continuar', 'boton', 'Continuar', 4, 90, 92, 7, { activo: true }),
  ],
});

const videoConProducto = (): PantallaSim => ({
  ...inicio('🥤'),
  elementos: [
    ...inicio('🥤').elementos.filter((x) => x.id !== 'autor'),
    e('canasta', 'tarjeta', 'Termo de acero 1 L\nUS$19,90', 4, 74, 62, 8, { emoji: '🛒' }),
  ],
});

const detalleProducto = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('foto', 'tarjeta', '', 20, 6, 60, 30, { emoji: '🥤' }),
    e('precio', 'texto', 'US$19,90 (antes US$24,90) · ★ 4,8 · 1,2 mil vendidos', 4, 39, 92, 6),
    e('nombre', 'texto', 'Termo de acero 1 L, mantiene frío 24 h', 4, 46, 92, 6),
    e('envio', 'fila', 'Envío gratis · llega en 3 a 5 días', 4, 54, 92, 7, { emoji: '🚚' }),
    e('carrito', 'boton', 'Agregar al carrito', 4, 90, 44, 7),
    e('comprar', 'boton', 'Comprar ahora', 52, 90, 44, 7, { activo: true }),
  ],
});

const liveConProducto = (): PantallaSim => ({
  ...live(),
  elementos: [
    e('en-vivo', 'boton', '● EN VIVO · 1,3 mil', 4, 6, 44, 6, { activo: true }),
    e('comentario1', 'texto', 'ana: ¿cuánto dura el frío? 🧊', 4, 58, 70, 5),
    e('comentario2', 'texto', 'juli: ¡lo quiero! 😍', 4, 63, 70, 5),
    e('fijado', 'tarjeta', 'Termo de acero 1 L\nUS$19,90 · Oferta 10 min', 4, 72, 70, 9, { emoji: '🥤' }),
    e('comprar', 'boton', 'Comprar', 76, 74, 20, 6, { activo: true }),
  ],
});

const busqueda = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('consulta', 'campo', '🔍 mejor protector solar', 4, 5, 92, 6),
    e('r1', 'tarjeta', 'Patrocinado\n@tumarca · FPS 50 que no deja blanco', 4, 14, 44, 34, { emoji: '🧴' }),
    e('r2', 'tarjeta', '@sofi · mi rutina de verano', 52, 14, 44, 34, { emoji: '☀️' }),
    e('r3', 'tarjeta', '@dermo · cómo elegir FPS', 4, 51, 44, 34, { emoji: '🧑‍⚕️' }),
    e('r4', 'tarjeta', '@viajera · qué llevo a la playa', 52, 51, 44, 34, { emoji: '🏖️' }),
  ],
});

const tiendaApps = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('icono-app', 'tarjeta', 'Tu App\nCompras y envíos · ★ 4,7', 4, 8, 92, 14, { emoji: '📲' }),
    e('obtener', 'boton', 'Obtener', 4, 25, 92, 7, { activo: true }),
    e('capturas', 'grafica', '', 4, 36, 92, 30),
  ],
});

const webConPixel = (): PantallaSim => ({
  fondo: 'blanco',
  elementos: [
    e('url', 'campo', '🔒 tumarca.com/termo', 4, 5, 92, 6),
    e('foto', 'tarjeta', '', 25, 13, 50, 24, { emoji: '🥤' }),
    e('nombre', 'texto', 'Termo de acero 1 L · US$19,90', 4, 40, 92, 6),
    e('evento', 'tarjeta', 'Evento enviado a TikTok\nAgregar al carrito ✓', 4, 60, 92, 10, { emoji: '📡' }),
    e('carrito', 'boton', 'Agregar al carrito', 4, 88, 92, 7, { activo: true }),
  ],
});

const catalogo = (): PantallaSim => ({
  ...anuncio('Comprar ahora', '🚗'),
  elementos: [
    ...anuncio('Comprar ahora', '🚗').elementos,
    e('p1', 'tarjeta', 'Sedán 2024\nUS$21.900', 4, 50, 36, 14, { emoji: '🚗' }),
    e('p2', 'tarjeta', 'SUV 2023\nUS$27.500', 42, 50, 36, 14, { emoji: '🚙' }),
  ],
});

const pujas = (opcion: 'max' | 'costo' | 'puja' | 'roas'): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Presupuesto y puja',
  elementos: [
    e('presupuesto', 'campo', 'Presupuesto diario: US$50', 4, 10, 92, 7),
    e('o-max', 'check', 'Entrega máxima', 4, 21, 92, 7, { activo: opcion === 'max' }),
    e('o-costo', 'check', 'Límite de costo: US$8 por compra', 4, 29, 92, 7, { activo: opcion === 'costo' }),
    e('o-puja', 'check', 'Límite de puja: US$1,20', 4, 37, 92, 7, { activo: opcion === 'puja' }),
    e('o-roas', 'check', 'Retorno mínimo (ROAS): 2,5', 4, 45, 92, 7, { activo: opcion === 'roas' }),
  ],
});

const zonaSegura = (): PantallaSim => ({
  ...inicio('🧴'),
  elementos: [
    ...inicio('🧴').elementos,
    e('zona', 'tarjeta', 'Zona segura: aquí va tu texto', 10, 22, 66, 40),
  ],
});

const segmentacion = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Segmentación',
  elementos: [
    e('amplia', 'interruptor', 'Segmentación automática', 4, 10, 92, 7, { activo: true }),
    e('pais', 'fila', 'País: Colombia, México', 4, 20, 92, 7, { emoji: '📍' }),
    e('edad', 'fila', 'Edad: 18 a 54', 4, 28, 92, 7, { emoji: '👥' }),
    e('intereses', 'fila', 'Intereses: belleza, hogar', 4, 36, 92, 7, { emoji: '❤️' }),
    e('audiencia', 'fila', 'Audiencia personalizada: compradores', 4, 44, 92, 7, { emoji: '🎯' }),
  ],
});

// ── Qué maqueta va con cada texto ──

const anuncioWeb = (): PantallaSim => anuncio('Más información');

export const MAQUETAS: { re: RegExp; maqueta: () => Maqueta }[] = [
  { re: /^Formulario instant/i, maqueta: () => m([anuncioWeb(), 'cta'], [formularioInstantaneo(), 'enviar'], [gracias(), null]) },
  {
    re: /^Formulario en tu sitio/i,
    maqueta: () => m([anuncioWeb(), 'cta'], [navegador([['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['empresa', 'Empresa']]), 'enviar'], [gracias(), null]),
  },
  { re: /^Anuncios de mensajes/i, maqueta: () => m([anuncio('Enviar mensaje'), 'cta'], [chat(), null]) },
  { re: /^Los contactos se descargan|CRM/i, maqueta: () => m([contactos(), 'crm']) },
  { re: /^Campaña:/, maqueta: () => m([administrador('campana'), 'objetivo']) },
  { re: /^Grupo de anuncios:/, maqueta: () => m([administrador('grupo'), 'intereses']) },
  { re: /^Anuncio:/, maqueta: () => m([administrador('anuncio'), 'cta']) },
  { re: /^Reconocimiento:/, maqueta: () => m([objetivos('rec'), 'alcance']) },
  { re: /^Consideración:/, maqueta: () => m([objetivos('con'), 'trafico']) },
  { re: /^Conversión:/, maqueta: () => m([objetivos('conv'), 'ventas']) },
  { re: /^Puja de entrega máxima/, maqueta: () => m([pujas('max'), 'o-max']) },
  { re: /^Límite de costo/, maqueta: () => m([pujas('costo'), 'o-costo']) },
  { re: /^Límite de puja/, maqueta: () => m([pujas('puja'), 'o-puja']) },
  { re: /^Retorno mínimo/, maqueta: () => m([pujas('roas'), 'o-roas']) },
  { re: /^Eventos estándar/, maqueta: () => m([webConPixel(), 'carrito']) },
  { re: /TikTok Shop es la tienda dentro de la app/, maqueta: () => m([videoConProducto(), 'canasta'], [detalleProducto(), 'comprar'], [gracias(), null]) },
  { re: /^En vivo:|transmisiones en vivo para mostrar/i, maqueta: () => m([liveConProducto(), 'comprar']) },
  { re: /TikTok como buscador|anuncios de búsqueda/i, maqueta: () => m([busqueda(), 'r1']) },
  { re: /^Si tu marca tiene una app/, maqueta: () => m([anuncio('Instalar', '📲'), 'cta'], [tiendaApps(), 'obtener']) },
  { re: /^Si vendes en tu propia página/, maqueta: () => m([anuncio('Comprar ahora', '🥤'), 'cta'], [webConPixel(), 'carrito']) },
  { re: /^Un catálogo es tu lista|concesionarios de vehículos/i, maqueta: () => m([catalogo(), 'p1']) },
  { re: /^Formatos más usados/, maqueta: () => m([anuncio('Comprar ahora', '🥤'), 'cta']) },
  { re: /^Deja libres los bordes/, maqueta: () => m([zonaSegura(), null]) },
  { re: /^Segmentación automática|Segmentación: amplia/, maqueta: () => m([segmentacion(), 'amplia']) },
  { re: /^Responde comentarios con video/, maqueta: () => m([inicio('👗'), 'comentarios']) },
];

export function maquetaPara(texto: string): Maqueta | null {
  const x = MAQUETAS.find((q) => q.re.test(texto));
  return x ? x.maqueta() : null;
}
