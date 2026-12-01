import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import { PALABRAS_COMUNES } from './entender';
import type { ResearchResult, ResearchRow } from '../connectors';

// Lo que exporta cada país de la base al mundo, por grupo de producto
// (café, flores, camarón, acero...): a qué destinos va, quién lo exporta a
// cada destino y, donde la aduana lo publica (Colombia, México, Perú,
// Ecuador), quién lo compra allá. Lo arma scripts/comercio/armar_exportaciones.py
// y viaja con la app, como las importaciones.

/** [nombre, valor USD] */
type Empresa = [string, number];

export interface DestinoExpo {
  destino: string;
  exportadores: Empresa[];
  compradores: Empresa[];
}

export interface ProductoExpo {
  id: string;
  nombre: string;
  prefijos: string[];
  sinonimos: string[];
  /** Los destinos principales con lo que se exportó a cada uno. */
  destinos: Array<[string, number]>;
  exportadores: Empresa[];
  compradores: Empresa[];
  porDestino: DestinoExpo[];
}

export interface DatosExpo {
  pais: string;
  iso: string;
  desde: string;
  hasta: string;
  metrica: string;
  /** false: los montos de esa aduana no cuadran con las cifras oficiales; se muestra la participación. */
  montos: boolean;
  /** La aduana publica quién compra en el destino. */
  conCompradores: boolean;
  /** false: fuente estadística, con destinos y montos pero sin el nombre de las empresas. */
  conEmpresas?: boolean;
  productos: ProductoExpo[];
}

const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio');

let cache: DatosExpo[] | undefined;

export function cargarExportaciones(): DatosExpo[] {
  if (cache) return cache;
  const dir = carpeta();
  const todas: DatosExpo[] = [];
  if (existsSync(dir)) {
    for (const archivo of readdirSync(dir).filter((f) => /^exportaciones-[A-Z]{2}\.json$/.test(f))) {
      try {
        todas.push(JSON.parse(readFileSync(join(dir, archivo), 'utf8')) as DatosExpo);
      } catch {
        // Un archivo roto no tumba a los demás.
      }
    }
  }
  return (cache = todas.sort((a, b) => (a.iso === 'CO' ? -1 : b.iso === 'CO' ? 1 : a.pais.localeCompare(b.pais, 'es'))));
}

/** Sólo para las pruebas. */
export function usarExportaciones(d: DatosExpo[] | null | undefined): void {
  cache = d ?? undefined;
}

// Cómo puede aparecer en la consulta cada país que exporta.
const EXPORTADORES: Record<string, string[]> = {
  CO: ['colombia', 'colombiano', 'colombiana', 'colombianos', 'colombianas'],
  MX: ['mexico', 'mexicano', 'mexicana', 'mexicanos', 'mexicanas'],
  PE: ['peru', 'peruano', 'peruana', 'peruanos', 'peruanas'],
  EC: ['ecuador', 'ecuatoriano', 'ecuatoriana', 'ecuatorianos', 'ecuatorianas'],
  CL: ['chile', 'chileno', 'chilena', 'chilenos', 'chilenas'],
  AR: ['argentina', 'argentino', 'argentinos', 'argentinas'],
  UY: ['uruguay', 'uruguayo', 'uruguaya', 'uruguayos', 'uruguayas'],
  PY: ['paraguay', 'paraguayo', 'paraguaya', 'paraguayos', 'paraguayas'],
  PA: ['panama', 'panameno', 'panamena', 'panamenos', 'panamenas'],
  CR: ['costa rica', 'costarricense', 'costarricenses', 'tico', 'tica', 'ticos'],
  VE: ['venezuela', 'venezolano', 'venezolana', 'venezolanos', 'venezolanas'],
  BR: ['brasil', 'brazil', 'brasileno', 'brasilena', 'brasilenos', 'brasilenas'],
  GT: ['guatemala', 'guatemalteco', 'guatemalteca', 'guatemaltecos', 'guatemaltecas'],
  DO: ['republica dominicana', 'dominicano', 'dominicana', 'dominicanos', 'dominicanas'],
  HN: ['honduras', 'hondureno', 'hondurena', 'hondurenos', 'hondurenas'],
  SV: ['el salvador', 'salvadoreno', 'salvadorena', 'salvadorenos', 'salvadorenas'],
  BO: ['bolivia', 'boliviano', 'boliviana', 'bolivianos', 'bolivianas'],
};

