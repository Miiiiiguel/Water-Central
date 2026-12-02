import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import type { ResearchResult, ResearchRow } from '../connectors';
import { buscarImportaciones, cargarTodas, palabrasImportaciones, pideImportaciones } from './importaciones';
import { buscarExportaciones, cargarExportaciones, palabrasExportaciones, pideExportaciones } from './exportaciones';
import { armarVocabulario, entenderConsulta, type Vocabulario } from './entender';
import { buscarPares, cargarPares, palabrasEmpresas } from './pares';

// Lo que exporta cada país latino a EE. UU. en los últimos 12 meses con
// datos: las partidas que más pesan, quién exporta y, donde la aduana lo
// publica, quién compra en EE. UU. Lo arma scripts/comercio/armar_datos.py
// y se guarda con la app, como el arancel: buscar acá no cuesta nada.
//
// Un archivo por país (datos-comercio/<ISO>.json). En desarrollo, junto a
// este archivo; compilado, en dist/datos-comercio (scripts/copy-hts.mjs).

/** [nombre, valor USD, declaraciones] */
type Empresa = [string, number, number];
/** [código, descripción, valor USD, declaraciones, nombre de la partida de 4 dígitos] */
type Partida = [string, string, number, number, string?];

export interface DatosPais {
  pais: string;
  iso: string;
  destino: 'US';
  desde: string;
  hasta: string;
  totalFob: number;
  declaraciones: number;
  meses: Array<[string, number]>;
  partidas: Partida[];
  exportadores: Empresa[];
  compradores: Empresa[];
  compradoresSinIdentificarPct?: number;
  exportadoresSinIdentificarPct?: number;
  /** La aduana de ese país no publica quién compra. */
  sinCompradores?: boolean;
  /** 'CIF' cuando la fuente no trae valor FOB (Costa Rica). */
  metrica?: string;
  /** Algo que el cliente tiene que saber de esos datos (meses que faltan, petróleo que no está). */
  nota?: string;
  /** Por grupo de producto (café, flores, camarón...): quién lo exporta y quién lo compra. */
  productos?: GrupoProducto[];
}

/** [nombre, valor USD] */
type EmpresaGrupo = [string, number];

export interface GrupoProducto {
  id: string;
  nombre: string;
  /** Códigos HS (2 a 4 dígitos) que cubre el grupo. */
  prefijos: string[];
  exportadores: EmpresaGrupo[];
  compradores: EmpresaGrupo[];
}

/** Los grupos de producto de un país que tienen que ver con lo que se encontró o se escribió. */
export function gruposDe(p: DatosPais, codigos: string[], palabras: string[]): GrupoProducto[] {
  return (p.productos ?? []).filter(
    (g) => codigos.some((c) => g.prefijos.some((pre) => c.startsWith(pre))) || (palabras.length > 0 && coincide(` ${normalizar(g.nombre)} `, palabras.filter((w) => !/^\d+$/.test(w))) > 0)
  );
}

/** Exportadores (y compradores) de los grupos, sin repetir empresa, los de más valor primero. */
function empresasDe(grupos: GrupoProducto[], cual: 'exportadores' | 'compradores'): EmpresaGrupo[] {
  const suma = new Map<string, number>();
  for (const g of grupos) for (const [n, v] of g[cual]) suma.set(n, (suma.get(n) ?? 0) + v);
  return Array.from(suma.entries()).sort((a, b) => b[1] - a[1]);
}

const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio');

/** Qué países tiene la base guardada, por tipo de dato: para saber cuándo hace falta consultar en vivo. */
export function coberturaLocal(): { expo: Set<string>; impo: Set<string>; pares: Set<string> } {
  const c = { expo: new Set<string>(), impo: new Set<string>(), pares: new Set<string>() };
  const dir = carpeta();
  if (!existsSync(dir)) return c;
  for (const f of readdirSync(dir)) {
    const m = f.match(/^(?:(exportaciones|importaciones|pares)-)?([A-Z]{2})\.json$/);
    if (!m) continue;
    const tipo = m[1] === 'importaciones' ? 'impo' : m[1] === 'pares' ? 'pares' : 'expo';
    c[tipo].add(m[2]);
  }
  return c;
}

