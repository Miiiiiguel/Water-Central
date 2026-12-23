// Las actividades que interrumpen cada lección interactiva: preguntas,
// ordenar pasos, verdadero o falso y el simulador de margen. Son de
// práctica (dan puntos, no certificado), así que sus respuestas sí viajan
// al navegador; las de la evaluación final no.

export type Actividad =
  | { tipo: 'pregunta'; pregunta: string; opciones: string[]; correcta: number; explicacion: string }
  | { tipo: 'ordenar'; consigna: string; /** En el orden correcto; el navegador los baraja. */ items: string[]; explicacion: string }
  | { tipo: 'vf'; consigna: string; tarjetas: { texto: string; verdadero: boolean; porque: string }[] }
  | {
      tipo: 'margen';
      consigna: string;
      /** Valores iniciales en dólares por unidad y porcentajes. */
      precio: number;
      costo: number;
      comisionPlataforma: number;
      comisionCreador: number;
      envio: number;
      /** Cómo se llama el envío en ese canal (en Amazon, la tarifa de FBA). */
      etiquetaEnvio?: string;
      pauta: number;
      /** Margen (en %) que hay que alcanzar moviendo precio y costo. */
      meta: number;
    };

const vf = (consigna: string, ...tarjetas: [string, boolean, string][]): Actividad => ({
  tipo: 'vf',
  consigna,
  tarjetas: tarjetas.map(([texto, verdadero, porque]) => ({ texto, verdadero, porque })),
});

const MARGEN_SHOP: Actividad = {
  tipo: 'margen',
  consigna: 'Este producto pierde plata en TikTok Shop. Mueve el precio y el costo hasta que te quede al menos un 20 % de margen por unidad.',
  precio: 19,
  costo: 8,
  comisionPlataforma: 8,
  comisionCreador: 15,
  envio: 5,
  pauta: 3,
  meta: 20,
};

