// El contenido de la Academia Easycomex. Vive en el servidor: las
// lecciones del módulo de pago y las respuestas de la evaluación no viajan
// al navegador de quien no lo ha desbloqueado. Todo se estudia dentro de
// Easycomex: los botones de las lecciones llevan solo a herramientas de la
// app, nunca a otro sitio.
//
// La academia es para vender en cualquier país, no solo en EE. UU.
// Módulo 1 (gratis): TikTok Shop desde cero para marcas. Al
// aprobar su evaluación, Easycomex entrega su certificado, y el paso
// siguiente es la certificación oficial de TikTok, que solo entrega TikTok
// en su sitio (es el único enlace que sale de Easycomex).
// Módulo 2 (pago): creadores de contenido para TikTok Shop, con su certificado.
// Módulo 3 (pago): qué vender, decidido con datos, con su certificado.
// Módulo 4 (pago, mismo desbloqueo): vender en Amazon en cualquier país, con su certificado.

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
  id: 'ruta-tiktok' | 'creadores' | 'que-vender' | 'amazon';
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
    titulo: 'TikTok para marcas: el programa completo',
    descripcion: 'Los mismos cursos y temas de la academia oficial de TikTok, en el mismo orden, explicados en español por Easycomex y con ejemplos para marcas que venden en cualquier país donde está TikTok Shop: lo básico, cada objetivo de publicidad, creatividad, seguridad de marca, crecimiento orgánico, estrategias avanzadas, soluciones con IA y la preparación para la certificación oficial.',
    gratis: true,
    certifica: true,
    certificado: 'TikTok para marcas: ventas y publicidad',
    siguiente: {
      titulo: 'Siguiente nivel: la certificación oficial de TikTok',
      texto: 'Con este programa ya cubriste los temas que evalúa la certificación oficial de TikTok («TikTok Media Buying Professional»). Esa certificación la entrega TikTok directamente, después de aprobar su examen en su sitio.',
      puntos: [
        'Es un examen supervisado de unos 110 minutos, en el sitio de TikTok.',
        'TikTok recomienda tener al menos un año manejando campañas en su administrador de anuncios.',
        'TikTok ofrece una guía de estudio y exámenes de práctica antes del examen real.',
        'La certificación dura dos años y se puede agregar a LinkedIn.',
      ],
      boton: 'Ir a la certificación oficial de TikTok',
      href: 'https://www.tiktokacademy.com/student/path/2552988-certification-exam-prep',
    },
    lecciones: [
      {
        id: 'tt-basicos',
        titulo: '1. Lo básico de TikTok y de su publicidad',
        minutos: 15,
        bloques: [
          { t: 'p', texto: 'En TikTok cada video compite por sí solo: no importa cuántos seguidores tengas. TikTok se lo muestra a un grupo pequeño y, si lo ven completo, lo comentan, lo guardan o lo comparten, se lo muestra a más gente. Por eso una marca nueva puede llegar a millones de personas.' },
          { t: 'p', texto: 'La publicidad se maneja en el administrador de anuncios de TikTok (TikTok Ads Manager). Toda cuenta tiene la misma estructura de tres niveles:' },
          { t: 'lista', items: [
            'Campaña: define el objetivo (qué quieres lograr) y puede tener un presupuesto total.',
            'Grupo de anuncios: define a quién (ubicación, edad, intereses), dónde, cuándo, cuánto (presupuesto y puja) y para qué optimiza la entrega.',
            'Anuncio: el video, el texto, la identidad (tu cuenta) y el botón de acción.',
          ] },
          { t: 'p', texto: 'Los objetivos se agrupan según la etapa del cliente:' },
          { t: 'lista', items: [
            'Reconocimiento: alcance (que te vea la mayor cantidad de personas).',
            'Consideración: tráfico, reproducciones de video, interacción con la comunidad, instalaciones de apps y generación de clientes potenciales.',
            'Conversión: ventas en tu sitio web, en tu app o en TikTok Shop.',
          ] },
          { t: 'p', texto: 'Formatos más usados: anuncios en el feed (aparecen entre los videos del «Para ti»), Spark Ads (promocionas un video orgánico tuyo o de un creador, con sus comentarios y «me gusta») y formatos de gran alcance para lanzamientos, como el primer video al abrir la app.' },
          { t: 'tip', texto: 'Regla de oro de TikTok: «haz TikToks, no anuncios». Los anuncios que parecen videos normales funcionan mejor que los que parecen comerciales de televisión.' },
          { t: 'accion', texto: 'Ver los videos que más venden', href: '/virales' },
        ],
      },
      {
        id: 'tt-marca',
        titulo: '2. Construir tu marca',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Antes de vender, la gente tiene que conocerte. Las campañas de marca buscan que muchas personas te vean y te recuerden.' },
          { t: 'lista', items: [
            'Objetivo «Alcance»: llegar al mayor número de personas únicas con un presupuesto; se controla cuántas veces ve el anuncio cada persona (frecuencia).',
            'Objetivo «Reproducciones de video»: que vean tu video, contando reproducciones de 2 o 6 segundos o completas.',
            'Objetivo «Interacción con la comunidad»: ganar seguidores o visitas a tu perfil.',
            'Compra reservada: para lanzamientos grandes se puede reservar alcance y frecuencia por adelantado, con precio fijo.',
          ] },
          { t: 'p', texto: 'Cómo se mide: alcance, frecuencia, costo por mil impresiones (CPM), tasa de reproducción completa y, en campañas grandes, estudios de recordación de marca que comparan a quien vio el anuncio con quien no.' },
          { t: 'tip', texto: 'Cuando llegas a otro país, cuenta tu origen: «café de una finca familiar en Huila» es un diferencial que se recuerda en cualquier mercado.' },
        ],
      },
      {
        id: 'tt-web',
        titulo: '3. Ventas en tu sitio web',
        minutos: 15,
        bloques: [
          { t: 'p', texto: 'Si vendes en tu propia página (por ejemplo Shopify), TikTok necesita saber quién compró después de ver tu anuncio. Para eso se instala el píxel de TikTok y, mejor aún, la conexión de servidor a servidor (Events API). Se recomienda usar los dos juntos para no perder datos.' },
          { t: 'lista', items: [
            'Eventos estándar que debes medir: ver contenido, agregar al carrito, iniciar pago y compra completada.',
            'Coincidencia avanzada: enviar correo o teléfono cifrados para reconocer a más compradores.',
            'Objetivo de la campaña: «Ventas» (conversiones en el sitio web), optimizando para el evento de compra.',
            'Atribución: TikTok cuenta una venta si la persona hizo clic en los últimos días o vio el anuncio el último día; la ventana se configura.',
          ] },
          { t: 'p', texto: 'Fase de aprendizaje: cada grupo de anuncios nuevo pasa unos días aprendiendo a quién mostrarle el anuncio. Sale de esa fase al juntar alrededor de 50 conversiones en una semana. Mientras tanto no conviene hacer cambios grandes de presupuesto, segmentación o creatividad.' },
          { t: 'lista', items: [
            'Puja de entrega máxima: TikTok gasta todo el presupuesto buscando el mayor número de resultados.',
            'Límite de costo: le pides que el costo promedio por resultado quede cerca de un valor.',
            'Límite de puja: no paga más de cierto valor en cada subasta (más control, menos volumen).',
            'Retorno mínimo (ROAS): optimiza por valor de compra para cumplir un retorno sobre la inversión.',
          ] },
          { t: 'accion', texto: 'Calcular mi retorno de inversión', href: '/roi' },
        ],
      },
      {
        id: 'tt-app',
        titulo: '4. Promocionar tu app',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Si tu marca tiene una app, las campañas de promoción de apps buscan instalaciones o acciones dentro de la app (registrarse, comprar).' },
          { t: 'lista', items: [
            'Se mide con un SDK o con una herramienta de medición de apps (MMP) conectada a TikTok.',
            'Se puede optimizar por instalación, por un evento dentro de la app o por el valor de las compras.',
            'También existen campañas para volver a atraer a quien ya instaló la app y dejó de usarla.',
            'En iOS, las reglas de privacidad de Apple limitan los datos; TikTok tiene campañas especiales para eso.',
          ] },
          { t: 'tip', texto: 'La mayoría de marcas de producto físico no necesita app: con TikTok Shop o tu página web es suficiente.' },
        ],
      },
      {
        id: 'tt-leads',
        titulo: '5. Generar y contactar clientes potenciales',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Para negocios que venden al por mayor, a distribuidores o servicios, el objetivo es conseguir datos de contacto, no una venta inmediata.' },
          { t: 'lista', items: [
            'Formulario instantáneo: se abre dentro de TikTok, ya lleno con los datos del usuario; es el más rápido.',
            'Formulario en tu sitio web: el usuario va a tu página y deja sus datos allí.',
            'Anuncios de mensajes: abren una conversación directa contigo (en TikTok o en otra app de mensajería).',
            'Los contactos se descargan o se conectan a tu sistema de ventas (CRM) para responder rápido.',
          ] },
          { t: 'tip', texto: 'Contesta en minutos, no en días: un cliente potencial se enfría muy rápido.' },
        ],
      },
      {
        id: 'tt-shop',
        titulo: '6. Promocionar tu TikTok Shop',
        minutos: 15,
        bloques: [
          { t: 'p', texto: 'TikTok Shop es la tienda dentro de la app: el cliente ve el video, toca el producto y compra sin salir de TikTok. Se vende en tres lugares: videos con el producto etiquetado, transmisiones en vivo y la vitrina de la tienda.' },
          { t: 'lista', items: [
            'TikTok Shop funciona en varios países de América, Europa y Asia (entre ellos EE. UU., México, Brasil, Reino Unido y España). En cada uno necesitas una empresa habilitada para el programa, una cuenta para recibir pagos e inventario en ese país para despachar en pocos días.',
            'Catálogo: fotos limpias, el producto en uso, título con las palabras que el cliente busca y precio dentro del rango de los que más venden.',
            'Creadores afiliados: hacen videos de tu producto y cobran comisión solo por venta. Envíales muestras: es lo que más acelera las primeras ventas.',
            'Publicidad: las campañas automáticas de TikTok Shop (GMV Max) usan tus videos y los de tus afiliados y optimizan por ventas en la tienda; tú pones el presupuesto y el retorno que buscas.',
            'En vivo: las transmisiones con ofertas por tiempo limitado se pueden promocionar con publicidad mientras ocurren.',
          ] },
          { t: 'tip', texto: 'TikTok cobra comisión por venta y el creador también. Mete las dos en el análisis financiero antes de fijar el precio.' },
          { t: 'accion', texto: 'Calcular si mi producto deja margen', href: '/roi' },
        ],
      },
      {
        id: 'tt-busqueda',
        titulo: '7. Que te encuentren con la búsqueda',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Mucha gente usa TikTok como buscador («mejor protector solar», «café colombiano»). Los anuncios de búsqueda aparecen en esos resultados.' },
          { t: 'lista', items: [
            'Se pueden activar junto con tus anuncios del feed o como campaña de búsqueda aparte con palabras clave.',
            'Usa en el video y en el texto las palabras que tu cliente escribiría.',
            'Revisa el reporte de términos de búsqueda y excluye los que no te sirven.',
          ] },
          { t: 'tip', texto: 'Di el nombre del producto en voz alta en el video: TikTok entiende lo que se dice y lo usa para mostrarlo en búsquedas.' },
        ],
      },
      {
        id: 'tt-auto',
        titulo: '8. Anuncios con catálogo (el caso de los autos)',
        minutos: 6,
        bloques: [
          { t: 'p', texto: 'TikTok tiene campañas especiales para concesionarios de vehículos: suben su inventario como catálogo y TikTok arma anuncios con cada auto, su precio y su ubicación. La idea es la misma que los anuncios de catálogo para cualquier tienda.' },
          { t: 'lista', items: [
            'Un catálogo es tu lista de productos (foto, precio, disponibilidad) conectada a TikTok.',
            'Con el catálogo, TikTok muestra a cada persona los productos que más le pueden interesar.',
            'Se usa mucho para volver a mostrar productos a quien ya los vio en tu sitio.',
          ] },
        ],
      },
      {
        id: 'tt-planeacion',
        titulo: '9. Planear la creatividad',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'La creatividad es lo que más pesa en el resultado de una campaña. Antes de grabar, planea:' },
          { t: 'lista', items: [
            'Gancho (primeros 2 a 3 segundos): una frase o imagen que detenga a quien mira.',
            'Problema: lo que le pasa a tu cliente.',
            'Producto en acción: cómo lo resuelve, mostrado y no contado.',
            'Prueba: antes y después, resultado o reacción real.',
            'Llamado a la acción: «tócalo abajo», «está en la tienda».',
          ] },
          { t: 'p', texto: 'Busca inspiración en lo que ya funciona: el centro creativo de TikTok muestra los anuncios con mejor desempeño, las canciones y los hashtags en tendencia por país y categoría.' },
          { t: 'tip', texto: 'Escribe tres ganchos distintos para el mismo video y pruébalos.' },
          { t: 'accion', texto: 'Sacar el guion de un video que vende', href: '/virales' },
        ],
      },
      {
        id: 'tt-produccion',
        titulo: '10. Producir los videos',
        minutos: 10,
        bloques: [
          { t: 'lista', items: [
            'Formato vertical 9:16, en alta resolución, ocupando toda la pantalla.',
            'Con sonido: en TikTok la mayoría ve con sonido; usa voz, música en tendencia o efectos.',
            'Subtítulos y texto en pantalla igual, para quien ve sin sonido.',
            'Personas reales hablando a cámara y el producto en la mano y en uso.',
            'Duración: lo justo para contar la historia; entre 15 y 45 segundos suele funcionar bien.',
            'Deja libres los bordes de la pantalla, donde TikTok pone botones y textos.',
          ] },
          { t: 'p', texto: 'Si no tienes quién grabe, puedes trabajar con creadores (TikTok tiene su propio mercado de creadores) o, en Easycomex, crear un video con un avatar con IA a partir del guion.' },
          { t: 'accion', texto: 'Crear un video con IA', href: '/virales' },
        ],
      },
      {
        id: 'tt-iteracion',
        titulo: '11. Mejorar la creatividad',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Los videos se «cansan»: después de un tiempo la misma audiencia deja de reaccionar y el costo sube. Por eso hay que renovar la creatividad seguido.' },
          { t: 'lista', items: [
            'Mide la retención a los 2 y 6 segundos (el gancho) y cuánta gente llega al final (el contenido).',
            'Mide la tasa de clics y el costo por resultado.',
            'Prueba una cosa a la vez: otro gancho, otro orden, otro llamado a la acción.',
            'Usa pruebas divididas (A/B) del administrador de anuncios para comparar con rigor.',
            'Ten varios anuncios activos por grupo de anuncios para que TikTok elija el mejor.',
          ] },
          { t: 'accion', texto: 'Comparar con los videos que más venden', href: '/virales' },
        ],
      },
      {
        id: 'tt-seguridad',
        titulo: '12. Mantener tu marca segura y auténtica',
        minutos: 8,
        bloques: [
          { t: 'lista', items: [
            'Todo anuncio pasa por revisión: debe cumplir las políticas de publicidad de TikTok (nada engañoso, promesas de salud sin respaldo ni productos prohibidos).',
            'Algunas categorías tienen reglas especiales: suplementos, cosméticos con afirmaciones, alcohol, finanzas.',
            'Filtro de inventario: eliges junto a qué tipo de videos puede aparecer tu anuncio (más amplio o más limitado).',
            'Puedes ocultar o filtrar comentarios con palabras clave.',
            'Los contenidos pagados con creadores deben identificarse como publicidad.',
          ] },
          { t: 'tip', texto: 'Si vendes alimentos o cosméticos, revisa lo que exige la autoridad sanitaria del país (la FDA en EE. UU., COFEPRIS en México, las normas de la Unión Europea…): lo que dices en el anuncio debe coincidir con la etiqueta.' },
        ],
      },
      {
        id: 'tt-organico',
        titulo: '13. Crecer sin pagar publicidad',
        minutos: 10,
        bloques: [
          { t: 'lista', items: [
            'Publica con constancia: varios videos por semana.',
            'Responde comentarios con video: es contenido nuevo y genera comunidad.',
            'Súmate a tendencias que tengan sentido para tu marca.',
            'Haz transmisiones en vivo para mostrar el producto y responder preguntas.',
            'Usa una cuenta de empresa para ver tus estadísticas y usar la música permitida para marcas.',
          ] },
          { t: 'tip', texto: 'Lo orgánico te dice qué videos merecen publicidad: promociona con Spark Ads los que ya funcionaron solos.' },
        ],
      },
      {
        id: 'tt-avanzado',
        titulo: '14. Estrategia avanzada de TikTok Shop',
        minutos: 12,
        bloques: [
          { t: 'lista', items: [
            'Escala sobre lo probado: más presupuesto a los videos y creadores que ya venden.',
            'Arma un programa de afiliados con comisiones escalonadas para los creadores que más venden.',
            'Combina videos, transmisiones en vivo y publicidad: cada uno alimenta a los otros.',
            'Prepara inventario y promociones para las fechas fuertes del país donde vendes: Black Friday y Navidad en casi todos, El Buen Fin en México, el 11.11 en Asia, regreso a clases…',
            'Cuida la calificación de la tienda: envíos a tiempo y buenas reseñas mejoran la visibilidad.',
          ] },
          { t: 'tip', texto: 'Crecer exige más inventario por adelantado: revisa tu flujo de caja mes a mes.' },
          { t: 'accion', texto: 'Hacer mi análisis financiero', href: '/roi' },
        ],
      },
      {
        id: 'tt-leads-avanzado',
        titulo: '15. Estrategia avanzada de clientes potenciales',
        minutos: 8,
        bloques: [
          { t: 'lista', items: [
            'Optimiza por clientes de calidad, no solo por cantidad: envía a TikTok qué contactos terminaron comprando.',
            'Usa preguntas filtro en el formulario (presupuesto, volumen, país).',
            'Vuelve a mostrar anuncios a quien abrió el formulario y no lo envió.',
            'Mide el costo por cliente que compra, no el costo por formulario.',
          ] },
        ],
      },
      {
        id: 'tt-app-avanzado',
        titulo: '16. Estrategia avanzada de apps',
        minutos: 6,
        bloques: [
          { t: 'lista', items: [
            'Optimiza por las acciones que dejan dinero (compras, suscripciones), no solo por instalaciones.',
            'Separa campañas de usuarios nuevos y de usuarios que vuelves a atraer.',
            'Usa los datos de la herramienta de medición para calcular el retorno real de cada campaña.',
          ] },
        ],
      },
      {
        id: 'tt-ia',
        titulo: '17. Soluciones con IA',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'TikTok ofrece herramientas de IA para crear contenido y automatizar campañas:' },
          { t: 'lista', items: [
            'Campañas automatizadas (Smart+ y GMV Max): tú das el objetivo, el presupuesto y los videos; la IA decide la segmentación, la puja y qué anuncio mostrar.',
            'Herramientas creativas (TikTok Symphony): generan guiones, variaciones de video, traducciones y avatares digitales.',
            'Segmentación automática: en muchos casos funciona mejor una audiencia amplia que una muy recortada a mano.',
          ] },
          { t: 'tip', texto: 'La IA necesita buena materia prima: dale varios videos distintos y datos de conversión correctos.' },
          { t: 'accion', texto: 'Crear un video con avatar IA en Easycomex', href: '/virales' },
        ],
      },
      {
        id: 'tt-certificacion',
        titulo: '18. Preparación para la certificación oficial',
        minutos: 15,
        bloques: [
          { t: 'p', texto: 'La certificación oficial de TikTok («Media Buying Professional») evalúa que sepas planear, montar, optimizar y medir campañas. Estos son los temas a repasar:' },
          { t: 'lista', items: [
            'Estructura de la cuenta: campaña, grupo de anuncios y anuncio, y qué se define en cada nivel.',
            'Qué objetivo usar para cada meta del negocio.',
            'Segmentación: amplia, por intereses y comportamientos, audiencias personalizadas (tus clientes, quienes visitaron tu sitio) y similares.',
            'Presupuestos y pujas: entrega máxima, límite de costo, límite de puja y retorno mínimo; presupuesto diario y total.',
            'Fase de aprendizaje y cuándo no tocar una campaña.',
            'Medición: píxel y Events API, ventanas de atribución, estudios de recordación y de incremento.',
            'Creatividad: buenas prácticas, Spark Ads, renovación y pruebas A/B.',
            'TikTok Shop: campañas automatizadas, en vivo y afiliados.',
            'Políticas de publicidad y seguridad de marca.',
          ] },
          { t: 'tip', texto: 'Aprueba primero la evaluación de este módulo en Easycomex. Después se habilita el paso a la certificación oficial, que entrega TikTok.' },
        ],
      },
    ],
  },
  {
    id: 'creadores',
    titulo: 'Creadores de contenido: videos y en vivos que venden',
    descripcion: 'Para capacitar a las creadoras y creadores que venden tus productos en TikTok Shop, en cualquier país: qué decir y qué no, las políticas de TikTok, los primeros 3 segundos, cómo mantener a la gente viendo hasta el final, grabar con el celular, vender en vivo, la comunidad, las métricas y cómo trabajar con marcas. Con evaluación y certificado de Easycomex.',
    gratis: false,
    certifica: true,
    certificado: 'Creador de contenido para TikTok Shop',
    lecciones: [
      {
        id: 'cr-rol',
        titulo: '1. Qué hace un creador que vende',
        minutos: 7,
        bloques: [
          { t: 'p', texto: 'Un creador que vende no es un anuncio con cara. Es una persona de confianza que prueba un producto, lo muestra de verdad y le cuenta a su comunidad por qué le sirve. La gente le compra a quien le cree.' },
          { t: 'p', texto: 'En TikTok Shop un creador puede ganar de tres formas:' },
          { t: 'lista', items: [
            'Comisión de afiliado: un porcentaje de cada venta que sale de su video o de su en vivo.',
            'Pago fijo de la marca por hacer un video o una transmisión.',
            'Las dos: un pago fijo más la comisión por venta.',
          ] },
          { t: 'p', texto: 'Para vender como afiliado se necesita ser mayor de edad y cumplir el mínimo de seguidores que pide TikTok en cada país. Ese mínimo cambia, así que revísalo en el centro de creadores de tu país.' },
          { t: 'tip', texto: 'Muchos de los videos que más venden no son de cuentas gigantes: son de creadores pequeños que muestran el producto con honestidad y mucha energía.' },
        ],
      },
      {
        id: 'cr-politicas',
        titulo: '2. Políticas de TikTok: lo que no se puede mostrar',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'TikTok tiene normas de la comunidad para todos los videos y reglas extra para los que venden. Si las rompes, el video deja de salir en «Para ti», la cuenta acumula faltas y puedes perder el permiso de vender.' },
          { t: 'p', texto: 'Lo que no se puede mostrar en un video que vende:' },
          { t: 'lista', items: [
            'Productos prohibidos: armas, drogas, tabaco y vapeadores, medicamentos con receta, productos para adultos y animales vivos, entre otros.',
            'Menores de edad solos, o en situaciones que no son para su edad.',
            'Videos, música, logos o personajes de otros sin permiso.',
            'Desnudos, contenido sexual o insinuante para vender.',
            'Situaciones peligrosas que alguien pueda imitar.',
            'Un producto distinto al que está enlazado en el video.',
          ] },
          { t: 'p', texto: 'Para cuidar tu cuenta:' },
          { t: 'lista', items: [
            'Música: usa la biblioteca de música comercial de TikTok; las canciones de moda no siempre están permitidas en contenido que vende.',
            'Contenido propio: graba tus videos y usa solo lo que tienes permiso de usar.',
            'Revisa las normas: TikTok las actualiza seguido y cambian por país.',
          ] },
          { t: 'tip', texto: 'Cuando una marca te paga o te regala el producto, activa la etiqueta de contenido de marca. Esconderlo es romper las reglas y además le quita confianza a tu comunidad.' },
        ],
      },
      {
        id: 'cr-promesas',
        titulo: '3. Qué decir y qué no: promesas permitidas',
        minutos: 9,
        bloques: [
          { t: 'p', texto: 'La regla de oro: solo di lo que puedes mostrar y lo que el producto de verdad hace. Las promesas exageradas son la causa más común de videos rechazados.' },
          { t: 'p', texto: 'Frases que NO se pueden decir:' },
          { t: 'lista', items: [
            '«Cura», «elimina la enfermedad» o cualquier promesa médica.',
            '«Bajas 10 kilos en una semana» o resultados garantizados en el cuerpo.',
            '«100 % efectivo», «garantizado» o «el mejor del mundo», si no lo puedes probar.',
            '«Solo quedan 3» o «precio antes» inventados para meter afán.',
            '«Escríbeme por WhatsApp y te lo dejo más barato»: sacar al cliente de TikTok está prohibido.',
          ] },
          { t: 'p', texto: 'Lo que sí funciona y está permitido:' },
          { t: 'lista', items: [
            'Contar tu experiencia: «yo lo uso hace dos semanas y me ha servido para…».',
            'Mostrar el producto funcionando, sin filtros que cambien el resultado.',
            'Hablar del beneficio: qué problema te resuelve en el día a día.',
            'Decir el precio real y la oferta real que está activa en la tienda.',
          ] },
          { t: 'tip', texto: 'En cosméticos, suplementos y alimentos ten más cuidado: nada de antes y después engañosos, y siempre la información que aprueba la autoridad sanitaria del país.' },
        ],
      },
      {
        id: 'cr-gancho',
        titulo: '4. Los primeros 3 segundos: el gancho',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'En los primeros tres segundos la persona decide si se queda o pasa al siguiente video. Ese momento es el gancho, y vale más que todo lo demás.' },
          { t: 'p', texto: 'Un buen gancho junta tres cosas al mismo tiempo: algo que se ve, algo que se lee en pantalla y algo que se dice.' },
          { t: 'p', texto: 'Ganchos que funcionan:' },
          { t: 'lista', items: [
            'El resultado primero: «Mira cómo quedó mi cocina con esto».',
            'El problema: «Si se te riega el café en el carro, mira esto».',
            'La pregunta: «¿Sabías que estabas lavando mal tus brochas?».',
            'La contradicción: «Dejé de comprar cremas caras por esto».',
            'La reacción: tu cara de sorpresa al abrir el paquete.',
          ] },
          { t: 'tip', texto: 'Graba tres ganchos distintos para el mismo video y publica el que más retenga. Cambiar solo los primeros segundos puede multiplicar las vistas.' },
        ],
      },
      {
        id: 'cr-guion',
        titulo: '5. El guion de un video que vende',
        minutos: 9,
        bloques: [
          { t: 'p', texto: 'No hace falta un guion largo, pero sí un orden. El que más se usa en videos que venden tiene cinco partes y dura entre 20 y 40 segundos.' },
          { t: 'lista', items: [
            'Gancho: los tres segundos que detienen el dedo.',
            'Problema: lo que le pasa a tu audiencia sin el producto.',
            'Demostración: el producto resolviéndolo, de cerca y en uso.',
            'Prueba: tu experiencia, un dato real o una reseña de clientes.',
            'Llamado a la acción: qué hacer ahora y dónde tocar para comprar.',
          ] },
          { t: 'p', texto: 'Habla como le hablarías a una amiga, no como un comercial. Frases cortas, en primera persona y con palabras de todos los días.' },
          { t: 'tip', texto: 'El llamado a la acción tiene que ser concreto: «toca el enlace del producto aquí abajo y aprovecha la oferta de hoy». «Cómpralo» solo, no basta.' },
        ],
      },
      {
        id: 'cr-retencion',
        titulo: '6. Mantener a la gente enganchada hasta el final',
        minutos: 9,
        bloques: [
          { t: 'p', texto: 'TikTok le muestra tu video a más personas cuando la gente lo ve completo, lo repite, lo guarda y lo comparte. Por eso la retención es lo que más hace crecer un video.' },
          { t: 'p', texto: 'Trucos para que nadie se vaya:' },
          { t: 'lista', items: [
            'Cambia algo cada dos o tres segundos: el plano, un acercamiento o un texto nuevo.',
            'Promete algo al inicio y muéstralo al final: «quédate para ver el resultado».',
            'Corta los silencios y los «eeeh»: cada segundo vacío es una persona que se va.',
            'Pon subtítulos: mucha gente ve videos sin sonido.',
            'Haz que el final empate con el inicio para que el video se repita solo.',
          ] },
          { t: 'p', texto: 'Mira en las estadísticas de cada video el segundo exacto en que la gente se va. Ahí está lo que tienes que cortar o cambiar en el próximo.' },
          { t: 'tip', texto: 'Un video corto que se ve completo vale más que uno largo que se abandona a la mitad. En videos que venden, de 15 a 35 segundos suele ser lo mejor.' },
        ],
      },
      {
        id: 'cr-grabar',
        titulo: '7. Grabar y editar con el celular',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'No necesitas cámara profesional. Con el celular y estos cuidados, tu video se ve mejor que el de la mayoría.' },
          { t: 'lista', items: [
            'Graba vertical, con la cámara de atrás si puedes: se ve mejor.',
            'Luz de frente: junto a una ventana de día o con un aro de luz.',
            'Sonido limpio: sin ruido de fondo, y cerca del celular o con micrófono.',
            'Plano cercano del producto: que se vea la textura, el tamaño y cómo se usa.',
            'Limpia el lente antes de grabar: parece obvio, pero cambia todo.',
          ] },
          { t: 'p', texto: 'Al editar, deja solo lo que suma, agrega subtítulos grandes y legibles, y no tapes el producto con textos ni con los botones de la pantalla.' },
          { t: 'tip', texto: 'Graba varios planos del mismo momento: de frente, de cerca y desde arriba. Así al editar tienes con qué cambiar cada dos segundos.' },
        ],
      },
      {
        id: 'cr-formatos',
        titulo: '8. Formatos que venden',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'No todos los productos se venden igual. Elige el formato según lo que mejor muestra el beneficio.' },
          { t: 'lista', items: [
            'Problema y solución: ideal para productos prácticos del hogar.',
            'Abrir el paquete: genera emoción y muestra qué llega.',
            'Tutorial: enseña a usarlo y el producto se vende solo.',
            'Reseña honesta: lo bueno y lo que mejorarías; da mucha confianza.',
            'Comparación: el producto frente a lo que la gente usa hoy.',
            'Un día conmigo: el producto aparece de forma natural en tu rutina.',
          ] },
          { t: 'tip', texto: 'Cuando un formato te funcione con un producto, repítelo con variaciones. No tienes que inventar algo nuevo cada vez.' },
        ],
      },
      {
        id: 'cr-live',
        titulo: '9. Vender en vivo',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'En una transmisión en vivo la gente pregunta y compra al mismo tiempo. Bien hecha, puede vender en una hora lo que un video vende en una semana.' },
          { t: 'p', texto: 'Antes de salir en vivo:' },
          { t: 'lista', items: [
            'Ten los productos agregados a la vitrina de la transmisión.',
            'Prepara el orden: qué muestras, en qué minuto y qué oferta das.',
            'Buena luz, buen sonido, internet estable y el celular quieto.',
            'Anuncia la hora en tus videos para que la gente llegue.',
          ] },
          { t: 'p', texto: 'Durante la transmisión:' },
          { t: 'lista', items: [
            'Saluda por su nombre a quien entra y responde las preguntas en voz alta.',
            'Muestra el producto de cerca y en uso, no solo la caja.',
            'Repite cada pocos minutos qué estás vendiendo, para los que acaban de llegar.',
            'Usa ofertas reales por tiempo limitado y fija el producto en pantalla.',
          ] },
          { t: 'tip', texto: 'Las mismas políticas aplican en vivo: nada de promesas médicas, ni productos distintos a los de la vitrina, ni mandar a la gente a otra aplicación.' },
        ],
      },
      {
        id: 'cr-comunidad',
        titulo: '10. Comentarios y comunidad',
        minutos: 7,
        bloques: [
          { t: 'p', texto: 'Los comentarios son tu mejor fuente de ideas y una señal de que el video gusta. Respóndelos rápido, sobre todo en la primera hora.' },
          { t: 'lista', items: [
            'Responde las preguntas con un video nuevo: es contenido fácil y muy visto.',
            'Haz preguntas al final del video para que la gente comente.',
            'Agradece las reseñas y las fotos de quienes compraron.',
            'Ante una crítica, responde con calma y con la solución.',
          ] },
          { t: 'tip', texto: 'Si varias personas preguntan lo mismo, la respuesta va en el próximo video y también en el guion de los siguientes.' },
        ],
      },
      {
        id: 'cr-metricas',
        titulo: '11. Tus métricas: qué mirar para mejorar',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Las vistas solas engañan. Un video con muchas vistas puede no vender nada. Mira estas métricas en cada video:' },
          { t: 'lista', items: [
            'Retención: el porcentaje que ve el video completo y dónde se van.',
            'Clics al producto: cuántas personas tocaron el enlace.',
            'Ventas y comisión: lo que de verdad generó el video.',
            'Ventas por cada mil vistas: dice si el video vende o solo entretiene.',
            'Guardados y compartidos: la gente lo quiere volver a ver o mostrar.',
          ] },
          { t: 'p', texto: 'Compara tus videos entre sí. Lo que tienen en común los tres que más vendieron es lo que tienes que repetir.' },
          { t: 'tip', texto: 'Publica con constancia. Un video al día durante un mes enseña más sobre tu audiencia que diez videos un solo día.' },
        ],
      },
      {
        id: 'cr-marcas',
        titulo: '12. Trabajar con marcas',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'Las marcas buscan creadores que cumplan, que cuiden el producto y que vendan. Trabajar bien con ellas te da muestras, mejores comisiones y pagos fijos.' },
          { t: 'lista', items: [
            'Lee el brief: qué producto, qué mensajes clave, qué no se puede decir y cuándo se entrega.',
            'Prueba el producto de verdad antes de grabar.',
            'Envía el video para revisión si la marca lo pide, y entrega a tiempo.',
            'Comparte tus resultados: vistas, clics y ventas.',
            'Acuerda por escrito la comisión, el pago fijo y si la marca puede usar tu video en anuncios.',
          ] },
          { t: 'tip', texto: 'Si la marca quiere promocionar tu video con publicidad, te pedirá un código de autorización. Así el anuncio sale desde tu cuenta y conserva tus «me gusta» y comentarios.' },
        ],
      },
    ],
  },
  {
    id: 'que-vender',
    titulo: 'Qué vender: decide con datos, no con intuición',
    descripcion: 'Cómo encontrar un producto que ya se está vendiendo en el país donde quieres vender, validar la demanda, estudiar a la competencia y llegar a números antes de invertir. Con evaluación y certificado de Easycomex.',
    gratis: false,
    certifica: true,
    certificado: 'Qué vender en otros países: decisiones con datos',
    lecciones: [
      {
        id: 'qv-datos',
        titulo: 'Por qué decidir con datos',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'El error más caro al exportar es fabricar primero y preguntar después. La mayoría de marcas que no logran vender afuera no tienen un mal producto: eligieron uno sin demanda comprobada o con un margen que no aguanta las comisiones, el flete y el arancel.' },
          { t: 'p', texto: 'Decidir con datos es responder cuatro preguntas antes de invertir:' },
          { t: 'lista', items: [
            '¿Ya se vende algo parecido en el país de destino? (demanda)',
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
          { t: 'p', texto: 'La inteligencia de mercado de Easycomex te muestra los productos que más venden en TikTok Shop y en Amazon (hoy con datos de EE. UU., el mercado más grande, como referencia): ventas del último mes, ingresos, precio, crecimiento y los creadores que los mueven.' },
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
            'Arancel: busca la partida arancelaria y la tarifa del país de destino (Easycomex la sugiere leyendo la etiqueta).',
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
          { t: 'p', texto: 'Con el precio de referencia, el costo, el canal y el arancel ya puedes hacer los números. El análisis financiero de Easycomex calcula mes a mes cuánto cuesta cada unidad puesta en el país de destino, cuánto deja y desde cuándo recuperas la inversión.' },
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
  {
    id: 'amazon',
    titulo: 'Vender en Amazon en el mundo: de la cuenta a las ventas',
    descripcion: 'Todo el camino para vender en las tiendas de Amazon de cualquier país (EE. UU., México, Brasil, Europa, Japón y más): elegir el mercado, abrir la cuenta, registrar la marca, elegir cómo despachar, hacer los números, armar un listing que vende, mandar el inventario, lanzar, anunciar y cuidar la cuenta. Con evaluación y certificado de Easycomex.',
    gratis: false,
    certifica: true,
    certificado: 'Vender en Amazon en el mundo: de la cuenta a las ventas',
    lecciones: [
      {
        id: 'am-por-que',
        titulo: '1. Por qué Amazon y en qué se diferencia de TikTok Shop',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'En TikTok Shop el cliente descubre tu producto mientras ve videos: compra por impulso. En Amazon el cliente llega buscando lo que ya sabe que quiere: compra por intención. Por eso los dos canales se complementan.' },
          { t: 'p', texto: 'Lo que cambia al vender en Amazon:' },
          { t: 'lista', items: [
            'Búsqueda: ganas si apareces arriba cuando el cliente escribe lo que busca.',
            'Confianza: las reseñas y la calificación pesan tanto como el precio.',
            'Logística: Amazon puede guardar y despachar tus productos, con envío Prime.',
            'Competencia: el cliente compara tu producto al lado de otros diez en la misma pantalla.',
          ] },
          { t: 'tip', texto: 'Un producto que ya vende en TikTok Shop tiene media batalla ganada en Amazon: la gente que lo vio en un video lo va a buscar ahí.' },
        ],
      },
      {
        id: 'am-mercado',
        titulo: '2. Elegir el país: en qué tienda de Amazon empezar',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Amazon tiene tiendas en más de 20 países y cada una es un mercado distinto, con sus clientes, su idioma, sus impuestos y su competencia. No hace falta estar en todas: empieza por una, valida y después crece.' },
          { t: 'p', texto: 'Para elegir el primer país, compara:' },
          { t: 'lista', items: [
            'Tamaño: EE. UU. es la tienda más grande; en Europa, Alemania y Reino Unido; en Asia, Japón; en Latinoamérica crecen México y Brasil.',
            'Idioma y cercanía: vender en un idioma que dominas y en un país cercano baja costos y errores.',
            'Flete y aranceles: un tratado de libre comercio o un envío corto pueden darte la ventaja de precio.',
            'Impuestos y requisitos: en Europa, guardar inventario en un país suele obligarte a registrarte para el IVA allí; cada país tiene sus normas sanitarias y de etiquetado.',
            'Competencia: con Easycomex mira qué tan repartidas están las ventas de tu categoría antes de entrar.',
          ] },
          { t: 'tip', texto: 'Cuando el primer país funcione, Amazon tiene herramientas para llevar tus listings a las otras tiendas de la misma región sin empezar de cero.' },
        ],
      },
      {
        id: 'am-glosario',
        titulo: '3. Las palabras de Amazon',
        minutos: 6,
        bloques: [
          { t: 'p', texto: 'Amazon tiene su propio idioma. Estas son las palabras que vas a ver todos los días en Seller Central:' },
          { t: 'lista', items: [
            'ASIN: el código único de cada producto en Amazon.',
            'FNSKU: la etiqueta que identifica tus unidades en la bodega de Amazon.',
            'BSR: el ranking de ventas de la categoría; 1 es el que más vende.',
            'Buy Box: el botón de compra; si varios venden lo mismo, Amazon decide quién se lo gana.',
            'ACoS y TACoS: cuánto de tus ventas se va en publicidad.',
            'Vine y A+: el programa oficial de reseñas y el contenido de marca del listing.',
          ] },
          { t: 'tip', texto: 'No hace falta memorizarlas hoy: en las próximas lecciones las vas a usar una por una.' },
        ],
      },
      {
        id: 'am-cuenta',
        titulo: '4. Abrir la cuenta de vendedor y registrar la marca',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Amazon tiene tiendas en más de 20 países. Se vende con una cuenta de Seller Central por región: con la de Norteamérica vendes en EE. UU., Canadá y México; con la de Europa, en España, Alemania, Francia, Italia, Reino Unido y otros. Después puedes sumar más regiones. Se puede abrir desde cualquier país, con una empresa o como persona, pero vender en serio pide una empresa.' },
          { t: 'p', texto: 'Lo que vas a necesitar:' },
          { t: 'lista', items: [
            'Documento de identidad y datos de la empresa: Amazon verifica la identidad con una videollamada o documentos.',
            'Una tarjeta de crédito internacional para los cobros de Amazon.',
            'Una cuenta para recibir pagos en dólares: Amazon paga cada dos semanas.',
            'Plan: el individual cobra por cada unidad vendida; el profesional cobra una mensualidad fija y es el que permite anunciar. Si vas a vender más de 40 unidades al mes, conviene el profesional.',
          ] },
          { t: 'p', texto: 'Registra tu marca en Amazon Brand Registry. Pide una marca registrada o en trámite en la oficina de marcas del país o región donde vendes (por ejemplo, EE. UU., la Unión Europea, México o Brasil). Con ella proteges tu listing de copias y desbloqueas el contenido mejorado, la tienda de marca y más formatos de publicidad.' },
          { t: 'tip', texto: 'Empieza el trámite de la marca en tu mercado de destino desde el primer día: tarda meses y sin ella vendes con menos herramientas.' },
        ],
      },
      {
        id: 'am-fba',
        titulo: '5. FBA o FBM: quién guarda y despacha',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Hay dos maneras de despachar en Amazon. Con FBA mandas tu inventario a las bodegas de Amazon y Amazon lo guarda, lo empaca, lo envía, atiende al cliente y maneja las devoluciones. Con FBM tú guardas y despachas cada pedido.' },
          { t: 'lista', items: [
            'FBA: tu producto sale con el sello Prime, que es lo que más convierte. Pagas una tarifa por unidad despachada y otra por almacenamiento.',
            'FBM: no pagas tarifas de logística de Amazon, pero necesitas una bodega en el país de venta que despache en uno o dos días.',
            'Para una marca que empieza en otro país, FBA suele ser el camino: no necesitas operación propia allá.',
          ] },
          { t: 'tip', texto: 'El almacenamiento en FBA cuesta más de octubre a diciembre y castiga el inventario que lleva meses sin venderse: manda lo que vas a vender en los próximos dos o tres meses, no más.' },
        ],
      },
      {
        id: 'am-numeros',
        titulo: '6. Los números en Amazon: comisiones y tarifas',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Antes de mandar una sola unidad, haz los números con todo lo que Amazon descuenta de cada venta:' },
          { t: 'lista', items: [
            'Comisión por venta: un porcentaje del precio que depende de la categoría; en la mayoría ronda el 15 %.',
            'Tarifa de logística de FBA: un valor fijo por unidad que sube con el peso y el tamaño del paquete.',
            'Almacenamiento mensual: según el volumen que ocupa tu inventario.',
            'Publicidad: al principio, una parte importante de cada venta se va en anuncios.',
            'Y lo que pagas antes de llegar: fabricación, flete internacional, arancel y envío a la bodega de Amazon.',
          ] },
          { t: 'tip', texto: 'Las tarifas de Amazon cambian cada año: revísalas en Seller Central antes de fijar el precio.' },
          { t: 'accion', texto: 'Hacer los números con el canal Amazon', href: '/roi' },
        ],
      },
      {
        id: 'am-listing',
        titulo: '7. El listing que vende: título, viñetas e imágenes',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'El listing es tu vitrina. El cliente decide en segundos mirando la imagen principal, el título, el precio y las estrellas.' },
          { t: 'lista', items: [
            'Título: la marca, qué es el producto y sus palabras clave principales, en ese orden. Claro, no una lista de palabras.',
            'Viñetas: cinco beneficios concretos. Empieza cada una con el beneficio y después explica el porqué.',
            'Imágenes: la principal con fondo blanco y el producto ocupando casi todo; las demás mostrando el producto en uso, medidas, ingredientes y comparaciones.',
            'Contenido mejorado (A+): con la marca registrada, agregas imágenes y textos de marca debajo; sube la conversión.',
            'Palabras clave ocultas: en el campo de términos de búsqueda pon sinónimos y palabras en español que no caben en el título.',
          ] },
          { t: 'tip', texto: 'Escribe el listing en el idioma de cada tienda (inglés en EE. UU., alemán en Alemania, portugués en Brasil…), no con traductor automático. En EE. UU. suma palabras en español en los términos de búsqueda: muchos clientes buscan así.' },
        ],
      },
      {
        id: 'am-inventario',
        titulo: '8. Importar y mandar el inventario a Amazon',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'Amazon no importa por ti: tú traes la mercancía al país de destino y la entregas en su bodega. Amazon no actúa como importador, así que necesitas un importador registrado, propio o de un agente de carga.' },
          { t: 'lista', items: [
            'Crea el envío en Seller Central: Amazon te dice a qué bodega mandarlo.',
            'Etiqueta cada unidad con el código de Amazon (FNSKU) y cada caja con su etiqueta de envío.',
            'Respeta las reglas de empaque: medidas y peso máximo por caja, bolsas con aviso de asfixia, protección para lo frágil.',
            'Usa un agente de carga que entregue en bodegas de Amazon: conocen las citas y los requisitos.',
            'Planea con tiempo: entre fabricar, el flete y la recepción de Amazon pueden pasar de 6 a 10 semanas.',
          ] },
          { t: 'tip', texto: 'Quedarte sin inventario te baja en las búsquedas y cuesta semanas recuperarte: pide reposición cuando te queden unas 8 semanas de ventas.' },
          { t: 'accion', texto: 'Ver la partida y el arancel de mi producto', href: '/analizar' },
        ],
      },
      {
        id: 'am-lanzamiento',
        titulo: '9. Lanzar el producto y conseguir las primeras reseñas',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Un producto nuevo no tiene ventas ni reseñas, y sin eso Amazon no lo muestra. El lanzamiento es para romper ese círculo en las primeras semanas.' },
          { t: 'lista', items: [
            'Reseñas: inscribe el producto en Amazon Vine (con marca registrada) para que reseñadores reciban muestras y opinen.',
            'Precio de lanzamiento o cupón: un descuento visible ayuda a ganar las primeras ventas frente a competidores con reseñas.',
            'Publicidad desde el día uno: los anuncios traen las primeras visitas mientras el producto no aparece solo.',
            'Tráfico de afuera: tus videos de TikTok y tus redes pueden mandar compradores directo a tu listing.',
          ] },
          { t: 'tip', texto: 'Nunca pagues ni regales producto a cambio de reseñas fuera de los programas de Amazon: está prohibido y pueden cerrarte la cuenta.' },
        ],
      },
      {
        id: 'am-ppc',
        titulo: '10. Publicidad en Amazon: campañas y ACoS',
        minutos: 12,
        bloques: [
          { t: 'p', texto: 'En Amazon pagas por clic cuando alguien toca tu anuncio. Hay tres formatos principales:' },
          { t: 'lista', items: [
            'Productos patrocinados: tu producto aparece en los resultados de búsqueda y en las páginas de otros productos. Es por donde se empieza.',
            'Marcas patrocinadas: un banner con tu logo y varios productos, o un video, arriba de los resultados (requiere marca registrada).',
            'Display patrocinado: muestra tu producto a quienes vieron productos parecidos, dentro y fuera de Amazon.',
          ] },
          { t: 'p', texto: 'Empieza con una campaña automática para que Amazon descubra qué búsquedas traen ventas. Después pasa las mejores a una campaña manual con más presupuesto y excluye las que gastan sin vender.' },
          { t: 'p', texto: 'La métrica clave es el ACoS: lo que gastas en anuncios dividido entre lo que venden esos anuncios. Si gastas 30 dólares y vendes 100, tu ACoS es 30 %. Debe quedar por debajo de tu margen antes de publicidad para ganar dinero.' },
          { t: 'tip', texto: 'Al lanzar, un ACoS alto es normal: estás comprando ventas y posición. Lo que importa es que baje mes a mes.' },
        ],
      },
      {
        id: 'am-cuenta-sana',
        titulo: '11. Reseñas, devoluciones y salud de la cuenta',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Amazon mide todo el tiempo cómo atiendes a sus clientes. Si los números se dañan, puede suspender tu listing o tu cuenta.' },
          { t: 'lista', items: [
            'Tasa de defectos de pedidos: reclamos, devoluciones de cargos y calificaciones negativas deben estar por debajo del 1 % de los pedidos.',
            'Reseñas negativas: léelas como un informe gratis. Si varias dicen lo mismo, arregla el producto o aclara el listing.',
            'Devoluciones: un producto que se devuelve mucho por «no era como lo esperaba» tiene un listing que promete de más.',
            'Políticas: no copies marcas, no hagas afirmaciones médicas y ten los permisos que pide tu categoría.',
          ] },
          { t: 'tip', texto: 'Entra a la sección de salud de la cuenta en Seller Central una vez por semana: los problemas pequeños se arreglan fácil, los grandes no.' },
        ],
      },
      {
        id: 'am-fechas',
        titulo: '12. Prime Day, Black Friday y la temporada alta',
        minutos: 8,
        bloques: [
          { t: 'p', texto: 'En Amazon hay fechas que concentran una parte enorme de las ventas del año:' },
          { t: 'lista', items: [
            'Prime Day: normalmente en julio, solo para miembros Prime. Las ofertas se inscriben con semanas de anticipación.',
            'Black Friday y Cyber Monday: el último fin de semana de noviembre.',
            'Temporada navideña: de noviembre a diciembre, la más alta del año.',
          ] },
          { t: 'p', texto: 'Para llegar con inventario a esas fechas hay que mandarlo con dos o tres meses de anticipación, porque en temporada alta Amazon recibe más lento y limita cuánto puedes guardar.' },
          { t: 'tip', texto: 'Ten la publicidad lista y sube el presupuesto en esas fechas: hay más compradores, pero también más competencia por cada clic.' },
        ],
      },
      {
        id: 'am-easycomex',
        titulo: '13. Del dato a la decisión con Easycomex',
        minutos: 10,
        bloques: [
          { t: 'p', texto: 'Antes de abrir la cuenta, valida que tu producto tiene espacio en Amazon. Con Easycomex lo haces en minutos:' },
          { t: 'lista', items: [
            'Busca tu producto en Amazon con Marco Polo: ventas estimadas del mes, precio, calificación y las marcas que lideran.',
            'Mira cuántas marcas se reparten las ventas: si una sola tiene casi todo, entrar es más difícil.',
            'Saca la partida arancelaria y el arancel del país de destino leyendo la etiqueta de tu producto.',
            'Haz el análisis financiero con el canal Amazon: comisión, publicidad y punto de equilibrio mes a mes.',
          ] },
          { t: 'tip', texto: 'Si los números funcionan en el escenario conservador, tienes un producto para Amazon.' },
          { t: 'accion', texto: 'Buscar mi producto en Amazon con Marco Polo', href: '/#inteligencia' },
        ],
      },
    ],
  },
];

