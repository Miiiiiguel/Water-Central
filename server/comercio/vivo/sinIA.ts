import { buscarPartidas, preferidas } from '../../hts/consulta';
import { normalizar } from '../../hts/glosario';
import { entenderComercio } from '../base';
import type { Plan } from './consulta';

// Leer la pregunta sin IA: el respaldo cuando Claude no está disponible
// (sin llave, llave inválida, sin saldo). Reglas simples:
// - el flujo sale de las palabras ("importa", "proveedores" → IMPO;
//   "exporta", "compradores" → EXPO);
// - de los países nombrados, el de la aduana es el que importa ("en X",
//   "a X") o el que exporta ("de X", "desde X"); el otro es el socio;
// - el producto es lo que queda, y su partida la da el buscador del
//   arancel (el mismo de la calculadora).

interface Pais {
  es: string;
  en: string;
  nombres: string[];
}

export const PAISES: Record<string, Pais> = {
  CO: { es: 'Colombia', en: 'COLOMBIA', nombres: ['colombia', 'colombiano', 'colombiana'] },
  EC: { es: 'Ecuador', en: 'ECUADOR', nombres: ['ecuador', 'ecuatoriano', 'ecuatoriana'] },
  PE: { es: 'Perú', en: 'PERU', nombres: ['peru', 'peruano', 'peruana'] },
  CL: { es: 'Chile', en: 'CHILE', nombres: ['chile', 'chileno', 'chilena'] },
  MX: { es: 'México', en: 'MEXICO', nombres: ['mexico', 'mejico', 'mexicano', 'mexicana'] },
  AR: { es: 'Argentina', en: 'ARGENTINA', nombres: ['argentina', 'argentino'] },
  UY: { es: 'Uruguay', en: 'URUGUAY', nombres: ['uruguay', 'uruguayo', 'uruguaya'] },
  PY: { es: 'Paraguay', en: 'PARAGUAY', nombres: ['paraguay', 'paraguayo', 'paraguaya'] },
  BO: { es: 'Bolivia', en: 'BOLIVIA', nombres: ['bolivia', 'boliviano', 'boliviana'] },
  BR: { es: 'Brasil', en: 'BRAZIL', nombres: ['brasil', 'brazil', 'brasileno', 'brasilena'] },
  VE: { es: 'Venezuela', en: 'VENEZUELA', nombres: ['venezuela', 'venezolano', 'venezolana'] },
  PA: { es: 'Panamá', en: 'PANAMA', nombres: ['panama', 'panameno', 'panamena'] },
  CR: { es: 'Costa Rica', en: 'COSTA RICA', nombres: ['costa rica', 'costarricense'] },
  GT: { es: 'Guatemala', en: 'GUATEMALA', nombres: ['guatemala', 'guatemalteco', 'guatemalteca'] },
  HN: { es: 'Honduras', en: 'HONDURAS', nombres: ['honduras', 'hondureno', 'hondurena'] },
  SV: { es: 'El Salvador', en: 'EL SALVADOR', nombres: ['el salvador', 'salvador', 'salvadoreno', 'salvadorena'] },
  NI: { es: 'Nicaragua', en: 'NICARAGUA', nombres: ['nicaragua', 'nicaraguense'] },
  DO: { es: 'República Dominicana', en: 'DOMINICAN REPUBLIC', nombres: ['republica dominicana', 'dominicana', 'dominicano'] },
  US: { es: 'Estados Unidos', en: 'UNITED STATES', nombres: ['estados unidos', 'eeuu', 'usa', 'gringolandia'] },
  CA: { es: 'Canadá', en: 'CANADA', nombres: ['canada', 'canadiense'] },
  CN: { es: 'China', en: 'CHINA', nombres: ['china', 'chino', 'chinos'] },
  JP: { es: 'Japón', en: 'JAPAN', nombres: ['japon', 'japones', 'japonesa'] },
  KR: { es: 'Corea del Sur', en: 'KOREA', nombres: ['corea del sur', 'corea', 'coreano', 'coreana'] },
  IN: { es: 'India', en: 'INDIA', nombres: ['india', 'indio'] },
  VN: { es: 'Vietnam', en: 'VIETNAM', nombres: ['vietnam', 'vietnamita'] },
  TW: { es: 'Taiwán', en: 'TAIWAN', nombres: ['taiwan'] },
  TR: { es: 'Turquía', en: 'TURKEY', nombres: ['turquia', 'turco'] },
  ES: { es: 'España', en: 'SPAIN', nombres: ['espana', 'espanol', 'espanola'] },
  DE: { es: 'Alemania', en: 'GERMANY', nombres: ['alemania', 'aleman', 'alemana'] },
  IT: { es: 'Italia', en: 'ITALY', nombres: ['italia', 'italiano', 'italiana'] },
  FR: { es: 'Francia', en: 'FRANCE', nombres: ['francia', 'frances', 'francesa'] },
  NL: { es: 'Países Bajos', en: 'NETHERLANDS', nombres: ['paises bajos', 'holanda', 'holandes'] },
  GB: { es: 'Reino Unido', en: 'UNITED KINGDOM', nombres: ['reino unido', 'inglaterra', 'ingles'] },
  BE: { es: 'Bélgica', en: 'BELGIUM', nombres: ['belgica'] },
  PT: { es: 'Portugal', en: 'PORTUGAL', nombres: ['portugal', 'portugues'] },
  RU: { es: 'Rusia', en: 'RUSSIA', nombres: ['rusia', 'ruso'] },
  AU: { es: 'Australia', en: 'AUSTRALIA', nombres: ['australia', 'australiano'] },
  AE: { es: 'Emiratos Árabes', en: 'UNITED ARAB EMIRATES', nombres: ['emiratos arabes', 'emiratos', 'dubai'] },
};

