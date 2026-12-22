// El contenido de la Academia Easycomex. Vive en el servidor: las
// lecciones del módulo de pago y las respuestas de la evaluación no viajan
// al navegador de quien no lo ha desbloqueado.
//
// Módulo 1 (gratis): la ruta por los cursos gratis de TikTok Academy, en
// orden y con lo que cada uno significa para una marca latina que vende en
// EE. UU. El certificado oficial de TikTok lo entrega TikTok en su sitio.
// Módulo 2 (pago): qué vender, decidido con datos, usando las
// herramientas de Easycomex. Al aprobar su evaluación, Easycomex entrega
// su certificado.

export type Bloque =
  | { t: 'p'; texto: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tip'; texto: string }
  /** Un botón a una herramienta de la app o a un sitio externo. */
  | { t: 'accion'; texto: string; href: string; externo?: boolean };

export interface Leccion {
  id: string;
  titulo: string;
  minutos: number;
  bloques: Bloque[];
}

export interface Modulo {
  id: 'ruta-tiktok' | 'que-vender';
  titulo: string;
  descripcion: string;
  gratis: boolean;
  /** Al aprobar la evaluación de este módulo se entrega el certificado de Easycomex. */
  certifica: boolean;
  lecciones: Leccion[];
}

export interface Pregunta {
  id: string;
  texto: string;
  opciones: string[];
  /** Índice de la opción correcta. Nunca sale del servidor. */
  correcta: number;
}

const CATALOGO_TIKTOK = 'https://www.tiktokacademy.com/student/collection/2079614-courses';
const CERTIFICACION_TIKTOK = 'https://www.tiktokacademy.com/student/path/2552988-certification-exam-prep';

const cursoTikTok = (id: string, titulo: string, minutos: number, nombreEnTikTok: string, para: string, enEasycomex: string[]): Leccion => ({
  id,
  titulo,
  minutos,
  bloques: [
    { t: 'p', texto: para },
    { t: 'p', texto: `En TikTok Academy búscalo como «${nombreEnTikTok}». Es gratis: entras con tu cuenta, completas los cursos de la ruta y apruebas su evaluación corta.` },
    { t: 'lista', items: enEasycomex },
    { t: 'accion', texto: `Abrir «${nombreEnTikTok}» en TikTok Academy`, href: CATALOGO_TIKTOK, externo: true },
    { t: 'tip', texto: 'Cuando lo termines, vuelve aquí y márcalo como hecho para llevar tu avance.' },
  ],
});

export const MODULOS: Modulo[] = [
  {
    id: 'ruta-tiktok',
    titulo: 'Ruta TikTok: de cero a vender en TikTok Shop',
    descripcion: 'Los cursos gratis de TikTok Academy en el orden que le sirve a una marca latina que vende en EE. UU., con lo que cada uno significa para tu negocio. Al final, la certificación oficial de TikTok.',
    gratis: true,
    certifica: false,
    lecciones: [
      cursoTikTok(
        'tt-basicos',
        'Lo básico de TikTok',
        30,
        'TikTok basics',
        'Antes de vender hay que entender cómo TikTok decide a quién le muestra un video: no importan tus seguidores, importa que la gente lo vea completo, lo comente y lo comparta.',
        [
          'Fíjate en cómo funciona el feed «Para ti»: cada video compite por sí solo.',
          'Anota qué formatos (tutorial, antes y después, reacción) se repiten en tu categoría.',
          'En Easycomex, la sección de videos que venden te muestra esos formatos con ventas reales.',
        ],
      ),
      cursoTikTok(
        'tt-shop',
        'Promocionar tu TikTok Shop',
        45,
        'Promote your TikTok Shop',
        'TikTok Shop es la tienda dentro de la app: el cliente ve el video, toca el producto y compra sin salir. Para una marca que exporta es el canal más rápido para probar si un producto se vende en EE. UU.',
        [
          'Aprende la diferencia entre ventas por videos, por transmisiones en vivo y por la pestaña de la tienda.',
          'Pon atención a la comisión por venta y a la de los creadores afiliados: las vas a necesitar en la calculadora.',
          'Con Easycomex calcula si el producto deja margen con esas comisiones antes de abrir la tienda.',
        ],
      ),
      cursoTikTok(
        'tt-planeacion',
        'Planear el contenido',
        30,
        'Creative planning',
        'Un video que vende se planea: gancho en los primeros 2 segundos, el problema, el producto resolviéndolo y un llamado a comprar.',
        [
          'Escribe 3 ganchos distintos para tu producto antes de grabar.',
          'Usa los guiones de los videos que más venden en tu categoría como punto de partida.',
          'En Easycomex puedes sacar el guion de un video viral y adaptarlo a tu producto.',
        ],
      ),
      cursoTikTok(
        'tt-produccion',
        'Producir los videos',
        30,
        'Creative production',
        'No hace falta un estudio: hace falta buena luz, buen sonido y que el producto se vea en uso. Lo nativo (grabado con el celular) suele vender más que lo publicitario.',
        [
          'Graba en vertical, con el producto en la mano y hablando a cámara.',
          'Subtítulos siempre: mucha gente ve los videos sin sonido.',
          'Si no quieres salir en cámara, Easycomex hace el video con un avatar con IA.',
        ],
      ),
      cursoTikTok(
        'tt-iteracion',
        'Mejorar lo que funciona',
        30,
        'Creative iteration',
        'El primer video casi nunca es el que vende. Se publica, se mide y se repite lo que funcionó con variaciones.',
        [
          'Mide cuántas personas ven los primeros 3 segundos y cuántas llegan al final.',
          'Cambia una sola cosa por versión: el gancho, el orden o el llamado a la acción.',
          'Mira en Easycomex cuánto vende cada mil vistas un video de tu categoría: es la vara para comparar.',
        ],
      ),
      cursoTikTok(
        'tt-organico',
        'Crecer sin pagar publicidad',
        30,
        'Grow your organic presence',
        'Antes de invertir en anuncios conviene saber qué contenido funciona solo. Lo orgánico te dice qué vale la pena promocionar.',
        [
          'Publica con constancia: varios videos por semana durante un mes.',
          'Trabaja con creadores afiliados: ellos ponen el contenido y cobran comisión solo por venta.',
          'El presupuesto de publicidad que pongas en la calculadora debe ir a los videos que ya probaste.',
        ],
      ),
      cursoTikTok(
        'tt-avanzado',
        'Estrategia avanzada de TikTok Shop',
        45,
        'Advance your TikTok Shop strategy',
        'Cuando ya vendes, la pregunta es cómo escalar: más creadores, campañas pagadas sobre los videos ganadores y fechas especiales.',
        [
          'Identifica tus 3 videos con más ventas y ponles publicidad.',
          'Prepara inventario para las fechas fuertes de EE. UU. (Black Friday, Navidad, regreso a clases).',
          'En la calculadora de Easycomex marca las fechas especiales y mira cómo cambia tu flujo de caja.',
        ],
      ),
      {
        id: 'tt-certificacion',
        titulo: 'La certificación oficial de TikTok (opcional)',
        minutos: 110,
        bloques: [
          { t: 'p', texto: 'TikTok entrega la certificación «TikTok Media Buying Professional» a quien aprueba su examen supervisado de 110 minutos. Está pensada para quien ya maneja campañas en el administrador de anuncios de TikTok (TikTok recomienda al menos un año de experiencia).' },
          { t: 'lista', items: [
            'Primero termina los cursos de esta ruta.',
            'TikTok ofrece una guía de estudio y dos exámenes de práctica: hazlos antes del examen real.',
            'La certificación dura dos años y se puede compartir en LinkedIn.',
            'Ese certificado lo emite TikTok en su sitio; el de Easycomex lo ganas en el módulo «Qué vender».',
          ] },
          { t: 'accion', texto: 'Ver la certificación en TikTok Academy', href: CERTIFICACION_TIKTOK, externo: true },
        ],
      },
    ],
  },
  {
    id: 'que-vender',
    titulo: 'Qué vender: decide con datos, no con intuición',
    descripcion: 'Cómo encontrar un producto que ya se está vendiendo en EE. UU., validar la demanda, estudiar a la competencia y llegar a números antes de invertir. Con evaluación y certificado de Easycomex.',
    gratis: false,
    certifica: true,
    lecciones: [
      {
        id: 'qv-datos',
        titulo: 'Por qué decidir con datos',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'El error más caro al exportar es fabricar primero y preguntar después. La mayoría de marcas que no venden en EE. UU. no tienen un mal producto: eligieron uno sin demanda comprobada o con un margen que no aguanta las comisiones, el flete y el arancel.' },
          { t: 'p', texto: 'Decidir con datos es responder cuatro preguntas antes de invertir:' },
          { t: 'lista', items: [
            '¿Ya se vende algo parecido en EE. UU.? (demanda)',
            '¿Cuánto vende y a qué precio? (tamaño y precio de referencia)',
            '¿Quién lo vende y cómo lo promociona? (competencia y contenido)',
            '¿Me deja dinero con todos los costos? (números)',
          ] },
          { t: 'tip', texto: 'Una buena señal no es «nadie lo vende», es «se vende mucho y yo lo puedo hacer distinto o mejor».' },
        ],
      },
      {
        id: 'qv-tiktok',
        titulo: 'Encontrar productos en tendencia en TikTok Shop',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'La inteligencia de mercado de Easycomex te muestra los productos que más venden en TikTok Shop de EE. UU.: ventas del último mes, ingresos, precio, crecimiento y los creadores que los mueven.' },
          { t: 'lista', items: [
            'Busca tu categoría en palabras simples (ej.: «shampoo», «fajas», «café»).',
            'Ordena por ventas, no por vistas: muchas vistas sin ventas es entretenimiento, no demanda.',
            'Mira el crecimiento: un producto que crece mes a mes vale más que uno grande que se está cayendo.',
            'Anota el precio de los 5 más vendidos: ese es el rango que acepta el cliente.',
          ] },
          { t: 'tip', texto: 'Cada cuenta tiene consultas gratis todos los días; si necesitas más, cada consulta usa un token.' },
          { t: 'accion', texto: 'Buscar en TikTok Shop con Marco Polo', href: '/#inteligencia' },
        ],
      },
      {
        id: 'qv-amazon',
        titulo: 'Validar la demanda en Amazon',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Amazon es la otra mitad de la foto: allí el cliente busca lo que ya sabe que quiere. Si un producto vende en TikTok Shop y también en Amazon, la demanda es real y no una moda de una semana.' },
          { t: 'lista', items: [
            'Compara las ventas estimadas del mes de las marcas líderes.',
            'Revisa el precio y la calificación: un mercado con productos de 3 estrellas es una oportunidad para uno mejor.',
            'Fíjate cuántas marcas se reparten las ventas: si una sola tiene casi todo, entrar es más difícil.',
          ] },
          { t: 'accion', texto: 'Buscar en Amazon con Marco Polo', href: '/#inteligencia' },
        ],
      },
      {
        id: 'qv-competencia',
        titulo: 'Estudiar a la competencia y los videos que venden',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Tu competencia ya pagó por aprender qué funciona. En la sección de videos que venden ves los videos con más ventas de tu categoría, cuánto vendieron y su guion.' },
          { t: 'lista', items: [
            'Mira cuánto vende cada mil vistas: dice si el video vende o solo entretiene.',
            'Copia la estructura, no el video: el gancho, el orden y el llamado a la acción.',
            'Saca el guion y adáptalo a tu producto y a tu marca.',
            'Si no quieres grabar, conviértelo en un video con avatar con IA.',
          ] },
          { t: 'accion', texto: 'Ver los videos que venden', href: '/virales' },
        ],
      },
      {
        id: 'qv-filtro',
        titulo: 'El filtro del producto: ¿se puede exportar y deja margen?',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Un producto que se vende no siempre es uno que tú puedas vender. Pásalo por este filtro antes de enamorarte:' },
          { t: 'lista', items: [
            'Margen: el precio de venta debe ser al menos 3 a 4 veces el costo de fabricarlo.',
            'Peso y tamaño: lo liviano y pequeño viaja barato; lo pesado se come el margen en flete.',
            'Arancel: busca la partida arancelaria y la tarifa de EE. UU. (Easycomex la sugiere leyendo la etiqueta).',
            'Regulación: alimentos, cosméticos y suplementos pasan por la FDA; revisa requisitos antes de producir.',
            'Diferencia: ¿por qué te comprarían a ti? Origen, ingrediente, diseño o precio.',
          ] },
          { t: 'accion', texto: 'Analizar mi producto (partida y arancel)', href: '/analizar' },
        ],
      },
      {
        id: 'qv-numeros',
        titulo: 'Del dato a la decisión: los números',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Con el precio de referencia, el costo, el canal y el arancel ya puedes hacer los números. El análisis financiero de Easycomex calcula mes a mes cuánto cuesta cada unidad puesta en EE. UU., cuánto deja y desde cuándo recuperas la inversión.' },
          { t: 'lista', items: [
            'Elige el canal (TikTok Shop, Amazon o tu página): cada uno cobra una comisión distinta.',
            'Pon un presupuesto de publicidad realista: cada canal requiere una inversión diferente en pauta.',
            'Mira el punto de equilibrio: las unidades al mes con las que el mes cierra en positivo.',
            'Si no hay punto de equilibrio, sube el precio, baja el costo o cambia de producto.',
          ] },
          { t: 'tip', texto: 'Decide con el escenario conservador: si el negocio funciona ahí, el optimista es ganancia extra.' },
          { t: 'accion', texto: 'Hacer el análisis financiero', href: '/roi' },
        ],
      },
    ],
  },
];

