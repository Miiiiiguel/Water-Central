import { describe, expect, it } from 'vitest';
import { corto } from './ResultadoInvestigacion';

describe('las etiquetas cortas de un producto', () => {
  it('acortan sin cambiar los números', () => {
    expect(corto('40.000+ compras al mes')).toBe('40.000+ al mes');
    expect(corto('puesto #3 en ventas')).toBe('#3 en ventas');
    expect(corto('★ 4,8 (16.562 reseñas)')).toBe('★ 4,8 · 16.562');
    expect(corto('2 vendedores')).toBe('2 vend.');
    expect(corto('US$42,00')).toBe('US$42,00');
  });
});
