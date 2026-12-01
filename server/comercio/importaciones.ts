import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import { PALABRAS_COMUNES } from './entender';
import type { ResearchResult, ResearchRow } from '../connectors';

// Lo que importan Colombia y los demás países de la base de los productos
// que más preguntan los clientes (calzado, ropa, juguetes, electrónica,
// cosméticos, maquinaria, autopartes, muebles): de dónde viene y quién lo
// trae. Colombia trae el detalle por origen (quién lo trae de China, de
// Vietnam...); los demás, los importadores y proveedores en total. Lo arma
// scripts/comercio/armar_importaciones.py y viaja con la app.

/** [nombre, valor USD] */
type Empresa = [string, number];

export interface OrigenImpo {
  origen: string;
  importadores: Empresa[];
  proveedores: Empresa[];
}

export interface ProductoImpo {
  id: string;
  nombre: string;
  prefijos: string[];
  sinonimos: string[];
  /** Los orígenes principales con lo que se importó de cada uno. */
  origenes: Array<[string, number]>;
  /** Detalle de empresas, para los orígenes que más pesan. */
  porOrigen: OrigenImpo[];
  /** Quién lo importa y quién se lo vende, sumando todos los orígenes. */
  importadores?: Empresa[];
  proveedores?: Empresa[];
}

export interface DatosImpo {
  pais: string;
  iso: string;
  desde: string;
  hasta: string;
  metrica: string;
  productos: ProductoImpo[];
}

const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio');

let cache: DatosImpo[] | undefined;

/** Las importaciones de todos los países guardados, Colombia primero. */
export function cargarTodas(): DatosImpo[] {
  if (cache !== undefined) return cache;
  const dir = carpeta();
  const todas: DatosImpo[] = [];
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => /^importaciones-[A-Z]{2}\.json$/.test(x)).sort()) {
      try {
        todas.push(JSON.parse(readFileSync(join(dir, f), 'utf8')) as DatosImpo);
      } catch {
        // Un archivo dañado no tumba a los demás.
      }
    }
  }
  todas.sort((x, y) => (x.iso === 'CO' ? -1 : y.iso === 'CO' ? 1 : x.pais.localeCompare(y.pais, 'es')));
  return (cache = todas);
}

/** Las importaciones de un país (Colombia si no se dice). */
export function cargarImportaciones(iso = 'CO'): DatosImpo | null {
  return cargarTodas().find((d) => d.iso === iso) ?? null;
}

/** Sólo para las pruebas. */
export function usarImportaciones(d: DatosImpo | DatosImpo[] | null | undefined): void {
  cache = d === undefined ? undefined : d === null ? [] : Array.isArray(d) ? d : [d];
}

// Cómo se escribe cada origen (en español y en inglés), normalizado.
const ORIGENES: Record<string, string[]> = {
  China: ['china', 'chino', 'chinos', 'chinas'],
  Vietnam: ['vietnam'],
  Indonesia: ['indonesia'],
  Brasil: ['brasil', 'brazil', 'brasileno', 'brasilenos'],
  Ecuador: ['ecuador'],
  Camboya: ['camboya', 'cambodia'],
  'Bangladés': ['bangladesh', 'banglades'],
  'Turquía': ['turquia', 'turkey'],
  'Perú': ['peru'],
  'Estados Unidos': ['estados unidos', 'eeuu', 'ee uu', 'usa', 'united states'],
  'México': ['mexico'],
  Eslovenia: ['eslovenia', 'slovenia'],
  Bulgaria: ['bulgaria'],
  'Taiwán': ['taiwan'],
  Tailandia: ['tailandia', 'thailand'],
  'España': ['espana', 'spain'],
  Francia: ['francia', 'france'],
  Alemania: ['alemania', 'germany', 'aleman', 'alemanes'],
  Italia: ['italia', 'italy', 'italiano', 'italianos'],
  'Japón': ['japon', 'japan'],
  India: ['india'],
  'Corea del Sur': ['corea', 'korea'],
  Polonia: ['polonia', 'poland'],
  Colombia: ['colombia'],
  Argentina: ['argentina'],
  'Panamá': ['panama'],
  Uruguay: ['uruguay'],
  Paraguay: ['paraguay'],
  Chile: ['chile'],
  'Costa Rica': ['costa rica'],
  Venezuela: ['venezuela'],
  'El Salvador': ['el salvador'],
  Malasia: ['malasia', 'malaysia'],
  'Canadá': ['canada'],
  'Hong Kong': ['hong kong'],
  'Pakistán': ['pakistan'],
  Suecia: ['suecia', 'sweden'],
  'Emiratos Árabes Unidos': ['emiratos', 'dubai'],
  'Reino Unido': ['reino unido', 'inglaterra', 'escocia', 'uk', 'united kingdom'],
  Irlanda: ['irlanda', 'ireland'],
  Suiza: ['suiza', 'switzerland'],
  Dinamarca: ['dinamarca', 'denmark'],
  'Países Bajos': ['paises bajos', 'holanda', 'netherlands'],
  'Bélgica': ['belgica', 'belgium'],
  Austria: ['austria'],
  Portugal: ['portugal'],
  'Nueva Zelanda': ['nueva zelanda', 'new zealand'],
  Australia: ['australia'],
  Rusia: ['rusia', 'russia'],
  'Sudáfrica': ['sudafrica', 'south africa'],
  'Costa de Marfil': ['costa de marfil', 'ivory coast'],
  Singapur: ['singapur', 'singapore'],
  Israel: ['israel'],
};

