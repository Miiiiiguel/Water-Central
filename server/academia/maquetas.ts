// Celulares de demostración dentro de las lecciones: cuando la voz
// explica algo de la app (un formulario, la tienda, un anuncio), se ve
// cómo es, con una mano que toca sola. Son dibujos de Easycomex con una
// interfaz parecida a la app, no capturas.

import {
  analiticas,
  barraInferior,
  camaraRespuesta,
  columnaDerecha,
  conSubtitulos,
  e,
  hojaComentarios,
  inicio,
  live,
  productosLive,
  sonidos,
  type ElementoSim,
  type PantallaSim,
} from './simulador';

export interface Maqueta {
  pantallas: PantallaSim[];
  /** Qué se toca en cada pantalla antes de pasar a la siguiente. */
  toques: (string | null)[];
  /** Lo que se lee debajo del celular (si no, «Toca …»). */
  notas?: (string | null)[];
}

type Paso = [PantallaSim, string | null] | [PantallaSim, string | null, string];
const m = (...pasos: Paso[]): Maqueta => {
  const base: Maqueta = { pantallas: pasos.map((p) => p[0]), toques: pasos.map((p) => p[1]) };
  return pasos.some((p) => p[2]) ? { ...base, notas: pasos.map((p) => p[2] ?? null) } : base;
};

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
    e('titulo-hoja', 'texto', 'Pide tu cotización', 6, 32, 88, 5),
    e('aviso', 'texto', 'Tus datos ya vienen llenos ✓', 6, 37, 88, 5),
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

// ── Creadores ──

/** Un video con el texto grande del gancho encima. */
const conRotulo = (texto: string, emoji: string, extra: ElementoSim[] = []): PantallaSim => ({
  fondo: 'video',
  emoji,
  elementos: [
    e('pestanas', 'texto', 'Siguiendo   Para ti', 18, 5, 64, 5),
    e('rotulo', 'rotulo', texto, 6, 18, 74, 12),
    ...columnaDerecha(),
    e('autor', 'texto', '@tumarca', 4, 80, 60, 5),
    ...extra,
    ...barraInferior(),
  ],
});

const comisiones = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Mis ganancias',
  elementos: [
    e('total', 'tarjeta', 'Este mes\nUS$412,80', 4, 10, 92, 12, { emoji: '💰' }),
    e('g1', 'fila', 'Termo de acero · 64 ventas · US$190,72', 4, 26, 92, 7, { emoji: '🥤' }),
    e('g2', 'fila', 'Crema de manos · 41 ventas · US$102,50', 4, 34, 92, 7, { emoji: '🧴' }),
    e('g3', 'fila', 'Café de origen · 62 ventas · US$119,58', 4, 42, 92, 7, { emoji: '☕' }),
    e('retirar', 'boton', 'Retirar', 4, 90, 92, 7, { activo: true }),
  ],
});

const propuesta = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Propuesta de colaboración',
  elementos: [
    e('marca', 'tarjeta', 'Café de origen\nquiere trabajar contigo', 4, 10, 92, 12, { emoji: '☕' }),
    e('pago', 'fila', 'Pago fijo: US$150 por 1 video', 4, 26, 92, 7, { emoji: '💵' }),
    e('comision', 'fila', 'Comisión: 12 % por venta', 4, 34, 92, 7, { emoji: '📈' }),
    e('entrega', 'fila', 'Entrega: en 7 días', 4, 42, 92, 7, { emoji: '📅' }),
    e('rechazar', 'boton', 'Rechazar', 4, 90, 44, 7),
    e('aceptar', 'boton', 'Aceptar', 52, 90, 44, 7, { activo: true }),
  ],
});

const retencion = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Video del termo',
  elementos: [
    e('m-ret', 'tarjeta', 'Lo ven completo\n38 %', 4, 10, 44, 11),
    e('m-prom', 'tarjeta', 'Tiempo promedio\n11,4 s', 52, 10, 44, 11),
    e('curva', 'grafica', 'Personas que siguen viendo, segundo a segundo', 4, 25, 92, 30, { valores: [100, 82, 74, 70, 52, 49, 47, 45, 44, 40] }),
    e('caida', 'tarjeta', 'Segundo 4: aquí se fue mucha gente', 4, 59, 92, 9, { emoji: '⚠️' }),
  ],
});

