import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_RESPONSE, exigir2faMaestras, soloMaestras } from './auth';

vi.mock('./log', () => ({ logSecurityEvent: () => {} }));

// Durante semanas, cinco fallas distintas contestaban exactamente lo
// mismo: 401, "necesito saber quién sos". Una de ellas era "la base de
// datos del proyecto no existe", y quien la sufría veía un mensaje que
// le decía que se creara una cuenta que ya tenía. Estas pruebas están
// para que eso no vuelva a colapsarse en un solo mensaje.

describe('por qué no se pudo identificar a quien llama', () => {
  it('cada causa tiene su propio código', () => {
    const codigos = Object.values(AUTH_RESPONSE).map((r) => r.error);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it('lo que se arregla entrando es 401; lo nuestro es 503', () => {
    expect(AUTH_RESPONSE.sin_token.status).toBe(401);
    expect(AUTH_RESPONSE.token_invalido.status).toBe(401);
    // Un 401 acá haría que el navegador mande a crear cuenta a alguien
    // que ya la tiene. No es su sesión: es configuración nuestra.
    expect(AUTH_RESPONSE.servidor_sin_llaves.status).toBe(503);
    expect(AUTH_RESPONSE.base_sin_preparar.status).toBe(503);
    expect(AUTH_RESPONSE.sin_perfil.status).toBe(503);
  });

  it('las fallas nuestras dicen que no es culpa de quien las ve', () => {
    for (const reason of ['servidor_sin_llaves', 'base_sin_preparar', 'sin_perfil'] as const) {
      expect(AUTH_RESPONSE[reason].message).toMatch(/equipo/i);
    }
    expect(AUTH_RESPONSE.servidor_sin_llaves.message).toMatch(/no tuya/i);
  });

  it('la sesión vencida dice qué hacer, y no es crear una cuenta', () => {
    expect(AUTH_RESPONSE.token_invalido.message).toMatch(/entrá de nuevo/i);
    expect(AUTH_RESPONSE.token_invalido.message).not.toMatch(/creá tu cuenta/i);
  });

  it('ningún mensaje le regala al cliente el detalle interno', () => {
    // Nombres de tablas, de variables de entorno o del proveedor de
    // datos no salen del servidor: el detalle técnico va al log.
    for (const r of Object.values(AUTH_RESPONSE)) {
      expect(r.message).not.toMatch(/profiles|research_usage|kalodata|sicex|service_role|SUPABASE_/i);
    }
  });
});

describe('soloMaestras: cuenta maestra + 2FA', () => {
  const DUENO = { email: 'dueno@easycomex.com', email_confirmed_at: '2020-01-01T00:00:00Z' };

  afterEach(() => {
    delete process.env.CUENTAS_MAESTRAS;
    delete process.env.CUENTAS_MAESTRAS_EXTRA;
    delete process.env.EXIGIR_2FA_MAESTRAS;
  });

  function correr(auth: unknown) {
    const req = { path: '/revendedores/admin', method: 'POST', headers: {} } as never;
    const res: { locals: { auth: unknown }; statusCode?: number; body?: unknown; status: (s: number) => unknown; json: (b: unknown) => unknown } = {
      locals: { auth },
      status(s) { this.statusCode = s; return this; },
      json(b) { this.body = b; return this; },
    };
    let paso = false;
    soloMaestras(req, res as never, () => { paso = true; });
    return { paso, statusCode: res.statusCode, body: res.body as { error?: string; code?: string } | undefined };
  }

  it('el interruptor EXIGIR_2FA_MAESTRAS se lee bien', () => {
    expect(exigir2faMaestras({ EXIGIR_2FA_MAESTRAS: 'on' } as never)).toBe(true);
    expect(exigir2faMaestras({ EXIGIR_2FA_MAESTRAS: 'sí' } as never)).toBe(true);
    expect(exigir2faMaestras({ EXIGIR_2FA_MAESTRAS: '' } as never)).toBe(false);
    expect(exigir2faMaestras({} as never)).toBe(false);
  });

  it('quien no es cuenta maestra no entra, aunque tenga 2FA', () => {
    process.env.CUENTAS_MAESTRAS = 'dueno@easycomex.com';
    const r = correr({ user: { email: 'otro@cliente.com', email_confirmed_at: '2020-01-01T00:00:00Z' }, aal: 'aal2' });
    expect(r.paso).toBe(false);
    expect(r.statusCode).toBe(403);
    expect(r.body?.error).toBe('solo_maestras');
  });

  it('con el interruptor apagado, la cuenta maestra entra sin exigir 2FA (no bloquea a nadie)', () => {
    process.env.CUENTAS_MAESTRAS = 'dueno@easycomex.com';
    const r = correr({ user: DUENO, aal: 'aal1' });
    expect(r.paso).toBe(true);
    expect(r.statusCode).toBeUndefined();
  });

  it('con el interruptor encendido, la contraseña sola (aal1) no basta: pide 2FA', () => {
    process.env.CUENTAS_MAESTRAS = 'dueno@easycomex.com';
    process.env.EXIGIR_2FA_MAESTRAS = 'on';
    const r = correr({ user: DUENO, aal: 'aal1' });
    expect(r.paso).toBe(false);
    expect(r.statusCode).toBe(403);
    expect(r.body?.code).toBe('mfa_required');
  });

  it('con el interruptor encendido y 2FA pasada (aal2), la cuenta maestra entra', () => {
    process.env.CUENTAS_MAESTRAS = 'dueno@easycomex.com';
    process.env.EXIGIR_2FA_MAESTRAS = 'on';
    const r = correr({ user: DUENO, aal: 'aal2' });
    expect(r.paso).toBe(true);
    expect(r.statusCode).toBeUndefined();
  });
});