// Otras formas de nombrar un destino.
const ALIAS_DESTINO: Record<string, string> = {
  'estados unidos': 'Estados Unidos', eeuu: 'Estados Unidos', 'ee uu': 'Estados Unidos', usa: 'Estados Unidos', eua: 'Estados Unidos',
  holanda: 'Países Bajos', 'paises bajos': 'Países Bajos', inglaterra: 'Reino Unido', 'reino unido': 'Reino Unido',
  corea: 'Corea del Sur', 'corea del sur': 'Corea del Sur', emiratos: 'Emiratos Árabes Unidos', dubai: 'Emiratos Árabes Unidos',
  'republica dominicana': 'República Dominicana',
};
// Destinos frecuentes, aunque no estén entre los principales de un producto ("no está entre los destinos").
for (const n of ['Francia', 'Italia', 'España', 'Alemania', 'China', 'Japón', 'Canadá', 'Brasil', 'India', 'Rusia', 'Bélgica', 'Suiza', 'Suecia',
  'Australia', 'Portugal', 'Polonia', 'Turquía', 'Israel', 'Taiwán', 'Singapur', 'Vietnam', 'Indonesia', 'Malasia', 'Tailandia', 'Filipinas',
  'Arabia Saudita', 'Egipto', 'Marruecos', 'Sudáfrica', 'Nueva Zelanda', 'Noruega', 'Dinamarca', 'Finlandia', 'Irlanda', 'Grecia', 'Ucrania',
  'Guatemala', 'Honduras', 'El Salvador', 'Nicaragua', 'Bolivia', 'Cuba', 'Puerto Rico', 'Hong Kong'])
  ALIAS_DESTINO[normalizar(n)] = n;

const DESTINO_PREP = '(a|al|hacia|para|to|en)';

/** Las palabras que esta base sabe leer, para corregir la ortografía de la consulta. */
export function palabrasExportaciones(): string[] {
  const out = [...Object.values(EXPORTADORES).flat(), ...Object.keys(ALIAS_DESTINO), 'destino destinos mercado mercados compradores clientes'];
  for (const d of cargarExportaciones()) {
    out.push(d.pais);
    for (const p of d.productos) out.push(p.nombre, ...p.sinonimos, ...p.destinos.map(([n]) => n));
  }
  return out;
}

/** El país que exporta: "café de Colombia", "flores colombianas", "Perú exporta". */
export function exportadorDe(consulta: string): DatosExpo | null {
  const t = ` ${normalizar(consulta)} `;
  let mejor: { d: DatosExpo; pos: number } | null = null;
  for (const d of cargarExportaciones()) {
    for (const n of EXPORTADORES[d.iso] ?? [normalizar(d.pais)]) {
      const m = new RegExp(`( \\w+)? ${n} `).exec(t);
      if (!m) continue;
      // "a Colombia" es destino, no origen... salvo "le compran cacao a Ecuador".
      if (new RegExp(`^ ${DESTINO_PREP}$`).test(m[1] ?? '') && !new RegExp(` compra\\w* .*${m[1]} ${n} `).test(t)) continue;
      if (!mejor || m.index < mejor.pos) mejor = { d, pos: m.index };
    }
  }
  return mejor?.d ?? null;
}

const nombresDestino = (): Map<string, string> => {
  const m = new Map<string, string>();
  for (const d of cargarExportaciones()) for (const p of d.productos) for (const [dest] of p.destinos) m.set(normalizar(dest), dest);
  for (const [alias, dest] of Object.entries(ALIAS_DESTINO)) m.set(alias, dest);
  return m;
};

/** El destino: "a Alemania", "hacia China", "para Estados Unidos". */
export function destinoDe(consulta: string, exportador?: string): string | null {
  const t = ` ${normalizar(consulta)} `;
  let mejor: { dest: string; pos: number } | null = null;
  for (const [n, dest] of Array.from(nombresDestino().entries())) {
    if (exportador && dest === exportador) continue;
    const m = new RegExp(` ${DESTINO_PREP} ${n} `).exec(t);
    if (m && (!mejor || m.index < mejor.pos)) mejor = { dest, pos: m.index };
  }
  return mejor?.dest ?? null;
}

