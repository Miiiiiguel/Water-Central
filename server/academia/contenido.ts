// El contenido de la Academia Easycomex. Vive en el servidor: las
// lecciones del módulo de pago y las respuestas de la evaluación no viajan
// al navegador de quien no lo ha desbloqueado. Todo se estudia dentro de
// Easycomex: los botones de las lecciones llevan solo a herramientas de la
// app, nunca a otro sitio.
//
// Módulo 1 (gratis): TikTok Shop desde cero para marcas latinas. Al
// aprobar su evaluación, Easycomex entrega su certificado, y el paso
// siguiente es la certificación oficial de TikTok, que solo entrega TikTok
// en su sitio (es el único enlace que sale de Easycomex).
// Módulo 2 (pago): qué vender, decidido con datos, con su certificado.

export type Bloque =
  | { t: 'p'; texto: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tip'; texto: string }
  /** Un botón a una herramienta de la app (ruta interna). */
  | { t: 'accion'; texto: string; href: string };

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
  /** El nombre del programa que sale en el certificado. */
  certificado: string;
  lecciones: Leccion[];
  /**
   * Lo que sigue al aprobar: se muestra junto al certificado. Es lo único
   * que puede llevar fuera de Easycomex (la certificación oficial de TikTok
   * solo la entrega TikTok).
   */
  siguiente?: { titulo: string; texto: string; puntos: string[]; boton: string; href: string };
}

export interface Pregunta {
  id: string;
  texto: string;
  opciones: string[];
  /** Índice de la opción correcta. Nunca sale del servidor. */
  correcta: number;
}

