import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import type { ResearchResult, ResearchRow } from '../connectors';
import { PALABRAS_COMUNES } from './entender';

// Quién le vende a quién: "quién le vende café a Starbucks", "a quién le
// compra Olam", "clientes de Carcafé", "proveedores de Alicorp". Sale de
// datos-comercio/pares-<ISO>.json (scripts/comercio/armar_pares.py): en
// exportaciones, el comprador en el destino y el exportador; en
// importaciones, el importador y su proveedor extranjero. Sólo los países
// cuya aduana publica los dos nombres (Colombia, México, Perú, Ecuador).

/** [comprador, vendedor, valor USD] */
type Par = [string, string, number];

interface ProductoPares {
  nombre: string;
  sinonimos: string[];
  pares: Par[];
}

interface Lado {
  desde: string;
  hasta: string;
  metrica: string;
  /** false: los montos de esa aduana no cuadran con las cifras oficiales; se muestra la participación. */
  montos: boolean;
  productos: Record<string, ProductoPares>;
}

export interface DatosPares {
  pais: string;
  iso: string;
  expo?: Lado;
  impo?: Lado;
}

const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio');

let cache: DatosPares[] | undefined;
let indice: Indice | undefined;

export function cargarPares(): DatosPares[] {
  if (cache) return cache;
  const dir = carpeta();
  const todas: DatosPares[] = [];
  if (existsSync(dir)) {
    for (const archivo of readdirSync(dir).filter((f) => /^pares-[A-Z]{2}\.json$/.test(f))) {
      try {
        todas.push(JSON.parse(readFileSync(join(dir, archivo), 'utf8')) as DatosPares);
      } catch {
        // Un archivo roto no tumba a los demás.
      }
    }
  }
  return (cache = todas.sort((a, b) => (a.iso === 'CO' ? -1 : b.iso === 'CO' ? 1 : a.pais.localeCompare(b.pais, 'es'))));
}

/** Sólo para las pruebas. */
export function usarPares(d: DatosPares[] | null | undefined): void {
  cache = d ?? undefined;
  indice = undefined;
}

// ---- Reconocer la empresa ----

// Palabras de razón social, de lugar o de rubro: no identifican a nadie.
const GENERICAS = new Set(
  `s sa sas saa sac sab sapi sl slu sa de cv de cv c v rl srl spa eirl ltda ltd limitada limited inc llc lp plc co corp corporation company
  cia compania compañia group grupo gruppe holding holdings international internacional intl trading trade import imports export exports
  exportadora importadora comercial comercializadora distribuidora distribuciones industrias industrial industria ind sociedad anonima
  bv b v gmbh ag nv n v ab as oy kg pte pty bhd sdn sarl srl usa us america americas north south latin latam europe european global world
  mexico mexicana colombia colombiana peru peruana ecuador ecuatoriana chile chilena brasil brazil china asia pacific andina andino
  foods food products productos alimentos agro agricola agricultural agroindustrial frutas fruit fresh produce farms farm coffee cafe flowers
  flores seafood pesquera mining minera steel plastics plasticos chemical quimica pharma farmaceutica medical textil textiles services
  servicios logistics manufacturing manufacturera fabrica the and y e of del la las los el en por para con zona franca free zone
  solutions kong hong ningbo shanghai shenzhen guangzhou laboratorios laboratorio metals metal fruit comercio productores productora medical
  inversiones ingenio systems corporacion empacadora technologies technology furniture brands procesadora cocoa automotive prods sales
  mining tabacalera cerrada moveis canada santa americas distribuidora argentina general gold tech electronics nacional inds supply casa
  electric asociacion agraria textile empresa tobacco union american latin sourcing service expdora centro andina pacifico atlantico
  imports exports partners partner co-op cooperativa`.split(/\s+/),
);

interface Indice {
  /** palabra distintiva → nombres de empresa que la llevan */
  porPalabra: Map<string, Set<string>>;
}