const ventasVideo = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Video del termo',
  elementos: [
    e('vistas', 'tarjeta', 'Vistas\n22 mil', 4, 10, 44, 11),
    e('clics', 'tarjeta', 'Clics al producto\n640', 52, 10, 44, 11),
    e('ventas', 'tarjeta', 'Ventas\n31', 4, 24, 44, 11),
    e('comision', 'tarjeta', 'Tu comisión\nUS$92,38', 52, 24, 44, 11),
    e('por-mil', 'tarjeta', 'Ventas por cada mil vistas\n1,4', 4, 38, 92, 11, { emoji: '🎯' }),
    e('guardados', 'tarjeta', 'Guardados y compartidos\n1.210 · 380', 4, 52, 92, 11, { emoji: '🔖' }),
  ],
});

const liveSaludo = (): PantallaSim => ({
  ...live(),
  elementos: [
    e('en-vivo', 'boton', '● EN VIVO · 860', 4, 6, 40, 6, { activo: true }),
    e('entro', 'texto', 'sofi_23 se unió 👋', 4, 52, 70, 5),
    e('c1', 'texto', 'sofi_23: ¿sirve para bebidas calientes?', 4, 57, 80, 5),
    e('c2', 'texto', 'tú: ¡Hola Sofi! Sí, 12 horas caliente ☕', 4, 62, 80, 5),
    e('escribir', 'campo', 'Di algo…', 4, 90, 70, 7),
  ],
});

const brief = (): PantallaSim => ({
  fondo: 'blanco',
  titulo: 'Brief de la marca',
  elementos: [
    e('producto', 'tarjeta', 'Crema de manos\nVideo de 20 a 40 s', 4, 10, 92, 11, { emoji: '🧴' }),
    e('decir', 'fila', 'Decir: hidrata sin dejar grasa', 4, 24, 92, 7, { emoji: '✅' }),
    e('mostrar', 'fila', 'Mostrar: la textura de cerca', 4, 32, 92, 7, { emoji: '✅' }),
    e('no', 'fila', 'No decir: «cura» ni «elimina manchas»', 4, 40, 92, 7, { emoji: '🚫' }),
    e('fecha', 'fila', 'Entrega: viernes', 4, 48, 92, 7, { emoji: '📅' }),
    e('enviar', 'boton', 'Enviar video para revisión', 4, 90, 92, 7, { activo: true }),
  ],
});

// ── Amazon (dibujo propio con los colores de la tienda) ──

const amazon = (titulo: string | undefined, elementos: ElementoSim[]): PantallaSim => ({ fondo: 'blanco', tema: 'amazon', titulo, elementos });
const buscarAmazon = (q: string) => e('buscar', 'campo', `🔍 ${q}`, 4, 5, 92, 6);

const resultadosAmazon = (banner = false): PantallaSim =>
  amazon(undefined, [
    buscarAmazon('termo acero 1 litro'),
    ...(banner ? [e('banner', 'tarjeta', 'Patrocinado · Tu Marca\nTermos para todo el día ›', 4, 13, 92, 11, { emoji: '🏷️' })] : []),
    e('r1', 'tarjeta', `${banner ? '' : 'Patrocinado · '}Termo de acero 1 L\n★★★★★ 1.204 · US$19,90 · ✓prime`, 4, banner ? 26 : 14, 92, 12, { emoji: '🥤' }),
    e('r2', 'tarjeta', 'Termo térmico 750 ml\n★★★★☆ 532 · US$16,50', 4, banner ? 40 : 28, 92, 12, { emoji: '🧉' }),
    e('r3', 'tarjeta', 'Botella deportiva\n★★★★☆ 2.110 · US$12,99', 4, banner ? 54 : 42, 92, 12, { emoji: '🍶' }),
  ]);

