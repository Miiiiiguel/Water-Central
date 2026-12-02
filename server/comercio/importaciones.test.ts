import { afterEach, describe, expect, it } from 'vitest';
import { buscarComercio, usarComercio } from './base';
import { buscarImportaciones, cargarImportaciones, cargarTodas, importadorDe, origenDe, pideImportaciones, usarImportaciones, type DatosImpo } from './importaciones';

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

const mexico: DatosImpo = {
  pais: 'México',
  iso: 'MX',
  desde: '2025-09-01',
  hasta: '2026-08-31',
  metrica: 'FOB',
  productos: [
    {
      id: 'juguetes',
      nombre: 'Juguetes, juegos y videojuegos',
      prefijos: ['9503'],
      sinonimos: ['juguetes', 'toys'],
      origenes: [
        ['China', 900_000_000],
        ['Vietnam', 200_000_000],
      ],
      porOrigen: [],
      importadores: [['MATTEL DE MEXICO SA DE CV', 150_000_000]],
      proveedores: [['MATTEL EUROPA BV', 90_000_000]],
    },
  ],
};

const chile: DatosImpo = {
  ...mexico,
  pais: 'Chile',
  iso: 'CL',
  productos: [{ ...mexico.productos[0], importadores: [['MATTEL CHILE S A', 30_000_000]], proveedores: [] }],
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

  it('sabe qué país importa: "en México", el gentilicio, o el único país nombrado', () => {
    expect(importadorDe('juguetes en México')?.iso).toBe('MX');
    expect(importadorDe('importadores peruanos de ropa')?.iso).toBe('PE');
    expect(importadorDe('quién trae calzado a Costa Rica')?.iso).toBe('CR');
    expect(importadorDe('importadores de calzado Ecuador')?.iso).toBe('EC');
    // "de Colombia" es el origen; el que importa es el de "en".
    expect(importadorDe('ropa de Colombia en Ecuador')?.iso).toBe('EC');
    expect(origenDe('ropa de Colombia en Ecuador', 'Ecuador')).toBe('Colombia');
    expect(importadorDe('calzado de China')).toBeNull();
    // Un país sin datos sólo cuenta si se dice "en".
    expect(importadorDe('calzado de Brasil')).toBeNull();
    expect(importadorDe('importadores de calzado en Brasil')?.iso).toBe('BR');
  });

  it('"juguetes en México" es una importación; "café colombiano" no', () => {
    usarImportaciones([datos, mexico]);
    expect(pideImportaciones('juguetes en México')).toBe(true);
    expect(pideImportaciones('café colombiano')).toBe(false);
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

  it('otro país: de dónde viene y quién lo importa en total', () => {
    usarImportaciones([datos, mexico]);
    const r = buscarImportaciones('importadores de juguetes en México')!;
    expect(r.summary).toContain('De dónde importa México juguetes');
    expect(r.rows.filter((x) => x.tipo === 'resumen').map((x) => x.label)).toEqual(['China', 'Vietnam']);
    expect(r.rows.find((x) => x.tipo === 'importador')).toEqual({ label: 'Mattel de Mexico SA de CV', value: 'Todos los orígenes · US$ 150 M', tipo: 'importador' });
    expect(r.rows.find((x) => x.tipo === 'proveedor')?.value).toBe('Le vende a México · US$ 90,0 M');
  });

  it('otro país con origen: el valor de ese origen y los importadores en total, avisando', () => {
    usarImportaciones([datos, mexico]);
    const r = buscarImportaciones('juguetes de China en México')!;
    expect(r.rows[0]).toEqual({ label: 'Desde China', value: 'US$ 900 M', tipo: 'resumen' });
    expect(r.summary).toContain('no separa a los importadores por origen');
    expect(r.rows.some((x) => x.tipo === 'importador')).toBe(true);
  });

  it('otro país con detalle por origen: quién lo trae de ahí', () => {
    const conDetalle: DatosImpo = {
      ...mexico,
      productos: [{ ...mexico.productos[0], porOrigen: [{ origen: 'Vietnam', importadores: [['LEGO MEXICO SA DE CV', 50_000_000]], proveedores: [['LEGO SYSTEMS A S', 40_000_000]] }] }],
    };
    usarImportaciones([datos, conDetalle]);
    const r = buscarImportaciones('juguetes de Vietnam a México')!;
    expect(r.summary).toContain('Quién importa juguetes, juegos y videojuegos de Vietnam a México');
    expect(r.rows.find((x) => x.tipo === 'importador')).toEqual({ label: 'Lego Mexico SA de CV', value: 'Lo trae de Vietnam · US$ 50,0 M', tipo: 'importador' });
    expect(r.rows.find((x) => x.tipo === 'proveedor')?.value).toBe('Le vende a México · US$ 40,0 M');
    // Sin origen: los que más traen en total, y cómo pedir el detalle.
    const general = buscarImportaciones('juguetes en México')!;
    expect(general.rows.find((x) => x.tipo === 'importador')?.value).toBe('Todos los orígenes · US$ 150 M');
    expect(general.summary).toContain('"juguetes de Vietnam a México"');
    // Un origen sin detalle: el valor, los de siempre, y para cuáles hay detalle.
    expect(buscarImportaciones('juguetes de China en México')!.summary).toContain('El detalle por origen lo tenemos para Vietnam');
  });

  it('dice cuando la aduana no publica proveedores', () => {
    usarImportaciones([datos, chile]);
    expect(buscarImportaciones('importadores chilenos de juguetes')!.summary).toContain('no publica quién se lo vende');
  });

  it('un país sin importaciones lo dice, con los que sí hay', () => {
    usarImportaciones([datos, mexico]);
    const r = buscarImportaciones('importadores de calzado en Brasil')!;
    expect(r.summary).toBe('Por ahora no tenemos las importaciones de Brasil. Las hay de Colombia y México.');
  });

  it('el buscador de comercio exterior manda ahí las importaciones y deja las exportaciones como estaban', () => {
    usarImportaciones(datos);
    usarComercio([]);
    expect(buscarComercio('calzado de China').summary).toContain('Quién importa calzado de China');
  });

  it('la base guardada trae 11 países, Colombia primero, cada uno con sus 8 productos', () => {
    const todas = cargarTodas();
    expect(todas.map((d) => d.iso)).toEqual(['CO', 'AR', 'CL', 'CR', 'EC', 'MX', 'PA', 'PY', 'PE', 'UY', 'VE']);
    for (const d of todas.slice(1)) {
      expect(d.productos.length).toBeGreaterThanOrEqual(8);
      for (const p of d.productos) {
        expect(p.origenes.length).toBeGreaterThanOrEqual(3);
        expect(p.origenes.some(([o]) => o === d.pais)).toBe(false);
        expect(p.importadores!.length).toBeGreaterThanOrEqual(3);
        for (const [n] of [...p.importadores!, ...(p.proveedores ?? [])]) {
          expect(n).not.toMatch(/^(DESCONOCIDO|SE DESCONOCE|MINISTERIO|INSTITUTO|AUTORIDAD|PDVSA|PETROLEOS)|INTERMODAL|LOGISTIC|CARGO\b| - RUC/);
        }
      }
    }
  });

  it('la base de Colombia trae sus 21 productos, sin entidades públicas ni bancos', () => {
    const d = cargarImportaciones()!;
    expect(d.productos.map((p) => p.id)).toEqual([
      'calzado', 'ropa', 'juguetes', 'electronica', 'cosmeticos', 'maquinaria', 'autopartes', 'muebles',
      'alimentos', 'bebidas', 'plasticos', 'acero', 'medicamentos', 'textiles',
      'granos', 'carnes', 'vehiculos', 'quimicos', 'papel', 'medicos', 'electrico',
    ]);
    for (const p of d.productos) {
      expect(p.porOrigen.length).toBeGreaterThanOrEqual(3);
      for (const o of p.porOrigen) for (const [n] of [...o.importadores, ...o.proveedores]) expect(n).not.toMatch(/^(BANCO|FUERZA AEREA|EMBAJADA|FONDO ROTATORIO)/);
    }
  });

  it('nunca nombra al proveedor de los datos', () => {
    for (const q of ['calzado de China', 'juguetes', 'importaciones de vino', 'juguetes en México', 'importadores chilenos de ropa']) {
      const r = buscarComercio(q);
      expect([r.summary, ...r.rows.map((x) => `${x.label} ${x.value}`)].join(' ')).not.toMatch(/sicex|keepa|kalodata|jungle/i);
    }
  });
});