const raiz = (w: string) => (w.length <= 4 ? w : w.replace(/(es|s)$/, '').slice(0, Math.max(4, w.length - 2)));

/** El grupo de producto que tiene que ver con lo que se busca. */
export function productoExpo(consulta: string, datos: DatosExpo): ProductoExpo | null {
  // Los países y las palabras de todos los días no dicen qué producto es ("España" no es "espárragos").
  const paises = new Set(Array.from(nombresDestino().keys()).concat(Object.values(EXPORTADORES).flat()).flatMap((n) => n.split(' ')));
  const palabras = normalizar(consulta)
    .split(' ')
    .filter((w) => w.length > 2 && !PALABRAS_COMUNES.has(w) && !paises.has(w));
  let mejor: { p: ProductoExpo; puntos: number } | null = null;
  for (const p of datos.productos) {
    const texto = ` ${normalizar([p.nombre, ...p.sinonimos].join(' '))} `;
    const puntos = palabras.filter((w) => new RegExp(` ${raiz(w)}`).test(texto)).length;
    // Ante empate gana el grupo más específico (aguacate antes que frutas).
    if (puntos > 0 && (!mejor || puntos > mejor.puntos || (puntos === mejor.puntos && p.prefijos.join().length < mejor.p.prefijos.join().length))) mejor = { p, puntos };
  }
  return mejor?.p ?? null;
}

const REGION = new Set(['Colombia', 'México', 'Perú', 'Ecuador', 'Chile', 'Argentina', 'Uruguay', 'Paraguay', 'Panamá', 'Costa Rica', 'Venezuela', 'Estados Unidos']);

const PIDE_DESTINOS =
  / (destino\w*|mercado\w*|a donde|adonde|a que pais\w*|que pais\w* (le |lo |la |se )?compra\w*|hacia donde|(?<!de )donde (se )?(le )?(vende|exporta|manda|envia|lleva)\w*|a quien\w* (le |se )?(vende|exporta|manda)\w*|quien\w* (le |lo |se )?compra\w*|compradores|clientes) /;

/**
 * ¿Pregunta por exportaciones a destinos? "café de Colombia a Alemania",
 * "a dónde exporta Perú arándanos", "destinos del camarón ecuatoriano".
 */
export function pideExportaciones(consulta: string): boolean {
  const t = ` ${normalizar(consulta)} `;
  const exp = exportadorDe(consulta);
  if (!exp) {
    // "camarón a China": sin país de origen, un destino fuera de la región
    // (dentro de la región, "ropa a México" es una pregunta de importaciones).
    const dest = destinoDe(consulta);
    return !!dest && !REGION.has(dest) && cargarExportaciones().some((d) => productoExpo(consulta, d)?.destinos.some(([n]) => n === dest));
  }
  if (!productoExpo(consulta, exp)) return false;
  // Los países sin empresas no están en la base de exportaciones a EE. UU.: todo lo suyo se contesta acá.
  if (exp.conEmpresas === false) return true;
  const dest = destinoDe(consulta, exp.pais);
  // A EE. UU. contesta la base de exportaciones a EE. UU.
  return (!!dest && dest !== 'Estados Unidos') || PIDE_DESTINOS.test(t);
}

// ---- Cómo se escribe ----

const usd = (valor: number): string => {
  const fmt = (n: number, dec = 0) => n.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (valor >= 1e6) return `US$ ${fmt(valor / 1e6, valor >= 1e8 ? 0 : 1)} M`;
  if (valor >= 1e3) return `US$ ${fmt(valor / 1e3)} mil`;
  return `US$ ${fmt(valor)}`;
};
const pct = (v: number, total: number) => `${total ? Math.max(1, Math.round((v / total) * 100)) : 0}%`;

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const periodo = (d: DatosExpo) => {
  const mes = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
  return `${mes(d.desde)} – ${mes(d.hasta)}`;
};

