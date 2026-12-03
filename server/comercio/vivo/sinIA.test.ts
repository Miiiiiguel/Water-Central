import { describe, expect, it } from 'vitest';
import { interpretarSinIA } from './sinIA';

const leer = (q: string) => {
  const p = interpretarSinIA(q, 'CO');
  return [p.pais, p.flujo, p.ver, p.hs.join(','), p.pais_socio ?? ''].join(' ').trim();
};

describe('leer la pregunta sin IA', () => {
  it('importaciones: el país de la aduana es el que importa', () => {
    expect(leer('quien importa cafe en chile')).toBe('CL IMPO empresas 0901');
    expect(leer('kien importa sapatos en chile')).toBe('CL IMPO empresas 64');
    expect(leer('quien importa ropa en chile desde china')).toBe('CL IMPO empresas 61,62 China');
    expect(leer('proveedores de juguetes en peru')).toBe('PE IMPO extranjeras 9503');
    expect(leer('importadores de aceite de oliva en mexico')).toBe('MX IMPO empresas 1509');
    expect(leer('importadores de autopartes en colombia')).toBe('CO IMPO empresas 8708');
  });

  it('exportaciones: el país de la aduana es el que exporta', () => {
    expect(leer('quien exporta aguacate de peru')).toBe('PE EXPO empresas 080440');
    expect(leer('exportadores de flores de colombia a japon')).toBe('CO EXPO empresas 0603 Japón');
    expect(leer('quien compra camaron de ecuador')).toBe('EC EXPO extranjeras 0306,160521,160529');
    expect(leer('quien le compra cacao a ecuador')).toBe('EC EXPO extranjeras 1801,1803,1804,1805');
    expect(leer('a quien le vende colombia flores')).toBe('CO EXPO extranjeras 0603');
    expect(leer('a donde exporta peru los arandanos')).toBe('PE EXPO paises 081040');
  });

  it('un producto que no ubica no se responde como si fuera todo el comercio', () => {
    expect(interpretarSinIA('exportadores de xyzzy de argentina').entendida).toBe(false);
  });
});