const fichaAmazon = (cupon = false): PantallaSim =>
  amazon(undefined, [
    buscarAmazon('termo acero 1 litro'),
    e('marca', 'texto', 'Visita la tienda de Tu Marca', 4, 12, 92, 4),
    e('titulo-ficha', 'texto', 'Tu Marca Termo de acero 1 L, frío 24 h y caliente 12 h, sin BPA', 4, 16, 92, 7),
    e('estrellas', 'texto', '★★★★★ 4,7 · 1.204 calificaciones', 4, 23, 92, 4),
    e('foto', 'tarjeta', '', 25, 28, 50, 24, { emoji: '🥤' }),
    e('precio', 'texto', 'US$19,90  ✓prime · Llega mañana', 4, 54, 92, 5),
    ...(cupon ? [e('cupon', 'check', 'Aplica cupón de 15 %', 4, 59, 92, 6, { activo: true })] : [e('bsr', 'texto', 'N.º 3 en Termos (Hogar y cocina)', 4, 59, 92, 5)]),
    e('carrito', 'boton', 'Agregar al carrito', 4, 80, 92, 6, { activo: true }),
    e('comprar', 'boton', 'Comprar ahora', 4, 88, 92, 6, { activo: true }),
  ]);

const vinetas = (): PantallaSim =>
  amazon('Acerca de este artículo', [
    e('v1', 'texto', '• FRÍO 24 HORAS: doble pared de acero…', 4, 11, 92, 6),
    e('v2', 'texto', '• SIN SABOR NI OLOR: acero apto para alimentos…', 4, 18, 92, 6),
    e('v3', 'texto', '• NO GOTEA: tapa con doble cierre…', 4, 25, 92, 6),
    e('v4', 'texto', '• CABE EN EL PORTAVASOS DEL CARRO…', 4, 32, 92, 6),
    e('v5', 'texto', '• GARANTÍA DE 1 AÑO…', 4, 39, 92, 6),
    e('a-mas', 'tarjeta', 'Contenido A+ de la marca\nimágenes y comparación', 4, 50, 92, 14, { emoji: '🖼️' }),
  ]);

const displayAmazon = (): PantallaSim =>
  amazon(undefined, [
    buscarAmazon('botella deportiva'),
    e('otro', 'tarjeta', 'Botella deportiva (de otra marca)\n★★★★☆ US$12,99', 4, 13, 92, 20, { emoji: '🍶' }),
    e('anuncio', 'tarjeta', 'Patrocinado · Termo de acero 1 L\n★★★★★ US$19,90 · ver ›', 4, 60, 92, 12, { emoji: '🥤' }),
  ]);

const envioSeller = (): PantallaSim =>
  amazon('Crear envío', [
    e('paso1', 'fila', '1 · Elige los productos y cantidades', 4, 11, 92, 7, { emoji: '📦' }),
    e('paso2', 'fila', '2 · Imprime las etiquetas de cada unidad', 4, 19, 92, 7, { emoji: '🏷️' }),
    e('paso3', 'fila', '3 · Amazon te asigna la bodega', 4, 27, 92, 7, { emoji: '🏭' }),
    e('paso4', 'fila', '4 · Etiquetas de caja y transportista', 4, 35, 92, 7, { emoji: '🚚' }),
    e('confirmar', 'boton', 'Confirmar envío', 4, 88, 92, 7, { activo: true }),
  ]);

const etiquetaFnsku = (): PantallaSim =>
  amazon('Etiquetas de productos', [
    e('etiqueta', 'tarjeta', '||| ||| || ||||| |||\nX00ABC1234 · Termo de acero 1 L · Nuevo', 4, 12, 92, 16),
    e('cantidad', 'campo', 'Cantidad: 500 etiquetas', 4, 32, 92, 7),
    e('imprimir', 'boton', 'Imprimir', 4, 88, 92, 7, { activo: true }),
  ]);

