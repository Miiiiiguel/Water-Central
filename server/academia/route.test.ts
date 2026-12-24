import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// El avance de verdad: el navegador manda JSON, la ruta lo lee, lo guarda
// en el almacenamiento y la siguiente carga lo devuelve. Antes la ruta no
// leía el cuerpo y todo terminaba en «datos inválidos».

const archivos = new Map<string, string>();
const storage = {
  createBucket: async () => ({ error: { message: 'already exists' } }),
  from: () => ({
    download: async (ruta: string) => {
      const t = archivos.get(ruta);
      return t === undefined ? { data: null, error: { message: 'not found' } } : { data: new Blob([t]), error: null };
    },
    upload: async (ruta: string, cuerpo: Buffer) => {
      archivos.set(ruta, cuerpo.toString());
      return { data: { path: ruta }, error: null };
    },
  }),
};

// Nadie compró: solo se usa el módulo gratis.
const sinPagos: any = { select: () => sinPagos, eq: () => sinPagos, limit: async () => ({ data: [] }) };

vi.mock('../monitoring', () => ({ captureException: () => undefined }));
vi.mock('../auth', () => ({
  requireUser: () => (req: any, res: any, next: any) => {
    const quien = req.header('x-test-user');
    if (!quien) return res.status(401).json({ error: 'sin_sesion' });
    res.locals.auth = { user: { id: quien, email: `${quien}@x.co` }, profile: { id: quien, role: 'cliente' } };
    next();
  },
}));
vi.mock('../supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({ storage, from: () => sinPagos }),
  getUserFromRequest: async (req: any) => {
    const quien = req.header('x-test-user');
    return quien ? { id: quien, email: `${quien}@x.co` } : null;
  },
}));

import { academiaRouter } from './route';
import { MODULOS, examenDe } from './contenido';

let servidor: Server;
let url: string;
beforeAll(async () => {
  const app = express();
  app.use('/api', academiaRouter);
  servidor = app.listen(0);
  await new Promise((ok) => servidor.once('listening', ok));
  url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;
});
afterAll(() => servidor.close());

const gratis = MODULOS.find((m) => m.gratis)!;
const post = (ruta: string, cuerpo: unknown, quien = 'u1') =>
  fetch(`${url}${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-test-user': quien }, body: JSON.stringify(cuerpo) });

describe('avance de la academia', () => {
  it('guarda la lección marcada y la devuelve al volver a entrar', async () => {
    const [a, b] = gratis.lecciones;
    const r1 = await post('/academia/leccion', { modulo: gratis.id, leccion: a.id, hecha: true, puntos: 40 });
    expect(r1.status).toBe(200);
    const r2 = await post('/academia/leccion', { modulo: gratis.id, leccion: b.id, hecha: true });
    expect(r2.status).toBe(200);
    expect((await r2.json()).hechas).toEqual([a.id, b.id]);

    const carga = await (await fetch(`${url}/academia`, { headers: { 'x-test-user': 'u1' } })).json();
    expect(carga.progreso.hechas).toEqual([a.id, b.id]);
    expect(carga.progreso.puntos).toBe(40);
  });

  it('dos avances a la vez no se pisan', async () => {
    const ls = gratis.lecciones.slice(2, 6);
    const rs = await Promise.all(ls.map((l) => post('/academia/leccion', { modulo: gratis.id, leccion: l.id, hecha: true }, 'u2')));
    expect(rs.every((r) => r.status === 200)).toBe(true);
    const carga = await (await fetch(`${url}/academia`, { headers: { 'x-test-user': 'u2' } })).json();
    expect([...carga.progreso.hechas].sort()).toEqual(ls.map((l) => l.id).sort());
  });

  it('el repaso también se guarda', async () => {
    const r = await post('/academia/repaso', { aciertos: 3, total: 5 }, 'u3');
    expect(r.status).toBe(200);
    expect((await r.json()).puntos).toBe(30);
  });

  it('la evaluación entrega un certificado que se puede verificar', async () => {
    for (const l of gratis.lecciones) await post('/academia/leccion', { modulo: gratis.id, leccion: l.id, hecha: true }, 'u4');
    const respuestas = Object.fromEntries(examenDe(gratis.id).map((q) => [q.id, q.correcta]));
    const r = await post('/academia/examen', { modulo: gratis.id, respuestas, nombre: 'Persona de Prueba' }, 'u4');
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.aprobado).toBe(true);
    expect(j.certificado.codigo).toMatch(/^EC-/);
    const v = await fetch(`${url}/academia/certificado/${j.certificado.codigo}`);
    expect(v.status).toBe(200);
    expect((await v.json()).nombre).toBe('Persona de Prueba');
  });

  it('sin terminar las lecciones no deja presentar la evaluación', async () => {
    const r = await post('/academia/examen', { modulo: gratis.id, respuestas: {}, nombre: 'Persona de Prueba' }, 'u5');
    expect(r.status).toBe(409);
  });
});

describe('el avance nunca se borra', () => {
  it('si el archivo se daña, recupera la copia de respaldo en vez de empezar de cero', async () => {
    const [a] = gratis.lecciones;
    await post('/academia/leccion', { modulo: gratis.id, leccion: a.id, hecha: true }, 'u6');
    expect(archivos.get('respaldo/u6.json')).toContain(a.id);
    archivos.set('progreso/u6.json', '{dañado');
    vi.resetModules();
    const { leerProgreso } = await import('./almacen');
    const p = await leerProgreso({ storage } as never, 'u6');
    expect(p.hechas).toEqual([a.id]);
  });

  it('si el almacenamiento falla al leer, no guarda encima', async () => {
    vi.resetModules();
    const { leerProgreso } = await import('./almacen');
    const caido = { ...storage, from: () => ({ download: async () => ({ data: null, error: { message: 'timeout', status: 500 } }), upload: storage.from().upload }) };
    await expect(leerProgreso({ storage: caido } as never, 'u7')).rejects.toThrow();
  });
});
