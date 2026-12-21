import { beforeEach, describe, expect, it, vi } from 'vitest';

const archivos = new Map<string, string>();
const usuarios = [
  { id: 'miguel', email: 'dueno1@ejemplo.com', email_confirmed_at: '2026-01-01' },
  { id: 'julian', email: 'dueno2@ejemplo.com', email_confirmed_at: '2026-01-01' },
  { id: 'cliente', email: 'cliente@ejemplo.com', email_confirmed_at: '2026-01-01' },
];
vi.mock('../supabaseAdmin', () => ({
  getSupabaseAdmin: () => ({
    storage: {
      createBucket: async () => ({ error: null }),
      from: () => ({
        download: async (k: string) => (archivos.has(k) ? { data: { text: async () => archivos.get(k)! }, error: null } : { data: null, error: { message: 'not found' } }),
        upload: async (k: string, b: Buffer) => {
          archivos.set(k, b.toString());
          return { error: null };
        },
      }),
    },
    auth: { admin: { listUsers: async () => ({ data: { users: usuarios }, error: null }) } },
  }),
}));

process.env.INTEGRATIONS_ENC_KEY = 'clave-de-prueba';
process.env.CUENTAS_MAESTRAS = 'dueno1@ejemplo.com,dueno2@ejemplo.com';

const { firmar } = await import('./fichas');
const { agregar, duenosPermitidos, sincronizar } = await import('./mios');

const avatar = (u: string, nombre: string) => ({ ficha: firmar({ t: 'avatar', u, ref: `ref-${nombre}`, nombre, billed: [] }), nombre, creado: '2026-12-21T10:00:00Z', estado: 'completed' });

describe('avatares guardados en la cuenta', () => {
  beforeEach(() => archivos.clear());

  it('lo creado en un celular aparece en otro de la misma cuenta', async () => {
    const a = avatar('cliente', 'Yo');
    await sincronizar(usuarios[2], { avatares: [a], voces: [] }, []);
    const otro = await sincronizar(usuarios[2], { avatares: [], voces: [] }, []);
    expect(otro.avatares.map((x) => x.nombre)).toEqual(['Yo']);
  });

  it('no acepta fichas de otra cuenta ni inventadas', async () => {
    const ajeno = avatar('miguel', 'Ajeno');
    const r = await sincronizar(usuarios[2], { avatares: [ajeno, { ficha: 'falsa.firma', nombre: 'X' }], voces: [] }, []);
    expect(r.avatares).toEqual([]);
  });

  it('el equipo ve los avatares de las otras cuentas maestras; un cliente no', async () => {
    await agregar('miguel', 'avatares', avatar('miguel', 'Miguel'));
    const julian = await sincronizar(usuarios[1], { avatares: [], voces: [] }, []);
    expect(julian.avatares).toMatchObject([{ nombre: 'Miguel', compartido: true }]);
    const cliente = await sincronizar(usuarios[2], { avatares: [], voces: [] }, []);
    expect(cliente.avatares).toEqual([]);
    expect((await duenosPermitidos(usuarios[1])).has('miguel')).toBe(true);
    expect((await duenosPermitidos(usuarios[2])).has('miguel')).toBe(false);
  });

  it('quitar uno lo borra de la cuenta (o lo oculta si es del equipo)', async () => {
    const propio = avatar('julian', 'Julián');
    const delOtro = avatar('miguel', 'Miguel');
    await agregar('julian', 'avatares', propio);
    await agregar('miguel', 'avatares', delOtro);
    const r = await sincronizar(usuarios[1], { avatares: [], voces: [] }, [propio.ficha, delOtro.ficha]);
    expect(r.avatares).toEqual([]);
    const despues = await sincronizar(usuarios[1], { avatares: [], voces: [] }, []);
    expect(despues.avatares).toEqual([]);
    const miguel = await sincronizar(usuarios[0], { avatares: [], voces: [] }, []);
    expect(miguel.avatares.map((x) => x.nombre)).toEqual(['Miguel']);
  });
});