// Los países de la base de exportaciones: nombrarlos solos no basta para
// saber que se pregunta por importaciones ("café colombia" es exportación).
const TAMBIEN_EXPORTAN = new Set(['Colombia', 'México', 'Chile', 'Perú', 'Argentina', 'Ecuador', 'Panamá', 'Costa Rica', 'Uruguay', 'Paraguay', 'Venezuela']);

// Quién importa: el país y cómo se le nombra. Los que no tenemos sólo se
// reconocen con "en <país>" o el gentilicio, para avisar que no están.
const IMPORTADORES: Array<{ iso: string; pais: string; nombres: string[]; gentilicio: RegExp }> = [
  { iso: 'CO', pais: 'Colombia', nombres: ['colombia'], gentilicio: /colombian[oa]s?/ },
  { iso: 'MX', pais: 'México', nombres: ['mexico'], gentilicio: /mexican[oa]s?/ },
  { iso: 'CL', pais: 'Chile', nombres: ['chile'], gentilicio: /chilen[oa]s?/ },
  { iso: 'PE', pais: 'Perú', nombres: ['peru'], gentilicio: /peruan[oa]s?/ },
  { iso: 'AR', pais: 'Argentina', nombres: ['argentina'], gentilicio: /argentin[oa]s/ },
  { iso: 'EC', pais: 'Ecuador', nombres: ['ecuador'], gentilicio: /ecuatorian[oa]s?/ },
  { iso: 'PA', pais: 'Panamá', nombres: ['panama'], gentilicio: /panamen[oa]s?/ },
  { iso: 'CR', pais: 'Costa Rica', nombres: ['costa rica'], gentilicio: /(costarricenses?|ticos?)/ },
  { iso: 'UY', pais: 'Uruguay', nombres: ['uruguay'], gentilicio: /uruguay[oa]s?/ },
  { iso: 'PY', pais: 'Paraguay', nombres: ['paraguay'], gentilicio: /paraguay[oa]s?/ },
  { iso: 'VE', pais: 'Venezuela', nombres: ['venezuela'], gentilicio: /venezolan[oa]s?/ },
  { iso: 'BR', pais: 'Brasil', nombres: ['brasil', 'brazil'], gentilicio: /brasilen[oa]s?/ },
  { iso: 'US', pais: 'Estados Unidos', nombres: ['estados unidos', 'eeuu', 'ee uu', 'usa'], gentilicio: /estadounidenses?/ },
  { iso: 'GT', pais: 'Guatemala', nombres: ['guatemala'], gentilicio: /guatemaltec[oa]s?/ },
  { iso: 'HN', pais: 'Honduras', nombres: ['honduras'], gentilicio: /honduren[oa]s?/ },
  { iso: 'SV', pais: 'El Salvador', nombres: ['el salvador'], gentilicio: /salvadoren[oa]s?/ },
  { iso: 'BO', pais: 'Bolivia', nombres: ['bolivia'], gentilicio: /bolivian[oa]s?/ },
  { iso: 'DO', pais: 'República Dominicana', nombres: ['republica dominicana'], gentilicio: /dominican[oa]s?/ },
];

