import { afterEach, describe, expect, it } from 'vitest';
import { armar, buscarEnBase, masVendidosEnBase, usarBase, type ProductoAmazon } from './base';
import { fechaDe, normalizar, resultado, runAmazonDatos } from './fuente';
import { claveDe, olvidarGuardadas } from './guardadas';

const prod = (x: Partial<ProductoAmazon>): ProductoAmazon => ({
  asin: 'B000', cat: 'cafe', titulo: '', marca: null, precio: null, precio90: null, rank: null, rank90: null, ventasMes: null,
  calificacion: null, resenas: null, vendedores: null, vendedoresFba: null, desde: null, comisionPct: null, feeFba: null, pesoG: null,
  imagen: null, actualizado: '2026-11-29', ...x,
});

const META = {
  mercado: 'Amazon EE. UU.',
  productos: 3,
  actualizado: '2026-11-29',
  nota: '',
  categorias: [
    { id: 'cafe', nombre: 'Café', nombreEn: 'Coffee', productos: 2 },
    { id: 'bolsos', nombre: 'Bolsos y billeteras', nombreEn: 'Handbags & wallets', productos: 1 },
  ],
};

const BASE = [
  prod({ asin: 'B1', titulo: 'Colombian Whole Bean Coffee, Medium Roast, 2 lb', marca: 'Juan Valdez', precio: 24.99, rank: 120, ventasMes: 3000, calificacion: 4.6, resenas: 8100, vendedores: 3 }),
  prod({ asin: 'B2', titulo: 'Coffee Pods Variety Pack', marca: 'Nespresso', precio: 35.7, rank: 3, ventasMes: 100000, calificacion: 4.8, resenas: 16562 }),
  prod({ asin: 'B3', cat: 'bolsos', titulo: 'Leather Crossbody Bag for Women', marca: 'Fossil', precio: 89, rank: 900 }),
];

const sinRed = (async () => {
  throw new Error('no debería llamar a la red');
}) as unknown as typeof fetch;

afterEach(() => {
  usarBase(null);
  olvidarGuardadas();
});

describe('la base de Amazon', () => {
  it('busca en español: "café" encuentra los de coffee, el que más vende primero', () => {
    usarBase(armar(BASE, META));
    const r = buscarEnBase('café');
    expect(r.map((p) => p.asin)).toEqual(['B2', 'B1']);
  });

  it('"café colombiano" prefiere el que coincide con más palabras', () => {
    usarBase(armar(BASE, META));
    expect(buscarEnBase('café colombiano')[0].asin).toBe('B1');
  });

  it('por categoría propia y sin coincidencias', () => {
    usarBase(armar(BASE, META));
    expect(buscarEnBase('bolsos').map((p) => p.asin)).toEqual(['B3']);
    expect(buscarEnBase('tractores')).toEqual([]);
  });

  it('palabras de catálogo, no de aduana: "bolso de cuero" encuentra "leather bag"; "completos" exige todas', () => {
    usarBase(armar(BASE, META));
    expect(buscarEnBase('bolso de cuero', 10, true).map((p) => p.asin)).toEqual(['B3']);
    expect(buscarEnBase('café de cuero', 10, true)).toEqual([]);
    expect(buscarEnBase('café de cuero').length).toBe(3);
  });

  it('sin producto: lo más comprado de la base', () => {
    usarBase(armar(BASE, META));
    expect(masVendidosEnBase(2).map((p) => p.asin)).toEqual(['B2', 'B1']);
  });
});