const IMPO = /\b(importa\w*|importacion\w*|proveedor\w*|traen?|abastece\w*|surte\w*|le venden|quien\w* le vende\w*)\b/;

// Lo que no dice qué producto se busca.
const VACIAS = new Set(
  `de del la las el los en a al y o u e para por con que un una unos unas desde hacia sus su se le les me
   quien quienes cual cuales cuanto cuantos cuanta como donde adonde dime dame muestrame quiero saber hay
   importa importan importar importacion importaciones importador importadores importadora importadoras
   exporta exportan exportar exportacion exportaciones exportador exportadores exportadora exportadoras
   compra compran comprar comprador compradores proveedor proveedores cliente clientes vende venden vender
   traen trae manda mandan envia envian despacha despachan abastece surte
   empresa empresas compania companias principales mas top ranking lista datos aduana aduanas comercio exterior
   productos producto pais paises origen destino destinos mercado mercados`
    .split(/\s+/)
    .filter(Boolean),
);

interface Mencion {
  iso: string;
  pos: number;
  prep: string;
}

function paisesEn(t: string): { menciones: Mencion[]; resto: string } {
  const menciones: Mencion[] = [];
  let resto = ` ${t} `;
  const ordenados = Object.entries(PAISES)
    .flatMap(([iso, p]) => p.nombres.map((n) => ({ iso, n })))
    .sort((a, b) => b.n.length - a.n.length);
  for (const { iso, n } of ordenados) {
    const i = resto.indexOf(` ${n} `);
    if (i < 0) continue;
    const antes = resto.slice(0, i).trim().split(' ');
    menciones.push({ iso, pos: i, prep: antes[antes.length - 1] ?? '' });
    resto = resto.split(` ${n} `).join(' ');
  }
  menciones.sort((a, b) => a.pos - b.pos);
  const unicas = menciones.filter((m, i) => menciones.findIndex((x) => x.iso === m.iso) === i);
  return { menciones: unicas, resto: resto.trim() };
}


