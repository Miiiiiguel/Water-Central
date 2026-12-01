import { afterEach, describe, expect, it } from 'vitest';
import { buscarComercio, cargarComercio, codigoLegible, leerConsulta, nombreEmpresa, usarComercio, usd, type DatosPais } from './base';

const colombia: DatosPais = {
  pais: 'Colombia',
  iso: 'CO',
  destino: 'US',
  desde: '2025-10-01',
  hasta: '2026-09-30',
  totalFob: 15_500_000_000,
  declaraciones: 290_000,
  meses: [['2025-10', 1_200_000_000]],
  partidas: [
    ['2709000000', 'Aceites crudos de petróleo', 3_700_000_000, 135, 'Aceites crudos de petróleo o de mineral bituminoso'],
    ['0901119000', 'Café sin tostar, sin descafeinar', 2_218_000_000, 7871, 'Café, incluso tostado o descafeinado'],
    ['0804400010', 'Aguacate Hass', 29_000_000, 757, 'Dátiles, higos, piñas, aguacates, guayabas, mangos'],
    ['1704901000', 'Bombones, caramelos y confites sin cacao', 34_000_000, 2133, 'Artículos de confitería sin cacao'],
  ],
  exportadores: [
    ['ECOPETROL S A', 3_374_000_000, 171],
    ['FED NAL DE CAFETEROS DE COLOMBIA', 403_000_000, 1100],
  ],
  compradores: [['SUNTORY FLOWERS', 457_000_000, 2383]],
  compradoresSinIdentificarPct: 32.4,
  productos: [
    {
      id: 'cafe',
      nombre: 'Café',
      prefijos: ['0901', '2101'],
      exportadores: [['FED NAL DE CAFETEROS DE COLOMBIA', 330_000_000], ['CARCAFE LTDA', 235_000_000]],
      compradores: [['STARBUCKS COFFEE CO', 133_000_000]],
    },
    { id: 'ropa', nombre: 'Ropa y confecciones', prefijos: ['61', '62'], exportadores: [['CRYSTAL S A S', 25_000_000]], compradores: [] },
  ],
};

const peru: DatosPais = {
  ...colombia,
  pais: 'Perú',
  iso: 'PE',
  totalFob: 11_500_000_000,
  partidas: [
    ['0901119000', 'Café sin tostar sin descafeinar', 603_000_000, 3475, 'Café, incluso tostado o descafeinado'],
    ['0804300000', 'Piñas frescas o secas', 50_000_000, 800, 'Dátiles, higos, piñas, aguacates, guayabas, mangos'],
  ],
  exportadores: [['CAMPOSOL S.A.', 218_000_000, 3653]],
  productos: [{ id: 'frutas', nombre: 'Frutas (piña, mango y otras)', prefijos: ['0804'], exportadores: [['FRUTAS DEL NORTE SAC', 40_000_000]], compradores: [] }],
  compradores: [],
  sinCompradores: true,
  compradoresSinIdentificarPct: undefined,
};

afterEach(() => usarComercio(undefined as unknown as null));

describe('la base de comercio exterior', () => {
  it('trae los 11 países guardados con la app', () => {
    const paises = cargarComercio();
    expect(paises?.map((p) => p.iso).sort()).toEqual(['AR', 'CL', 'CO', 'CR', 'EC', 'MX', 'PA', 'PE', 'PY', 'UY', 'VE']);
    for (const p of paises!) {
      expect(p.destino).toBe('US');
      expect(p.partidas.length).toBeGreaterThan(10);
      expect(p.exportadores.length).toBeGreaterThan(5);
      // Lo que no es una empresa no se lista como exportador ni comprador.
      for (const [n] of [...p.exportadores, ...p.compradores]) expect(n).not.toMatch(/^(DESCONOCIDO|A LA ORDEN|BANCO CENTRAL)/);
      // Y cada país trae sus productos clave con exportadores propios.
      expect(p.productos?.length).toBeGreaterThan(1);
      for (const g of p.productos!) {
        expect(g.exportadores.length).toBeGreaterThan(2);
        for (const [n] of [...g.exportadores, ...g.compradores]) expect(n).not.toMatch(/^(DESCONOCIDO|A LA ORDEN|OTROS |Y CLIENTES|APM TERMINALS)/);
      }
    }
  });
});

describe('leer la consulta', () => {
  it('separa el país del producto, con o sin tilde y en gentilicio', () => {
    expect(leerConsulta('café de Colombia')).toEqual({ paises: ['CO'], palabras: ['cafe'], texto: 'café' });
    expect(leerConsulta('camarón ecuatoriano')).toEqual({ paises: ['EC'], palabras: ['camaron'], texto: 'camarón' });
    expect(leerConsulta('flores Costa Rica')).toEqual({ paises: ['CR'], palabras: ['flores'], texto: 'flores' });
    expect(leerConsulta('exportadores de aguacate a EE. UU.').palabras).toEqual(['aguacate']);
  });
});

