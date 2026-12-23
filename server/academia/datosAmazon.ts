import { cargarBase, type ProductoAmazon } from '../amazon/base';
import type { Actividad, ProductoMini } from './actividades';

// Retos del módulo de Amazon armados con productos reales: los más
// vendidos de Amazon EE. UU. que Easycomex ya tiene en su base. Se arman
// una vez por proceso (la base cambia solo con cada versión publicada).
// Sin base, la lección sigue con sus retos fijos.

type Completo = ProductoAmazon & { precio: number; ventasMes: number; imagen: string };

const completo = (p: ProductoAmazon): p is Completo =>
  p.precio !== null && p.precio > 0 && p.ventasMes !== null && p.ventasMes > 0 && Boolean(p.imagen) && p.calificacion !== null && p.resenas !== null;

const mini = (p: Completo): ProductoMini => ({
  titulo: p.titulo.length > 90 ? `${p.titulo.slice(0, 87).trimEnd()}…` : p.titulo,
  marca: p.marca,
  imagen: p.imagen,
  precio: p.precio,
  calificacion: p.calificacion,
  resenas: p.resenas,
  ventasMes: p.ventasMes,
});

export const ventasTexto = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-CO')} mil+` : `${n}+`);
const miles = (n: number) => n.toLocaleString('es-CO');

function deCategoria(cat: string): Completo[] {
  const base = cargarBase();
  if (!base) return [];
  return base.productos.filter((p): p is Completo => p.cat === cat && completo(p)).sort((a, b) => b.ventasMes - a.ventasMes);
}

const nombreDe = (cat: string) => cargarBase()?.meta.categorias.find((c) => c.id === cat)?.nombre ?? cat;

/** Una ronda: el más vendido contra uno que vende mucho menos con un precio parecido. */
function ronda(cat: string, k: number) {
  const ps = deCategoria(cat);
  const a = ps[0];
  if (!a) return null;
  const candidatos = ps.filter((p) => p.ventasMes * 4 <= a.ventasMes && (p.resenas ?? 0) < (a.resenas ?? 0) && p.asin !== a.asin);
  // Mejor uno que también venda bien (no un producto olvidado), con un precio parecido.
  const cercanos = candidatos.filter((p) => p.ventasMes * 20 >= a.ventasMes);
  const b = (cercanos.length ? cercanos : candidatos).sort((x, y) => Math.abs(x.precio - a.precio) - Math.abs(y.precio - a.precio))[0];
  if (!b) return null;
  const explicacion = `El que más vende (${ventasTexto(a.ventasMes)} compras al mes) tiene ${miles(a.resenas ?? 0)} reseñas y ${a.calificacion} estrellas; el otro, ${miles(b.resenas ?? 0)} reseñas. En Amazon la prueba social pesa tanto como el precio.`;
  // Que el ganador no salga siempre del mismo lado.
  return k % 2 === 0 ? { a: mini(a), b: mini(b), explicacion } : { a: mini(b), b: mini(a), explicacion };
}

function duelo(): Actividad | null {
  const rondas = ['cafe', 'piel', 'mascotas', 'bebe', 'jardin']
    .map((c, k) => ronda(c, k))
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .slice(0, 3);
  if (rondas.length < 2) return null;
  return { tipo: 'duelo', consigna: 'Productos reales de la tienda de Amazon más grande (EE. UU.). ¿Cuál vende más al mes?', rondas };
}

function mercado(): Actividad | null {
  const categorias = ['cafe', 'suplementos', 'piel', 'mascotas', 'cocina', 'calzado', 'ropa-mujer', 'salsas', 'chocolate', 'decoracion']
    .map((id) => {
      const top = deCategoria(id).slice(0, 10);
      if (top.length < 8) return null;
      const total = top.reduce((s, p) => s + p.ventasMes, 0);
      const porMarca = new Map<string, number>();
      for (const p of top) porMarca.set(p.marca ?? 'Sin marca', (porMarca.get(p.marca ?? 'Sin marca') ?? 0) + p.ventasMes);
      const [lider, ventasLider] = Array.from(porMarca.entries()).sort((x, y) => y[1] - x[1])[0];
      return { id, nombre: nombreDe(id), top: top.slice(0, 5).map(mini), marcas: porMarca.size, liderPct: Math.round((ventasLider / total) * 100), lider };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  if (categorias.length < 3) return null;
  return {
    tipo: 'mercado',
    consigna: 'Elige una categoría y mira el top real de Amazon EE. UU., el mercado de referencia. ¿Hay espacio para una marca nueva?',
    categorias,
  };
}

/** Margen con un producto real: precio, comisión y tarifa FBA de verdad; tú pones el costo. */
function margenReal(): Actividad | null {
  for (const cat of ['piel', 'cocina', 'cafe', 'mascotas', 'bebe']) {
    const p = deCategoria(cat).find(
      (x) => x.precio >= 14 && x.precio <= 55 && x.comisionPct !== null && x.feeFba !== null && x.precio * (1 - x.comisionPct / 100 - 0.15 - 0.2) - x.feeFba >= 3
    );
    if (!p) continue;
    const pauta = Math.round(p.precio * 0.15 * 100) / 100;
    // Arranca con un costo que no da: la mitad del precio.
    const costo = Math.min(30, Math.round(p.precio * 0.5 * 2) / 2);
    return {
      tipo: 'margen',
      consigna: `Producto real de ${nombreDe(cat).toLowerCase()} con su precio, comisión y tarifa FBA de hoy. ¿A cuánto tendrías que producirlo para dejar al menos 20 %? Mueve el costo.`,
      precio: p.precio,
      costo,
      comisionPlataforma: Math.round((p.comisionPct ?? 15) * 10) / 10,
      comisionCreador: 0,
      envio: p.feeFba ?? 0,
      etiquetaEnvio: 'Tarifa de logística FBA',
      pauta,
      meta: 20,
      producto: mini(p),
    };
  }
  return null;
}

let cache: Map<string, Actividad[]> | null = null;

export function retosConDatos(leccionId: string): Actividad[] {
  if (!cache) {
    cache = new Map();
    const d = duelo();
    const m = mercado();
    const r = margenReal();
    if (d) cache.set('am-por-que', [d]);
    if (r) cache.set('am-numeros', [r]);
    if (m) cache.set('am-easycomex', [m]);
  }
  return cache.get(leccionId) ?? [];
}

/** Sólo para las pruebas. */
export function olvidarRetos() {
  cache = null;
}