const saludCuenta = (): PantallaSim =>
  amazon('Salud de la cuenta', [
    e('estado', 'tarjeta', 'Estado: bueno\nSin riesgos', 4, 10, 92, 11, { emoji: '🟢' }),
    e('defectos', 'fila', 'Tasa de defectos de pedidos: 0,4 % (meta < 1 %)', 4, 25, 92, 7, { emoji: '📉' }),
    e('tarde', 'fila', 'Envíos tarde: 0 %', 4, 33, 92, 7, { emoji: '⏱️' }),
    e('politicas', 'fila', 'Infracciones de políticas: 0', 4, 41, 92, 7, { emoji: '📋' }),
  ]);

const campanaAmazon = (): PantallaSim =>
  amazon('Productos patrocinados', [
    e('auto', 'check', 'Automática: Amazon elige las búsquedas', 4, 11, 92, 7, { activo: true }),
    e('manual', 'check', 'Manual: tú eliges las palabras clave', 4, 19, 92, 7),
    e('presupuesto', 'campo', 'Presupuesto diario: US$15', 4, 29, 92, 7),
    e('acos', 'tarjeta', 'ACoS de la semana\n28 %', 4, 40, 92, 11, { emoji: '📊' }),
    e('lanzar', 'boton', 'Lanzar campaña', 4, 88, 92, 7, { activo: true }),
  ]);

// ── Easycomex (la propia herramienta) ──

const easy = (titulo: string, elementos: ElementoSim[]): PantallaSim => ({ fondo: 'blanco', tema: 'easycomex', titulo, elementos });

const tendencias = (orden: 'vistas' | 'ventas'): PantallaSim =>
  easy('Productos que más venden', [
    e('buscar', 'campo', '🔍 shampoo', 4, 10, 92, 6),
    e('o-vistas', 'boton', 'Por vistas', 4, 18, 44, 6, { activo: orden === 'vistas' }),
    e('o-ventas', 'boton', 'Por ventas', 52, 18, 44, 6, { activo: orden === 'ventas' }),
    ...(orden === 'ventas'
      ? [
          e('p1', 'tarjeta', 'Shampoo de romero\n12,4 mil ventas · ▲ 38 % · US$14', 4, 27, 92, 10, { emoji: '🧴' }),
          e('p2', 'tarjeta', 'Shampoo sólido\n8,1 mil ventas · ▲ 12 % · US$11', 4, 39, 92, 10, { emoji: '🧼' }),
          e('p3', 'tarjeta', 'Shampoo anticaspa\n6,9 mil ventas · ▼ 4 % · US$9', 4, 51, 92, 10, { emoji: '🧴' }),
        ]
      : [
          e('p1', 'tarjeta', 'Shampoo de colores\n2,1 M vistas · 140 ventas', 4, 27, 92, 10, { emoji: '🌈' }),
          e('p2', 'tarjeta', 'Shampoo de romero\n890 mil vistas · 12,4 mil ventas', 4, 39, 92, 10, { emoji: '🧴' }),
        ]),
  ]);

const marcasReparto = (): PantallaSim =>
  easy('Quién se reparte las ventas', [
    e('reparto', 'grafica', 'Ventas del mes por marca', 4, 10, 92, 30, { valores: [92, 60, 48, 35, 30, 22, 15] }),
    e('lectura', 'tarjeta', 'La líder tiene el 24 %\nHay espacio para una marca nueva', 4, 44, 92, 11, { emoji: '✅' }),
  ]);

const equilibrio = (): PantallaSim =>
  easy('Análisis financiero', [
    e('canal', 'fila', 'Canal: TikTok Shop', 4, 10, 92, 7, { emoji: '🛒' }),
    e('precio', 'fila', 'Precio: US$19,90 · costo: US$5,20', 4, 18, 92, 7, { emoji: '💵' }),
    e('publicidad', 'fila', 'Publicidad: US$600 al mes', 4, 26, 92, 7, { emoji: '📣' }),
    e('curva', 'grafica', 'Ganancia según las unidades al mes', 4, 36, 92, 26, { valores: [8, 14, 22, 34, 48, 62, 80] }),
    e('pe', 'tarjeta', 'Punto de equilibrio\n96 unidades al mes', 4, 66, 92, 10, { emoji: '🎯' }),
  ]);