let cache: DatosPais[] | null | undefined;

export function cargarComercio(): DatosPais[] | null {
  if (cache !== undefined) return cache;
  const dir = carpeta();
  if (!existsSync(dir)) return (cache = null);
  const paises: DatosPais[] = [];
  for (const archivo of readdirSync(dir).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    try {
      paises.push(JSON.parse(readFileSync(join(dir, archivo), 'utf8')) as DatosPais);
    } catch {
      // Un archivo roto no tumba a los demás.
    }
  }
  return (cache = paises.length ? paises : null);
}

/** Sólo para las pruebas. */
export function usarComercio(datos: DatosPais[] | null): void {
  cache = datos;
}

export function hayComercio(): boolean {
  return !!cargarComercio()?.length || cargarTodas().length > 0 || cargarExportaciones().length > 0;
}

// Cómo puede aparecer cada país en lo que escribe el cliente.
const NOMBRES: Record<string, string[]> = {
  CO: ['colombia', 'colombiano', 'colombiana', 'colombianos', 'colombianas'],
  EC: ['ecuador', 'ecuatoriano', 'ecuatoriana', 'ecuatorianos', 'ecuatorianas'],
  PE: ['peru', 'peruano', 'peruana', 'peruanos', 'peruanas'],
  CL: ['chile', 'chileno', 'chilena', 'chilenos', 'chilenas'],
  MX: ['mexico', 'mexicano', 'mexicana', 'mexicanos', 'mexicanas'],
  AR: ['argentina', 'argentino', 'argentinos', 'argentinas'],
  UY: ['uruguay', 'uruguayo', 'uruguaya', 'uruguayos', 'uruguayas'],
  PY: ['paraguay', 'paraguayo', 'paraguaya', 'paraguayos', 'paraguayas'],
  PA: ['panama', 'panameno', 'panamena', 'panamenos', 'panamenas'],
  CR: ['costa rica', 'costarricense', 'costarricenses', 'tico', 'tica'],
  VE: ['venezuela', 'venezolano', 'venezolana', 'venezolanos', 'venezolanas'],
};

// Palabras que no dicen qué producto: se ignoran al buscar.
const VACIAS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'a', 'al', 'y', 'o', 'para', 'por', 'con', 'que', 'un', 'una',
  'exportar', 'exporta', 'exportan', 'exportacion', 'exportaciones', 'exportadores', 'exportador', 'importar',
  'importadores', 'importador', 'compradores', 'comprador', 'proveedores', 'proveedor', 'quien', 'quienes',
  'eeuu', 'ee', 'uu', 'usa', 'estados', 'unidos', 'us', 'datos', 'aduana', 'aduanas', 'comercio', 'exterior',
  'productos', 'producto', 'mas', 'top', 'principales',
]);

// Otras formas de llamar lo mismo, en español regional y en inglés: la
// base está en español de aduana ("aguacates", "camarones", "bananas").
const SINONIMOS: Record<string, string[]> = {
  palta: ['aguacate'], paltas: ['aguacate'], avocado: ['aguacate'], avocados: ['aguacate'],
  langostino: ['camaron'], langostinos: ['camaron'], shrimp: ['camaron'], prawn: ['camaron'], prawns: ['camaron'],
  coffee: ['cafe'], flower: ['flores'], flowers: ['flores'], rose: ['rosas'], roses: ['rosas'],
  cocoa: ['cacao'], banana: ['banano'], bananas: ['banano'], platano: ['banano'], guineo: ['banano'],
  blueberry: ['arandanos'], blueberries: ['arandanos'], grape: ['uvas'], grapes: ['uvas'],
  beef: ['carne'], meat: ['carne'], honey: ['miel'], wine: ['vino'], wines: ['vino'], tuna: ['atun'],
  clothes: ['ropa'], clothing: ['ropa'], apparel: ['ropa'], textiles: ['ropa'], pineapple: ['pina'], pineapples: ['pina'], anana: ['pina'],
  beer: ['cerveza'], lemon: ['limon'], lemons: ['limon'], lime: ['limon'], sugar: ['azucar'],
  gold: ['oro'], copper: ['cobre'], asparagus: ['esparragos'], quinoa: ['quinua'], cheese: ['quesos'],
  wood: ['madera'], lumber: ['madera'], tomato: ['tomate'], tomatoes: ['tomate'], fish: ['pescado'],
  seafood: ['mariscos'], crab: ['cangrejos'], rum: ['ron'], leather: ['cuero'], cookies: ['galletas'],
  candy: ['dulces'], sweets: ['dulces'], golosinas: ['dulces'], medical: ['medicos'], devices: ['dispositivos'],
  salmon: ['salmones'], mangoes: ['mango'], cherries: ['cerezas'], citrus: ['citricos'],
};