const LATAM_CON_DATOS = new Set(['CO', 'MX', 'CL', 'PE', 'AR', 'EC', 'PA', 'CR', 'UY', 'PY', 'VE']);

/**
 * El país que importa, si la consulta lo dice: "en México", "a Chile",
 * "importadores peruanos" o, si es el único país de la base nombrado y no
 * viene con "desde", "calzado Ecuador".
 */
export function importadorDe(consulta: string): { iso: string; pais: string } | null {
  const t = ` ${normalizar(consulta)} `;
  const fuertes: Array<{ iso: string; pais: string; pos: number }> = [];
  const debiles: Array<{ iso: string; pais: string; pos: number }> = [];
  for (const imp of IMPORTADORES) {
    const g = new RegExp(` ${imp.gentilicio.source} `).exec(t);
    if (g) fuertes.push({ ...imp, pos: g.index });
    for (const n of imp.nombres) {
      const f = new RegExp(` (en|a|al|hacia|para|to|into) ${n} `).exec(t);
      if (f) fuertes.push({ ...imp, pos: f.index });
      const d = new RegExp(`( \\w+)? ${n} `).exec(t);
      if (d && LATAM_CON_DATOS.has(imp.iso) && !/^ (desde|from|de)$/.test(d[1] ?? '')) debiles.push({ ...imp, pos: d.index });
    }
  }
  const elegido = [...fuertes].sort((x, y) => x.pos - y.pos)[0] ?? [...debiles].sort((x, y) => x.pos - y.pos)[0];
  return elegido ? { iso: elegido.iso, pais: elegido.pais } : null;
}

/** El origen nombrado en la consulta, si hay uno (sin contar al que importa). */
export function origenDe(consulta: string, importador?: string): string | null {
  const t = ` ${normalizar(consulta)} `;
  let mejor: { origen: string; pos: number } | null = null;
  for (const [origen, nombres] of Object.entries(ORIGENES)) {
    if (origen === importador) continue;
    for (const n of nombres) {
      const i = t.indexOf(` ${n} `);
      if (i >= 0 && (!mejor || i < mejor.pos)) mejor = { origen, pos: i };
    }
  }
  return mejor?.origen ?? null;
}

/** Las palabras que esta base sabe leer, para corregir la ortografía de la consulta. */
export function palabrasImportaciones(): string[] {
  const out = [...Object.values(ORIGENES).flat(), ...IMPORTADORES.flatMap((i) => [...i.nombres, i.pais]), 'importa importan importar importadores proveedores trae traen traer'];
  for (const d of cargarTodas()) for (const p of d.productos) out.push(p.nombre, ...p.sinonimos);
  return out;
}

const PALABRAS_IMPO = / (importa\w*|import\w*|trae[n]?|traer|proveedor\w*) /;

/** ¿Pregunta por importaciones? ("quién importa", "importadores", "traen de", "calzado en México"). */
export function pideImportaciones(consulta: string): boolean {
  const t = ` ${normalizar(consulta)} `;
  if (PALABRAS_IMPO.test(t)) return true;
  const imp = importadorDe(consulta);
  const o = origenDe(consulta, imp?.pais);
  if (o && !TAMBIEN_EXPORTAN.has(o)) return true;
  // "calzado en México": un producto de la base, comprado en un país.
  if (!imp || !new RegExp(` (en|a|al|para|hacia) ${normalizar(imp.pais)} `).test(t)) return false;
  const datos = cargarTodas().find((d) => d.iso === imp.iso);
  return !!datos && !!productoDe(consulta, datos);
}

const raiz = (w: string) => (w.length <= 4 ? w : w.replace(/(es|s)$/, '').slice(0, Math.max(4, w.length - 2)));

/** El producto de la base que tiene que ver con lo que se busca. */
export function productoDe(consulta: string, datos: DatosImpo): ProductoImpo | null {
  const paises = new Set([...Object.values(ORIGENES).flat(), ...IMPORTADORES.flatMap((i) => i.nombres)].flatMap((n) => n.split(' ')));
  const palabras = normalizar(consulta)
    .split(' ')
    .filter((w) => w.length > 2 && !PALABRAS_COMUNES.has(w) && !paises.has(w));
  let mejor: { p: ProductoImpo; puntos: number } | null = null;
  for (const p of datos.productos) {
    const texto = ` ${normalizar([p.nombre, ...p.sinonimos].join(' '))} `;
    const puntos = palabras.filter((w) => new RegExp(` ${raiz(w)}`).test(texto)).length;
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { p, puntos };
  }
  return mejor?.p ?? null;
}