const videosQueVenden = (): PantallaSim =>
  easy('Videos que venden', [
    e('v1', 'tarjeta', 'Gancho: «Mira cómo quedó…»\n1,2 M vistas · 3,8 ventas por mil', 4, 10, 92, 11, { emoji: '🎬' }),
    e('v2', 'tarjeta', 'Gancho: «¿Sabías que…?»\n400 mil vistas · 5,1 ventas por mil', 4, 23, 92, 11, { emoji: '🎬' }),
    e('guion', 'boton', 'Sacar el guion', 4, 38, 44, 7, { activo: true }),
    e('avatar', 'boton', 'Video con avatar', 52, 38, 44, 7),
  ]);

const camaraEtiqueta = (): PantallaSim => ({
  fondo: 'negro',
  tema: 'easycomex',
  titulo: 'Analizar producto',
  elementos: [
    e('etiqueta', 'tarjeta', 'Hecho en Colombia\n80 % algodón · 20 % elastano · Talla M', 14, 26, 72, 18, { emoji: '🏷️' }),
    e('marco', 'texto', 'Centra la etiqueta en el recuadro', 14, 48, 72, 5),
    e('foto', 'grabar', '', 39, 78, 22, 12),
  ],
});

const resultadoPartida = (): PantallaSim =>
  ({
    fondo: 'blanco',
    tema: 'easycomex',
    titulo: 'Lo que leímos',
    elementos: [
      e('composicion', 'tarjeta', 'Composición\n80 % algodón · 20 % elastano', 4, 10, 92, 11, { emoji: '🧵' }),
      e('origen', 'tarjeta', 'Origen\nColombia', 4, 23, 92, 11, { emoji: '📍' }),
      e('p1', 'tarjeta', 'Partida posible 6212.20\nFajas y bragas faja', 4, 38, 92, 11, { emoji: '✅' }),
      e('p2', 'tarjeta', 'Partida posible 6108.22\nPrendas interiores de punto', 4, 51, 92, 11, { emoji: '❔' }),
      e('aviso', 'texto', 'Sugerencias: la clasificación final la confirma tu agente de aduana.', 4, 65, 92, 8),
      e('arancel', 'boton', 'Ver arancel en el destino', 4, 88, 92, 7, { activo: true }),
    ],
  });

const aduanasPaises = (): PantallaSim => ({
  fondo: 'blanco',
  tema: 'easycomex',
  titulo: 'Aduanas oficiales',
  elementos: [
    e('buscar', 'campo', '🔍 fajas · partida 6212', 4, 10, 92, 6),
    e('grafica', 'grafica', 'Importaciones por país (millones de US$)', 4, 19, 92, 26, { valores: [95, 52, 40, 28, 20, 14] }),
    e('pais1', 'fila', 'EE. UU. · ▲ 12 % este año', 4, 49, 92, 7, { emoji: '🇺🇸' }),
    e('pais2', 'fila', 'México · ▲ 8 %', 4, 57, 92, 7, { emoji: '🇲🇽' }),
    e('pais3', 'fila', 'España · ▲ 5 %', 4, 65, 92, 7, { emoji: '🇪🇸' }),
  ],
});

const aduanasEmpresas = (): PantallaSim => ({
  fondo: 'blanco',
  tema: 'easycomex',
  titulo: 'Quién importa en EE. UU.',
  elementos: [
    e('i1', 'tarjeta', 'Importadora del sur\n42 envíos · US$1,8 M', 4, 10, 92, 11, { emoji: '🏢' }),
    e('i2', 'tarjeta', 'Distribuidora de moda\n27 envíos · US$960 mil', 4, 23, 92, 11, { emoji: '🏢' }),
    e('i3', 'tarjeta', 'Tienda en línea\n15 envíos · US$410 mil', 4, 36, 92, 11, { emoji: '🛒' }),
    e('precio', 'tarjeta', 'Precio promedio de importación\nUS$7,40 por unidad', 4, 51, 92, 11, { emoji: '💵' }),
  ],
});

// ── Qué maqueta va con cada texto ──