/** La evaluación del módulo de TikTok Shop. */
export const EXAMEN_TIKTOK: Pregunta[] = [
  { id: 't1', texto: '¿Cuáles son los tres niveles de una cuenta de publicidad en TikTok?', opciones: ['Perfil, video y anuncio', 'Campaña, grupo de anuncios y anuncio', 'Cuenta, tienda y producto', 'Objetivo, audiencia y presupuesto'], correcta: 1 },
  { id: 't2', texto: '¿En qué nivel se definen la segmentación, el presupuesto y la puja?', opciones: ['En la campaña', 'En el grupo de anuncios', 'En el anuncio', 'En el perfil'], correcta: 1 },
  { id: 't3', texto: 'Quieres que la mayor cantidad de personas conozca tu marca. ¿Qué objetivo usas?', opciones: ['Alcance', 'Ventas', 'Generación de clientes potenciales', 'Promoción de app'], correcta: 0 },
  { id: 't4', texto: '¿Para qué sirven el píxel de TikTok y la Events API?', opciones: ['Para editar videos', 'Para medir las acciones en tu sitio web (como compras) y optimizar por ellas', 'Para subir el catálogo a TikTok Shop', 'Para bloquear comentarios'], correcta: 1 },
  { id: 't5', texto: 'Durante la fase de aprendizaje de un grupo de anuncios, lo recomendable es…', opciones: ['Cambiar el presupuesto todos los días', 'Evitar cambios grandes hasta que junte suficientes conversiones', 'Pausarlo y volverlo a prender', 'Cambiar la creatividad cada hora'], correcta: 1 },
  { id: 't6', texto: '¿Qué estrategia de puja busca cumplir un retorno sobre la inversión?', opciones: ['Entrega máxima', 'Límite de puja', 'Retorno mínimo (ROAS)', 'Alcance y frecuencia'], correcta: 2 },
  { id: 't7', texto: '¿Qué son los Spark Ads?', opciones: ['Anuncios que solo salen de noche', 'Promocionar un video orgánico tuyo o de un creador, conservando sus interacciones', 'Anuncios de búsqueda', 'Videos hechos con IA'], correcta: 1 },
  { id: 't8', texto: '¿Qué hacen las campañas automáticas de TikTok Shop (GMV Max)?', opciones: ['Publican videos sin costo', 'Optimizan con IA por ventas en la tienda usando tus videos y los de tus afiliados', 'Solo sirven para transmisiones en vivo', 'Reemplazan el catálogo'], correcta: 1 },
  { id: 't9', texto: '¿Qué formato de video se recomienda para TikTok?', opciones: ['Horizontal 16:9 sin sonido', 'Vertical 9:16, con sonido y subtítulos', 'Cuadrado sin texto', 'Cualquiera, da igual'], correcta: 1 },
  { id: 't10', texto: '¿Por qué hay que renovar la creatividad seguido?', opciones: ['Porque TikTok borra los anuncios viejos', 'Porque los videos se cansan: la audiencia deja de reaccionar y el costo sube', 'Porque lo exige la política de publicidad', 'No hace falta renovarla'], correcta: 1 },
];

