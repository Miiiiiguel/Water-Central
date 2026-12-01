import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import type { ResearchResult, ResearchRow } from '../connectors';

// Lo que Colombia importa de los productos que más preguntan los clientes
// (calzado, ropa, juguetes, electrónica, cosméticos, maquinaria,
// autopartes, muebles): de dónde viene y, por cada origen principal, quién
// lo trae y quién se lo vende afuera. Lo arma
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
}

export interface DatosImpo {
  pais: string;
  iso: string;
  desde: string;
  hasta: string;
  metrica: string;
  productos: ProductoImpo[];
}

const archivo = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio', 'importaciones-CO.json');

let cache: DatosImpo | null | undefined;

export function cargarImportaciones(): DatosImpo | null {
  if (cache !== undefined) return cache;
  const f = archivo();
  if (!existsSync(f)) return (cache = null);
  try {
    return (cache = JSON.parse(readFileSync(f, 'utf8')) as DatosImpo);
  } catch {
    return (cache = null);
  }
}

/** Sólo para las pruebas. */
export function usarImportaciones(d: DatosImpo | null | undefined): void {
  cache = d;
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
};

// Los que también son países de la base de exportaciones: nombrarlos solos
// no basta para saber que se pregunta por importaciones.
const TAMBIEN_EXPORTAN = new Set(['Ecuador', 'Perú', 'México']);

/** El origen nombrado en la consulta, si hay uno. */
export function origenDe(consulta: string): string | null {
  const t = ` ${normalizar(consulta)} `;
  for (const [origen, nombres] of Object.entries(ORIGENES)) {
    if (nombres.some((n) => t.includes(` ${n} `))) return origen;
  }
  return null;
}

/** ¿Pregunta por importaciones? ("quién importa", "importadores", "traen de"). */
export function pideImportaciones(consulta: string): boolean {
  const t = ` ${normalizar(consulta)} `;
  if (/ (importa\w*|import\w*|trae[n]?|traer) /.test(t)) return true;
  const o = origenDe(consulta);
  return !!o && !TAMBIEN_EXPORTAN.has(o);
}

const raiz = (w: string) => (w.length <= 4 ? w : w.replace(/(es|s)$/, '').slice(0, Math.max(4, w.length - 2)));

/** El producto de la base que tiene que ver con lo que se busca. */
export function productoDe(consulta: string, datos: DatosImpo): ProductoImpo | null {
  const palabras = normalizar(consulta)
    .split(' ')
    .filter((w) => w.length > 2);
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
      if (i > 0 && /^(DE|DEL|LA|LOS|LAS|Y|E)$/.test(w)) return w.toLowerCase();
      if (siglas.test(w) && !(i === 0 && w.length > 3)) return w;
      if (/^[A-ZÁÉÍÓÚÑÜ0-9&.'/-]+$/.test(w) && w.length > 1) return w[0] + w.slice(1).toLowerCase();
      return w;
    })
    .join(' ');
}

const resumen = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'resumen' });
const importador = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'importador' });
const proveedor = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'proveedor' });

/**
 * Responde "quién importa X (de Y) a Colombia". Devuelve null si la base no
 * está o si no hay un producto suyo en la consulta: entonces sigue la
 * búsqueda de exportaciones.
 */
export function buscarImportaciones(consulta: string): ResearchResult | null {
  const datos = cargarImportaciones();
  if (!datos) return null;
  const p = productoDe(consulta, datos);
  const disponibles = datos.productos.map((x) => x.id.replace('electronica', 'electrónica').replace('cosmeticos', 'cosméticos'));
  if (!p) {
    if (!pideImportaciones(consulta)) return null;
    return {
      summary: `Por ahora hay importaciones de Colombia de: ${disponibles.length > 1 ? `${disponibles.slice(0, -1).join(', ')} y ${disponibles[disponibles.length - 1]}` : disponibles[0]}. Escribe uno ("calzado de China", "juguetes", "cosméticos de España").`,
      rows: [],
    };
  }

  const nombre = p.nombre.toLowerCase();
  const origen = origenDe(consulta);
  const puesto = origen ? p.origenes.findIndex(([o]) => o === origen) : -1;
  const otros = p.origenes.filter(([o]) => o !== origen).slice(0, 4).map(([o]) => o);
  const rows: ResearchRow[] = [];

  if (origen && puesto >= 0) {
    const [, valor] = p.origenes[puesto];
    const detalle = p.porOrigen.find((x) => x.origen === origen);
    rows.push(resumen(`Desde ${origen}`, usd(valor)));
    rows.push(resumen('Puesto', `${puesto + 1}.º origen`));
    rows.push(resumen('Período', periodo(datos)));
    if (detalle) {
      for (const [n, v] of detalle.importadores) rows.push(importador(n, `Lo trae de ${origen} · ${usd(v)}`));
      for (const [n, v] of detalle.proveedores) rows.push(proveedor(n, `Le vende a Colombia · ${usd(v)}`));
    }
    return {
      summary: detalle
        ? `Quién importa ${nombre} de ${origen} a Colombia (${periodo(datos)}, valor ${datos.metrica}). ${origen} es el ${puesto + 1}.º origen; los otros principales: ${otros.join(', ')}.`
        : `Colombia importó ${usd(valor)} de ${nombre} desde ${origen} (${periodo(datos)}), pero por ahora el detalle de empresas lo tenemos para ${p.porOrigen.map((x) => x.origen).join(', ')}.`,
      rows,
      total: rows.length,
    };
  }

  // Sin origen (o uno que no está entre los principales): de dónde viene y quién lo trae del primero.
  for (const [o, v] of p.origenes) rows.push(resumen(o, usd(v)));
  const primero = p.porOrigen[0];
  if (primero) {
    for (const [n, v] of primero.importadores.slice(0, 6)) rows.push(importador(n, `Lo trae de ${primero.origen} · ${usd(v)}`));
    for (const [n, v] of primero.proveedores.slice(0, 4)) rows.push(proveedor(n, `Le vende a Colombia · ${usd(v)}`));
  }
  const aviso = origen ? `${origen} no está entre los orígenes principales de ${nombre}. ` : '';
  return {
    summary: `${aviso}De dónde importa Colombia ${nombre} (${periodo(datos)}, valor ${datos.metrica}) y quién lo trae de ${primero?.origen ?? p.origenes[0][0]}. Agrega el país ("${p.nombre.split(/[,:]/)[0].toLowerCase()} de ${p.porOrigen[1]?.origen ?? 'China'}") para ver quién lo trae de ahí.`,
    rows,
    total: rows.length,
  };
}
