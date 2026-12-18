import { describe, expect, it } from 'vitest';
import { pulirGuion, soloLoDicho, type Guion } from './guion';
import { promptVideo } from '../videoIA/plan';

describe('lo que se dice en el guion', () => {
  it('quita acotaciones, marcadores y comillas', () => {
    expect(soloLoDicho('(Voz en off) ¿Hiciste café? — No, me bañé.')).toBe('¿Hiciste café? — No, me bañé.');
    expect(soloLoDicho('Deja el pelo [beneficio que indique el cliente] y yo feliz.')).toBe('Deja el pelo y yo feliz.');
    expect(soloLoDicho('Narrador: "Pruébalo hoy"')).toBe('Pruébalo hoy');
    expect(soloLoDicho('Ojo: esto funciona')).toBe('Ojo: esto funciona');
  });

  it('deja el guion dentro de lo que puede hacer el video con IA', () => {
    const g = pulirGuion({
      por_que_funciono: '', formato: 'reseña', gancho: '[gancho] Mira esto', ganchos_alternativos: [],
      escenas: [
        { segundos: '0-3', visual: 'a', voz: 'Hola', texto_pantalla: '[precio]' },
        { segundos: '3-40', visual: 'b', voz: '(Voz en off) Está en oferta a [precio].', texto_pantalla: '' },
      ],
      llamado_a_la_accion: 'Toca el carrito [aquí]', duracion_segundos: 45, hashtags: [], consejos_de_grabacion: [],
    } as Guion);
    expect(g.duracion_segundos).toBe(30);
    expect(g.escenas[1].voz).toBe('Está en oferta a.');
    expect(g.escenas[0].texto_pantalla).toBe('');
    expect(g.gancho).toBe('Mira esto');
    expect(g.llamado_a_la_accion).toBe('Toca el carrito');
  });
});

describe('acento y producción del video', () => {
  const base = { guion: { formato: 'reseña', duracion_segundos: 10, escenas: [{ segundos: '0-5', visual: 'v', voz: '(Voz en off) Hola' }], llamado_a_la_accion: 'Cómpralo' }, presentador: '', conRetrato: true, conProducto: true, producto: 'shampoo' } as const;
  it('en español pide acento colombiano por defecto y nunca de España', () => {
    const p = promptVideo({ ...base, idioma: 'es' } as never);
    expect(p).toContain('Colombian accent');
    expect(p).toContain('must NOT sound like Spain');
    expect(p).toContain('The presenter says: "Hola"');
    expect(p).toContain('no empty or dark shots');
  });
  it('respeta el acento elegido y el inglés', () => {
    expect(promptVideo({ ...base, idioma: 'es', acento: 'mexico' } as never)).toContain('Mexican accent');
    expect(promptVideo({ ...base, idioma: 'en' } as never)).toContain('American English');
  });
});