function nombreEmpresa(n: string): string {
  const siglas = /^(S\.?A\.?S?|SAS|SA|S|A|C|I|CA|LLC|INC|CO|LTD|LTDA|SRL|SAC|SAA|SPA|CORP|RL|CV|E|P|U|BV|AG|GMBH|NV|EIRL|PTE|SL|SLU|NA|USA|II)\.?$/;
  return n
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

const enLista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0] ?? '');
const ordinal = (n: number) => `${n}.º`;
const resumen = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'resumen' });
const exportador = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'exportador' });
const comprador = (n: string, value: string): ResearchRow => ({ label: nombreEmpresa(n), value, tipo: 'comprador' });

/** "US$ 12 M" o, donde los montos de la aduana no son confiables, "23% del total". */
const monto = (d: DatosExpo, v: number, total: number, de = 'del total') => (d.montos ? usd(v) : `${pct(v, total)} ${de}`);

const sinEmpresas = (d: DatosExpo) => d.conEmpresas === false;
const avisoSinEmpresas = (d: DatosExpo) => `La aduana de ${d.pais} publica destinos y montos, pero no el nombre de las empresas.`;

function respuestaDestino(d: DatosExpo, p: ProductoExpo, destino: string): ResearchResult {
  const valor = d.metrica === 'CIF' ? 'valor CIF' : 'valor FOB';
  const totalProducto = p.destinos.reduce((s, [, v]) => s + v, 0);
  const puesto = p.destinos.findIndex(([n]) => n === destino);
  const producto = p.nombre.toLowerCase();
  if (puesto < 0) {
    return {
      summary: `${destino} no está entre los principales destinos de ${producto} de ${d.pais} (${periodo(d)}). Los principales: ${enLista(p.destinos.slice(0, 5).map(([n]) => n))}.`,
      rows: p.destinos.slice(0, 8).map(([n, v]) => resumen(n, monto(d, v, totalProducto))),
    };
  }
  const [, vDestino] = p.destinos[puesto];
  const det = p.porDestino.find((x) => x.destino === destino);
  const rows: ResearchRow[] = [
    resumen(`Hacia ${destino}`, d.montos ? usd(vDestino) : `${pct(vDestino, totalProducto)} de lo que exporta`),
    resumen('Puesto', `${ordinal(puesto + 1)} destino`),
    resumen('Período', periodo(d)),
  ];
  const exps = det?.exportadores.length ? det.exportadores : p.exportadores;
  for (const [n, v] of exps.slice(0, 8)) rows.push(exportador(n, `Le vende a ${destino} · ${monto(d, v, det ? vDestino : totalProducto, det ? `de lo que va a ${destino}` : 'del total')}`));
  for (const [n, v] of (det?.compradores ?? []).slice(0, 6)) rows.push(comprador(n, `Le compra a ${d.pais} · ${monto(d, v, vDestino, 'del total')}`));
  const avisos = [
    sinEmpresas(d) ? avisoSinEmpresas(d) : null,
    det || sinEmpresas(d) ? null : `El detalle de quién le vende a ${destino} no está; estos son los exportadores de ${producto} en total.`,
    !d.conCompradores && !sinEmpresas(d) ? `La aduana de ${d.pais} no publica quién compra en el destino.` : null,
    !d.montos ? `Los montos de la aduana de ${d.pais} no cuadran con las cifras oficiales; se muestra la participación.` : null,
  ].filter(Boolean);
  return {
    summary: `${sinEmpresas(d) ? 'Cuánto' : 'Quién'} exporta ${producto} de ${d.pais} a ${destino} (${periodo(d)}, ${valor}). ${destino} es el ${ordinal(puesto + 1)} destino; los otros principales: ${enLista(p.destinos.filter(([n]) => n !== destino).slice(0, 4).map(([n]) => n))}.${avisos.length ? ` ${avisos.join(' ')}` : ''}`,
    rows,
    total: rows.length,
  };
}

