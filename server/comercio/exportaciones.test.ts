import { afterEach, describe, expect, it } from 'vitest';
import { buscarExportaciones, cargarExportaciones, destinoDe, exportadorDe, pideExportaciones, usarExportaciones, type DatosExpo } from './exportaciones';

const colombia: DatosExpo = {
  pais: 'Colombia', iso: 'CO', desde: '2025-10-01', hasta: '2026-09-30', metrica: 'FOB', montos: true, conCompradores: true,
  productos: [
    {
      id: 'cafe', nombre: 'Café', prefijos: ['0901'], sinonimos: ['cafe', 'coffee'],
      destinos: [['Estados Unidos', 2500e6], ['Alemania', 357e6], ['Japón', 313e6]],
      exportadores: [['FED NAL DE CAFETEROS', 400e6], ['CARCAFE LTDA', 235e6]],
      compradores: [['STARBUCKS', 424e6]],
      porDestino: [{ destino: 'Alemania', exportadores: [['FED NAL DE CAFETEROS', 54e6], ['CARCAFE LTDA', 30e6]], compradores: [['NEUMANN KAFFEE GRUPPE', 20e6]] }],
    },
  ],
};
const ecuador: DatosExpo = {
  pais: 'Ecuador', iso: 'EC', desde: '2025-11-01', hasta: '2026-10-31', metrica: 'FOB', montos: false, conCompradores: true,
  productos: [
    {
      id: 'camaron', nombre: 'Camarón y langostino', prefijos: ['0306'], sinonimos: ['camaron', 'camarones', 'shrimp'],
      destinos: [['China', 800], ['Estados Unidos', 200]],
      exportadores: [['INDUSTRIAL PESQUERA SANTA PRISCILA', 300], ['OMARSA', 100]],
      compradores: [],
      porDestino: [{ destino: 'China', exportadores: [['INDUSTRIAL PESQUERA SANTA PRISCILA', 400], ['OMARSA', 100]], compradores: [] }],
    },
  ],
};

afterEach(() => usarExportaciones(undefined));

describe('exportaciones al mundo', () => {
  it('reconoce el país que exporta y el destino', () => {
    usarExportaciones([colombia, ecuador]);
    expect(exportadorDe('café de Colombia a Alemania')?.iso).toBe('CO');
    expect(exportadorDe('camarón ecuatoriano')?.iso).toBe('EC');
    expect(destinoDe('café de Colombia a Alemania', 'Colombia')).toBe('Alemania');
    expect(destinoDe('café colombiano para EEUU', 'Colombia')).toBe('Estados Unidos');
  });

  it('decide cuándo es una pregunta de exportaciones', () => {
    usarExportaciones([colombia, ecuador]);
    expect(pideExportaciones('café de Colombia a Alemania')).toBe(true);
    expect(pideExportaciones('a dónde exporta Colombia café')).toBe(true);
    expect(pideExportaciones('camarón a China')).toBe(true);
    // A EE. UU. y sin pedir destinos: lo responde la base de exportaciones a EE. UU.
    expect(pideExportaciones('café de Colombia a Estados Unidos')).toBe(false);
    expect(pideExportaciones('café Colombia')).toBe(false);
  });

  it('quién exporta a un destino y quién compra allá', () => {
    usarExportaciones([colombia]);
    const r = buscarExportaciones('café de Colombia a Alemania')!;
    expect(r.summary).toContain('Alemania es el 2.º destino');
    expect(r.rows[0]).toMatchObject({ label: 'Hacia Alemania', value: 'US$ 357 M' });
    expect(r.rows.find((x) => x.tipo === 'exportador')?.value).toBe('Le vende a Alemania · US$ 54,0 M');
    expect(r.rows.find((x) => x.tipo === 'comprador')?.label).toBe('Neumann Kaffee Gruppe');
  });

  it('sin montos confiables muestra la participación', () => {
    usarExportaciones([ecuador]);
    const r = buscarExportaciones('destinos del camarón ecuatoriano')!;
    expect(r.rows[0]).toMatchObject({ label: 'China', value: '80% del total' });
    expect(r.summary).toContain('no cuadran');
  });

  it('un destino que no está entre los principales', () => {
    usarExportaciones([colombia]);
    expect(buscarExportaciones('café de Colombia a Francia')?.summary ?? '').toContain('no está entre los principales destinos');
  });

  it('sin país de origen: quién le vende a ese destino desde la región', () => {
    usarExportaciones([colombia, ecuador]);
    const r = buscarExportaciones('camarón a China')!;
    expect(r.rows[0].label).toBe('Ecuador');
  });

  it('los datos reales cargan los 11 países', () => {
    const todas = cargarExportaciones();
    expect(todas.length).toBe(11);
    expect(todas[0].iso).toBe('CO');
    for (const d of todas) expect(d.productos.length).toBeGreaterThanOrEqual(4);
    expect(buscarExportaciones('flores de Colombia a Países Bajos')?.rows.some((x) => x.tipo === 'exportador')).toBe(true);
  });
});