const usd = (valor: number): string => {
  const fmt = (n: number, dec = 0) => n.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (valor >= 1e6) return `US$ ${fmt(valor / 1e6, valor >= 1e8 ? 0 : 1)} M`;
  if (valor >= 1e3) return `US$ ${fmt(valor / 1e3)} mil`;
  return `US$ ${fmt(valor)}`;
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const periodo = (d: DatosImpo) => {
  const mes = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
  return `${mes(d.desde)} – ${mes(d.hasta)}`;
};

/** "CROYDON COL S A" → "Croydon Col S A" (las siglas quedan en mayúscula). */
function nombreEmpresa(n: string): string {
  const siglas = /^(S\.?A\.?S?|SAS|SA|S|A|C|I|CA|LLC|INC|CO|LTD|LTDA|SRL|SAC|SPA|CORP|RL|CV|E|P|U|BV|AG|AB|GMBH|PTE|HK|LP|OY|SARL|CIA|PSS|BDF|HP|LG|BYD|MPS|IX|STF|SC|DMC|SF|Z|ID|GBC|MTU|NA|H|Y|K)\.?$/;
  return n
    .replace(/\s+-\s+ID\s+\d+$/i, '')
    .split(/\s+/)
    .map((w, i) => {
      if (/^([A-Za-z]\.){2,}[A-Za-z]?\.?$/.test(w)) return w.toUpperCase();
      if (i > 0 && /^(DE|DEL|LA|LOS|LAS|Y|E|EN|POR)$/.test(w)) return w.toLowerCase();
      if (siglas.test(w) && !(i === 0 && w.length > 3)) return w;
      if (/^[A-ZÁÉÍÓÚÑÜ0-9&.'/-]+$/.test(w) && w.length > 1) return w[0] + w.slice(1).toLowerCase();
      return w;
    })
    .join(' ');
}

const resumen = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'resumen' });
const importador = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'importador' });
const proveedor = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'proveedor' });

const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0] ?? '');

/**
 * Responde "quién importa X (de Y) en <país>" (Colombia si no se dice).
 * Devuelve null si la base no está o si no hay un producto suyo en la
 * consulta: entonces sigue la búsqueda de exportaciones.
 */