function armarIndice(): Indice {
  if (indice) return indice;
  const porPalabra = new Map<string, Set<string>>();
  for (const d of cargarPares()) {
    for (const lado of [d.expo, d.impo]) {
      for (const p of Object.values(lado?.productos ?? {})) {
        for (const [c, s] of p.pares) {
          for (const n of [c, s]) {
            for (const w of normalizar(n).split(' ')) {
              if (w.length < 4 || GENERICAS.has(w) || PALABRAS_COMUNES.has(w) || /^\d+$/.test(w)) continue;
              if (!porPalabra.has(w)) porPalabra.set(w, new Set());
              porPalabra.get(w)!.add(n);
            }
          }
        }
      }
    }
  }
  // Una palabra que llevan muchas empresas no identifica a ninguna ("andes", "verde").
  for (const [w, nombres] of Array.from(porPalabra.entries())) if (nombres.size > 60) porPalabra.delete(w);
  return (indice = { porPalabra });
}

/** Palabras distintivas de las empresas, para que la ortografía de la consulta las reconozca ("starbuks"). */
export function palabrasEmpresas(): string[] {
  return Array.from(armarIndice().porPalabra.keys()).filter((w) => w.length >= 5);
}

interface Empresa {
  /** Cómo la nombró la consulta ("starbucks"). */
  palabra: string;
  /** Los nombres de la aduana que la llevan ("STARBUCKS MANUF EMEA B V", "STARBUCKS COFFEE CO"). */
  nombres: Set<string>;
  pos: number;
}

/** Las empresas que nombra la consulta, en el orden en que aparecen. */
export function empresasDe(consulta: string, excluir: ReadonlySet<string> = new Set()): Empresa[] {
  const { porPalabra } = armarIndice();
  const palabras = normalizar(consulta).split(' ');
  const halladas: Empresa[] = [];
  palabras.forEach((w, pos) => {
    if (excluir.has(w)) return;
    const nombres = porPalabra.get(w);
    if (!nombres) return;
    const misma = halladas.find((e) => Array.from(nombres).some((n) => e.nombres.has(n)));
    if (misma) {
      // "louis dreyfus": dos palabras de la misma empresa se quedan con lo común.
      const comun = new Set(Array.from(misma.nombres).filter((n) => nombres.has(n)));
      if (comun.size) misma.nombres = comun;
      return;
    }
    halladas.push({ palabra: w, nombres: new Set(nombres), pos });
  });
  return halladas;
}

// ---- Qué se pregunta ----

const COMO_COMPRADOR = / (le vende\w*|le venden|vende\w* a|proveedor\w*|le compra\w* a quien|a quien le compra\w*|de quien compra\w*|quien\w* abastece\w*|quien\w* surte\w*|le surte\w*|surten a|abastecen a) /;
const COMO_VENDEDOR = / (cliente\w*|comprador\w* de|quien\w* le compra\w* a|le compran a|compran a) /;

function productoDe(consulta: string, lado: Lado | undefined): string | null {
  if (!lado) return null;
  const palabras = normalizar(consulta).split(' ').filter((w) => w.length > 2 && !PALABRAS_COMUNES.has(w));
  const raiz = (w: string) => (w.length <= 4 ? w : w.replace(/(es|s)$/, '').slice(0, Math.max(4, w.length - 2)));
  let mejor: { id: string; puntos: number } | null = null;
  for (const [id, p] of Object.entries(lado.productos)) {
    const texto = ` ${normalizar([p.nombre, ...p.sinonimos].join(' '))} `;
    const puntos = palabras.filter((w) => texto.includes(` ${raiz(w)}`)).length;
    if (puntos > 0 && (!mejor || puntos > mejor.puntos)) mejor = { id, puntos };
  }
  return mejor?.id ?? null;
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
const mes = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
const enLista = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);