export const MODULOS: Modulo[] = [
  {
    id: 'ruta-tiktok',
    titulo: 'TikTok Shop desde cero para marcas latinas',
    descripcion: 'Cómo funciona TikTok, cómo abrir y preparar tu tienda, cómo hacer videos que venden, trabajar con creadores y escalar con publicidad. Todo pensado para una marca latina que quiere vender en EE. UU.',
    gratis: true,
    certifica: true,
    certificado: 'TikTok Shop para marcas latinas',
    siguiente: {
      titulo: 'Siguiente nivel: la certificación oficial de TikTok',
      texto: 'Con el certificado de Easycomex ya tienes las bases. Si además quieres la certificación oficial de TikTok («TikTok Media Buying Professional»), esa la entrega TikTok directamente, después de aprobar su examen en su sitio.',
      puntos: [
        'Es un examen supervisado de unos 110 minutos, en el sitio de TikTok.',
        'Está pensado para quien ya maneja campañas de publicidad en TikTok; TikTok recomienda al menos un año de experiencia.',
        'TikTok ofrece una guía de estudio y exámenes de práctica antes del examen real.',
        'La certificación dura dos años y se puede agregar a LinkedIn.',
      ],
      boton: 'Ir a la certificación oficial de TikTok',
      href: 'https://www.tiktokacademy.com/student/path/2552988-certification-exam-prep',
    },
    lecciones: [
      {
        id: 'tt-basicos',
        titulo: 'Cómo decide TikTok a quién le muestra tu video',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'En TikTok no importa cuántos seguidores tengas: cada video compite por sí solo. TikTok se lo muestra primero a un grupo pequeño y, si ese grupo lo ve completo, lo comenta, lo guarda o lo comparte, se lo muestra a un grupo más grande. Así un video de una marca nueva puede llegar a millones.' },
          { t: 'lista', items: [
            'Retención: cuánta gente lo ve hasta el final. Es la señal más fuerte.',
            'Interacción: comentarios, guardados y compartidos pesan más que los «me gusta».',
            'Relevancia: TikTok entiende de qué trata tu video por lo que dices, el texto en pantalla y los hashtags.',
            'Constancia: las cuentas que publican seguido le dan a TikTok más oportunidades de encontrar su público.',
          ] },
          { t: 'tip', texto: 'Tu primer objetivo no es «hacerse viral», es entender qué formatos funcionan en tu categoría. Por eso empezamos mirando lo que ya vende.' },
          { t: 'accion', texto: 'Ver los videos que más venden', href: '/virales' },
        ],
      },
      {
        id: 'tt-shop',
        titulo: 'Qué es TikTok Shop y cómo se vende ahí',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'TikTok Shop es la tienda dentro de la app: el cliente ve un video, toca el producto y compra sin salir de TikTok. Para una marca que exporta es la forma más rápida de probar si un producto se vende en EE. UU.' },
          { t: 'p', texto: 'Hay tres lugares donde se vende:' },
          { t: 'lista', items: [
            'Videos con el producto etiquetado: la mayoría de las ventas vienen de aquí.',
            'Transmisiones en vivo: muestras el producto en tiempo real y respondes preguntas.',
            'La vitrina de la tienda: donde el cliente ve todo tu catálogo.',
          ] },
          { t: 'p', texto: 'Para vender en TikTok Shop de EE. UU. necesitas una empresa (en EE. UU. o en tu país, según el programa), una cuenta bancaria para recibir los pagos e inventario en EE. UU. para despachar rápido.' },
          { t: 'tip', texto: 'TikTok cobra una comisión por cada venta y los creadores afiliados cobran la suya. Ponlas en el análisis financiero antes de fijar el precio.' },
          { t: 'accion', texto: 'Calcular si mi producto deja margen', href: '/roi' },
        ],
      },
      {
        id: 'tt-tienda',
        titulo: 'Preparar la tienda: catálogo, precios y envíos',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Una tienda bien armada convierte más visitas en compras. Antes de publicar el primer video, revisa:' },
          { t: 'lista', items: [
            'Fotos: fondo limpio, el producto en uso y una foto con su tamaño real.',
            'Título: qué es, para qué sirve y su diferencial, con las palabras que el cliente buscaría.',
            'Precio: dentro del rango de los productos que más venden en tu categoría.',
            'Envío: el cliente de EE. UU. espera recibir en pocos días; por eso el inventario debe estar allá.',
            'Reseñas: las primeras ventas y reseñas son las que más cuestan; los creadores ayudan a conseguirlas.',
          ] },
          { t: 'tip', texto: 'Si aún no tienes la partida arancelaria del producto, sácala antes de enviar mercancía: define el arancel que pagarás al entrar a EE. UU.' },
          { t: 'accion', texto: 'Analizar mi producto', href: '/analizar' },
        ],
      },
      {
        id: 'tt-planeacion',
        titulo: 'Planear un video que vende',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Los videos que venden siguen casi siempre la misma estructura:' },
          { t: 'lista', items: [
            'Gancho (0 a 2 segundos): una frase o imagen que detenga el dedo. Ej.: «Esto me cambió el pelo en una semana».',
            'Problema: lo que le pasa a quien mira.',
            'Producto en acción: cómo lo resuelve, mostrado, no contado.',
            'Prueba: antes y después, resultado o reacción real.',
            'Llamado a comprar: «tócalo abajo» o «está en la tienda».',
          ] },
          { t: 'tip', texto: 'Escribe tres ganchos distintos para el mismo video y prueba los tres. El gancho decide si alguien se queda.' },
          { t: 'accion', texto: 'Sacar el guion de un video que vende', href: '/virales' },
        ],
      },
      {
        id: 'tt-produccion',
        titulo: 'Grabar sin estudio (o sin salir en cámara)',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'En TikTok lo que parece natural vende más que lo que parece publicidad. Con un celular basta:' },
          { t: 'lista', items: [
            'Vertical, con buena luz (frente a una ventana) y sonido claro.',
            'El producto en la mano y en uso, no sobre una mesa.',
            'Subtítulos siempre: mucha gente ve sin sonido.',
            'Entre 15 y 45 segundos para empezar.',
          ] },
          { t: 'p', texto: 'Si no quieres salir en cámara, en Easycomex puedes crear un video con un avatar con IA a partir del guion.' },
          { t: 'accion', texto: 'Crear un video con IA', href: '/virales' },
        ],
      },
      {
        id: 'tt-creadores',
        titulo: 'Trabajar con creadores afiliados',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Los creadores afiliados hacen videos de tu producto y cobran una comisión solo cuando venden. Es la forma más barata de tener mucho contenido sin pagar por adelantado.' },
          { t: 'lista', items: [
            'Busca creadores que ya vendan productos parecidos al tuyo, no los que tienen más seguidores.',
            'Envíales muestras gratis: es lo que más acelera las primeras ventas.',
            'Dales un guion base, pero déjalos hablar con su estilo.',
            'Mide cuánto vende cada creador y concentra las muestras en los que funcionan.',
          ] },
          { t: 'tip', texto: 'La comisión del creador sale de tu margen: inclúyela en el canal de ventas del análisis financiero.' },
        ],
      },
      {
        id: 'tt-iteracion',
        titulo: 'Medir y mejorar lo que funciona',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'El primer video casi nunca es el que vende. Publica, mide y repite lo que funcionó con variaciones.' },
          { t: 'lista', items: [
            'Cuánta gente pasa de los 3 primeros segundos: mide el gancho.',
            'Cuánta llega al final: mide el contenido.',
            'Cuántas ventas por cada mil vistas: mide si el video vende o solo entretiene.',
            'Cambia una sola cosa por versión: el gancho, el orden o el llamado a comprar.',
          ] },
          { t: 'accion', texto: 'Comparar con los videos que más venden', href: '/virales' },
        ],
      },
      {
        id: 'tt-avanzado',
        titulo: 'Escalar: publicidad y fechas fuertes',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Cuando ya tienes ventas, la pregunta es cómo crecer sin perder margen.' },
          { t: 'lista', items: [
            'Pon publicidad solo sobre los videos que ya vendieron solos: así pagas por algo probado.',
            'Sube el presupuesto poco a poco y mira el costo por venta, no las vistas.',
            'Prepara inventario para las fechas fuertes de EE. UU.: Black Friday, Cyber Monday, Navidad y regreso a clases.',
            'Lleva tu flujo de caja mes a mes: crecer también exige más inventario por adelantado.',
          ] },
          { t: 'tip', texto: 'En el análisis financiero puedes marcar las fechas especiales y ver cómo cambian tus ventas y tu caja.' },
          { t: 'accion', texto: 'Hacer mi análisis financiero', href: '/roi' },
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
    certificado: 'Qué vender en EE. UU.: decisiones con datos',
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

/** La evaluación del módulo de TikTok Shop. */
export const EXAMEN_TIKTOK: Pregunta[] = [
  { id: 't1', texto: '¿Qué señal pesa más para que TikTok le muestre tu video a más gente?', opciones: ['La cantidad de seguidores', 'Que la gente lo vea hasta el final', 'Usar muchos hashtags', 'Publicarlo a medianoche'], correcta: 1 },
  { id: 't2', texto: 'En TikTok, una marca nueva sin seguidores…', opciones: ['No puede llegar a mucha gente', 'Puede llegar a millones si el video retiene', 'Debe comprar seguidores primero', 'Solo vende con transmisiones en vivo'], correcta: 1 },
  { id: 't3', texto: '¿De dónde vienen la mayoría de las ventas en TikTok Shop?', opciones: ['De la vitrina de la tienda', 'De los videos con el producto etiquetado', 'De los mensajes directos', 'De correos electrónicos'], correcta: 1 },
  { id: 't4', texto: '¿Por qué conviene tener el inventario en EE. UU.?', opciones: ['Porque el cliente espera recibir en pocos días', 'Porque es obligatorio para abrir la cuenta', 'Para no pagar arancel', 'No importa dónde esté'], correcta: 0 },
  { id: 't5', texto: '¿Qué debe pasar en los primeros 2 segundos de un video que vende?', opciones: ['Mostrar el logo de la marca', 'Un gancho que detenga a quien mira', 'Decir el precio', 'Una introducción larga'], correcta: 1 },
  { id: 't6', texto: '¿Cuál es el orden de un video que vende?', opciones: ['Precio, logo, despedida', 'Gancho, problema, producto en acción, prueba, llamado a comprar', 'Historia de la empresa y luego el producto', 'Solo el producto girando'], correcta: 1 },
  { id: 't7', texto: '¿Por qué poner subtítulos siempre?', opciones: ['Porque TikTok lo exige', 'Porque mucha gente ve los videos sin sonido', 'Para ocupar la pantalla', 'No hacen falta'], correcta: 1 },
  { id: 't8', texto: '¿Cómo cobran los creadores afiliados?', opciones: ['Un pago fijo por adelantado', 'Una comisión solo cuando venden', 'Por cada vista', 'No cobran'], correcta: 1 },
  { id: 't9', texto: 'Para medir si un video vende o solo entretiene, mira…', opciones: ['Los «me gusta»', 'Las ventas por cada mil vistas', 'Los seguidores nuevos', 'La duración'], correcta: 1 },
  { id: 't10', texto: '¿A qué videos conviene ponerles publicidad?', opciones: ['A los que todavía no se han publicado', 'A los que ya vendieron solos', 'A todos por igual', 'A los más largos'], correcta: 1 },
];

/** La evaluación del módulo «Qué vender». */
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

/** Se aprueba con 8 de 10. */
export const APROBAR_CON = 8;

export const examenDe = (moduloId: string): Pregunta[] => (moduloId === 'ruta-tiktok' ? EXAMEN_TIKTOK : moduloId === 'que-vender' ? EXAMEN : []);

export const moduloDe = (id: string) => MODULOS.find((m) => m.id === id) ?? null;
export const leccionDe = (m: Modulo, id: string) => m.lecciones.find((l) => l.id === id) ?? null;

/** Corrige la evaluación de un módulo (las respuestas faltantes cuentan como malas). */
export function corregir(examen: Pregunta[], respuestas: Record<string, number>): { aciertos: number; total: number; aprobado: boolean } {
  const aciertos = examen.filter((p) => respuestas[p.id] === p.correcta).length;
  return { aciertos, total: examen.length, aprobado: aciertos >= APROBAR_CON };
}