/** Separa la consulta en países nombrados y palabras de producto. */
export function leerConsulta(consulta: string): { paises: string[]; palabras: string[]; texto: string } {
  let resto = ` ${normalizar(consulta)} `;
  const paises: string[] = [];
  for (const [iso, nombres] of Object.entries(NOMBRES)) {
    for (const n of nombres) {
      if (resto.includes(` ${n} `)) {
        if (!paises.includes(iso)) paises.push(iso);
        resto = resto.split(` ${n} `).join(' ');
      }
    }
  }
  const palabras = Array.from(new Set(resto.split(' ').filter((w) => w.length > 1 && !VACIAS.has(w)).flatMap((w) => SINONIMOS[w] ?? [w])));
  // Lo mismo, pero como lo escribió (con tildes), para repetírselo: "café", no "cafe".
  const nombres = new Set(Object.values(NOMBRES).flat().flatMap((n) => n.split(' ')));
  const texto = consulta
    .split(/\s+/)
    .filter((t) => {
      const n = normalizar(t);
      return n && !(paises.length && nombres.has(n)) && !VACIAS.has(n);
    })
    .join(' ')
    .replace(/[.,;:!?¿¡]+$/, '');
  return { paises, palabras, texto: texto || palabras.join(' ') };
}

/** "cafes" encuentra "café"; "camaron" encuentra "camarones"; "banano" encuentra "bananas". */
function raiz(palabra: string): string {
  if (/^\d+$/.test(palabra)) return palabra;
  if (palabra.length <= 4) return palabra;
  return palabra.replace(/(es|s)$/, '').slice(0, Math.max(4, palabra.length - 2));
}

function coincide(texto: string, palabras: string[]): number {
  return palabras.filter((w) => encuentra(texto, w)).length;
}

function encuentra(texto: string, w: string): boolean {
  // "Bombones sin cacao" no es cacao.
  const limpio = texto.replace(/\bsin \w+/g, ' ');
  return new RegExp(`\\b${raiz(w)}`).test(limpio);
}

export interface Hallazgo {
  pais: DatosPais;
  partida: Partida;
}

/** Las partidas que tienen que ver con lo que se busca, las de más valor primero. */
export function buscarPartidas(palabras: string[], paises: DatosPais[]): Hallazgo[] {
  const codigo = palabras.find((w) => /^\d{4,10}$/.test(w));
  const resto = palabras.filter((w) => !/^\d+$/.test(w));
  const hallazgos: Array<Hallazgo & { puntos: number }> = [];
  for (const pais of paises) {
    for (const partida of pais.partidas) {
      if (codigo && !partida[0].startsWith(codigo)) continue;
      // Primero, cuántas de las palabras buscadas aparecen (en la línea, su partida o su grupo:
      // "dispositivos médicos"). Después, lo que dice la línea pesa el doble que el nombre de la
      // partida: "aguacate" es la línea de aguacates, no las piñas de la misma partida 08.04.
      const linea = ` ${normalizar(partida[1])} `;
      const nombrePartida = ` ${normalizar(partida[4] ?? '')} `;
      const grupos = ` ${normalizar((pais.productos ?? []).filter((g) => g.prefijos.some((pre) => partida[0].startsWith(pre))).map((g) => g.nombre).join(' '))} `;
      const distintas = resto.filter((w) => encuentra(linea, w) || encuentra(nombrePartida, w) || encuentra(grupos, w)).length;
      const puntos = !resto.length ? 1 : distintas === 0 ? 0 : 10 * distintas + 2 * coincide(linea, resto) + coincide(nombrePartida, resto);
      if (puntos > 0) hallazgos.push({ pais, partida, puntos });
    }
  }
  const mejor = Math.max(0, ...hallazgos.map((h) => h.puntos));
  return hallazgos
    .filter((h) => h.puntos === mejor)
    .sort((a, b) => b.partida[2] - a.partida[2])
    .map(({ pais, partida }) => ({ pais, partida }));
}

