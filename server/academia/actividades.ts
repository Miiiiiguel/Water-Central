// Las actividades que interrumpen cada lección interactiva: preguntas,
// ordenar pasos, verdadero o falso y el simulador de margen. Son de
// práctica (dan puntos, no certificado), así que sus respuestas sí viajan
// al navegador; las de la evaluación final no.

/** Un producto real de Amazon (tienda de EE. UU.), para los retos con datos de verdad. */
export interface ProductoMini {
  titulo: string;
  marca: string | null;
  imagen: string | null;
  precio: number;
  calificacion: number | null;
  resenas: number | null;
  /** Compras del último mes según Amazon (aproximadas: «10 mil+»). */
  ventasMes: number;
}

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
      /** Si es un producto real: se muestra y el precio queda fijo. */
      producto?: ProductoMini;
    }
  /** ¿Cuál de los dos vende más? Productos reales, varias rondas. */
  | { tipo: 'duelo'; consigna: string; rondas: { a: ProductoMini; b: ProductoMini; explicacion: string }[] }
  /** Explorar el top real de una categoría y decidir si hay espacio para entrar. */
  | {
      tipo: 'mercado';
      consigna: string;
      categorias: { id: string; nombre: string; top: ProductoMini[]; marcas: number; liderPct: number; lider: string }[];
    }
  /** ACoS = costo por clic ÷ (conversión × precio): bajarlo de la línea de equilibrio. */
  | { tipo: 'acos'; consigna: string; precio: number; margenAntes: number; cpc: number; conversion: number }
  /** Cuándo pedir más inventario para no quedarse sin stock. */
  | { tipo: 'reposicion'; consigna: string; ventasSemana: number; semanasReposicion: number; stock: number; pedido: number }
  /** Tarjetas que se voltean (glosario). */
  | { tipo: 'tarjetas'; consigna: string; tarjetas: { frente: string; reverso: string }[] }
  /** Un celular simulado: tocar el botón correcto en cada paso. */
  | Simulador;

const vf = (consigna: string, ...tarjetas: [string, boolean, string][]): Actividad => ({
  tipo: 'vf',
  consigna,
  tarjetas: tarjetas.map(([texto, verdadero, porque]) => ({ texto, verdadero, porque })),
});

