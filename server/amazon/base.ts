import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aIngles, normalizar } from '../hts/glosario';

// La base de productos de Amazon EE. UU. que consulta Marco Polo: los más
// vendidos de las categorías que le sirven a un exportador latino, con
// precio, ranking, ventas del mes, calificación y competencia. La arma
// scripts/amazon/armar_base.py y se guarda con la app, como el arancel:
// buscar acá no gasta consultas de la fuente de datos.

export interface ProductoAmazon {
  asin: string;
  /** Id de la categoría propia (ver meta.categorias). */
  cat: string;
  titulo: string;
  marca: string | null;
  /** Precio de hoy, USD. */
  precio: number | null;
  /** Precio promedio de los últimos 90 días, USD. */
  precio90: number | null;
  /** Puesto en el ranking de ventas de su categoría principal (1 = el que más vende). */
  rank: number | null;
  rank90: number | null;
  /** Lo que Amazon muestra como "comprados el mes pasado". */
  ventasMes: number | null;
  /** Estrellas, de 0 a 5. */
  calificacion: number | null;
  resenas: number | null;
  vendedores: number | null;
  vendedoresFba: number | null;
  /** Desde cuándo está publicado (AAAA-MM-DD). */
  desde: string | null;
  comisionPct: number | null;
  feeFba: number | null;
  pesoG: number | null;
  imagen: string | null;
  actualizado: string;
}

export interface CategoriaBase {
  id: string;
  nombre: string;
  nombreEn: string;
  productos: number;
}

export interface MetaBase {
  mercado: string;
  categorias: CategoriaBase[];
  productos: number;
  actualizado: string;
  nota: string;
}

interface Base {
  meta: MetaBase;
  productos: ProductoAmazon[];
  /** Por producto: el texto donde se busca (título, marca y categoría, normalizados). */
  texto: string[];
}

// Un archivo por categoría (base-amazon/<categoria>.ndjson.gz) más
// base-amazon/meta.json. En desarrollo, junto a este archivo; compilado,
// en dist/base-amazon (scripts/copy-hts.mjs).
const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'base-amazon');

let cache: Base | null | undefined;

export function cargarBase(): Base | null {
  if (cache !== undefined) return cache;
  const dir = carpeta();
  if (!existsSync(join(dir, 'meta.json'))) return (cache = null);
  let meta: MetaBase;
  try {
    meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8')) as MetaBase;
  } catch {
    return (cache = null);
  }
  const productos: ProductoAmazon[] = [];
  for (const c of meta.categorias) {
    const archivo = join(dir, `${c.id}.ndjson.gz`);
    if (!existsSync(archivo)) continue;
    for (const l of gunzipSync(readFileSync(archivo)).toString('utf8').split('\n')) {
      if (l) productos.push(JSON.parse(l) as ProductoAmazon);
    }
  }
  return (cache = armar(productos, meta));
}

export function armar(productos: ProductoAmazon[], meta: MetaBase): Base {
  const cats = new Map(meta.categorias.map((c) => [c.id, c]));
  const texto = productos.map((p) => {
    const c = cats.get(p.cat);
    return ` ${normalizar([p.titulo, p.marca ?? '', c?.nombre ?? '', c?.nombreEn ?? ''].join(' '))} `;
  });
  return { meta, productos, texto };
}

/** Sólo para las pruebas. */
export function usarBase(b: Base | null): void {
  cache = b;
}

/**
 * Los productos de la base que tienen que ver con lo que se busca, los
 * más vendidos primero. "café" encuentra "coffee"; "ropa de mujer", la
 * categoría entera. Sin coincidencias, lista vacía.
 */
export function buscarEnBase(consulta: string, max = 10): ProductoAmazon[] {
  const base = cargarBase();
  if (!base) return [];
  const { terminos } = aIngles(consulta);
  // aIngles devuelve lo traducido y, además, las palabras que no tradujo tal como venían.
  const originales = new Set(normalizar(consulta).split(' ').filter((w) => w.length > 2));
  const ingles = Array.from(new Set(terminos.flatMap((t) => normalizar(t).split(' ')))).filter((w) => w.length > 2 && !originales.has(w));
  const propias = Array.from(originales);
  if (!ingles.length && !propias.length) return [];
  const escapar = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const busca = [
    // En inglés, palabra entera con o sin plural: "coffee" no encuentra "coffeemaker", "bag" sí encuentra "bags".
    ...ingles.map((w) => new RegExp(`\\b${escapar(w)}s?\\b`)),
    // Lo que no se tradujo, por la raíz: "colombiano" encuentra "colombian".
    ...propias.map((w) => new RegExp(`\\b${escapar(w.length > 5 ? w.slice(0, -2) : w)}\\w*`)),
  ];
  const conPuntaje = base.productos
    .map((p, i) => ({ p, puntos: busca.reduce((n, rx) => n + (rx.test(base.texto[i]) ? 1 : 0), 0) }))
    .filter((x) => x.puntos > 0);
  const mejor = Math.max(0, ...conPuntaje.map((x) => x.puntos));
  return conPuntaje
    // Los que coinciden con más palabras; entre ellos, el que más vende.
    .filter((x) => x.puntos === mejor)
    .sort((a, b) => (a.p.rank ?? Infinity) - (b.p.rank ?? Infinity))
    .slice(0, max)
    .map((x) => x.p);
}