describe('buscar', () => {
  it('un producto: país por país, el que más vende primero', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('café');
    expect(r.summary).toContain('Colombia y Perú');
    const productos = r.rows.filter((x) => !x.tipo);
    expect(productos[0].value).toMatch(/^Colombia · US\$ 2\.218 M/);
    expect(productos[1].value).toMatch(/^Perú/);
    expect(r.rows.filter((x) => x.tipo === 'resumen').map((x) => x.label)).toEqual(['Exportado a EE. UU.', 'Países', 'Lidera']);
  });

  it('la línea pesa más que la partida: "aguacate" no trae las piñas de la misma partida', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('aguacate');
    expect(r.rows.filter((x) => !x.tipo && / · HS /.test(x.value)).map((x) => x.label)).toEqual(['Aguacate Hass']);
  });

  it('"sin cacao" no es cacao', () => {
    usarComercio([colombia, peru]);
    expect(buscarComercio('cacao').rows).toEqual([]);
  });

  it('producto y país: las líneas, y quién exporta y quién compra ESE producto', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('café colombia');
    expect(r.rows.filter((x) => !x.tipo && x.value.startsWith('Colombia ·'))).toHaveLength(1);
    expect(r.rows.find((x) => x.label === 'Fed Nal de Cafeteros de Colombia')?.value).toBe('Colombia · US$ 330 M');
    expect(r.rows.find((x) => x.label === 'Starbucks Coffee CO')).toEqual({ label: 'Starbucks Coffee CO', value: 'Le compra a Colombia · US$ 133 M', tipo: 'comprador' });
    // Los exportadores generales del país (petróleo) no se cuelan en una búsqueda de café.
    expect(r.rows.some((x) => x.label === 'Ecopetrol S A')).toBe(false);
  });

  it('sin grupo para ese producto, los exportadores del país en general, avisando', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('aguacate colombia');
    expect(r.rows.find((x) => x.label === 'Ecopetrol S A')?.value).toContain('todos sus productos');
  });

  it('si el grupo es más amplio que lo buscado, lo nombra junto a la empresa', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('piña perú');
    expect(r.rows.find((x) => x.tipo === 'exportador')).toEqual({ label: 'Frutas del Norte SAC', value: 'Perú: frutas (piña, mango y otras) · US$ 40,0 M', tipo: 'exportador' });
  });

  it('un grupo sin línea grande propia también se encuentra ("ropa")', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('ropa');
    expect(r.rows[0]).toEqual({ label: 'Crystal S A S', value: 'Colombia · US$ 25,0 M', tipo: 'exportador' });
  });

  it('varios países: los exportadores de ese producto en cada uno', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('café');
    expect(r.rows.some((x) => x.tipo === 'exportador' && x.label === 'Fed Nal de Cafeteros de Colombia' && x.value === 'Colombia · US$ 330 M')).toBe(true);
  });

  it('sólo el país: su resumen, exportadores y compradores', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('Colombia');
    expect(r.rows[0]).toEqual({ label: 'Exportó a EE. UU.', value: 'US$ 15.500 M', tipo: 'resumen' });
    expect(r.rows.some((x) => x.tipo === 'exportador' && x.value.startsWith('Colombia ·'))).toBe(true);
    expect(r.summary).toContain('32%');
  });

  it('dice cuando la aduana no publica compradores', () => {
    usarComercio([colombia, peru]);
    expect(buscarComercio('Perú').summary).toContain('no publica quién compra');
  });

  it('el país también puede venir aparte', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('café', 'PE');
    const lineas = r.rows.filter((x) => / · HS /.test(x.value));
    expect(lineas.length).toBeGreaterThan(0);
    expect(lineas.every((x) => x.value.startsWith('Perú'))).toBe(true);
  });

  it('entiende sinónimos y el nombre en inglés ("palta", "coffee")', () => {
    usarComercio([colombia, peru]);
    expect(buscarComercio('palta').rows.find((x) => / · HS /.test(x.value))?.label).toBe('Aguacate Hass');
    const r = buscarComercio('coffee');
    expect(r.rows.filter((x) => / · HS 0901/.test(x.value))).toHaveLength(2);
    // Y se le repite lo que escribió, no la traducción.
    expect(r.summary).toContain('"coffee"');
  });

  it('por código HS', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('0901');
    expect(r.rows.filter((x) => / · HS 0901/.test(x.value))).toHaveLength(2);
  });

  it('sin coincidencias lo dice, sin inventar', () => {
    usarComercio([colombia, peru]);
    const r = buscarComercio('satélites');
    expect(r.rows).toEqual([]);
    expect(r.summary).toContain('no aparece');
  });

  it('nunca nombra al proveedor de los datos', () => {
    usarComercio(cargarComercio());
    for (const q of ['café', 'Colombia', 'camarón ecuador', 'México', 'nada que ver']) {
      const r = buscarComercio(q);
      const texto = [r.summary, ...r.rows.map((x) => `${x.label} ${x.value}`)].join(' ');
      expect(texto).not.toMatch(/sicex|kalodata|keepa|jungle/i);
    }
  });
});

describe('formatos', () => {
  it('dinero, códigos y nombres de empresa', () => {
    expect(usd(2_218_413_762)).toBe('US$ 2.218 M');
    expect(usd(72_900_000)).toBe('US$ 72,9 M');
    expect(usd(840_000)).toBe('US$ 840 mil');
    expect(codigoLegible('0901119000')).toBe('0901.11.90.00');
    expect(nombreEmpresa('FED NAL DE CAFETEROS DE COLOMBIA')).toBe('Fed Nal de Cafeteros de Colombia');
    expect(nombreEmpresa('CAMPOSOL S.A.')).toBe('Camposol S.A.');
    expect(nombreEmpresa('MACHU PICCHU COFFEE TRADING S.A.C.')).toBe('Machu Picchu Coffee Trading S.A.C.');
    expect(nombreEmpresa('COMPAÑIA COLOMBIANA AGROINDUSTRIAL SAS')).toBe('Compañia Colombiana Agroindustrial SAS');
  });
});