const SIGLAS = /^(S|A|C|V|B|L|N|SA|SAS|SAC|SAA|SRL|LTDA|LTD|INC|LLC|CO|CIA|USA|BV|GMBH|AG|NV|SPA|EIRL|CV|SL|SLU|SAPI|DE|II|III|S\.A\.)$/;
/** "STARBUCKS MANUF EMEA B V" → "Starbucks Manuf Emea B.V." (legible, sin inventar). */
function nombreEmpresa(n: string): string {
  return n
    .split(/\s+/)
    .map((w) => (SIGLAS.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ')
    .replace(/\bS A S\b/g, 'S.A.S.')
    .replace(/\bS A\b/g, 'S.A.')
    .replace(/\bB V\b/g, 'B.V.')
    .replace(/\bS A C\b/g, 'S.A.C.');
}

interface Fila {
  otro: string;
  valor: number;
  /** total del lado de la empresa buscada, para la participación */
  total: number;
  productos: Map<string, number>;
  pais: string;
  lado: 'expo' | 'impo';
  montos: boolean;
}

/**
 * Las contrapartes de una empresa: si `rol` es 'comprador', quién le vende;
 * si es 'vendedor', a quién le vende.
 */
function contrapartes(e: Empresa, rol: 'comprador' | 'vendedor', consulta: string, otra?: Empresa): Fila[] {
  const filas = new Map<string, Fila>();
  for (const d of cargarPares()) {
    for (const ladoId of ['expo', 'impo'] as const) {
      const lado = d[ladoId];
      if (!lado) continue;
      const soloProducto = productoDe(consulta, lado);
      let total = 0;
      const propias: Array<{ otro: string; v: number; prod: string }> = [];
      for (const [id, p] of Object.entries(lado.productos)) {
        if (soloProducto && id !== soloProducto) continue;
        for (const [c, s, v] of p.pares) {
          const [yo, otro] = rol === 'comprador' ? [c, s] : [s, c];
          if (!e.nombres.has(yo)) continue;
          // La misma empresa en los dos lados (filial que se vende a sí misma) no es un cliente.
          if (normalizar(otro).split(' ').includes(e.palabra)) continue;
          if (otra && !otra.nombres.has(otro)) continue;
          total += v;
          propias.push({ otro, v, prod: p.nombre });
        }
      }
      for (const { otro, v, prod } of propias) {
        const clave = `${otro}|${d.iso}|${ladoId}`;
        const f = filas.get(clave) ?? { otro, valor: 0, total, productos: new Map(), pais: d.pais, lado: ladoId, montos: lado.montos };
        f.valor += v;
        f.productos.set(prod, (f.productos.get(prod) ?? 0) + v);
        filas.set(clave, f);
      }
    }
  }
  return Array.from(filas.values()).sort((a, b) => b.valor - a.valor);
}

function periodos(filas: Fila[]): string {
  const vistos = new Set<string>();
  for (const f of filas) {
    const lado = cargarPares().find((d) => d.pais === f.pais)?.[f.lado];
    if (lado) vistos.add(`${f.pais}: ${mes(lado.desde)} – ${mes(lado.hasta)}`);
  }
  return Array.from(vistos).join('; ');
}

function fila(f: Fila, rol: 'comprador' | 'vendedor'): ResearchRow {
  const productos = Array.from(f.productos.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n.toLowerCase());
  const monto = f.montos ? usd(f.valor) : `${pct(f.valor, f.total)} del total`;
  const desde = f.lado === 'expo' ? `exporta desde ${f.pais}` : `le vende a ${f.pais}`;
  const value = rol === 'comprador' ? `${desde} · ${enLista(productos)} · ${monto}` : `${f.lado === 'expo' ? `le compra a ${f.pais}` : `importa en ${f.pais}`} · ${enLista(productos)} · ${monto}`;
  const tipo: ResearchRow['tipo'] = rol === 'comprador' ? (f.lado === 'expo' ? 'exportador' : 'proveedor') : f.lado === 'expo' ? 'comprador' : 'importador';
  return { label: nombreEmpresa(f.otro), value, tipo };
}

/** El nombre más común de la empresa en la aduana, para el resumen ("Starbucks Manuf Emea B.V."). */
function nombreDe(e: Empresa): string {
  const nombres = Array.from(e.nombres);
  if (nombres.length === 1) return nombreEmpresa(nombres[0]);
  return e.palabra.charAt(0).toUpperCase() + e.palabra.slice(1);
}

/**
 * "quién le vende café a Starbucks", "a quién le compra Olam", "clientes de
 * Carcafé", "qué le vende Carcafé a Starbucks". null si la consulta no nombra
 * una empresa de la base.
 */
export function buscarPares(consulta: string, excluir: ReadonlySet<string> = new Set()): ResearchResult | null {
  const empresas = empresasDe(consulta, excluir);
  if (!empresas.length) return null;
  const t = ` ${normalizar(consulta)} `;
  const [e, otra] = empresas;

  // Dos empresas: "qué le vende Carcafé a Starbucks" (la primera vende, la segunda compra; si no, al revés).
  if (otra) {
    let filas = contrapartes(otra, 'comprador', consulta, e);
    let [vende, compra] = [e, otra];
    if (!filas.length) {
      filas = contrapartes(e, 'comprador', consulta, otra);
      [vende, compra] = [otra, e];
    }
    if (filas.length) {
      const rows = filas.slice(0, 10).map((f) => fila(f, 'comprador'));
      return {
        summary: `Lo que ${nombreDe(vende)} le vende a ${nombreDe(compra)} según la aduana (${periodos(filas)}).`,
        rows,
        total: rows.length,
      };
    }
  }

  const comoComprador = contrapartes(e, 'comprador', consulta);
  const comoVendedor = contrapartes(e, 'vendedor', consulta);
  if (!comoComprador.length && !comoVendedor.length) return null;
  let rol: 'comprador' | 'vendedor';
  // "a quién le compra Olam": Olam compra; "quién le compra a Carcafé": Carcafé vende.
  const pide = / a quien\w* le compra/.test(t) ? 'comprador' : / a quien\w* le vende/.test(t) ? 'vendedor'
    : COMO_VENDEDOR.test(t) ? 'vendedor' : COMO_COMPRADOR.test(t) ? 'comprador' : null;
  if (pide === 'vendedor' && comoVendedor.length) rol = 'vendedor';
  else if (pide === 'comprador' && comoComprador.length) rol = 'comprador';
  else rol = comoComprador.reduce((s, f) => s + f.valor, 0) >= comoVendedor.reduce((s, f) => s + f.valor, 0) ? 'comprador' : 'vendedor';
  const filas = rol === 'comprador' ? comoComprador : comoVendedor;
  const rows = filas.slice(0, 12).map((f) => fila(f, rol));
  const quien = nombreDe(e);
  const otros = rol === 'comprador' ? comoVendedor : comoComprador;
  const tambien = otros.length
    ? ` ${quien} también ${rol === 'comprador' ? 'vende' : 'compra'}: pregunta "${rol === 'comprador' ? `a quién le vende ${e.palabra}` : `quién le vende a ${e.palabra}`}".`
    : '';
  const avisoMontos = filas.some((f) => !f.montos) ? ' En Ecuador se muestra la participación: sus montos no cuadran con las cifras oficiales.' : '';
  return {
    summary:
      rol === 'comprador'
        ? `Quién le vende a ${quien} según las aduanas de Colombia, México, Perú y Ecuador (${periodos(filas)}).${tambien}${avisoMontos}`
        : `A quién le vende ${quien} según las aduanas de Colombia, México, Perú y Ecuador (${periodos(filas)}).${tambien}${avisoMontos}`,
    rows,
    total: rows.length,
  };
}
