import { normalizar } from '../hts/glosario';

// Lee la consulta como la escribe la gente en un chat: sin tildes, con
// abreviaturas ("q", "pa", "d", "x"), con la ortografía que salga
// ("kamaron", "aguakate", "esporta", "alemnia", "colonbia") y con relleno
// ("hola, porfa dime..."). Devuelve el texto normalizado y corregido para
// que el resto de la búsqueda lo lea como si estuviera bien escrito.

// Abreviaturas y palabras pegadas que se reemplazan tal cual.
const ABREVIATURAS: Record<string, string> = {
  q: 'que', k: 'que', ke: 'que', qe: 'que',
  pa: 'para', pal: 'para el', pra: 'para', p: 'para',
  d: 'de', dl: 'del', dla: 'de la', dlas: 'de las', dlos: 'de los',
  x: 'por', xq: 'por que', pq: 'por que', porq: 'por que', xk: 'por que',
  kien: 'quien', kienes: 'quienes', qien: 'quien', qienes: 'quienes', qn: 'quien', qns: 'quienes', kn: 'quien',
  dnd: 'donde', dnde: 'donde', adnd: 'a donde', aonde: 'a donde',
  cto: 'cuanto', ctos: 'cuantos',
  tb: 'tambien', tmb: 'tambien', tbn: 'tambien',
  info: 'informacion', exp: 'exportaciones', expo: 'exportaciones', impo: 'importaciones',
  eeuu: 'eeuu', eua: 'eeuu', usa: 'usa', gringos: 'eeuu', gringolandia: 'eeuu',
  costarica: 'costa rica', elsalvador: 'el salvador', estadosunidos: 'estados unidos', estadounidos: 'estados unidos',
  republicadominicana: 'republica dominicana', nuevazelanda: 'nueva zelanda', hongkong: 'hong kong',
  puertorico: 'puerto rico', paisesbajos: 'paises bajos', reinounido: 'reino unido', arabiasaudita: 'arabia saudita',
  rd: 'republica dominicana', cr: 'costa rica',
};

// Relleno de conversación: no dice nada de lo que se busca.
const RELLENO = [
  'hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'porfa', 'porfavor', 'por favor', 'xfa', 'xfavor', 'pls', 'please',
  'gracias', 'oye', 'mira', 'bueno', 'ok', 'okey', 'dale',
  'me puedes decir', 'me podrias decir', 'puedes decirme', 'podrias decirme', 'me dices', 'dime', 'decime', 'quiero saber', 'quisiera saber',
  'me gustaria saber', 'necesito saber', 'necesito', 'quiero', 'quisiera', 'busco', 'estoy buscando', 'ayudame con', 'ayudame',
  'me ayudas con', 'me ayudas', 'una pregunta', 'pregunta',
];

// Palabras comunes que se parecen a algo de la base y no hay que tocar
// ("pero" no es "Perú", "cosa" no es "costa", "como" no es "coco").
const COMUNES = `
  a al ante bajo con contra de del desde durante en entre hacia hasta para por segun sin sobre tras y o u e ni que
  el la los las un una unos unas lo le les se me te nos mi mis tu tus su sus este esta estos estas ese esa eso esos esas
  ser es son era fue esta estan hay tiene tienen tengo hace hacen puede pueden puedo quiero saber
  pero porque pues como cuando donde adonde cual cuales cuanto cuanta cuantos cuantas quien quienes cuyo
  mas menos muy mucho mucha muchos muchas poco poca todo toda todos todas otro otra otros otras mismo misma
  si no ya aun tambien solo nada algo alguien cada casi bien mal mejor peor mayor mayores menor grande grandes
  ano anos mes meses dia dias hoy ahora antes despues siempre nunca vez veces
  pais paises lugar lugares mundo region zona mercado mercados destino destinos origen origenes
  empresa empresas compania companias marca marcas cliente clientes proveedor proveedores comprador compradores
  vendedor vendedores exportador exportadores importador importadores fabricante fabricantes productor productores
  producto productos cosa cosas tipo tipos lista ranking top principales principal datos dato informacion
  vende venden vender vendo compra compran comprar compro exporta exportan exportar exportacion exportaciones
  importa importan importar importacion importaciones manda mandan mandar envia envian enviar lleva llevan llevar
  trae traen traer sale salen sacan produce producen producir cultiva cultivan siembra
  valor precio precios total cantidad volumen toneladas dolares millones
  aduana aduanas comercio exterior negocio negocios venta ventas
  caso casa cosa coma come como cara caro cada capa cuna dato daba pero pena pelo seria
  sera serian vaya vamos ver mire mira dime
`;

/** Palabras de todos los días: nunca dicen qué producto se busca ("que" no es "quesos"). */
export const PALABRAS_COMUNES: ReadonlySet<string> = new Set(COMUNES.split(/\s+/).filter(Boolean));