// Los productos que más se preguntan, con su partida. Va antes que el
// buscador del arancel, que a veces se va por las ramas ("autopartes" no
// es chatarra de aluminio). Claves normalizadas; las de varias palabras
// primero.
const CATALOGO: Array<[string, string[]]> = ([
  ['aceite de palma', ['1511']], ['aceite de oliva', ['1509']], ['cafe soluble', ['2101']], ['cafe instantaneo', ['2101']],
  ['carne de res', ['0201', '0202']], ['carne bovina', ['0201', '0202']], ['carne de cerdo', ['0203']], ['carne de pollo', ['0207']],
  ['dispositivos medicos', ['9018', '9019', '9021']], ['paneles solares', ['854143']], ['aceite', ['1507', '1511', '1512', '1509']],
  ['cafe', ['0901']], ['cacao', ['1801', '1803', '1804', '1805']], ['chocolate', ['1806']], ['chocolates', ['1806']],
  ['banano', ['0803']], ['bananos', ['0803']], ['banana', ['0803']], ['platano', ['0803']], ['guineo', ['0803']],
  ['aguacate', ['080440']], ['aguacates', ['080440']], ['palta', ['080440']], ['paltas', ['080440']],
  ['mango', ['080450']], ['mangos', ['080450']], ['pina', ['080430']], ['pinas', ['080430']],
  ['arandano', ['081040']], ['arandanos', ['081040']], ['fresa', ['081010']], ['fresas', ['081010']],
  ['uva', ['080610']], ['uvas', ['080610']], ['manzana', ['0808']], ['manzanas', ['0808']], ['pera', ['0808']],
  ['limon', ['080550']], ['limones', ['080550']], ['naranja', ['080510']], ['naranjas', ['080510']], ['citricos', ['0805']],
  ['fruta', ['0803', '0804', '0805', '0806', '0807', '0808', '0809', '0810']], ['frutas', ['0803', '0804', '0805', '0806', '0807', '0808', '0809', '0810']],
  ['flor', ['0603']], ['flores', ['0603']], ['rosa', ['0603']], ['rosas', ['0603']], ['claveles', ['0603']],
  ['camaron', ['0306', '160521', '160529']], ['camarones', ['0306', '160521', '160529']], ['langostino', ['0306']], ['langostinos', ['0306']],
  ['atun', ['0302', '0303', '1604']], ['salmon', ['0302', '0303', '0304']], ['pescado', ['0302', '0303', '0304']],
  ['res', ['0201', '0202']], ['carne', ['0201', '0202']], ['pollo', ['0207']], ['cerdo', ['0203']],
  ['leche', ['0401', '0402']], ['queso', ['0406']], ['quesos', ['0406']], ['huevos', ['0407']],
  ['arroz', ['1006']], ['maiz', ['1005']], ['trigo', ['1001']], ['soya', ['1201', '2304']], ['soja', ['1201', '2304']],
  ['azucar', ['1701']], ['miel', ['0409']], ['quinua', ['100850']], ['quinoa', ['100850']], ['te', ['0902']],
  ['vino', ['2204']], ['vinos', ['2204']], ['cerveza', ['2203']], ['cervezas', ['2203']], ['tequila', ['220890']],
  ['ron', ['220840']], ['whisky', ['220830']], ['licor', ['2208']], ['licores', ['2208']], ['agua', ['2201', '2202']],
  ['galletas', ['1905']], ['dulces', ['1704']], ['golosinas', ['1704']], ['snacks', ['1905', '2005']],
  ['tabaco', ['2401', '2402', '2403']], ['cigarrillos', ['2402']],
  ['oro', ['7108']], ['plata', ['7106']], ['cobre', ['2603', '7403']], ['litio', ['283691', '282520']],
  ['carbon', ['2701']], ['petroleo', ['2709']], ['esmeraldas', ['7103']], ['hierro', ['2601', '72']],
  ['madera', ['44']], ['papel', ['48']], ['carton', ['4819', '4808']], ['plastico', ['39']], ['plasticos', ['39']],
  ['acero', ['72', '73']], ['aluminio', ['76']], ['vidrio', ['70']], ['ceramica', ['69']], ['cemento', ['2523']],
  ['calzado', ['64']], ['zapatos', ['64']], ['tenis', ['6404', '6402']], ['botas', ['6403', '6402']],
  ['ropa', ['61', '62']], ['prendas', ['61', '62']], ['camisetas', ['6109']], ['camiseta', ['6109']], ['jeans', ['620342', '620462']],
  ['vestidos de bano', ['6112', '6211']], ['ropa interior', ['6107', '6108', '6212']], ['textiles', ['52', '54', '55', '60']], ['telas', ['52', '54', '55', '60']],
  ['juguetes', ['9503']], ['juguete', ['9503']], ['muebles', ['9401', '9403']], ['colchones', ['9404']],
  ['celulares', ['851713']], ['celular', ['851713']], ['telefonos', ['851713']], ['computadores', ['8471']], ['computadoras', ['8471']], ['portatiles', ['847130']],
  ['televisores', ['8528']], ['electrodomesticos', ['8418', '8450', '8516']], ['neveras', ['8418']], ['lavadoras', ['8450']],
  ['autopartes', ['8708']], ['repuestos', ['8708']], ['llantas', ['4011']], ['neumaticos', ['4011']],
  ['carros', ['8703']], ['autos', ['8703']], ['vehiculos', ['8703', '8704']], ['motos', ['8711']], ['motocicletas', ['8711']], ['camiones', ['8704']],
  ['bicicletas', ['8712']], ['maquinaria', ['84']], ['maquinas', ['84']],
  ['medicamentos', ['3004']], ['medicinas', ['3004']], ['vacunas', ['3002']], ['cosmeticos', ['3304']], ['maquillaje', ['3304']],
  ['perfumes', ['3303']], ['perfume', ['3303']], ['shampoo', ['3305']], ['jabon', ['3401']], ['fertilizantes', ['31']], ['abonos', ['31']],
  ['plaguicidas', ['3808']], ['joyas', ['7113']], ['joyeria', ['7113']], ['bisuteria', ['7117']], ['bolsos', ['4202']], ['carteras', ['4202']],
  ['cuero', ['41']], ['gafas', ['9004']], ['relojes', ['91']], ['baterias', ['8507']], ['cables', ['8544']], ['lamparas', ['9405', '8539']],
] as Array<[string, string[]]>).sort((a, b) => b[0].length - a[0].length);