/** La evaluación del módulo «Qué vender». Se aprueba con 8 de 10. */
export const EXAMEN: Pregunta[] = [
  { id: 'e1', texto: '¿Cuál es la mejor señal de que un producto tiene demanda en EE. UU.?', opciones: ['Que nadie lo vende todavía', 'Que ya se vende mucho y lo puedes hacer distinto o mejor', 'Que tiene muchas vistas en un video', 'Que a tu familia le gusta'], correcta: 1 },
  { id: 'e2', texto: 'En TikTok Shop, ¿qué conviene mirar primero para medir demanda?', opciones: ['Las vistas de los videos', 'Los seguidores de la marca', 'Las ventas y su crecimiento', 'La cantidad de comentarios'], correcta: 2 },
  { id: 'e3', texto: '¿Para qué sirve anotar el precio de los 5 productos más vendidos?', opciones: ['Para copiarlo exacto', 'Para conocer el rango de precio que acepta el cliente', 'No sirve para nada', 'Para calcular el arancel'], correcta: 1 },
  { id: 'e4', texto: 'Si un producto vende en TikTok Shop y también en Amazon…', opciones: ['Es una moda de una semana', 'La demanda es más sólida', 'Ya no hay espacio para nadie más', 'Solo sirve para Amazon'], correcta: 1 },
  { id: 'e5', texto: '¿Qué dice la métrica de ventas por cada mil vistas de un video?', opciones: ['Si el video vende o solo entretiene', 'Cuántos seguidores ganó', 'Cuánto costó hacerlo', 'Cuánto dura el video'], correcta: 0 },
  { id: 'e6', texto: 'Al estudiar los videos de la competencia, lo correcto es…', opciones: ['Descargar el video y publicarlo igual', 'Copiar la estructura (gancho, orden, llamado a la acción) y adaptarla', 'Ignorarlos', 'Hacer lo contrario'], correcta: 1 },
  { id: 'e7', texto: 'Como regla general, el precio de venta debería ser…', opciones: ['Igual al costo', 'El doble del costo', 'De 3 a 4 veces el costo de fabricarlo', 'Menor que el de la competencia siempre'], correcta: 2 },
  { id: 'e8', texto: '¿Por qué importa el peso del producto?', opciones: ['No importa', 'Porque el flete puede comerse el margen', 'Porque Amazon no acepta productos livianos', 'Solo por el empaque'], correcta: 1 },
  { id: 'e9', texto: 'Un cosmético o un alimento que vas a vender en EE. UU.…', opciones: ['No necesita nada especial', 'Debe revisar los requisitos de la FDA antes de producir', 'Solo necesita el registro de la marca', 'Paga cero arancel siempre'], correcta: 1 },
  { id: 'e10', texto: 'Si el análisis financiero no muestra punto de equilibrio, ¿qué haces?', opciones: ['Igual lo lanzo', 'Subo el precio, bajo el costo o cambio de producto', 'Aumento la publicidad sin cambiar nada más', 'Espero a que mejore solo'], correcta: 1 },
];

export const APROBAR_CON = 8;
export const NOMBRE_CERTIFICADO = 'Qué vender en EE. UU.: decisiones con datos';

export const moduloDe = (id: string) => MODULOS.find((m) => m.id === id) ?? null;
export const leccionDe = (m: Modulo, id: string) => m.lecciones.find((l) => l.id === id) ?? null;

/** Corrige la evaluación: cuántas acertó (las respuestas faltantes cuentan como malas). */
export function corregir(respuestas: Record<string, number>): { aciertos: number; total: number; aprobado: boolean } {
  const aciertos = EXAMEN.filter((p) => respuestas[p.id] === p.correcta).length;
  return { aciertos, total: EXAMEN.length, aprobado: aciertos >= APROBAR_CON };
}