function respuestaDestinos(d: DatosExpo, p: ProductoExpo): ResearchResult {
  const valor = d.metrica === 'CIF' ? 'valor CIF' : 'valor FOB';
  const total = p.destinos.reduce((s, [, v]) => s + v, 0);
  const producto = p.nombre.toLowerCase();
  const rows: ResearchRow[] = p.destinos.slice(0, 8).map(([n, v]) => resumen(n, monto(d, v, total)));
  for (const [n, v] of p.exportadores.slice(0, 8)) rows.push(exportador(n, `${d.pais} · ${monto(d, v, total)}`));
  for (const [n, v] of p.compradores.slice(0, 6)) rows.push(comprador(n, `Le compra a ${d.pais} · ${monto(d, v, total)}`));
  const ejemplo = p.destinos.find(([n]) => n !== 'Estados Unidos')?.[0] ?? p.destinos[0][0];
  const avisos = [
    sinEmpresas(d) ? avisoSinEmpresas(d) : null,
    !d.conCompradores && !sinEmpresas(d) ? `La aduana de ${d.pais} no publica quién compra en el destino.` : null,
    !d.montos ? `Los montos de la aduana de ${d.pais} no cuadran con las cifras oficiales; se muestra la participación de cada destino.` : null,
  ].filter(Boolean);
  const detalle = sinEmpresas(d) ? 'cuánto le vende a ese país' : 'quién le vende a ese país';
  return {
    summary: `A dónde exporta ${d.pais} ${producto} (${periodo(d)}, ${valor})${sinEmpresas(d) ? '' : ' y quiénes lo exportan'}. Agrega el destino ("${producto} de ${d.pais} a ${ejemplo}") para ver ${detalle}.${avisos.length ? ` ${avisos.join(' ')}` : ''}`,
    rows,
    total: rows.length,
  };
}

/** Sin país de origen: quién le vende ese producto a un destino desde la región. */
function respuestaRegion(destino: string, consulta: string): ResearchResult | null {
  const encontrados: Array<{ d: DatosExpo; p: ProductoExpo; v: number }> = [];
  for (const d of cargarExportaciones()) {
    const p = productoExpo(consulta, d);
    const v = p?.destinos.find(([n]) => n === destino)?.[1];
    if (p && v) encontrados.push({ d, p, v });
  }
  if (!encontrados.length) return null;
  encontrados.sort((a, b) => b.v - a.v);
  // Los datos viejos (Venezuela) dicen de qué período son.
  const viejo = (d: DatosExpo) => (d.hasta < '2025-01-01' ? ` (${periodo(d)})` : '');
  const rows: ResearchRow[] = encontrados.map(({ d, v, p }) =>
    resumen(d.pais, `${d.montos ? usd(v) : `${pct(v, p.destinos.reduce((s, [, x]) => s + x, 0))} de lo que exporta`}${viejo(d)}`)
  );
  // Las empresas salen del primer país (por monto) cuya aduana las publica.
  const conDetalle = encontrados.find(({ p }) => p.porDestino.some((x) => x.destino === destino && x.exportadores.length));
  const primero = conDetalle ?? encontrados[0];
  const det = primero.p.porDestino.find((x) => x.destino === destino);
  for (const [n, v] of (det?.exportadores ?? []).slice(0, 6)) rows.push(exportador(n, `${primero.d.pais} → ${destino} · ${monto(primero.d, v, primero.v, `de lo que va a ${destino}`)}`));
  const producto = primero.p.nombre.toLowerCase();
  return {
    summary: `Quién le vende ${producto} a ${destino} desde los países de la base. Agrega el país ("${producto} de ${primero.d.pais} a ${destino}") para ver sus exportadores${primero.d.conCompradores ? ' y compradores' : ''}.`,
    rows,
    total: rows.length,
  };
}

/**
 * "café de Colombia a Alemania" → quién lo exporta a ese destino (y quién lo
 * compra allá); "a dónde exporta Perú arándanos" → los destinos y sus
 * exportadores; "camarón a China" → qué países de la base se lo venden.
 */
export function buscarExportaciones(consulta: string): ResearchResult | null {
  const d = exportadorDe(consulta);
  if (!d) {
    const destino = destinoDe(consulta);
    return destino ? respuestaRegion(destino, consulta) : null;
  }
  const p = productoExpo(consulta, d);
  if (!p) return null;
  const destino = destinoDe(consulta, d.pais);
  return destino ? respuestaDestino(d, p, destino) : respuestaDestinos(d, p);
}