/** La partida (4 dígitos, o las preferidas) del producto que nombra el texto. */
export function partidasDe(texto: string, producto = texto): string[] {
  const conEspacios = ` ${normalizar(texto)} `;
  const p = normalizar(producto);
  if (!p) return [];
  for (const [clave, partidas] of CATALOGO) if (conEspacios.includes(` ${clave} `)) return partidas;
  const pref = preferidas(` ${p} `);
  if (pref.length) return pref.map((x) => x.slice(0, 4)).filter((x, i, a) => a.indexOf(x) === i);
  let filas: Array<{ digitos: string }> = [];
  try {
    filas = buscarPartidas(p, undefined, 8);
  } catch {
    return [];
  }
  if (!filas.length) return [];
  // La partida más repetida entre las primeras (y, a igualdad, la primera).
  const cuenta = new Map<string, number>();
  for (const f of filas.slice(0, 5)) cuenta.set(f.digitos.slice(0, 4), (cuenta.get(f.digitos.slice(0, 4)) ?? 0) + 1);
  const mejor = Array.from(cuenta.entries()).sort((a, b) => b[1] - a[1])[0];
  return mejor ? [mejor[0]] : [];
}

export function interpretarSinIA(consulta: string, paisCliente?: string): Plan {
  // Primero se corrige como en el buscador ("kien importa sapatos" → "quien importa zapatos").
  let t = normalizar(consulta);
  try {
    t = normalizar(entenderComercio(consulta).texto) || t;
  } catch {
    /* sin base: se lee tal cual */
  }
  const { menciones, resto } = paisesEn(t);
  // "Quién compra X en Chile" es una importación de Chile; "quién compra X de
  // Ecuador", los compradores de lo que exporta Ecuador.
  const compra = /\b(compra\w*|comprador\w*)\b/.test(t);
  const compraEn = compra && !/\ble compran?\b/.test(t) && menciones.some((m) => ['en', 'a', 'al', 'hacia', 'para'].includes(m.prep));
  const esImpo = (IMPO.test(t) || compraEn) && !/\bexporta\w*\b/.test(t) && !/\ba quien\w* le vende/.test(t);
  const flujo: Plan['flujo'] = esImpo ? 'IMPO' : 'EXPO';

  // El país de la aduana y el socio.
  let pais: string | undefined;
  let socio: string | undefined;
  const origen = menciones.filter((m) => m.prep === 'de' || m.prep === 'desde' || m.prep === 'del');
  const destino = menciones.filter((m) => m.prep === 'en' || m.prep === 'a' || m.prep === 'al' || m.prep === 'hacia' || m.prep === 'para');
  if (flujo === 'IMPO') {
    pais = destino[0]?.iso ?? menciones.find((m) => !origen.includes(m) || menciones.length === 1)?.iso;
    socio = menciones.find((m) => m.iso !== pais)?.iso;
  } else {
    pais = origen[0]?.iso ?? menciones.find((m) => !destino.includes(m) || menciones.length === 1)?.iso;
    socio = menciones.find((m) => m.iso !== pais)?.iso;
  }
  pais ??= paisCliente && /^[A-Z]{2}$/.test(paisCliente) && paisCliente !== 'US' ? paisCliente : 'CO';

  // Qué se quiere ver.
  let ver: Plan['ver'] = 'empresas';
  if (/\b(proveedor\w*|quien\w* le vende\w*|le venden|cliente\w*|comprador\w*|a quien\w* le (vende|compra)\w*)\b/.test(t)) ver = 'extranjeras';
  if (flujo === 'EXPO' && compra) ver = 'extranjeras';
  if (/\b(de donde|a donde|adonde|que pais\w*|cuales pais\w*|origen\w*|destino\w*|pais\w* (de|que))\b/.test(t)) ver = 'paises';

  const palabras = resto.split(' ').filter((w) => w.length > 1 && !VACIAS.has(w));
  const producto = palabras.join(' ');
  // El catálogo se busca en el texto con sus "de" ("aceite de oliva"); el arancel, con las palabras sueltas.
  const hs = partidasDe(resto, producto);
  if (!hs.length && /\bque (importa|exporta|compra|vende)\w*\b/.test(t)) ver = 'partidas';

  return {
    // Nombra un producto que no supimos ubicar en el arancel: mejor no
    // responder con todo el comercio del país como si fuera ese producto.
    entendida: palabras.length ? hs.length > 0 || ver === 'partidas' : menciones.length > 0 || ver === 'partidas',
    pais,
    flujo,
    hs,
    producto: hs.length ? producto : '',
    ver,
    pais_socio: socio ? PAISES[socio].es : null,
    pais_socio_en: socio ? PAISES[socio].en : null,
    empresa: null,
    empresa_es: null,
  };
}
