import { afterEach, describe, expect, it } from 'vitest';
import { buscarComercio, usarComercio } from './base';
import { buscarImportaciones, cargarImportaciones, origenDe, pideImportaciones, usarImportaciones, type DatosImpo } from './importaciones';

const datos: DatosImpo = {
  pais: 'Colombia',
  iso: 'CO',
  desde: '2025-10-01',
  hasta: '2026-09-30',
  metrica: 'FOB',
  productos: [
    {
      id: 'calzado',
      nombre: 'Calzado',
      prefijos: ['64'],
      sinonimos: ['calzado', 'zapatos', 'tenis', 'shoes'],
      origenes: [
        ['China', 276_860_871],
        ['Vietnam', 155_196_607],
        ['Brasil', 43_728_118],
      ],
      porOrigen: [
        { origen: 'China', importadores: [['CROYDON COL S A', 36_026_413], ['SKECHERS COLOMBIA S A S', 30_982_134]], proveedores: [['SKECHERS LATIN AMERICA LLC', 31_127_679]] },
        { origen: 'Vietnam', importadores: [['ADIDAS COLOMBIA LTDA', 41_070_269]], proveedores: [] },
      ],
    },
  ],
};

afterEach(() => {
  usarImportaciones(undefined);
  usarComercio(undefined as unknown as null);
});

describe('qué pregunta el cliente', () => {
  it('reconoce el origen, en español o en inglés', () => {
    expect(origenDe('calzado de China')).toBe('China');
    expect(origenDe('maquinaria alemana')).toBeNull();
    expect(origenDe('maquinaria de Alemania')).toBe('Alemania');
    expect(origenDe('shoes from germany')).toBe('Alemania');
  });

  it('sabe cuándo es una importación', () => {
    expect(pideImportaciones('importadores de calzado')).toBe(true);
    expect(pideImportaciones('quién trae juguetes')).toBe(true);
    // Un origen que no es de la base de exportaciones también lo dice.
    expect(pideImportaciones('calzado china')).toBe(true);
    // Ecuador también exporta: "camarón ecuador" sigue siendo exportaciones.
    expect(pideImportaciones('camarón ecuador')).toBe(false);
    expect(pideImportaciones('café colombia')).toBe(false);
  });
});

describe('buscar importaciones', () => {
  it('producto y origen: quién lo trae y quién se lo vende', () => {
    usarImportaciones(datos);
    const r = buscarImportaciones('principales importadores colombianos de calzado de China')!;
    expect(r.summary).toContain('Quién importa calzado de China a Colombia');
    expect(r.rows[0]).toEqual({ label: 'Desde China', value: 'US$ 277 M', tipo: 'resumen' });
    expect(r.rows.find((x) => x.tipo === 'importador')).toEqual({ label: 'Croydon Col S A', value: 'Lo trae de China · US$ 36,0 M', tipo: 'importador' });
    expect(r.rows.find((x) => x.tipo === 'proveedor')?.label).toBe('Skechers Latin America LLC');
  });

  it('sólo el producto: de dónde viene y quién lo trae del primer origen', () => {
    usarImportaciones(datos);
    const r = buscarImportaciones('importadores de zapatos')!;
    expect(r.rows.filter((x) => x.tipo === 'resumen').map((x) => x.label)).toEqual(['China', 'Vietnam', 'Brasil']);
    expect(r.rows.some((x) => x.tipo === 'importador' && x.value.startsWith('Lo trae de China'))).toBe(true);
  });

  it('un origen sin detalle de empresas lo dice, con el valor', () => {
    usarImportaciones(datos);
    const r = buscarImportaciones('calzado de Brasil')!;
    expect(r.summary).toContain('US$ 43,7 M');
    expect(r.summary).toContain('el detalle de empresas lo tenemos para China, Vietnam');
  });

  it('un origen que no está entre los principales también lo dice', () => {
    usarImportaciones(datos);
    expect(buscarImportaciones('calzado de Alemania')!.summary).toContain('Alemania no está entre los orígenes principales');
  });

  it('pregunta de importaciones sin producto conocido: dice qué hay', () => {
    usarImportaciones(datos);
    expect(buscarImportaciones('importaciones de vino')!.summary).toContain('Por ahora hay importaciones de Colombia de: calzado');
  });

  it('el buscador de comercio exterior manda ahí las importaciones y deja las exportaciones como estaban', () => {
    usarImportaciones(datos);
    usarComercio([]);
    expect(buscarComercio('calzado de China').summary).toContain('Quién importa calzado de China');
  });

  it('la base guardada trae los 8 productos, sin entidades públicas ni bancos', () => {
    const d = cargarImportaciones()!;
    expect(d.productos.map((p) => p.id)).toEqual(['calzado', 'ropa', 'juguetes', 'electronica', 'cosmeticos', 'maquinaria', 'autopartes', 'muebles']);
    for (const p of d.productos) {
      expect(p.porOrigen.length).toBeGreaterThanOrEqual(3);
      for (const o of p.porOrigen) for (const [n] of [...o.importadores, ...o.proveedores]) expect(n).not.toMatch(/^(BANCO|FUERZA AEREA|EMBAJADA|FONDO ROTATORIO)/);
    }
  });

  it('nunca nombra al proveedor de los datos', () => {
    for (const q of ['calzado de China', 'juguetes', 'importaciones de vino']) {
      const r = buscarComercio(q);
      expect([r.summary, ...r.rows.map((x) => `${x.label} ${x.value}`)].join(' ')).not.toMatch(/sicex|keepa|kalodata|jungle/i);
    }
  });
});
