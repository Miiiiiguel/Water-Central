import { describe, expect, it } from 'vitest';
import { fueraDelLimiteGeneral } from './security';

describe('límite general de la API', () => {
  it('la academia (lista, audios, tiempos, avance) tiene su propio límite', () => {
    for (const ruta of ['/academia', '/academia/voz/abc', '/academia/voz/abc/tiempos', '/academia/leccion', '/academia/examen']) {
      expect(fueraDelLimiteGeneral(ruta)).toBe(true);
    }
  });

  it('lo demás sigue contando para el general', () => {
    for (const ruta of ['/academiaX', '/chat', '/checkout', '/leads', '/account']) {
      expect(fueraDelLimiteGeneral(ruta)).toBe(false);
    }
    expect(fueraDelLimiteGeneral('/health')).toBe(true);
  });
});
