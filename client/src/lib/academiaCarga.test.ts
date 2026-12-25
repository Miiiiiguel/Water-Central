import { beforeEach, describe, expect, it, vi } from 'vitest';
import { academiaGuardada, cargarAcademia, personaDe } from './academia';

// localStorage en memoria (las pruebas corren en Node).
const memoria = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memoria.get(k) ?? null,
  setItem: (k: string, v: string) => void memoria.set(k, v),
  removeItem: (k: string) => void memoria.delete(k),
});

const token = (sub: string) => `x.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.y`;
const datos = { modulos: [{ id: 'ruta-tiktok' }], desbloqueada: false, progreso: null, aprobarCon: 8, maxIntentosDia: 3, certificados: {} };
const respuesta = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe('cargarAcademia', () => {
  beforeEach(() => memoria.clear());

  it('carga y deja guardada la academia para la misma persona', async () => {
    const f = vi.fn(async () => respuesta(200, datos));
    const d = await cargarAcademia(token('ana'), f as unknown as typeof fetch, 0);
    expect(d.modulos).toHaveLength(1);
    expect(d.guardada).toBeUndefined();
    expect(academiaGuardada(token('ana'))?.modulos).toHaveLength(1);
    expect(academiaGuardada(token('beto'))).toBeNull();
  });

  it('con «demasiadas peticiones» no reintenta y muestra la versión guardada', async () => {
    await cargarAcademia(token('ana'), (async () => respuesta(200, datos)) as unknown as typeof fetch, 0);
    const f = vi.fn(async () => respuesta(429, { error: 'Demasiadas solicitudes' }));
    const d = await cargarAcademia(token('ana'), f as unknown as typeof fetch, 0);
    expect(f).toHaveBeenCalledTimes(1);
    expect(d.guardada).toBe(true);
    expect(d.modulos).toHaveLength(1);
  });

  it('con el servidor caído reintenta y luego carga', async () => {
    const f = vi.fn().mockResolvedValueOnce(respuesta(503)).mockRejectedValueOnce(new TypeError('Load failed')).mockResolvedValueOnce(respuesta(200, datos));
    const d = await cargarAcademia(null, f as unknown as typeof fetch, 0);
    expect(f).toHaveBeenCalledTimes(3);
    expect(d.guardada).toBeUndefined();
  });

  it('sin versión guardada de esa persona, avisa con un error claro', async () => {
    await cargarAcademia(token('ana'), (async () => respuesta(200, datos)) as unknown as typeof fetch, 0);
    const f = vi.fn(async () => {
      throw new TypeError('Load failed');
    });
    await expect(cargarAcademia(token('beto'), f as unknown as typeof fetch, 0)).rejects.toThrow(/Reintentar/);
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('personaDe separa sin cuenta, con cuenta y tokens raros', () => {
    expect(personaDe(null)).toBe('sin-cuenta');
    expect(personaDe(token('ana'))).toBe('ana');
    expect(personaDe('no-es-un-token')).toBe('con-cuenta');
  });
});