export function buscarImportaciones(consulta: string): ResearchResult | null {
  const todas = cargarTodas();
  if (!todas.length) return null;
  const imp = importadorDe(consulta);
  const paises = todas.map((d) => d.pais);
  const datos = imp ? todas.find((d) => d.iso === imp.iso) : todas.find((d) => d.iso === 'CO') ?? todas[0];
  if (!datos) {
    if (!pideImportaciones(consulta)) return null;
    return { summary: `Por ahora no tenemos las importaciones de ${imp!.pais}. Las hay de ${enLista(paises)}.`, rows: [] };
  }
  const pais = datos.pais;
  const p = productoDe(consulta, datos);
  if (!p) {
    if (!pideImportaciones(consulta)) return null;
    const conTilde: Record<string, string> = { electronica: 'electrónica', cosmeticos: 'cosméticos', plasticos: 'plásticos' };
    const disponibles = datos.productos.map((x) => conTilde[x.id] ?? x.id);
    const otrosPaises = paises.filter((x) => x !== pais);
    return {
      summary: `Por ahora hay importaciones de ${pais} de: ${enLista(disponibles)}. Escribe uno ("calzado de China", "juguetes", "cosméticos de España").${otrosPaises.length ? ` También hay de ${enLista(otrosPaises)} ("calzado en México").` : ''}`,
      rows: [],
    };
  }

  const nombre = p.nombre.toLowerCase();
  const corto = p.nombre.split(/[,:]/)[0].toLowerCase();
  const origen = origenDe(consulta, pais);
  const puesto = origen ? p.origenes.findIndex(([o]) => o === origen) : -1;
  const otros = p.origenes.filter(([o]) => o !== origen).slice(0, 4).map(([o]) => o);
  const generales = { importadores: p.importadores ?? [], proveedores: p.proveedores ?? [] };
  const hayGenerales = generales.importadores.length > 0;
  const rows: ResearchRow[] = [];
  const ponerGenerales = (n = 8, m = 5) => {
    for (const [e, v] of generales.importadores.slice(0, n)) rows.push(importador(e, `Todos los orígenes · ${usd(v)}`));
    for (const [e, v] of generales.proveedores.slice(0, m)) rows.push(proveedor(e, `Le vende a ${pais} · ${usd(v)}`));
  };
  const sinProveedores = hayGenerales && !generales.proveedores.length ? ` La aduana de ${pais} no publica quién se lo vende desde afuera.` : '';

  if (origen && puesto >= 0) {
    const [, valor] = p.origenes[puesto];
    const detalle = p.porOrigen.find((x) => x.origen === origen);
    rows.push(resumen(`Desde ${origen}`, usd(valor)));
    rows.push(resumen('Puesto', `${puesto + 1}.º origen`));
    rows.push(resumen('Período', periodo(datos)));
    if (detalle) {
      for (const [n, v] of detalle.importadores) rows.push(importador(n, `Lo trae de ${origen} · ${usd(v)}`));
      for (const [n, v] of detalle.proveedores) rows.push(proveedor(n, `Le vende a ${pais} · ${usd(v)}`));
    } else if (hayGenerales) {
      ponerGenerales();
    }
    let summary: string;
    if (detalle) {
      summary = `Quién importa ${nombre} de ${origen} a ${pais} (${periodo(datos)}, valor ${datos.metrica}). ${origen} es el ${puesto + 1}.º origen; los otros principales: ${otros.join(', ')}.`;
    } else if (hayGenerales) {
      const porOrigen = p.porOrigen.length
        ? `El detalle por origen lo tenemos para ${p.porOrigen.map((x) => x.origen).join(', ')}; estos son los que más ${corto} traen en total.`
        : `La aduana de ${pais} no separa a los importadores por origen: estos son los que más ${corto} traen en total.`;
      summary = `${pais} importó ${usd(valor)} de ${nombre} desde ${origen} (${periodo(datos)}, valor ${datos.metrica}); es el ${puesto + 1}.º origen, y los otros principales son ${otros.join(', ')}. ${porOrigen}${sinProveedores}`;
    } else {
      summary = `${pais} importó ${usd(valor)} de ${nombre} desde ${origen} (${periodo(datos)}), pero por ahora el detalle de empresas lo tenemos para ${p.porOrigen.map((x) => x.origen).join(', ')}.`;
    }
    return { summary, rows, total: rows.length };
  }

  // Sin origen (o uno que no está entre los principales): de dónde viene y quién lo trae.
  for (const [o, v] of p.origenes) rows.push(resumen(o, usd(v)));
  // Con importadores en total (los demás países), esos; si no (Colombia), los del primer origen.
  const primero = hayGenerales ? undefined : p.porOrigen[0];
  if (primero) {
    for (const [n, v] of primero.importadores.slice(0, 6)) rows.push(importador(n, `Lo trae de ${primero.origen} · ${usd(v)}`));
    for (const [n, v] of primero.proveedores.slice(0, 4)) rows.push(proveedor(n, `Le vende a ${pais} · ${usd(v)}`));
  } else {
    ponerGenerales();
  }
  const aviso = origen ? `${origen} no está entre los orígenes principales de ${nombre}${pais === 'Colombia' ? '' : ` en ${pais}`}. ` : '';
  const summary = primero
    ? `${aviso}De dónde importa ${pais} ${nombre} (${periodo(datos)}, valor ${datos.metrica}) y quién lo trae de ${primero.origen}. Agrega el país ("${corto} de ${p.porOrigen[1]?.origen ?? 'China'}") para ver quién lo trae de ahí.`
    : `${aviso}De dónde importa ${pais} ${nombre} (${periodo(datos)}, valor ${datos.metrica}) y quiénes son los que más lo traen, sumando todos los orígenes.${p.porOrigen.length ? ` Agrega el origen ("${corto} de ${p.porOrigen[0].origen} a ${pais}") para ver quién lo trae de ahí.` : ''}${sinProveedores}`;
  return { summary, rows, total: rows.length };
}