/** La evaluación del módulo «Qué vender». */
export const EXAMEN: Pregunta[] = [
  { id: 'e1', texto: '¿Cuál es la mejor señal de que un producto tiene demanda en el país donde quieres vender?', opciones: ['Que nadie lo vende todavía', 'Que ya se vende mucho y lo puedes hacer distinto o mejor', 'Que tiene muchas vistas en un video', 'Que a tu familia le gusta'], correcta: 1 },
  { id: 'e2', texto: 'En TikTok Shop, ¿qué conviene mirar primero para medir demanda?', opciones: ['Las vistas de los videos', 'Los seguidores de la marca', 'Las ventas y su crecimiento', 'La cantidad de comentarios'], correcta: 2 },
  { id: 'e3', texto: '¿Para qué sirve anotar el precio de los 5 productos más vendidos?', opciones: ['Para copiarlo exacto', 'Para conocer el rango de precio que acepta el cliente', 'No sirve para nada', 'Para calcular el arancel'], correcta: 1 },
  { id: 'e4', texto: 'Si un producto vende en TikTok Shop y también en Amazon…', opciones: ['Es una moda de una semana', 'La demanda es más sólida', 'Ya no hay espacio para nadie más', 'Solo sirve para Amazon'], correcta: 1 },
  { id: 'e5', texto: '¿Qué dice la métrica de ventas por cada mil vistas de un video?', opciones: ['Si el video vende o solo entretiene', 'Cuántos seguidores ganó', 'Cuánto costó hacerlo', 'Cuánto dura el video'], correcta: 0 },
  { id: 'e6', texto: 'Al estudiar los videos de la competencia, lo correcto es…', opciones: ['Descargar el video y publicarlo igual', 'Copiar la estructura (gancho, orden, llamado a la acción) y adaptarla', 'Ignorarlos', 'Hacer lo contrario'], correcta: 1 },
  { id: 'e7', texto: 'Como regla general, el precio de venta debería ser…', opciones: ['Igual al costo', 'El doble del costo', 'De 3 a 4 veces el costo de fabricarlo', 'Menor que el de la competencia siempre'], correcta: 2 },
  { id: 'e8', texto: '¿Por qué importa el peso del producto?', opciones: ['No importa', 'Porque el flete puede comerse el margen', 'Porque Amazon no acepta productos livianos', 'Solo por el empaque'], correcta: 1 },
  { id: 'e9', texto: 'Un cosmético o un alimento que vas a vender en otro país…', opciones: ['No necesita nada especial', 'Debe revisar los requisitos de la autoridad sanitaria de ese país antes de producir', 'Solo necesita el registro de la marca', 'Paga cero arancel siempre'], correcta: 1 },
  { id: 'e10', texto: 'Si el análisis financiero no muestra punto de equilibrio, ¿qué haces?', opciones: ['Igual lo lanzo', 'Subo el precio, bajo el costo o cambio de producto', 'Aumento la publicidad sin cambiar nada más', 'Espero a que mejore solo'], correcta: 1 },
];

