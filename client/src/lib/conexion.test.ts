import { describe, expect, it, vi } from 'vitest';
import { crearVigia, esFallaDeServidor, esLlamadaVigilada, type EstadoConexion } from './conexion';

/** Reloj de mentira: guarda lo programado y lo corre a mano. */
function reloj() {
  const cola: Array<{ fn: () => void; ms: number }> = [];
  return {
    programar: (fn: () => void, ms: number) => void cola.push({ fn, ms }),
    async correr() {
      const t = cola.shift();
      t?.fn();
      await new Promise((r) => setTimeout(r, 0));
      return t?.ms;
    },
    get pendientes() {
      return cola.length;
    },
  };
}

describe('vigía de la conexión', () => {
  it('reconoce las respuestas del hosting caído y las rutas vigiladas', () => {
    expect([502, 503, 504].every(esFallaDeServidor)).toBe(true);
    expect(esFallaDeServidor(500)).toBe(false);
    expect(esFallaDeServidor(429)).toBe(false);
    expect(esLlamadaVigilada('/api/academia')).toBe(true);
    expect(esLlamadaVigilada('https://easycomex.onrender.com/api/roi/proyeccion')).toBe(true);
    expect(esLlamadaVigilada('/api/health')).toBe(false);
    expect(esLlamadaVigilada('/api/csp-report')).toBe(false);
    expect(esLlamadaVigilada('/assets/index.js')).toBe(false);
  });

  it('un 503 suelto no avisa si /api/health responde', async () => {
    const estados: EstadoConexion[] = [];
    const v = crearVigia({ probar: async () => true, alCambiar: (e) => estados.push(e), programar: reloj().programar });
    await v.sospechar();
    expect(estados).toEqual([]);
    expect(v.estado).toBe('ok');
  });

  it('caído: avisa, pregunta cada vez más espaciado y avisa cuando vuelve', async () => {
    const estados: EstadoConexion[] = [];
    const r = reloj();
    const probar = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const v = crearVigia({ probar, alCambiar: (e) => estados.push(e), programar: r.programar, espera: 1000, esperaMax: 2000 });
    await v.sospechar();
    expect(estados).toEqual(['caido']);
    expect(await r.correr()).toBe(1000); // sigue caído
    expect(await r.correr()).toBe(1500); // sigue caído
    expect(await r.correr()).toBe(2000); // volvió
    expect(estados).toEqual(['caido', 'volvio']);
    expect(r.pendientes).toBe(0);
  });

  it('varios fallos a la vez preguntan una sola vez', async () => {
    const probar = vi.fn(async () => false);
    const v = crearVigia({ probar, alCambiar: () => {}, programar: reloj().programar });
    await Promise.all([v.sospechar(), v.sospechar(), v.sospechar()]);
    expect(probar).toHaveBeenCalledTimes(1);
    expect(v.estado).toBe('caido');
  });

  it('sin internet avisa de una; «No recargar» vuelve a la normalidad', async () => {
    const estados: EstadoConexion[] = [];
    const r = reloj();
    const v = crearVigia({ probar: async () => true, alCambiar: (e) => estados.push(e), programar: r.programar });
    v.sinInternet();
    await r.correr();
    v.descartar();
    expect(estados).toEqual(['caido', 'volvio', 'ok']);
  });

  it('con la página escondida pregunta más despacio', async () => {
    const r = reloj();
    const probar = vi.fn(async () => false);
    const v = crearVigia({ probar, alCambiar: () => {}, programar: r.programar, visible: () => false, espera: 1000 });
    v.sinInternet();
    await r.correr();
    expect(probar).not.toHaveBeenCalled();
    expect(await r.correr()).toBe(10_000);
  });
});