const incoterms = (): PantallaSim =>
  easy('Cotización', [
    e('exw', 'fila', 'EXW · el cliente recoge en tu bodega', 4, 10, 92, 7, { emoji: '🏭' }),
    e('fob', 'fila', 'FOB · pagas hasta subirla al barco', 4, 18, 92, 7, { emoji: '🚢' }),
    e('cif', 'fila', 'CIF · flete y seguro hasta el puerto de destino', 4, 26, 92, 7, { emoji: '⚓' }),
    e('dap', 'fila', 'DAP · hasta la puerta, sin sus impuestos', 4, 34, 92, 7, { emoji: '🚚' }),
    e('ddp', 'fila', 'DDP · hasta la puerta, con impuestos pagados', 4, 42, 92, 7, { emoji: '📦' }),
    e('nota', 'texto', 'Escríbelo en la cotización y en la factura.', 4, 53, 92, 6),
  ]);

const documentos = (): PantallaSim =>
  easy('Documentos del envío', [
    e('factura', 'fila', 'Factura comercial ✓', 4, 10, 92, 7, { emoji: '🧾' }),
    e('empaque', 'fila', 'Lista de empaque ✓', 4, 18, 92, 7, { emoji: '📦' }),
    e('guia', 'fila', 'Guía aérea o conocimiento de embarque ✓', 4, 26, 92, 7, { emoji: '✈️' }),
    e('origen', 'fila', 'Prueba de origen · pendiente', 4, 34, 92, 7, { emoji: '📜' }),
    e('sanitario', 'fila', 'Permiso sanitario · si aplica', 4, 42, 92, 7, { emoji: '🧪' }),
    e('aviso', 'tarjeta', 'Sin la prueba de origen pagas\nel arancel completo', 4, 53, 92, 11, { emoji: '⚠️' }),
  ]);