// ---- Cómo se escribe cada número para el cliente ----

/** US$ 2.218 M · US$ 15.516 M · US$ 840 mil */
export function usd(valor: number): string {
  const fmt = (n: number, dec = 0) => n.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (valor >= 1e6) return `US$ ${fmt(valor / 1e6, valor >= 1e8 ? 0 : 1)} M`;
  if (valor >= 1e3) return `US$ ${fmt(valor / 1e3)} mil`;
  return `US$ ${fmt(valor)}`;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function periodo(p: DatosPais): string {
  const mes = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
  return `${mes(p.desde)} – ${mes(p.hasta)}`;
}

const envios = (n: number) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'envío' : 'envíos'}`;

/** "0901.11.90.00" */
export function codigoLegible(c: string): string {
  return [c.slice(0, 4), c.slice(4, 6), c.slice(6, 8), c.slice(8)].filter(Boolean).join('.');
}

/** Nombres de empresa de la aduana ("C I ENERGIA SOLAR S A E S") a algo legible. */
export function nombreEmpresa(n: string): string {
  const siglas = /^(S\.?A\.?S?|SAS|SA|S|A|C|I|CA|LLC|INC|CO|LTD|LTDA|SRL|SAC|SAA|SPA|CORP|DE|RL|CV|E|P|U|EP|DCL|ARS|EQR|YPF|PMI|SE|USA|II|III|BV|NA)\.?$/i;
  return n
    .replace(/\s+-\s+\d+$/, '')
    .split(/\s+/)
    .map((w, i) => {
      if (/^([A-Za-z]\.){2,}[A-Za-z]?\.?$/.test(w)) return w.toUpperCase();
      if (siglas.test(w) && !(i === 0 && w.length > 3)) {
        const bajo = w.toLowerCase();
        return ['de', 'del', 'y'].includes(bajo) && i > 0 ? bajo : w.toUpperCase();
      }
      if (i > 0 && /^(Y|E|DEL|LA|LOS|LAS)$/.test(w)) return w.toLowerCase();
      if (/^[A-ZÁÉÍÓÚÑÜ0-9&.'-]+$/.test(w) && w.length > 1) return w[0] + w.slice(1).toLowerCase();
      return w;
    })
    .join(' ');
}

// ---- La respuesta ----

const fila = (label: string, value: string): ResearchRow => ({ label, value });
const exportador = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'exportador' });
const comprador = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'comprador' });
const resumen = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'resumen' });

function respuestaPais(p: DatosPais): ResearchResult {
  const valor = p.metrica === 'CIF' ? 'valor CIF' : 'valor FOB';
  const rows: ResearchRow[] = [
    resumen('Exportó a EE. UU.', usd(p.totalFob)),
    resumen('Envíos', p.declaraciones.toLocaleString('es-CO')),
    resumen('Período', periodo(p)),
  ];
  for (const [c, d, v, n] of p.partidas.slice(0, 6)) rows.push(fila(d, `Producto · ${usd(v)} · ${envios(n)} · HS ${codigoLegible(c)}`));
  for (const [n, v, k] of p.exportadores.slice(0, 6)) rows.push(exportador(nombreEmpresa(n), `${p.pais} · ${usd(v)} · ${envios(k)}`));
  for (const [n, v, k] of p.compradores.slice(0, 5)) rows.push(comprador(nombreEmpresa(n), `Le compra a ${p.pais} · ${usd(v)} · ${envios(k)}`));
  const avisos = [
    p.sinCompradores ? `La aduana de ${p.pais} no publica quién compra en EE. UU.` : null,
    p.compradoresSinIdentificarPct && p.compradoresSinIdentificarPct >= 20
      ? `En el ${Math.round(p.compradoresSinIdentificarPct)}% del valor el comprador no está identificado.`
      : null,
    p.nota ?? null,
  ].filter(Boolean);
  return {
    summary: `Lo que ${p.pais} exportó a EE. UU. (${periodo(p)}, ${valor}): sus productos principales, quién exporta y quién compra.${avisos.length ? ` ${avisos.join(' ')}` : ''}`,
    rows,
    total: p.partidas.length,
  };
}

/**
 * El detalle de una empresa: el país y, si el grupo es más amplio que lo
 * buscado ("aguacate" dentro de "frutas"), también el grupo, para no
 * hacer creer que esa empresa vende justo eso.
 */
function detalle(pais: string, grupos: GrupoProducto[], buscado: string): string {
  const nombres = normalizar(grupos.map((g) => g.nombre).join(' '));
  const palabras = normalizar(buscado).split(' ').filter((w) => w.length > 1);
  const calza = grupos.length === 1 && palabras.length > 0 && palabras.every((w) => new RegExp(`\\b${raiz(w)}`).test(nombres) && nombres.split(' ').length <= 4);
  return calza ? pais : `${pais}: ${grupos.map((g) => g.nombre.toLowerCase()).join(' y ')}`;
}

/** Cuando lo que se busca es un grupo de producto ("ropa", "tequila") sin una línea grande propia. */
function respuestaGrupos(producto: string, encontrados: Array<{ pais: DatosPais; grupos: GrupoProducto[] }>): ResearchResult {
  const rows: ResearchRow[] = [];
  const uno = encontrados.length === 1;
  for (const { pais: p, grupos } of encontrados) {
    for (const [n, v] of empresasDe(grupos, 'exportadores').slice(0, uno ? 8 : 3)) rows.push(exportador(nombreEmpresa(n), `${detalle(p.pais, grupos, producto)} · ${usd(v)}`));
    if (uno) for (const [n, v] of empresasDe(grupos, 'compradores').slice(0, 6)) rows.push(comprador(nombreEmpresa(n), `Le compra a ${detalle(p.pais, grupos, producto)} · ${usd(v)}`));
  }
  const paises = encontrados.map((e) => e.pais.pais);
  return {
    summary: `Quién exporta "${producto}" a EE. UU. desde ${paises.length > 1 ? `${paises.slice(0, -1).join(', ')} y ${paises[paises.length - 1]}` : paises[0]}, según lo que declaró en aduana en los últimos 12 meses con datos.`,
    rows,
    total: rows.length,
  };
}

/**
 * Busca en las exportaciones guardadas. "café colombia" → las líneas de
 * café que Colombia vende a EE. UU.; "colombia" → el resumen del país con
 * sus exportadores y compradores; "camarón" → quién lo exporta, país por
 * país. Sin coincidencias, lo dice.
 */
// El vocabulario se arma una vez por juego de datos (en las pruebas cambian).
let vocabulario: { claves: unknown[]; v: Vocabulario; noEmpresa: Set<string> } | undefined;
function vocabularioComercio(): Vocabulario {
  const claves = [cargarComercio(), cargarTodas(), cargarExportaciones(), cargarPares()];
  if (vocabulario && vocabulario.claves.every((c, i) => c === claves[i])) return vocabulario.v;
  const textos: string[] = [...Object.values(NOMBRES).flat(), ...Array.from(VACIAS), ...Object.keys(SINONIMOS), ...Object.values(SINONIMOS).flat()];
  for (const p of cargarComercio() ?? []) {
    textos.push(p.pais);
    for (const [, desc, , , cuatro] of p.partidas) textos.push(desc, cuatro ?? '');
    for (const g of p.productos ?? []) textos.push(g.nombre);
  }
  textos.push(...palabrasImportaciones(), ...palabrasExportaciones());
  // Las palabras de producto y de país nunca son el nombre de una empresa ("avocado", "colombia").
  const noEmpresa = new Set(armarVocabulario(textos).palabras);
  vocabulario = { claves, v: armarVocabulario(textos, palabrasEmpresas()), noEmpresa };
  return vocabulario.v;
}

/** La consulta como la lee la búsqueda (corregida), y las palabras que no pueden ser una empresa. Para pruebas. */
export function entenderComercio(consulta: string): { texto: string; noEmpresa: ReadonlySet<string> } {
  const v = vocabularioComercio();
  return { texto: entenderConsulta(consulta, v), noEmpresa: vocabulario!.noEmpresa };
}

export function buscarComercio(consulta: string, pais?: string): ResearchResult {
  // Como lo escribe la gente: "kien esporta kamaron d ecuador pa china".
  // Si ya estaba bien escrita se deja como vino, para repetirla con sus tildes ("café").
  const entendida = entenderConsulta(consulta, vocabularioComercio());
  if (entendida && entendida !== normalizar(consulta)) consulta = entendida;
  // "quién le vende café a Starbucks", "clientes de Carcafé": la consulta nombra una empresa.
  const conEmpresa = buscarPares(consulta, vocabulario?.noEmpresa);
  if (conEmpresa) return conEmpresa;
  // "Café de Colombia a Alemania", "a dónde exporta Perú arándanos": exportaciones al mundo.
  if (pideExportaciones(consulta)) {
    const r = buscarExportaciones(consulta);
    if (r) return r;
  }
  // "Quién importa calzado de China", "calzado en México": la base de importaciones.
  if (pideImportaciones(consulta)) {
    const r = buscarImportaciones(consulta);
    if (r) return r;
  }
  const todos = cargarComercio() ?? [];
  const { paises: nombrados, palabras, texto } = leerConsulta(consulta);
  const producto = texto;
  const filtro = new Set(nombrados);
  const iso = (pais || '').toUpperCase();
  if (!filtro.size && iso && iso !== 'US' && todos.some((p) => p.iso === iso)) filtro.add(iso);
  const enJuego = filtro.size ? todos.filter((p) => filtro.has(p.iso)) : todos;
  const cubiertos = todos.map((p) => p.pais).sort((a, b) => a.localeCompare(b, 'es'));

  if (!enJuego.length) {
    return { summary: `Por ahora hay datos de exportaciones a EE. UU. desde ${cubiertos.join(', ')}.`, rows: [] };
  }
  // Sólo el país: su resumen.
  if (!palabras.length && enJuego.length === 1) return respuestaPais(enJuego[0]);
  if (!palabras.length) {
    return {
      summary: 'Escribe un producto ("café", "camarón", "flores") o un país ("Colombia", "Perú") para ver qué se exporta a EE. UU. y quién lo exporta.',
      rows: [],
    };
  }

  const hallazgos = buscarPartidas(palabras, enJuego);
  if (!hallazgos.length) {
    // Puede que el producto no esté entre las líneas grandes pero sí sea un grupo ("ropa", "tequila").
    const porNombre = enJuego.map((p) => ({ pais: p, grupos: gruposDe(p, [], palabras) })).filter((x) => x.grupos.length);
    if (porNombre.length) return respuestaGrupos(texto, porNombre);
    // Puede estar en las exportaciones al mundo ("madera de Chile", "acero de México").
    const expo = buscarExportaciones(consulta);
    if (expo) return expo;
    // Lo que no se exporta puede ser algo que se importa ("calzado", "juguetes").
    const impo = buscarImportaciones(consulta);
    if (impo) return impo;
    const donde = filtro.size ? `en las exportaciones de ${enJuego.map((p) => p.pais).join(' y ')}` : 'entre los productos que más exportan a EE. UU. los países que cubrimos';
    return {
      summary: `"${consulta}" no aparece ${donde}. Prueba con el nombre genérico del producto ("café", "flores", "camarón", "aguacate") o con el código HS.`,
      rows: [],
    };
  }

  // Lo que suma cada país en ese producto.
  const porPais = new Map<string, { pais: DatosPais; valor: number; envios: number }>();
  for (const { pais: p, partida } of hallazgos) {
    const acc = porPais.get(p.iso) ?? { pais: p, valor: 0, envios: 0 };
    acc.valor += partida[2];
    acc.envios += partida[3];
    porPais.set(p.iso, acc);
  }
  const ranking = Array.from(porPais.values()).sort((a, b) => b.valor - a.valor);
  const total = ranking.reduce((s, r) => s + r.valor, 0);

  const rows: ResearchRow[] = [];
  if (ranking.length > 1) {
    rows.push(resumen('Exportado a EE. UU.', usd(total)));
    rows.push(resumen('Países', String(ranking.length)));
    rows.push(resumen('Lidera', ranking[0].pais.pais));
  } else {
    const p = ranking[0].pais;
    rows.push(resumen('Vendió a EE. UU.', usd(total)));
    rows.push(resumen('Envíos', ranking[0].envios.toLocaleString('es-CO')));
    rows.push(resumen('Período', periodo(p)));
  }
  for (const { pais: p, partida } of hallazgos.slice(0, 8)) {
    const [c, d, v, n] = partida;
    const pct = p.totalFob ? (v / p.totalFob) * 100 : 0;
    const parte = pct >= 0.1 ? ` · ${pct.toLocaleString('es-CO', { maximumFractionDigits: 1 })}% del total` : '';
    rows.push(fila(d, `${p.pais} · ${usd(v)} · ${envios(n)} · HS ${codigoLegible(c)}${parte}`));
  }

  // Quién exporta ese producto. Si el país tiene el grupo, sus exportadores y
  // compradores de ese producto; si no, los del país en general, avisando.
  const codigosDe = (iso: string) => hallazgos.filter((h) => h.pais.iso === iso).map((h) => h.partida[0]);
  if (ranking.length === 1) {
    const p = ranking[0].pais;
    const grupos = gruposDe(p, codigosDe(p.iso), palabras);
    if (grupos.length) {
        for (const [n, v] of empresasDe(grupos, 'exportadores').slice(0, 8)) rows.push(exportador(nombreEmpresa(n), `${detalle(p.pais, grupos, producto)} · ${usd(v)}`));
      for (const [n, v] of empresasDe(grupos, 'compradores').slice(0, 6)) rows.push(comprador(nombreEmpresa(n), `Le compra a ${detalle(p.pais, grupos, producto)} · ${usd(v)}`));
    } else {
      for (const [n, v, k] of p.exportadores.slice(0, 5)) rows.push(exportador(nombreEmpresa(n), `${p.pais}, todos sus productos · ${usd(v)} · ${envios(k)}`));
      for (const [n, v, k] of p.compradores.slice(0, 4)) rows.push(comprador(nombreEmpresa(n), `Le compra a ${p.pais}, todos los productos · ${usd(v)} · ${envios(k)}`));
    }
  } else {
    // Varios países: los 3 exportadores principales de cada uno de los que más venden.
    // Se nombra el grupo tal cual ("frutas: banano, aguacate y otras"): a veces es más amplio que lo buscado.
    for (const { pais: p } of ranking.slice(0, 4)) {
      const grupos = gruposDe(p, codigosDe(p.iso), palabras);
        for (const [n, v] of empresasDe(grupos, 'exportadores').slice(0, 3)) rows.push(exportador(nombreEmpresa(n), `${detalle(p.pais, grupos, producto)} · ${usd(v)}`));
    }
  }

  const paisesTxt = ranking.map((r) => r.pais.pais);
  const summary =
    ranking.length > 1
      ? `"${producto}" se exporta a EE. UU. desde ${paisesTxt.slice(0, -1).join(', ')} y ${paisesTxt[paisesTxt.length - 1]}: ${usd(total)} en los últimos 12 meses con datos. Agrega el país ("${producto} ${paisesTxt[0]}") para ver todos sus exportadores y quién compra en EE. UU.`
      : `Lo que ${paisesTxt[0]} exportó a EE. UU. en "${producto}" (${periodo(ranking[0].pais)}).${ranking[0].pais.sinCompradores ? ` La aduana de ${paisesTxt[0]} no publica quién compra en EE. UU.` : ''}${ranking[0].pais.nota ? ` ${ranking[0].pais.nota}` : ''}`;
  return { summary, rows, total: hallazgos.length };
}