/** La evaluación del módulo de Amazon. */
export const EXAMEN_AMAZON: Pregunta[] = [
  { id: 'a1', texto: '¿Cuál es la gran diferencia entre el cliente de Amazon y el de TikTok Shop?', opciones: ['No hay diferencia', 'En Amazon llega buscando lo que ya quiere; en TikTok Shop lo descubre viendo videos', 'En Amazon solo compran empresas', 'En TikTok Shop no se puede pagar con tarjeta'], correcta: 1 },
  { id: 'a2', texto: '¿Qué te da registrar la marca en Amazon Brand Registry?', opciones: ['Envío gratis', 'Protección contra copias, contenido mejorado y más formatos de publicidad', 'Cero comisiones', 'Reseñas automáticas'], correcta: 1 },
  { id: 'a3', texto: 'Con FBA…', opciones: ['Tú despachas cada pedido desde tu país', 'Amazon guarda, empaca, envía y atiende las devoluciones, y tu producto sale con Prime', 'No pagas ninguna tarifa', 'Solo puedes vender en julio'], correcta: 1 },
  { id: 'a4', texto: '¿Cuánto inventario conviene mandar a FBA?', opciones: ['Todo lo que fabriques en el año', 'Lo que vas a vender en los próximos dos o tres meses', 'Una sola unidad', 'Nada hasta tener reseñas'], correcta: 1 },
  { id: 'a5', texto: 'En la mayoría de categorías, la comisión por venta de Amazon ronda…', opciones: ['El 1 %', 'El 15 %', 'El 50 %', 'Cero'], correcta: 1 },
  { id: 'a6', texto: '¿Cómo debe ser la imagen principal del listing?', opciones: ['Con fondo blanco y el producto ocupando casi todo', 'Con mucho texto y precios', 'Un collage de fotos', 'El logo de la marca solo'], correcta: 0 },
  { id: 'a7', texto: '¿Quién importa la mercancía al país de destino cuando vendes con FBA?', opciones: ['Amazon', 'Tú, con un importador registrado propio o de tu agente de carga', 'El cliente final', 'Nadie: no pasa por aduana'], correcta: 1 },
  { id: 'a8', texto: '¿Cuál es una forma permitida de conseguir las primeras reseñas?', opciones: ['Pagar a personas por reseñas de 5 estrellas', 'Regalar producto a cambio de reseñas', 'Inscribir el producto en Amazon Vine', 'Escribirlas uno mismo'], correcta: 2 },
  { id: 'a9', texto: 'Gastas 40 dólares en anuncios y esos anuncios venden 200. ¿Cuál es tu ACoS?', opciones: ['5 %', '20 %', '40 %', '200 %'], correcta: 1 },
  { id: 'a10', texto: 'Para vender en Black Friday, ¿cuándo mandas el inventario?', opciones: ['El mismo viernes', 'Una semana antes', 'Con dos o tres meses de anticipación', 'En enero'], correcta: 2 },
];