const arancelPaises = (): PantallaSim =>
  easy('Arancel desde Colombia', [
    e('us', 'fila', 'EE. UU. · 0 % por tratado + sobretasa vigente', 4, 10, 92, 7, { emoji: '🇺🇸' }),
    e('mx', 'fila', 'México · 0 % por Alianza del Pacífico', 4, 18, 92, 7, { emoji: '🇲🇽' }),
    e('es', 'fila', 'España · 0 % por acuerdo con la Unión Europea', 4, 26, 92, 7, { emoji: '🇪🇸' }),
    e('br', 'fila', 'Brasil · arancel completo', 4, 34, 92, 7, { emoji: '🇧🇷' }),
    e('aviso', 'texto', 'Ejemplo ilustrativo: revisa siempre la tarifa vigente.', 4, 44, 92, 6),
  ]);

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
  { re: /^Responde comentarios con video/, maqueta: () => m([inicio('👗'), 'comentarios'], [hojaComentarios(), 'responder-video']) },
  // Creadores
  { re: /^Comisión de afiliado:/, maqueta: () => m([comisiones(), 'g1']) },
  { re: /^Pago fijo de la marca|^Las dos: un pago fijo/, maqueta: () => m([propuesta(), 'aceptar']) },
  { re: /^Música: usa la biblioteca/, maqueta: () => m([sonidos('para-ti', false), 'tab-comercial'], [sonidos('comercial', true), 'usar']) },
  { re: /^El resultado primero:/, maqueta: () => m([conRotulo('Mira cómo quedó mi cocina con esto 😱', '✨'), null, 'Se ve, se lee y se oye al mismo tiempo']) },
  { re: /^El problema: «Si se te riega/, maqueta: () => m([conRotulo('Si se te riega el café en el carro, mira esto', '☕'), null, 'El problema en una frase']) },
  { re: /^La pregunta: «¿Sabías/, maqueta: () => m([conRotulo('¿Sabías que estabas lavando mal tus brochas?', '🖌️'), null, 'Una pregunta que pica la curiosidad']) },
  { re: /^La contradicción:/, maqueta: () => m([conRotulo('Dejé de comprar cremas caras por esto', '🧴'), null, 'Algo que suena al revés']) },
  { re: /^La reacción:/, maqueta: () => m([conRotulo('No me esperaba esto 😮', '📦'), null, 'Tu cara dice más que el texto']) },
  { re: /^Llamado a la acción: qué hacer ahora/, maqueta: () => m([videoConProducto(), 'canasta'], [detalleProducto(), 'comprar']) },
  { re: /^Pon subtítulos/, maqueta: () => m([conSubtitulos(), null, 'Subtítulos grandes y en el centro']) },
  { re: /^Promete algo al inicio/, maqueta: () => m([conRotulo('Quédate hasta el final para ver el resultado 👀', '⏳'), null, 'La promesa al inicio']) },
  { re: /^Ten los productos agregados a la vitrina/, maqueta: () => m([productosLive(true), 'agregar-live']) },
  { re: /^Saluda por su nombre/, maqueta: () => m([liveSaludo(), null, 'Responde con su nombre']) },
  { re: /^Usa ofertas reales por tiempo limitado/, maqueta: () => m([liveConProducto(), 'comprar']) },
  { re: /^Responde las preguntas con un video nuevo/, maqueta: () => m([hojaComentarios(), 'responder-video'], [camaraRespuesta(), 'grabar']) },
  { re: /^Retención: el porcentaje/, maqueta: () => m([retencion(), 'caida']) },
  { re: /^Clics al producto:|^Ventas y comisión:|^Ventas por cada mil vistas:/, maqueta: () => m([analiticas('contenido'), 'v1'], [ventasVideo(), 'por-mil']) },
  { re: /^Lee el brief:/, maqueta: () => m([brief(), 'no', 'Lo que no se puede decir también va en el brief']) },
  { re: /^Envía el video para revisión/, maqueta: () => m([brief(), 'enviar']) },
  // Amazon
  { re: /^Búsqueda: ganas si apareces arriba/, maqueta: () => m([resultadosAmazon(), 'r1']) },
  { re: /^Confianza: las reseñas/, maqueta: () => m([fichaAmazon(), 'estrellas', 'Calificación y número de reseñas']) },
  { re: /^BSR:/, maqueta: () => m([fichaAmazon(), 'bsr', 'Ranking de ventas de la categoría']) },
  { re: /^Buy Box:/, maqueta: () => m([fichaAmazon(), 'carrito', 'Esta caja de compra es el Buy Box']) },
  { re: /^Título: la marca/, maqueta: () => m([fichaAmazon(), 'titulo-ficha', 'Marca + qué es + palabras clave']) },
  { re: /^Viñetas: cinco beneficios/, maqueta: () => m([vinetas(), 'v1', 'Cada viñeta empieza con el beneficio']) },
  { re: /^Imágenes: la principal/, maqueta: () => m([fichaAmazon(), 'foto', 'Fondo blanco, producto grande']) },
  { re: /^Contenido mejorado \(A\+\)/, maqueta: () => m([vinetas(), 'a-mas']) },
  { re: /^FBA: tu producto sale con el sello Prime/, maqueta: () => m([fichaAmazon(), 'precio', 'Con FBA sale el sello Prime']) },
  { re: /^Crea el envío en Seller Central/, maqueta: () => m([envioSeller(), 'confirmar']) },
  { re: /^Etiqueta cada unidad con el código/, maqueta: () => m([etiquetaFnsku(), 'imprimir']) },
  { re: /^Precio de lanzamiento o cupón/, maqueta: () => m([fichaAmazon(true), 'cupon']) },
  { re: /^Productos patrocinados:/, maqueta: () => m([resultadosAmazon(), 'r1', 'Tu producto arriba, con la etiqueta «Patrocinado»']) },
  { re: /^Marcas patrocinadas:/, maqueta: () => m([resultadosAmazon(true), 'banner', 'Banner con tu marca arriba de los resultados']) },
  { re: /^Display patrocinado:/, maqueta: () => m([displayAmazon(), 'anuncio', 'Tu producto en la página de otro']) },
  { re: /^Empieza con una campaña automática/, maqueta: () => m([campanaAmazon(), 'lanzar']) },
  { re: /^Tasa de defectos de pedidos/, maqueta: () => m([saludCuenta(), 'defectos']) },
  // Casos de éxito
  { re: /^Creadores, no anuncios:|^Creadores que lo prueban de verdad/, maqueta: () => m([propuesta(), 'aceptar'], [comisiones(), 'g1', 'Cada venta paga comisión']) },
  { re: /^Comisión atractiva para afiliados|^Incentivos para creadoras/, maqueta: () => m([comisiones(), 'g1']) },
  { re: /^Mostraron el resultado:|^Videos de prendas en movimiento|^Mostrar el resultado en video/, maqueta: () => m([videoConProducto(), 'canasta'], [detalleProducto(), 'comprar']) },
  { re: /^Combos y juegos/, maqueta: () => m([detalleProducto(), 'comprar', 'El combo sube el valor de cada pedido']) },
  { re: /^Fechas grandes de la tienda|^Fechas fuertes, como Black Friday/, maqueta: () => m([liveConProducto(), 'comprar']) },
  { re: /^Ingredientes que la gente ya busca/, maqueta: () => m([tendencias('ventas'), 'p1', 'La gente ya busca el romero']) },
  // Comercio internacional
  { re: /^EXW \(en fábrica\)|^FOB \(a bordo\)/, maqueta: () => m([incoterms(), 'fob']) },
  { re: /^DAP \(entregado|^DDP \(entregado/, maqueta: () => m([incoterms(), 'ddp']) },
  { re: /^Factura comercial:|^Prueba de origen: (un certificado|para usar)/, maqueta: () => m([documentos(), 'factura'], [documentos(), 'origen']) },
  { re: /^Arancel: un porcentaje del valor|^Sobretasas:/, maqueta: () => m([arancelPaises(), 'us']) },
  { re: /^Colombia: con EE\. UU\.|^Revisa el arancel en dos o tres países/, maqueta: () => m([arancelPaises(), 'mx', 'Con acuerdo, el arancel puede ser cero']) },
  { re: /^Margen: con el precio de allá|^Si el escenario conservador da ganancia/, maqueta: () => m([equilibrio(), 'pe']) },
  // Comercio internacional y oportunidades
  { re: /no necesitas saberte el código|^Para clasificar no necesitas ser experto/, maqueta: () => m([camaraEtiqueta(), 'foto'], [resultadoPartida(), 'p1', 'La partida sugerida, leída de la etiqueta']) },
  { re: /^Toma la foto de la etiqueta y saca la partida/, maqueta: () => m([camaraEtiqueta(), 'foto'], [resultadoPartida(), 'arancel']) },
  { re: /^Países que más compran:|^Tendencia: si las importaciones crecen/, maqueta: () => m([aduanasPaises(), 'pais1']) },
  { re: /^Empresas importadoras:|^Precio de importación:/, maqueta: () => m([aduanasEmpresas(), 'i1', 'Posibles distribuidores']) },
  { re: /^Compara países: el mismo producto/, maqueta: () => m([tendencias('vistas'), 'o-ventas'], [tendencias('ventas'), 'p1']) },
  // Qué vender (Easycomex)
  { re: /^Busca tu categoría en palabras simples/, maqueta: () => m([tendencias('vistas'), 'o-ventas'], [tendencias('ventas'), 'p1']) },
  { re: /^Ordena por ventas, no por vistas/, maqueta: () => m([tendencias('vistas'), 'o-ventas'], [tendencias('ventas'), 'p1']) },
  { re: /^Fíjate cuántas marcas se reparten|^Mira cuántas marcas se reparten/, maqueta: () => m([marcasReparto(), 'lectura']) },
  { re: /^Mira el punto de equilibrio/, maqueta: () => m([equilibrio(), 'pe']) },
  { re: /^Saca el guion y adáptalo/, maqueta: () => m([videosQueVenden(), 'guion']) },
];

export function maquetaPara(texto: string): Maqueta | null {
  const x = MAQUETAS.find((q) => q.re.test(texto));
  return x ? x.maqueta() : null;
}