describe('lo que lee el cliente', () => {
  it('cada producto con precio, compras al mes, estrellas y puesto; sin nombrar a la fuente de datos', () => {
    const r = resultado('café', BASE.slice(0, 2), false, '2026-11-29');
    expect(r.summary).toContain('Amazon EE. UU.');
    expect(r.rows[0].value).toContain('US$24,99');
    expect(r.rows[0].value).toContain('3.000+ compras al mes');
    expect(r.rows[0].value).toContain('★ 4,6 (8.100 reseñas)');
    const visible = [r.summary, ...r.rows.map((x) => `${x.label} ${x.value}`)].join(' ');
    expect(visible).not.toMatch(/keepa|jungle|kalodata|sicex/i);
  });

  it('con suficientes productos guardados no gasta la API', async () => {
    usarBase(armar([...BASE, ...[4, 5, 6].map((n) => prod({ asin: `C${n}`, titulo: `Ground Coffee ${n}`, rank: 500 + n }))], META));
    const r = await runAmazonDatos('café', 'US', sinRed, { KEEPA_API_KEY: 'x' } as NodeJS.ProcessEnv, null);
    expect(r.rows.length).toBeGreaterThanOrEqual(5);
  });

  it('con poco guardado y tokens, busca en vivo y une sin repetir', async () => {
    usarBase(armar(BASE, META));
    const llamadas: string[] = [];
    const red = (async (url: string) => {
      llamadas.push(url.split('?')[0]);
      const cuerpo = url.includes('/token')
        ? { tokensLeft: 50, refillRate: 1 }
        : { products: [{ asin: 'B9', title: 'Organic Coffee Beans', brand: 'Lifeboost', monthlySold: 2000, stats: { current: [-1, 2999, -1, 50], buyBoxPrice: 2999 } }, { asin: 'B2', title: 'dup' }] };
      return new Response(JSON.stringify(cuerpo), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await runAmazonDatos('café', 'US', red, { KEEPA_API_KEY: 'x' } as NodeJS.ProcessEnv, null);
    expect(llamadas).toEqual(['https://api.keepa.com/token', 'https://api.keepa.com/search']);
    const titulos = r.rows.map((x) => x.label);
    expect(titulos).toContain('Organic Coffee Beans');
    expect(titulos.filter((t) => t === 'dup')).toHaveLength(0);
  });

  it('sin tokens, responde con lo guardado', async () => {
    usarBase(armar(BASE, META));
    const red = (async () => new Response(JSON.stringify({ tokensLeft: 2, refillRate: 1 }), { status: 200 })) as unknown as typeof fetch;
    const r = await runAmazonDatos('café', 'US', red, { KEEPA_API_KEY: 'x' } as NodeJS.ProcessEnv, null);
    expect(r.rows[0].label).toContain('Coffee Pods');
  });

  it('otros mercados todavía no', async () => {
    const r = await runAmazonDatos('café', 'MX', sinRed, {} as NodeJS.ProcessEnv, null);
    expect(r.rows).toEqual([]);
    expect(r.summary).toContain('EE. UU.');
  });

  it('un error de la API no deja ver la llave', async () => {
    usarBase(armar([], META));
    const red = (async () => new Response('{}', { status: 402 })) as unknown as typeof fetch;
    await expect(runAmazonDatos('café', 'US', red, { KEEPA_API_KEY: 'secreta123' } as NodeJS.ProcessEnv, null)).rejects.toThrow(/402/);
    await expect(runAmazonDatos('café', 'US', red, { KEEPA_API_KEY: 'secreta123' } as NodeJS.ProcessEnv, null)).rejects.not.toThrow(/secreta123/);
  });
});

describe('los datos de la API', () => {
  it('precio en centavos, estrellas por 10 y fechas en minutos desde 2011', () => {
    const p = normalizar({
      asin: 'B0768N9N6K', title: 'Nespresso Vertuo', brand: 'Nespresso', monthlySold: 40000, listedSince: 3563040,
      stats: { current: [4200, 4200, -1, 3, ...Array(12).fill(-1), 48, 16562], avg90: [4100, 4150, -1, 4], buyBoxPrice: -2, totalOfferCount: 2 },
      images: [{ m: '41R.jpg' }], fbaFees: { pickAndPackFee: 672 }, referralFeePercentage: 15.01, packageWeight: 549,
    });
    expect(p).toMatchObject({ precio: 42, precio90: 41.5, rank: 3, calificacion: 4.8, resenas: 16562, ventasMes: 40000, vendedores: 2, feeFba: 6.72, pesoG: 549, imagen: 'https://m.media-amazon.com/images/I/41R.jpg' });
    expect(fechaDe(3563040)).toBe('2017-10-10');
  });
});

describe('las búsquedas en vivo se guardan y se reutilizan', () => {
  const vivo = { products: [{ asin: 'H1', title: 'Double Hammock with Stand', brand: 'Suncreat', monthlySold: 1000, stats: { current: [-1, 12789, -1, 3090] } }] };
  const contar = () => {
    const llamadas: string[] = [];
    const red = (async (url: string) => {
      llamadas.push(url.split('?')[0].replace('https://api.keepa.com/', ''));
      return new Response(JSON.stringify(url.includes('/token') ? { tokensLeft: 50, refillRate: 1 } : vivo), { status: 200 });
    }) as unknown as typeof fetch;
    return { llamadas, red };
  };

  it('la segunda vez no gasta tokens, aunque cambie el orden o las tildes', async () => {
    usarBase(armar([], META));
    const { llamadas, red } = contar();
    const env = { KEEPA_API_KEY: 'x' } as NodeJS.ProcessEnv;
    const a = await runAmazonDatos('hamaca doble', 'US', red, env, null);
    const b = await runAmazonDatos('doble hamaca', 'US', red, env, null);
    expect(llamadas).toEqual(['token', 'search']);
    expect(b.rows[0].label).toBe(a.rows[0].label);
    expect(claveDe('Hamaca  DOBLE')).toBe(claveDe('doble hamaca'));
  });

  it('se guarda en la base de datos y se lee de ahí en otro arranque', async () => {
    usarBase(armar([], META));
    const tablas: Record<string, Map<string, Record<string, unknown>>> = { amazon_busquedas: new Map(), amazon_productos: new Map() };
    const llave = (t: string) => (t === 'amazon_busquedas' ? 'clave' : 'asin');
    const db = {
      from: (t: string) => ({
        upsert: async (filas: Record<string, unknown> | Record<string, unknown>[]) => {
          for (const f of Array.isArray(filas) ? filas : [filas]) tablas[t].set(String(f[llave(t)]), f);
          return { error: null };
        },
        select: () => ({
          eq: (_c: string, v: string) => ({ maybeSingle: async () => ({ data: tablas[t].get(v) ?? null, error: null }) }),
          in: async (_c: string, vs: string[]) => ({ data: vs.map((v) => tablas[t].get(v)).filter(Boolean), error: null }),
        }),
      }),
    } as unknown as Parameters<typeof runAmazonDatos>[4];
    const env = { KEEPA_API_KEY: 'x' } as NodeJS.ProcessEnv;
    const primero = contar();
    await runAmazonDatos('hamaca', 'US', primero.red, env, db);
    expect(tablas.amazon_productos.has('H1')).toBe(true);
    olvidarGuardadas(); // otro arranque: la memoria vacía, la base de datos no
    const segundo = contar();
    const r = await runAmazonDatos('hamaca', 'US', segundo.red, env, db);
    expect(segundo.llamadas).toEqual([]);
    expect(r.rows[0].label).toBe('Double Hammock with Stand');
  });
});

describe('el rango de precios', async () => {
  const { rangoUsd } = await import('./fuente');
  it('se lee "USD 9 a 49", sin centavos ni coma', () => {
    expect(rangoUsd(9.49, 48.99)).toBe('USD 9 a 49');
    expect(rangoUsd(12, 12.4)).toBe('USD 12 a 13');
    expect(rangoUsd(20, 20)).toBe('USD 20');
    expect(rangoUsd(5.5, 1299)).toBe('USD 5 a 1.299');
  });
});
