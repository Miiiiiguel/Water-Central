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

/**
 * Lo más vendido de toda la base (para "¿qué se vende más en Amazon?",
 * sin producto): por compras al mes, máximo dos por categoría para que
 * no salgan diez cafés.
 */
export function masVendidosEnBase(max = 10): ProductoAmazon[] {
  const base = cargarBase();
  if (!base) return [];
  const porCategoria = new Map<string, number>();
  const r: ProductoAmazon[] = [];
  for (const p of [...base.productos].filter((x) => x.ventasMes !== null).sort((a, b) => (b.ventasMes ?? 0) - (a.ventasMes ?? 0))) {
    const n = porCategoria.get(p.cat) ?? 0;
    if (n >= 2) continue;
    porCategoria.set(p.cat, n + 1);
    r.push(p);
    if (r.length >= max) break;
  }
  return r;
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
// Cómo se llaman las cosas en los títulos de Amazon. El glosario de
// aranceles traduce al inglés de aduana ("zapatos" → "footwear",
// "maquillaje" → "make-up"), que casi nunca sale en un título.
const EN_AMAZON: Record<string, string[]> = {
  zapato: ['shoes'], zapatos: ['shoes'], tenis: ['sneakers', 'shoes'], sandalias: ['sandals'], botas: ['boots'],
  maquillaje: ['makeup'], labial: ['lipstick'], labiales: ['lipstick'], pestanina: ['mascara'],
  colageno: ['collagen'], proteina: ['protein'], proteinas: ['protein'], vitamina: ['vitamin'], vitaminas: ['vitamins'],
  suplemento: ['supplement'], suplementos: ['supplements'], creatina: ['creatine'], magnesio: ['magnesium'],
  gafas: ['sunglasses', 'glasses'], lentes: ['sunglasses', 'glasses'], camiseta: ['shirt', 'tee'], camisetas: ['shirt', 'tee'],
  camisa: ['shirt'], vestido: ['dress'], vestidos: ['dress'], sombrero: ['hat'], gorra: ['cap', 'hat'], pijama: ['pajama'],
  leggins: ['leggings'], licra: ['leggings'], brasier: ['bra'], sosten: ['bra'], ropa: ['clothing'], interior: ['underwear'],
  champu: ['shampoo'], shampoo: ['shampoo'], acondicionador: ['conditioner'], crema: ['cream'], cremas: ['cream'],
  serum: ['serum'], suero: ['serum'], bloqueador: ['sunscreen'], protector: ['sunscreen'], jabon: ['soap'],
  desodorante: ['deodorant'], perfume: ['perfume', 'fragrance'], unas: ['nail'], esmalte: ['nail polish'],
  cafe: ['coffee'], te: ['tea'], miel: ['honey'], chocolate: ['chocolate'], panela: ['panela', 'cane sugar'],
  arepa: ['arepa'], bocadillo: ['guava paste'], salsa: ['sauce'], picante: ['hot'], aceite: ['oil'], coco: ['coconut'],
  galletas: ['cookies'], dulces: ['candy'], frutos: ['nuts'], nueces: ['nuts'], harina: ['flour'],
  bolso: ['bag', 'handbag'], bolsos: ['bag', 'handbag'], cartera: ['wallet', 'purse'], billetera: ['wallet'], mochila: ['backpack'],
  maleta: ['luggage', 'suitcase'], aretes: ['earrings'], collar: ['necklace', 'collar'], correa: ['leash'], pulsera: ['bracelet'], anillo: ['ring'],
  perro: ['dog'], perros: ['dog'], gato: ['cat'], gatos: ['cat'], mascota: ['pet'], mascotas: ['pet'],
  bebe: ['baby'], bebes: ['baby'], juguete: ['toy'], juguetes: ['toy'], vela: ['candle'], velas: ['candle'],
  cocina: ['kitchen'], olla: ['pot'], sarten: ['pan'], cuchillo: ['knife'], vaso: ['tumbler', 'cup'], termo: ['tumbler', 'bottle'],
  planta: ['plant'], plantas: ['plant'], semillas: ['seeds'], herramienta: ['tool'], herramientas: ['tool'],
  mujer: ['women'], mujeres: ['women'], hombre: ['men'], hombres: ['men'], nino: ['kids'], ninos: ['kids'], cuero: ['leather'],
};

const RELLENO = new Set(['para', 'con', 'sin', 'del', 'las', 'los', 'una', 'uno', 'unos', 'unas', 'que', 'por', 'mas', 'muy', 'the', 'and', 'for', 'with']);

/** `completos`: sólo los que coinciden con todas las palabras de la consulta. */
export function buscarEnBase(consulta: string, max = 10, completos = false): ProductoAmazon[] {
  const base = cargarBase();
  if (!base) return [];
  const escapar = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Un grupo por palabra de la consulta: la palabra cuenta una vez si
  // coincide cualquiera de sus traducciones ("collar" → necklace, collar,
  // jewelry) o su raíz en español ("colombiano" encuentra "colombian").
  const grupos = Array.from(new Set(normalizar(consulta).split(' ').filter((w) => (w.length > 2 || EN_AMAZON[w]) && !RELLENO.has(w))))
    .map((w) => {
      const ingles = Array.from(new Set([...aIngles(w).terminos, ...(EN_AMAZON[w] ?? [])].flatMap((t) => normalizar(t).split(' '))))
        .filter((x) => x.length > 2 && x !== w);
      return [
        // En inglés, palabra entera con o sin plural: "coffee" no encuentra "coffeemaker", "bag" sí encuentra "bags".
        ...ingles.map((x) => new RegExp(`\\b${escapar(x)}s?\\b`)),
        new RegExp(`\\b${escapar(w.length > 6 ? w.slice(0, -2) : w)}\\w*`),
      ];
    });
  if (!grupos.length) return [];
  const conPuntaje = base.productos
    .map((p, i) => ({ p, puntos: grupos.reduce((n, g) => n + (g.some((rx) => rx.test(base.texto[i])) ? 1 : 0), 0) }))
    .filter((x) => x.puntos > 0 && (!completos || x.puntos === grupos.length));
  return conPuntaje
    // Los que coinciden con más palabras; entre ellos, el que más vende.
    // Si los mejores son pocos, se completa con los que siguen.
    .sort((a, b) => b.puntos - a.puntos || (a.p.rank ?? Infinity) - (b.p.rank ?? Infinity))
    .slice(0, max)
    .map((x) => x.p);
}