export const ACTIVIDADES: Record<string, Actividad[]> = {
  // ── TikTok para marcas ──
  'tt-basicos': [
    { tipo: 'ordenar', consigna: 'Ordena la estructura de una cuenta de publicidad, de arriba hacia abajo.', items: ['Campaña', 'Grupo de anuncios', 'Anuncio'], explicacion: 'La campaña lleva el objetivo; el grupo de anuncios, a quién, cuánto y cuándo; el anuncio, el video y el texto.' },
    { tipo: 'pregunta', pregunta: '¿Dónde defines a quién le muestras el anuncio y cuánto vas a gastar?', opciones: ['En la campaña', 'En el grupo de anuncios', 'En el anuncio'], correcta: 1, explicacion: 'La segmentación, el presupuesto y la puja se definen en el grupo de anuncios.' },
  ],
  'tt-marca': [
    { tipo: 'pregunta', pregunta: 'Vas a lanzar tu marca en EE. UU. y quieres que te vea la mayor cantidad de gente posible. ¿Qué objetivo eliges?', opciones: ['Alcance', 'Ventas', 'Clientes potenciales'], correcta: 0, explicacion: 'Alcance busca el mayor número de personas distintas con tu presupuesto.' },
    vf('¿Verdadero o falso?',
      ['El CPM es lo que pagas por cada mil impresiones.', true, 'CPM = costo por mil impresiones.'],
      ['La frecuencia es cuántas personas distintas vieron tu anuncio.', false, 'Eso es el alcance. La frecuencia es cuántas veces lo vio cada persona.']),
  ],
  'tt-web': [
    { tipo: 'pregunta', pregunta: 'Tu grupo de anuncios lleva 3 días y 20 compras. ¿Qué haces?', opciones: ['Duplico el presupuesto ya', 'Lo dejo aprender sin cambios grandes', 'Cambio todos los videos'], correcta: 1, explicacion: 'Está en fase de aprendizaje: los cambios grandes la reinician.' },
    { tipo: 'pregunta', pregunta: 'Quieres que cada venta te devuelva al menos 3 veces lo invertido en pauta. ¿Qué puja usas?', opciones: ['Entrega máxima', 'Límite de puja', 'Retorno mínimo (ROAS)'], correcta: 2, explicacion: 'El retorno mínimo optimiza por el valor de las compras para cumplir un ROAS.' },
  ],
  'tt-app': [
    vf('¿Verdadero o falso?',
      ['Una marca de producto físico necesita una app para vender en TikTok.', false, 'Con TikTok Shop o tu página web es suficiente.'],
      ['En una campaña de app se puede optimizar por compras dentro de la app, no solo por instalaciones.', true, 'Optimizar por eventos que dejan dinero suele rendir más.']),
  ],
  'tt-leads': [
    { tipo: 'pregunta', pregunta: 'Vendes al por mayor a distribuidores. ¿Qué formato pide sus datos sin que salgan de TikTok?', opciones: ['Formulario instantáneo', 'Formulario en tu sitio web', 'Anuncio de alcance'], correcta: 0, explicacion: 'El formulario instantáneo se abre dentro de TikTok y viene prellenado.' },
  ],
  'tt-shop': [
    MARGEN_SHOP,
    { tipo: 'pregunta', pregunta: '¿De dónde vienen la mayoría de las ventas en TikTok Shop?', opciones: ['De la vitrina de la tienda', 'De los videos con el producto etiquetado', 'De los mensajes directos'], correcta: 1, explicacion: 'El cliente ve el video, toca el producto y compra sin salir de la app.' },
  ],
  'tt-busqueda': [
    vf('¿Verdadero o falso?',
      ['Decir el nombre del producto en voz alta ayuda a aparecer en las búsquedas de TikTok.', true, 'TikTok entiende lo que se dice en el video.'],
      ['En TikTok nadie busca productos: solo se mira el feed.', false, 'Mucha gente usa TikTok como buscador.']),
  ],
  'tt-auto': [
    { tipo: 'pregunta', pregunta: '¿Qué es un catálogo en TikTok?', opciones: ['Tu lista de productos con foto, precio y disponibilidad conectada a TikTok', 'Un tipo de video', 'Una lista de creadores'], correcta: 0, explicacion: 'Con el catálogo, TikTok arma anuncios con el producto que más le interesa a cada persona.' },
  ],
  'tt-planeacion': [
    { tipo: 'ordenar', consigna: 'Arma un video que vende: ordena sus partes.', items: ['Gancho', 'Problema', 'Producto en acción', 'Prueba', 'Llamado a la acción'], explicacion: 'Gancho para detener, problema para conectar, producto para resolver, prueba para creer y llamado para comprar.' },
    { tipo: 'pregunta', pregunta: '¿Cuál de estos ganchos detiene más el dedo?', opciones: ['«Hola, somos la marca X, fundada en 2010»', '«Esto me quitó las manchas en 7 días»', '«Producto de alta calidad»'], correcta: 1, explicacion: 'Un resultado concreto y personal genera curiosidad en los primeros segundos.' },
  ],
  'tt-produccion': [
    vf('¿Verdadero o falso?',
      ['El formato ideal para TikTok es horizontal 16:9.', false, 'Vertical 9:16, ocupando toda la pantalla.'],
      ['Conviene poner subtítulos aunque el video tenga voz.', true, 'Hay quien ve sin sonido.'],
      ['El producto debe verse en uso, no solo sobre una mesa.', true, 'Mostrar el uso vende más que describirlo.']),
  ],
  'tt-iteracion': [
    { tipo: 'pregunta', pregunta: 'Tu video retiene bien en los primeros 2 segundos, pero casi nadie llega al final. ¿Qué cambias?', opciones: ['El gancho', 'El contenido del medio', 'El logo'], correcta: 1, explicacion: 'El gancho funciona; lo que pierde gente es el desarrollo.' },
  ],
  'tt-seguridad': [
    vf('¿Verdadero o falso?',
      ['Un suplemento puede decir que cura enfermedades si vende mucho.', false, 'Las promesas de salud sin respaldo van contra las políticas (y contra la FDA).'],
      ['Los videos pagados con creadores deben identificarse como publicidad.', true, 'Es una regla de TikTok y de EE. UU.']),
  ],
  'tt-organico': [
    { tipo: 'pregunta', pregunta: '¿A qué videos conviene ponerles publicidad con Spark Ads?', opciones: ['A los que ya funcionaron solos', 'A los que nadie vio', 'A todos por igual'], correcta: 0, explicacion: 'Así pagas por algo que ya probaste.' },
  ],
  'tt-avanzado': [
    { tipo: 'pregunta', pregunta: 'Faltan 6 semanas para Black Friday. ¿Qué haces primero?', opciones: ['Preparo inventario en EE. UU. y la promoción', 'Espero a ver qué pasa', 'Bajo el precio hoy'], correcta: 0, explicacion: 'Sin inventario a tiempo, la demanda de esas fechas se pierde.' },
  ],
  'tt-leads-avanzado': [
    { tipo: 'pregunta', pregunta: '¿Qué métrica importa más en una campaña de clientes potenciales?', opciones: ['Costo por formulario', 'Costo por cliente que compra', 'Cantidad de comentarios'], correcta: 1, explicacion: 'Un formulario barato que nunca compra sale caro.' },
  ],
  'tt-app-avanzado': [
    vf('¿Verdadero o falso?',
      ['Conviene separar las campañas de usuarios nuevos de las de usuarios que vuelves a atraer.', true, 'Son audiencias y objetivos distintos.']),
  ],
  'tt-ia': [
    { tipo: 'pregunta', pregunta: 'En una campaña automatizada (Smart+ o GMV Max), ¿qué pones tú?', opciones: ['El objetivo, el presupuesto y los videos', 'La segmentación exacta por edad y barrio', 'Nada: TikTok lo hace todo sin videos'], correcta: 0, explicacion: 'La IA decide segmentación y puja, pero necesita tus videos y tu objetivo.' },
  ],
  'tt-certificacion': [
    { tipo: 'ordenar', consigna: 'Ordena tu camino a la certificación oficial.', items: ['Aprobar la evaluación de Easycomex', 'Estudiar la guía oficial de TikTok', 'Hacer los exámenes de práctica', 'Presentar el examen oficial'], explicacion: 'Primero las bases aquí; después la preparación y el examen en el sitio de TikTok.' },
  ],

  // ── Qué vender ──
  'qv-datos': [
    { tipo: 'ordenar', consigna: 'Ordena las cuatro preguntas antes de invertir.', items: ['¿Ya se vende? (demanda)', '¿Cuánto y a qué precio?', '¿Quién lo vende y cómo?', '¿Me deja dinero?'], explicacion: 'De la demanda a los números: así no fabricas primero y preguntas después.' },
    vf('¿Verdadero o falso?', ['«Nadie lo vende todavía» es la mejor señal para lanzar un producto.', false, 'La mejor señal es que ya se vende mucho y tú lo puedes hacer distinto o mejor.']),
  ],
  'qv-tiktok': [
    { tipo: 'pregunta', pregunta: 'Producto A: 2 millones de vistas y 50 ventas. Producto B: 200 mil vistas y 3.000 ventas. ¿Cuál muestra demanda real?', opciones: ['El A', 'El B'], correcta: 1, explicacion: 'Las ventas miden demanda; las vistas solas miden entretenimiento.' },
  ],
  'qv-amazon': [
    { tipo: 'pregunta', pregunta: 'En tu categoría, los productos más vendidos tienen 3 estrellas. Eso es…', opciones: ['Una oportunidad para un producto mejor', 'Un mercado imposible', 'Un dato sin importancia'], correcta: 0, explicacion: 'Hay demanda y clientes insatisfechos: espacio para uno mejor.' },
  ],
  'qv-competencia': [
    { tipo: 'pregunta', pregunta: 'Video 1: 1 millón de vistas y 100 ventas. Video 2: 50 mil vistas y 900 ventas. ¿Cuál estudias para copiar su estructura?', opciones: ['El 1', 'El 2'], correcta: 1, explicacion: 'El 2 vende mucho más por cada mil vistas.' },
  ],
  'qv-filtro': [
    { ...MARGEN_SHOP, consigna: 'Antes de producir: mueve el precio y el costo hasta lograr al menos un 20 % de margen después de comisiones, envío y pauta.' },
    vf('¿Verdadero o falso?',
      ['El precio de venta debería ser al menos 3 a 4 veces el costo de fabricarlo.', true, 'Es lo que deja espacio para comisiones, flete, arancel y pauta.'],
      ['Lo pesado y grande viaja barato.', false, 'El flete se come el margen de lo pesado.']),
  ],
  'qv-numeros': [
    { tipo: 'pregunta', pregunta: 'El análisis financiero no muestra punto de equilibrio. ¿Qué haces?', opciones: ['Lo lanzo igual', 'Ajusto precio, costo o cambio de producto', 'Subo la pauta sin cambiar nada más'], correcta: 1, explicacion: 'Si los números no dan, se cambian los supuestos antes de invertir.' },
  ],

  // ── Amazon ──
  'am-por-que': [
    { tipo: 'pregunta', pregunta: 'Una persona escribe «faja colombiana talla M» en el buscador. ¿Dónde está comprando?', opciones: ['En Amazon: compra por intención', 'En TikTok Shop: compra por impulso'], correcta: 0, explicacion: 'En Amazon el cliente ya sabe lo que quiere y lo busca; ahí gana quien aparece arriba.' },
    vf('¿Verdadero o falso?',
      ['En Amazon las reseñas pesan tanto como el precio.', true, 'El cliente compara productos lado a lado y las estrellas deciden.'],
      ['Si vendes en TikTok Shop, no tiene sentido estar en Amazon.', false, 'Se complementan: quien te vio en un video te busca en Amazon.']),
  ],
  'am-cuenta': [
    { tipo: 'ordenar', consigna: 'Ordena los pasos para empezar a vender en Amazon.', items: ['Iniciar el trámite de la marca en EE. UU.', 'Abrir la cuenta en Seller Central', 'Pasar la verificación de identidad', 'Inscribir la marca en Brand Registry'], explicacion: 'La marca tarda meses: arráncala primero. Brand Registry llega cuando ya tienes cuenta y marca en trámite.' },
    { tipo: 'pregunta', pregunta: 'Vas a vender unas 300 unidades al mes y quieres anunciar. ¿Qué plan eliges?', opciones: ['Individual', 'Profesional'], correcta: 1, explicacion: 'Desde unas 40 unidades al mes el profesional sale más barato, y es el que permite anunciar.' },
  ],
  'am-fba': [
    vf('¿FBA o FBM? Verdadero o falso',
      ['Con FBA tu producto sale con el sello Prime.', true, 'Es la gran ventaja: Prime convierte mucho más.'],
      ['Con FBM Amazon atiende tus devoluciones.', false, 'Con FBM tú guardas, despachas y atiendes.'],
      ['En FBA conviene mandar el inventario de todo el año de una vez.', false, 'El almacenamiento castiga el inventario quieto: manda dos o tres meses.']),
  ],
  'am-numeros': [
    { tipo: 'margen', consigna: 'Este producto pierde plata en Amazon. Mueve el precio y el costo hasta dejar al menos 20 % de margen después de comisión, tarifa FBA y publicidad.', precio: 18, costo: 6, comisionPlataforma: 15, comisionCreador: 0, envio: 5.5, etiquetaEnvio: 'Tarifa de logística FBA', pauta: 4, meta: 20 },
  ],
  'am-listing': [
    { tipo: 'pregunta', pregunta: '¿Cuál título está mejor armado?', opciones: ['«MEJOR FAJA BARATA OFERTA ENVÍO GRATIS COLOMBIA»', '«Marca X Faja Colombiana Moldeadora de Cintura para Mujer, Control de Abdomen»', '«Faja»'], correcta: 1, explicacion: 'Marca, qué es y las palabras clave principales, escrito claro.' },
    { tipo: 'ordenar', consigna: 'Ordena una viñeta que vende: de lo más importante a lo menos.', items: ['El beneficio', 'El porqué', 'El detalle técnico'], explicacion: 'Primero lo que gana el cliente; después cómo lo logras.' },
  ],
  'am-inventario': [
    { tipo: 'ordenar', consigna: 'Ordena el camino del inventario hasta Amazon.', items: ['Crear el envío en Seller Central', 'Etiquetar cada unidad y cada caja', 'Despachar con tu agente de carga', 'Pasar la aduana de EE. UU.', 'Amazon recibe en su bodega'], explicacion: 'Amazon te dice a qué bodega va; tú etiquetas, importas y entregas.' },
    { tipo: 'pregunta', pregunta: 'Vendes 100 unidades a la semana y te quedan 800. ¿Qué haces?', opciones: ['Pido reposición ya', 'Espero a que se acaben', 'Subo el precio para que no se agoten'], correcta: 0, explicacion: 'Te quedan unas 8 semanas: es el momento de pedir, porque reponer tarda de 6 a 10.' },
  ],
  'am-lanzamiento': [
    vf('¿Permitido o prohibido? (verdadero = permitido)',
      ['Inscribir el producto en Amazon Vine.', true, 'Es el programa oficial de reseñas de Amazon.'],
      ['Regalar el producto a amigos a cambio de 5 estrellas.', false, 'Está prohibido y puede cerrar tu cuenta.'],
      ['Mandar a tus seguidores de TikTok a tu listing.', true, 'El tráfico de afuera ayuda al lanzamiento.']),
  ],
  'am-ppc': [
    { tipo: 'pregunta', pregunta: 'Gastaste 30 dólares en anuncios y vendiste 120 con ellos. ¿Cuál es tu ACoS?', opciones: ['4 %', '25 %', '30 %', '90 %'], correcta: 1, explicacion: '30 ÷ 120 = 25 %. Si tu margen antes de publicidad es mayor, ganas plata.' },
    { tipo: 'ordenar', consigna: 'Ordena cómo arrancar la publicidad.', items: ['Campaña automática', 'Revisar qué búsquedas venden', 'Pasarlas a una campaña manual', 'Excluir las que gastan sin vender'], explicacion: 'Amazon descubre las búsquedas; tú te quedas con las que venden.' },
  ],
  'am-cuenta-sana': [
    { tipo: 'pregunta', pregunta: 'Cinco reseñas dicen «la talla es más pequeña de lo que dice». ¿Qué haces?', opciones: ['Las ignoro', 'Aclaro la tabla de tallas en el listing o ajusto el producto', 'Pido que las borren'], correcta: 1, explicacion: 'Si varias dicen lo mismo, es un informe gratis: arregla la promesa o el producto.' },
    vf('¿Verdadero o falso?', ['La tasa de defectos de pedidos debe estar por debajo del 1 %.', true, 'Por encima, Amazon puede suspender la cuenta.']),
  ],
  'am-fechas': [
    { tipo: 'ordenar', consigna: 'Ordena estas fechas de venta según llegan en el año.', items: ['Prime Day', 'Black Friday', 'Cyber Monday', 'Navidad'], explicacion: 'Julio, último fin de semana de noviembre y diciembre.' },
    { tipo: 'pregunta', pregunta: 'Es 1.º de octubre. ¿Llegas a Black Friday si apenas vas a fabricar?', opciones: ['Sí, sobra tiempo', 'Muy justo: fabricar, el flete y la recepción pueden tomar 6 a 10 semanas'], correcta: 1, explicacion: 'Para temporada alta hay que mandar el inventario con dos o tres meses de anticipación.' },
  ],
  'am-easycomex': [
    { tipo: 'ordenar', consigna: 'Ordena la validación antes de abrir la cuenta.', items: ['Buscar el producto en Amazon con Marco Polo', 'Ver cuántas marcas se reparten las ventas', 'Sacar la partida y el arancel', 'Hacer el análisis financiero con el canal Amazon'], explicacion: 'De la demanda a los números: si dan en el escenario conservador, adelante.' },
  ],
};