/** La evaluación del módulo de creadores. */
export const EXAMEN_CREADORES: Pregunta[] = [
  { id: 'c1', texto: '¿Cuánto tiempo tiene un video para atrapar a la persona antes de que pase al siguiente?', opciones: ['Unos 3 segundos', 'Un minuto', 'Lo que dure el video', 'No importa'], correcta: 0 },
  { id: 'c2', texto: '¿Cuál de estas frases NO se puede decir en un video que vende una crema?', opciones: ['«Yo la uso hace dos semanas»', '«Cura las manchas para siempre, garantizado»', '«Mira la textura de cerca»', '«Hoy tiene un descuento en la tienda»'], correcta: 1 },
  { id: 'c3', texto: 'Una marca te regaló el producto para que hagas un video. ¿Qué debes hacer?', opciones: ['No decir nada', 'Activar la etiqueta de contenido de marca', 'Borrar los comentarios', 'Decir que lo compraste'], correcta: 1 },
  { id: 'c4', texto: '¿Qué está prohibido en TikTok Shop?', opciones: ['Responder comentarios con video', 'Mandar al cliente a comprar por WhatsApp más barato', 'Mostrar el producto de cerca', 'Hacer un en vivo'], correcta: 1 },
  { id: 'c5', texto: '¿Cuál es el orden de un guion que vende?', opciones: ['Precio, logo, despedida', 'Gancho, problema, demostración, prueba y llamado a la acción', 'Saludo largo, historia, precio', 'Llamado a la acción, gancho, problema'], correcta: 1 },
  { id: 'c6', texto: '¿Qué ayuda más a que la gente vea el video completo?', opciones: ['Silencios largos para que piensen', 'Cambiar de plano o de texto cada dos o tres segundos', 'Un saludo de 15 segundos', 'Música a todo volumen sin voz'], correcta: 1 },
  { id: 'c7', texto: '¿Qué música conviene usar en un video que vende?', opciones: ['La canción de moda que sea', 'La de la biblioteca de música comercial de TikTok', 'Cualquier canción de internet', 'Ninguna, está prohibido usar música'], correcta: 1 },
  { id: 'c8', texto: 'En un en vivo, ¿qué es lo correcto?', opciones: ['Vender productos que no están en la vitrina', 'Repetir cada pocos minutos qué vendes y mostrarlo de cerca', 'No responder preguntas', 'Inventar que quedan pocas unidades'], correcta: 1 },
  { id: 'c9', texto: '¿Qué métrica dice si un video vende o solo entretiene?', opciones: ['Las vistas', 'Los seguidores', 'Las ventas por cada mil vistas', 'La duración'], correcta: 2 },
  { id: 'c10', texto: 'La marca quiere promocionar tu video con publicidad y conservar tus «me gusta». ¿Qué te pide?', opciones: ['Tu contraseña', 'Un código de autorización del video', 'Que lo vuelvas a subir', 'Nada'], correcta: 1 },
];

/** Se aprueba con 8 de 10. */
export const APROBAR_CON = 8;

export const examenDe = (moduloId: string): Pregunta[] =>
  moduloId === 'ruta-tiktok' ? EXAMEN_TIKTOK : moduloId === 'creadores' ? EXAMEN_CREADORES : moduloId === 'que-vender' ? EXAMEN : moduloId === 'amazon' ? EXAMEN_AMAZON : [];

export const moduloDe = (id: string) => MODULOS.find((m) => m.id === id) ?? null;
export const leccionDe = (m: Modulo, id: string) => m.lecciones.find((l) => l.id === id) ?? null;

/** Corrige la evaluación de un módulo (las respuestas faltantes cuentan como malas). */
export function corregir(examen: Pregunta[], respuestas: Record<string, number>): { aciertos: number; total: number; aprobado: boolean } {
  const aciertos = examen.filter((p) => respuestas[p.id] === p.correcta).length;
  return { aciertos, total: examen.length, aprobado: aciertos >= APROBAR_CON };
}