import { retosConDatos } from './datosAmazon';
import { SIM_ANALITICAS, SIM_AUTORIZACION, SIM_CONTENIDO_MARCA, SIM_LIVE, SIM_MUESTRA, SIM_MUSICA, SIM_PUBLICAR_PRODUCTO, SIM_RESPONDER, SIM_SUBTITULOS, type Simulador } from './simulador';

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
  // ── Comercio internacional fácil ──
  'ci-quien': [
    {
      tipo: 'tarjetas',
      consigna: 'Toca cada tarjeta para ver qué hace cada uno.',
      tarjetas: [
        { frente: 'Exportador', reverso: 'Tú: vendes y despachas desde tu país.' },
        { frente: 'Importador', reverso: 'Recibe la mercancía en destino y responde ante su aduana.' },
        { frente: 'Agente de aduana', reverso: 'Hace los trámites y declara la mercancía.' },
        { frente: 'Agente de carga', reverso: 'Mueve la mercancía por avión, barco o camión.' },
      ],
    },
  ],
  'ci-partida': [
    { tipo: 'pregunta', pregunta: 'Tu faja cambia de algodón a poliéster. ¿Qué puede pasar con la partida y el arancel?', opciones: ['Nada, es la misma prenda', 'Pueden cambiar: la composición define la partida', 'Desaparece el arancel'], correcta: 1, explicacion: 'De qué está hecho el producto es de lo primero que mira la clasificación.' },
    vf('¿Verdadero o falso?',
      ['Las primeras seis cifras de la partida son casi iguales en todo el mundo.', true, 'Salen del Sistema Armonizado, que usan más de 200 países.'],
      ['Si clasificas mal, no pasa nada.', false, 'Puedes pagar de más, o de menos y recibir una multa.']),
  ],
  'ci-impuestos': [
    { tipo: 'pregunta', pregunta: '¿Qué depende del país de origen de tu producto?', opciones: ['El color del empaque', 'El arancel: los acuerdos y las sobretasas cambian según de dónde viene', 'El peso'], correcta: 1, explicacion: 'Un mismo producto paga distinto según el país del que sale.' },
  ],
  'ci-acuerdos': [
    {
      tipo: 'tarjetas',
      consigna: 'Toca cada país para ver algunos de sus acuerdos.',
      tarjetas: [
        { frente: 'Colombia', reverso: 'EE. UU., Unión Europea, Canadá, Corea, Israel, Comunidad Andina y Alianza del Pacífico.' },
        { frente: 'México', reverso: 'T-MEC con EE. UU. y Canadá, Unión Europea, Japón y gran parte de América Latina.' },
        { frente: 'Perú y Chile', reverso: 'EE. UU., Unión Europea y Asia. Chile es de los países con más tratados.' },
        { frente: 'Centroamérica', reverso: 'CAFTA-DR con EE. UU. y acuerdo con la Unión Europea.' },
        { frente: 'EE. UU.', reverso: 'Tratados con 20 países, pero desde 2025 cobra aranceles adicionales a muchos.' },
      ],
    },
    { tipo: 'pregunta', pregunta: 'Exportas desde Colombia a EE. UU. y hay tratado. ¿Qué haces antes de fijar el precio?', opciones: ['Nada: el arancel siempre es cero', 'Revisar el arancel vigente, porque puede haber sobretasas', 'Subir el precio al doble'], correcta: 1, explicacion: 'Los tratados bajan el arancel, pero las sobretasas recientes pueden sumar.' },
  ],
  'ci-origen': [
    { tipo: 'ordenar', consigna: 'Ordena cómo usar un acuerdo comercial.', items: ['Revisar la regla de origen del acuerdo', 'Confirmar que tu producto es originario', 'Preparar la prueba de origen', 'Despachar con la prueba y guardar los soportes'], explicacion: 'Sin la prueba de origen, se paga el arancel completo.' },
  ],
  'ci-incoterms': [
    {
      tipo: 'tarjetas',
      consigna: 'Toca cada Incoterm para ver hasta dónde pagas tú.',
      tarjetas: [
        { frente: 'EXW', reverso: 'Hasta tu bodega: el cliente recoge.' },
        { frente: 'FOB', reverso: 'Hasta subir la carga al barco en tu país.' },
        { frente: 'CIF', reverso: 'Flete y seguro hasta el puerto de destino.' },
        { frente: 'DAP', reverso: 'Hasta la dirección del cliente, sin sus impuestos.' },
        { frente: 'DDP', reverso: 'Todo, incluidos los impuestos de entrada.' },
      ],
    },
    { tipo: 'pregunta', pregunta: 'Vendes a clientes finales en TikTok Shop de otro país. ¿Qué Incoterm se parece más a eso?', opciones: ['EXW', 'FOB', 'DDP'], correcta: 2, explicacion: 'El cliente paga el precio y recibe sin sorpresas: tú cubres todo, también los impuestos.' },
  ],
  'ci-documentos': [
    { tipo: 'ordenar', consigna: 'Ordena el paso a paso de un envío.', items: ['Clasificar y revisar arancel y permisos', 'Cotizar el flete y hacer los números', 'Preparar factura, lista de empaque y prueba de origen', 'Declarar la exportación', 'Viajar y nacionalizar en destino'], explicacion: 'Clasificar primero evita sorpresas en todo lo demás.' },
  ],
  // ── Oportunidades con Easycomex ──
  'op-que-es': [
    vf('¿Es oportunidad o todavía no?',
      ['Se vende mucho allá, pero con flete y arancel pierdes dinero.', false, 'Sin margen no hay oportunidad.'],
      ['Se vende, te deja margen y el país tiene acuerdo con el tuyo.', true, 'Demanda, margen y acceso: las tres.']),
  ],
  'op-marketplaces': [
    { tipo: 'pregunta', pregunta: 'Un producto tiene 2 millones de vistas y 140 ventas; otro, 900 mil vistas y 12 mil ventas. ¿Cuál muestra más demanda?', opciones: ['El de 2 millones de vistas', 'El de 12 mil ventas', 'Iguales'], correcta: 1, explicacion: 'Lo que importa son las ventas: las vistas solas pueden ser entretenimiento.' },
  ],
  'op-aduanas': [
    { tipo: 'pregunta', pregunta: 'Quieres distribuidores en otro país. ¿Qué dato de aduanas te sirve más?', opciones: ['Las empresas que importan tu producto', 'El clima del país', 'Los seguidores de tu cuenta'], correcta: 0, explicacion: 'Las importadoras son tus posibles clientes mayoristas.' },
  ],
  'op-arancel': [
    { tipo: 'ordenar', consigna: 'Ordena cómo elegir el país donde entras pagando menos.', items: ['Sacar la partida con una foto', 'Revisar el arancel en 2 o 3 países', 'Sumar el flete de cada uno', 'Elegir el más barato puesto en destino'], explicacion: 'Arancel más flete: el total decide.' },
  ],
  'op-videos': [
    { tipo: 'pregunta', pregunta: 'Encontraste un video que vende mucho. ¿Qué haces?', opciones: ['Lo copias igual', 'Sacas el guion y lo adaptas a tu marca', 'Lo ignoras'], correcta: 1, explicacion: 'Se copia la estructura, no el video.' },
  ],
  'op-decision': [
    { tipo: 'pregunta', pregunta: 'El escenario conservador da pérdida. ¿Qué haces?', opciones: ['Exportas igual', 'Pruebas otro país, canal o precio', 'Bajas la calidad sin decir'], correcta: 1, explicacion: 'Antes de rendirte, cambia una variable y vuelve a hacer los números.' },
  ],
  // ── Casos de éxito ──
  'cs-goli': [
    { tipo: 'pregunta', pregunta: '¿Qué hizo crecer a Goli?', opciones: ['Muchos productos distintos a la vez', 'Un producto estrella y miles de creadores con comisión', 'Solo anuncios de televisión'], correcta: 1, explicacion: 'Un producto fácil de explicar y mucha gente probándolo de verdad.' },
  ],
  'cs-yianna': [
    { tipo: 'pregunta', pregunta: '¿Qué ventaja usó Yianna?', opciones: ['El origen colombiano de las fajas, que la gente ya busca', 'Precios secretos', 'No usar creadoras'], correcta: 0, explicacion: 'Si tu país es famoso por algo, ponlo en el centro.' },
  ],
  'cs-leonisa': [
    vf('¿Verdadero o falso?',
      ['El primer intento de Leonisa en EE. UU. funcionó de una.', false, 'En los años ochenta no funcionó; aprendieron y volvieron.'],
      ['Hoy vende por varios canales a la vez.', true, 'Tiendas propias, en línea, venta directa y grandes almacenes.']),
  ],
  'cs-naturalsant': [
    { tipo: 'pregunta', pregunta: '¿Qué hace Natural Sant para vender más en cada compra?', opciones: ['Combos de shampoo, tratamiento y sérum', 'Cobrar más flete', 'Vender solo en Colombia'], correcta: 0, explicacion: 'Los combos suben el valor de cada pedido.' },
  ],
  'cs-halara': [
    { tipo: 'pregunta', pregunta: '¿Cómo muestra Halara sus prendas?', opciones: ['Dobladas en una caja', 'Puestas y en movimiento', 'Solo en fotos de catálogo'], correcta: 1, explicacion: 'La ropa se vende mostrándola en uso.' },
  ],
  'cs-region': [
    { tipo: 'pregunta', pregunta: '¿Cómo midió Oral-B en Perú cuánto vendía gracias a TikTok?', opciones: ['Con códigos de descuento que solo salían en TikTok', 'Preguntando en la caja', 'No se puede medir'], correcta: 0, explicacion: 'Un código exclusivo para TikTok te dice qué ventas vienen de ahí, aunque la compra termine en otra parte.' },
    vf('¿Verdadero o falso?',
      ['Sin TikTok Shop en tu país no se puede vender con TikTok.', false, 'De Prati, Nacha o Canillita venden llevando la gente a su tienda.'],
      ['Para vender en TikTok Shop de EE. UU. o México normalmente se necesita empresa y cuenta bancaria allá.', true, 'Registrarse con datos de otro país va contra las reglas.']),
  ],
  'cs-starbucks': [
    { tipo: 'pregunta', pregunta: '¿Qué hace Starbucks con los mejores videos de sus baristas?', opciones: ['Los puede convertir en anuncios pagados', 'Los borra', 'Los vende en TikTok Shop'], correcta: 0, explicacion: 'Una publicación auténtica impulsada como anuncio suele funcionar mejor que un anuncio frío.' },
  ],
  'cs-vodafone': [
    { tipo: 'ordenar', consigna: 'Ordena lo que hizo Vodafone en España.', items: ['Anuncios para que la gente conozca la marca', 'Campañas de conversión', 'Medir los contratos firmados'], explicacion: 'Primero que te conozcan; después, pedir la venta y medirla.' },
    vf('¿Verdadero o falso?',
      ['Si usas un vocero hecho con IA, conviene decirlo.', true, 'TikTok pide etiquetar el contenido hecho con IA.']),
  ],
  'cs-patrones': [
    { tipo: 'ordenar', consigna: 'Ordena el camino que siguieron estas marcas.', items: ['Elegir un producto estrella', 'Validar con datos', 'Sumar creadores con comisión', 'Crecer en más de un canal'], explicacion: 'Primero el producto y los datos; después, escalar.' },
  ],
  // ── TikTok para marcas ──
  'tt-social': [
    { tipo: 'pregunta', pregunta: '¿Qué es el comercio social?', opciones: ['Vender dentro de las redes: descubrir, preguntar y comprar ahí mismo', 'Repartir volantes en la calle', 'Vender solo en tiendas físicas'], correcta: 0, explicacion: 'El video es la vitrina, el vendedor y la caja.' },
    vf('¿Verdadero o falso?',
      ['En el comercio social la gente suele descubrir el producto sin estar buscándolo.', true, 'Se lo encuentra en un video, no en un buscador.'],
      ['Si en tu país no hay TikTok Shop, el comercio social no sirve.', false, 'El video puede llevar a tu tienda en línea, a tu catálogo o a un chat.'],
      ['Un video que parece anuncio vende más que uno que resuelve una duda.', false, 'Primero entretener o enseñar; después vender.']),
  ],
  'tt-basicos': [
    { tipo: 'ordenar', consigna: 'Ordena la estructura de una cuenta de publicidad, de arriba hacia abajo.', items: ['Campaña', 'Grupo de anuncios', 'Anuncio'], explicacion: 'La campaña lleva el objetivo; el grupo de anuncios, a quién, cuánto y cuándo; el anuncio, el video y el texto.' },
    { tipo: 'pregunta', pregunta: '¿Dónde defines a quién le muestras el anuncio y cuánto vas a gastar?', opciones: ['En la campaña', 'En el grupo de anuncios', 'En el anuncio'], correcta: 1, explicacion: 'La segmentación, el presupuesto y la puja se definen en el grupo de anuncios.' },
  ],
  'tt-marca': [
    { tipo: 'pregunta', pregunta: 'Vas a lanzar tu marca en un país nuevo y quieres que te vea la mayor cantidad de gente posible. ¿Qué objetivo eliges?', opciones: ['Alcance', 'Ventas', 'Clientes potenciales'], correcta: 0, explicacion: 'Alcance busca el mayor número de personas distintas con tu presupuesto.' },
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
    SIM_PUBLICAR_PRODUCTO,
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
      ['Los videos pagados con creadores deben identificarse como publicidad.', true, 'Es una regla de TikTok y de la ley de publicidad de la mayoría de países.']),
  ],
  'tt-organico': [
    SIM_ANALITICAS,
    { tipo: 'pregunta', pregunta: '¿A qué videos conviene ponerles publicidad con Spark Ads?', opciones: ['A los que ya funcionaron solos', 'A los que nadie vio', 'A todos por igual'], correcta: 0, explicacion: 'Así pagas por algo que ya probaste.' },
  ],
  'tt-avanzado': [
    { tipo: 'pregunta', pregunta: 'Faltan 6 semanas para Black Friday. ¿Qué haces primero?', opciones: ['Preparo inventario en el país de venta y la promoción', 'Espero a ver qué pasa', 'Bajo el precio hoy'], correcta: 0, explicacion: 'Sin inventario a tiempo, la demanda de esas fechas se pierde.' },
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
    { tipo: 'ordenar', consigna: 'Ordena los pasos para empezar a vender en Amazon.', items: ['Iniciar el trámite de la marca en el país de destino', 'Abrir la cuenta en Seller Central', 'Pasar la verificación de identidad', 'Inscribir la marca en Brand Registry'], explicacion: 'La marca tarda meses: arráncala primero. Brand Registry llega cuando ya tienes cuenta y marca en trámite.' },
    { tipo: 'pregunta', pregunta: 'Vas a vender unas 300 unidades al mes y quieres anunciar. ¿Qué plan eliges?', opciones: ['Individual', 'Profesional'], correcta: 1, explicacion: 'Desde unas 40 unidades al mes el profesional sale más barato, y es el que permite anunciar.' },
  ],
  'am-fba': [
    vf('¿FBA o FBM? Verdadero o falso',
      ['Con FBA tu producto sale con el sello Prime.', true, 'Es la gran ventaja: Prime convierte mucho más.'],
      ['Con FBM Amazon atiende tus devoluciones.', false, 'Con FBM tú guardas, despachas y atiendes.'],
      ['En FBA conviene mandar el inventario de todo el año de una vez.', false, 'El almacenamiento castiga el inventario quieto: manda dos o tres meses.']),
  ],
  'am-mercado': [
    vf('¿Verdadero o falso?',
      ['Amazon tiene una sola tienda para todo el mundo.', false, 'Tiene más de 20 tiendas, una por país, agrupadas en regiones.'],
      ['Con la cuenta de Norteamérica vendes en EE. UU., Canadá y México.', true, 'Una cuenta por región; después puedes sumar otras.'],
      ['En Europa, si guardas inventario en un país, normalmente debes registrarte para el IVA allí.', true, 'Es de lo primero que hay que resolver antes de mandar mercancía a Europa.']),
    { tipo: 'pregunta', pregunta: '¿Cuál de estos factores NO decide en qué tienda de Amazon empezar?', opciones: ['El tamaño del mercado', 'El idioma y la cercanía', 'El flete y los aranceles', 'El color de tu logo'], correcta: 3, explicacion: 'Mercado, idioma, flete, aranceles e impuestos deciden; el logo no.' },
  ],
  'cr-rol': [
    SIM_MUESTRA,
    { tipo: 'pregunta', pregunta: '¿Por qué la gente le compra a un creador?', opciones: ['Porque tiene millones de seguidores', 'Porque le cree: lo vio probar el producto de verdad', 'Porque el video es largo'], correcta: 1, explicacion: 'La confianza vende más que el tamaño de la cuenta.' },
    vf('¿Verdadero o falso?', ['Para ganar comisión como afiliado necesitas una cuenta gigante.', false, 'Basta con cumplir el mínimo de seguidores de tu país; muchos creadores pequeños venden mucho.']),
  ],
  'cr-politicas': [
    SIM_CONTENIDO_MARCA,
    vf('¿Se puede mostrar en un video que vende?', ['Un vapeador con su precio.', false, 'El tabaco y los vapeadores están prohibidos.'], ['Tu cocina antes y después de usar un organizador.', true, 'Mostrar el resultado real de un producto del hogar está bien.'], ['Una canción de moda que no está en la biblioteca comercial.', false, 'En contenido que vende usa la música comercial de TikTok.'], ['Un producto distinto al que está enlazado.', false, 'Lo que muestras tiene que ser lo que se vende en el enlace.']),
    { tipo: 'pregunta', pregunta: 'Una marca te pagó por el video. ¿Qué haces?', opciones: ['Nada, no hace falta decirlo', 'Activo la etiqueta de contenido de marca', 'Digo que lo compré yo'], correcta: 1, explicacion: 'Esconder que es pagado rompe las reglas y la confianza.' },
  ],
  'cr-promesas': [
    vf('¿Esta frase se puede decir?', ['«Este suplemento cura la diabetes».', false, 'Ninguna promesa médica: está prohibido.'], ['«Lo uso hace un mes y mi piel se siente más suave».', true, 'Es tu experiencia, contada con honestidad.'], ['«Escríbeme al WhatsApp y te lo dejo más barato».', false, 'Sacar al cliente de TikTok está prohibido.'], ['«Hoy tiene 20 % de descuento en la tienda».', true, 'Si la oferta es real y está activa, se puede decir.'], ['«Bajas 10 kilos en una semana, garantizado».', false, 'Resultados garantizados en el cuerpo no se pueden prometer.']),
  ],
  'cr-gancho': [
    { tipo: 'tarjetas', consigna: 'Toca cada tipo de gancho para ver un ejemplo.', tarjetas: [
      { frente: 'Resultado primero', reverso: '«Mira cómo quedó mi clóset con esto.»' },
      { frente: 'Problema', reverso: '«Si siempre se te pierden las llaves, mira esto.»' },
      { frente: 'Pregunta', reverso: '«¿Sabías que estabas lavando mal tus brochas?»' },
      { frente: 'Contradicción', reverso: '«Dejé de comprar cremas caras por esto.»' },
    ] },
    { tipo: 'pregunta', pregunta: '¿Cuál es el mejor inicio para un video de un termo?', opciones: ['«Hola, ¿cómo están? Hoy les quiero contar…»', '«Le eché hielo a las 7 de la mañana y mira cómo sigue a las 6 de la tarde»', '«Este es un termo»'], correcta: 1, explicacion: 'Muestra el resultado en el primer segundo. Los saludos largos hacen que la gente se vaya.' },
  ],
  'cr-guion': [
    SIM_PUBLICAR_PRODUCTO,
    { tipo: 'ordenar', consigna: 'Ordena las partes del guion de un video que vende.', items: ['Gancho', 'Problema', 'Demostración', 'Prueba', 'Llamado a la acción'], explicacion: 'Primero se detiene el dedo, al final se dice qué hacer y dónde tocar.' },
    { tipo: 'pregunta', pregunta: '¿Cuál es el mejor llamado a la acción?', opciones: ['«Cómprenlo»', '«Toca el enlace del producto aquí abajo y aprovecha el descuento de hoy»', '«Bueno, chao»'], correcta: 1, explicacion: 'Concreto: qué hacer, dónde tocar y por qué ahora.' },
  ],
  'cr-retencion': [
    SIM_SUBTITULOS,
    { tipo: 'pregunta', pregunta: 'En tus estadísticas, la mitad de la gente se va en el segundo 4. ¿Qué cambias?', opciones: ['El final del video', 'El gancho y los primeros segundos', 'La música del final'], correcta: 1, explicacion: 'Donde se va la gente está el problema. Si se van al inicio, el gancho no está funcionando.' },
    vf('¿Verdadero o falso?', ['Los subtítulos ayudan porque mucha gente ve videos sin sonido.', true, 'Y además mantienen la atención.'], ['Un video largo siempre vende más que uno corto.', false, 'Vale más uno corto que se ve completo.'], ['Si el final empata con el inicio, el video se repite y eso ayuda.', true, 'Las repeticiones le dicen a TikTok que el video gusta.']),
  ],
  'cr-grabar': [
    SIM_MUSICA,
    { tipo: 'ordenar', consigna: 'Ordena lo que haces antes de grabar.', items: ['Limpiar el lente', 'Ponerte de frente a la luz', 'Revisar que no haya ruido', 'Grabar varios planos'], explicacion: 'Lente, luz y sonido primero; después grabas de frente, de cerca y desde arriba.' },
    vf('¿Verdadero o falso?', ['Necesitas una cámara profesional para vender.', false, 'Con el celular, buena luz y buen sonido es suficiente.']),
  ],
  'cr-formatos': [
    { tipo: 'pregunta', pregunta: 'Vas a vender una plancha para el cabello. ¿Qué formato muestra mejor el beneficio?', opciones: ['Abrir la caja y ya', 'Tutorial: peinarte paso a paso con ella', 'Una foto del producto'], correcta: 1, explicacion: 'Al enseñar a usarla, el resultado se ve y el producto se vende solo.' },
    { tipo: 'pregunta', pregunta: '¿Qué formato da más confianza?', opciones: ['Reseña honesta, con lo bueno y lo que mejorarías', 'Solo decir que es perfecto', 'Leer la descripción del producto'], correcta: 0, explicacion: 'Cuando cuentas también lo que mejorarías, la gente te cree lo demás.' },
  ],
  'cr-live': [
    SIM_LIVE,
    { tipo: 'ordenar', consigna: 'Ordena cómo preparar un en vivo.', items: ['Agregar los productos a la vitrina', 'Armar el orden y las ofertas', 'Anunciar la hora en tus videos', 'Salir en vivo y saludar por su nombre'], explicacion: 'Primero la vitrina y el plan; después invitas y sales.' },
    vf('En un en vivo, ¿se vale?', ['Repetir cada pocos minutos qué estás vendiendo.', true, 'Siempre está llegando gente nueva.'], ['Decir «quedan 2» si no es verdad.', false, 'La urgencia falsa está prohibida.'], ['Responder las preguntas en voz alta.', true, 'Así todos escuchan la respuesta y se animan a comprar.']),
  ],
  'cr-comunidad': [
    SIM_RESPONDER,
    { tipo: 'pregunta', pregunta: 'Diez personas preguntan si la talla es grande. ¿Qué haces?', opciones: ['Nada', 'Respondo con un video mostrando la talla puesta', 'Borro los comentarios'], correcta: 1, explicacion: 'Responder con video es contenido fácil, útil y muy visto.' },
  ],
  'cr-metricas': [
    SIM_ANALITICAS,
    { tipo: 'pregunta', pregunta: 'El video A tuvo 100 mil vistas y 20 ventas. El B, 10 mil vistas y 30 ventas. ¿Cuál vende mejor?', opciones: ['El A, por las vistas', 'El B: 3 ventas por cada mil vistas, contra 0,2 del A'], correcta: 1, explicacion: 'Las vistas solas engañan. Repite lo que hiciste en el B.' },
    vf('¿Verdadero o falso?', ['Los guardados y compartidos le dicen a TikTok que el video vale la pena.', true, 'Son de las señales más fuertes.']),
  ],
  'cr-marcas': [
    SIM_AUTORIZACION,
    { tipo: 'ordenar', consigna: 'Ordena cómo trabajar con una marca.', items: ['Leer el brief', 'Probar el producto', 'Grabar y enviar a revisión', 'Publicar y compartir resultados'], explicacion: 'Cumplir cada paso hace que la marca te vuelva a buscar.' },
    { tipo: 'pregunta', pregunta: 'La marca quiere usar tu video en sus anuncios. ¿Qué debe quedar por escrito?', opciones: ['Nada, es un favor', 'El pago, la comisión y por cuánto tiempo puede usar el video', 'Solo tu nombre'], correcta: 1, explicacion: 'Acordar todo por escrito evita problemas y te asegura el pago.' },
  ],
  'am-glosario': [
    {
      tipo: 'tarjetas',
      consigna: 'Toca cada tarjeta para ver qué significa.',
      tarjetas: [
        { frente: 'ASIN', reverso: 'El código único de cada producto en Amazon. Lo asigna Amazon al crear el listing.' },
        { frente: 'FNSKU', reverso: 'La etiqueta que pegas en cada unidad para que Amazon sepa que es tuya en su bodega.' },
        { frente: 'BSR', reverso: 'El ranking de ventas en la categoría: 1 es el que más vende. Cambia cada hora.' },
        { frente: 'Buy Box', reverso: 'El botón «Agregar al carrito». Si varios venden lo mismo, Amazon decide quién se lo gana.' },
        { frente: 'ACoS', reverso: 'Gasto en anuncios ÷ ventas de esos anuncios. Debe quedar por debajo de tu margen.' },
        { frente: 'TACoS', reverso: 'Gasto en anuncios ÷ todas tus ventas. Si baja con el tiempo, creces sin depender de la pauta.' },
        { frente: 'Vine', reverso: 'El programa oficial de Amazon para conseguir las primeras reseñas con muestras.' },
        { frente: 'A+', reverso: 'El contenido de marca con imágenes debajo del listing. Requiere marca registrada.' },
      ],
    },
    vf('¿Verdadero o falso?',
      ['El BSR 1 es el producto que menos vende.', false, 'Es al revés: 1 es el que más vende de la categoría.'],
      ['Si nadie más vende tu marca, la Buy Box es tuya.', true, 'Sin otros vendedores del mismo producto, no hay a quién disputársela.']),
  ],
  'am-numeros': [
    { tipo: 'margen', consigna: 'Este producto pierde plata en Amazon. Mueve el precio y el costo hasta dejar al menos 20 % de margen después de comisión, tarifa FBA y publicidad.', precio: 18, costo: 6, comisionPlataforma: 15, comisionCreador: 0, envio: 5.5, etiquetaEnvio: 'Tarifa de logística FBA', pauta: 4, meta: 20 },
  ],
  'am-listing': [
    { tipo: 'pregunta', pregunta: '¿Cuál título está mejor armado?', opciones: ['«MEJOR FAJA BARATA OFERTA ENVÍO GRATIS COLOMBIA»', '«Marca X Faja Colombiana Moldeadora de Cintura para Mujer, Control de Abdomen»', '«Faja»'], correcta: 1, explicacion: 'Marca, qué es y las palabras clave principales, escrito claro.' },
    { tipo: 'ordenar', consigna: 'Ordena una viñeta que vende: de lo más importante a lo menos.', items: ['El beneficio', 'El porqué', 'El detalle técnico'], explicacion: 'Primero lo que gana el cliente; después cómo lo logras.' },
  ],
  'am-inventario': [
    { tipo: 'reposicion', consigna: 'Vendes 120 unidades a la semana y reponer tarda 8 semanas. Elige cuándo pedir el próximo lote para no quedarte sin inventario… ni llenar la bodega de más.', ventasSemana: 120, semanasReposicion: 8, stock: 1800, pedido: 1500 },
    { tipo: 'ordenar', consigna: 'Ordena el camino del inventario hasta Amazon.', items: ['Crear el envío en Seller Central', 'Etiquetar cada unidad y cada caja', 'Despachar con tu agente de carga', 'Pasar la aduana del país de destino', 'Amazon recibe en su bodega'], explicacion: 'Amazon te dice a qué bodega va; tú etiquetas, importas y entregas.' },
    { tipo: 'pregunta', pregunta: 'Vendes 100 unidades a la semana y te quedan 800. ¿Qué haces?', opciones: ['Pido reposición ya', 'Espero a que se acaben', 'Subo el precio para que no se agoten'], correcta: 0, explicacion: 'Te quedan unas 8 semanas: es el momento de pedir, porque reponer tarda de 6 a 10.' },
  ],
  'am-lanzamiento': [
    vf('¿Permitido o prohibido? (verdadero = permitido)',
      ['Inscribir el producto en Amazon Vine.', true, 'Es el programa oficial de reseñas de Amazon.'],
      ['Regalar el producto a amigos a cambio de 5 estrellas.', false, 'Está prohibido y puede cerrar tu cuenta.'],
      ['Mandar a tus seguidores de TikTok a tu listing.', true, 'El tráfico de afuera ayuda al lanzamiento.']),
  ],
  'am-ppc': [
    { tipo: 'acos', consigna: 'Tu producto cuesta US$25 y antes de publicidad te deja 30 %. Con estos anuncios pierdes plata: baja la puja por clic o mejora el listing (conversión) hasta que el ACoS quede por debajo del 30 %.', precio: 25, margenAntes: 30, cpc: 1.5, conversion: 8 },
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

/** Los retos de una lección: los fijos más los armados con datos reales de Amazon. */
export function actividadesDe(leccionId: string): Actividad[] {
  const fijos = ACTIVIDADES[leccionId] ?? [];
  const datos = retosConDatos(leccionId);
  // El reto con datos reales va primero (a mitad de la lección), salvo en
  // «los números», donde primero se practica con el ejemplo.
  return leccionId === 'am-numeros' ? [...fijos, ...datos] : [...datos, ...fijos];
}
