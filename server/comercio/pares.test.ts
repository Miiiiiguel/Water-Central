import { afterEach, describe, expect, it } from 'vitest';
import { buscarPares, cargarPares, empresasDe, usarPares, type DatosPares } from './pares';
import { buscarComercio } from './base';

const colombia: DatosPares = {
  pais: 'Colombia',
  iso: 'CO',
  expo: {
    desde: '2025-10-01', hasta: '2026-09-30', metrica: 'FOB', montos: true,
    productos: {
      cafe: {
        nombre: 'Café', sinonimos: ['cafe', 'coffee'],
        pares: [
          ['STARBUCKS MANUF EMEA B V', 'CARCAFE LTDA', 134e6],
          ['STARBUCKS COFFEE CO', 'SUCAFINA COLOMBIA S A S', 40e6],
          ['OLAM AMERICA INC', 'CARCAFE LTDA', 20e6],
        ],
      },
      flores: { nombre: 'Flores y follaje', sinonimos: ['flores'], pares: [['DOLE FRESH FLOWERS', 'C I FLORES AURORA', 9e6]] },
    },
  },
};

describe('quién le vende a quién', () => {
  afterEach(() => usarPares(undefined));

  it('reconoce la empresa por su palabra distintiva, no por la razón social', () => {
    usarPares([colombia]);
    expect(empresasDe('quien le vende cafe a starbucks').map((e) => e.palabra)).toEqual(['starbucks']);
    expect(empresasDe('cafe de colombia a alemania')).toEqual([]);
  });

  it('quién le vende a un comprador, sumando sus filiales', () => {
    usarPares([colombia]);
    const r = buscarPares('quien le vende cafe a starbucks')!;
    expect(r.summary).toContain('Quién le vende a Starbucks');
    expect(r.rows.map((x) => x.label)).toEqual(['Carcafe LTDA', 'Sucafina Colombia S.A.S.']);
    expect(r.rows[0].tipo).toBe('exportador');
  });

  it('a quién le vende un exportador, y a quién le compra un comprador', () => {
    usarPares([colombia]);
    expect(buscarPares('a quien le vende carcafe')!.rows.map((x) => x.label)).toEqual(['Starbucks Manuf Emea B.V.', 'Olam America INC']);
    expect(buscarPares('a quien le compra olam')!.rows.map((x) => x.label)).toEqual(['Carcafe LTDA']);
  });

  it('dos empresas: lo que una le vende a la otra', () => {
    usarPares([colombia]);
    const r = buscarPares('que le vende carcafe a starbucks')!;
    expect(r.summary).toContain('Carcafe LTDA le vende a Starbucks');
    expect(r.rows).toHaveLength(1);
  });

  it('sin empresa conocida, no contesta', () => {
    usarPares([colombia]);
    expect(buscarPares('juguetes en mexico')).toBeNull();
  });

  it('con los datos reales, entiende la pregunta aunque venga con errores', () => {
    expect(cargarPares().map((d) => d.iso).sort()).toEqual(['CO', 'EC', 'MX', 'PE']);
    const r = buscarComercio('kien le vende cafe a starbuks');
    expect(r.summary).toContain('Starbucks');
    expect(r.rows.some((x) => /carcafe/i.test(x.label))).toBe(true);
    // Las consultas de producto siguen igual.
    expect(buscarComercio('flores de colombia a holanda').summary).toContain('flores');
    expect(buscarComercio('kien le compra camaron a songa').summary).not.toContain('Qingdao');
  });
});