// Clave fonética del español: lo que suena igual se escribe igual.
export function sonido(palabra: string): string {
  return palabra
    .replace(/ch/g, '#')
    .replace(/qu/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/q/g, 'k')
    .replace(/z/g, 's')
    .replace(/x/g, 'ks')
    .replace(/v/g, 'b')
    .replace(/w/g, 'gu')
    .replace(/ll/g, 'y')
    .replace(/g([ei])/g, 'j$1')
    .replace(/h/g, '')
    .replace(/y$/, 'i')
    .replace(/(.)\1+/g, '$1');
}

/** Distancia de edición con transposición (Damerau, versión OSA), cortando en `tope`. */
export function distancia(a: string, b: string, tope = 3): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let minFila = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      minFila = Math.min(minFila, d[i][j]);
    }
    if (minFila > tope) return tope + 1;
  }
  return d[a.length][b.length];
}

export interface Vocabulario {
  /** Palabras bien escritas, normalizadas. */
  palabras: Set<string>;
  /** Clave fonética → palabra. */
  porSonido: Map<string, string>;
  /** Clave fonética de cada palabra, para comparar. */
  lista: Array<[string, string]>;
}

/** Arma el vocabulario con las palabras de la base (países, productos, intención). */
export function armarVocabulario(textos: Iterable<string>, soloSiSuenaIgual: Iterable<string> = []): Vocabulario {
  const palabras = new Set<string>(COMUNES.split(/\s+/).filter(Boolean));
  for (const t of Array.from(textos)) for (const w of normalizar(t).split(' ')) if (w.length > 1 && !/\d/.test(w)) palabras.add(w);
  const porSonido = new Map<string, string>();
  const lista: Array<[string, string]> = [];
  for (const w of Array.from(palabras)) {
    const s = sonido(w);
    if (!porSonido.has(s)) porSonido.set(s, w);
    lista.push([w, s]);
  }
  // Nombres propios (empresas): sólo se corrigen si suenan igual ("starbuks"); con una letra
  // de diferencia, cualquier palabra rara se volvería una empresa ("songa" → "zhong").
  for (const w of Array.from(soloSiSuenaIgual)) {
    if (palabras.has(w)) continue;
    palabras.add(w);
    const s = sonido(w);
    if (!porSonido.has(s)) porSonido.set(s, w);
  }
  return { palabras, porSonido, lista };
}

/** La palabra bien escrita más parecida, o la misma si no hay una clara. */
function corregir(w: string, v: Vocabulario): string {
  if (w.length < 4 || /\d/.test(w) || v.palabras.has(w)) return w;
  const s = sonido(w);
  const igual = v.porSonido.get(s);
  if (igual) return igual;
  // Las palabras cortas sólo se corrigen si suenan igual ("kafe"): con una letra de
  // diferencia, "pera" podría volverse "Perú".
  if (s.length < 5) return w;
  const tope = s.length >= 8 ? 2 : 1;
  let mejor: { w: string; d: number; prefijo: number } | null = null;
  let empate = false;
  for (const [cand, cs] of v.lista) {
    if (cand.length < 4 || cs[0] !== s[0]) continue;
    const d = distancia(s, cs, tope);
    if (d > tope) continue;
    let prefijo = 0;
    while (prefijo < s.length && s[prefijo] === cs[prefijo]) prefijo++;
    if (!mejor || d < mejor.d || (d === mejor.d && prefijo > mejor.prefijo)) {
      mejor = { w: cand, d, prefijo };
      empate = false;
    } else if (d === mejor.d && prefijo === mejor.prefijo && sonido(mejor.w) !== cs) {
      empate = true;
    }
  }
  // Si dos palabras distintas quedan igual de cerca, no se adivina.
  return mejor && !empate ? mejor.w : w;
}

const RELLENO_RE = new RegExp(` (${RELLENO.map((r) => r.replace(/ /g, ' ')).sort((a, b) => b.length - a.length).join('|')}) `, 'g');

/**
 * "hola kiero saber kien esporta kamaron d ecuador pa china porfa"
 * → "quien exporta camaron de ecuador para china".
 */
export function entenderConsulta(consulta: string, v: Vocabulario): string {
  let t = ` ${normalizar(consulta)
    .replace(/-/g, ' ')
    // "e e u u", "ee uu", "e u a" → eeuu
    .replace(/\b(e ?e ?u ?u|e ?u ?a)\b/g, 'eeuu')} `;
  t = t
    .split(' ')
    .map((w) => ABREVIATURAS[w] ?? w)
    .join(' ');
  t = ` ${t.trim()} `;
  // Letras repetidas de chat: "cafeee" → "cafe", "holaaa" → "hola".
  t = t.replace(/([a-z])\1{2,}/g, '$1');
  t = t.split(' ').map((w) => (w ? corregir(w, v) : w)).join(' ');
  // El relleno se quita después de corregir ("kiero saber" también).
  let antes = '';
  while (antes !== t) {
    antes = t;
    t = t.replace(RELLENO_RE, ' ');
  }
  return t.replace(/\s+/g, ' ').trim();
}
