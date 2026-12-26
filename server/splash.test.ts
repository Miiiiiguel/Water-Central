import { describe, expect, it } from 'vitest';
import { esNavegacionHtml, modoSplash, PAGINA_SPLASH, splashEncendido } from './splash';

const navHtml = { method: 'GET', path: '/', accepts: () => 'html' } as never;
const navApi = { method: 'GET', path: '/api/health', accepts: () => 'html' } as never;
const pideJson = { method: 'GET', path: '/', accepts: () => 'json' } as never;
const noGet = { method: 'POST', path: '/', accepts: () => 'html' } as never;

function fakeRes() {
  const res: Record<string, unknown> & { statusCode?: number; body?: unknown; headers: Record<string, string> } = {
    headers: {},
    status(s: number) { res.statusCode = s; return res; },
    type() { return res; },
    set(k: string, v: string) { res.headers[k] = v; return res; },
    send(b: unknown) { res.body = b; return res; },
  };
  return res as never as { statusCode?: number; body?: unknown; headers: Record<string, string> } & Record<string, (...a: unknown[]) => unknown>;
}

describe('modo pantalla de código', () => {
  it('el interruptor MODO_SPLASH se lee bien', () => {
    expect(splashEncendido({ MODO_SPLASH: 'on' } as never)).toBe(true);
    expect(splashEncendido({ MODO_SPLASH: 'sí' } as never)).toBe(true);
    expect(splashEncendido({ MODO_SPLASH: '' } as never)).toBe(false);
    expect(splashEncendido({} as never)).toBe(false);
  });

  it('sólo intercepta la navegación a una página (GET que pide HTML, no /api)', () => {
    expect(esNavegacionHtml(navHtml)).toBe(true);
    expect(esNavegacionHtml(navApi)).toBe(false);
    expect(esNavegacionHtml(pideJson)).toBe(false);
    expect(esNavegacionHtml(noGet)).toBe(false);
  });

  it('apagado, deja pasar todo', () => {
    const mw = modoSplash(() => false);
    let paso = false;
    const res = fakeRes();
    mw(navHtml, res as never, () => { paso = true; });
    expect(paso).toBe(true);
    expect(res.statusCode).toBeUndefined();
  });

  it('encendido, muestra la pantalla de código en una página', () => {
    const mw = modoSplash(() => true);
    let paso = false;
    const res = fakeRes();
    mw(navHtml, res as never, () => { paso = true; });
    expect(paso).toBe(false);
    expect(res.statusCode).toBe(200);
    expect(String(res.body)).toContain('Easycomex');
    expect(String(res.body)).toMatch(/Mantenimiento de seguridad/i);
    expect(res.headers['Cache-Control']).toBe('no-store');
  });

  it('encendido, no toca la API (pagos y avisos siguen)', () => {
    const mw = modoSplash(() => true);
    let paso = false;
    const res = fakeRes();
    mw(navApi, res as never, () => { paso = true; });
    expect(paso).toBe(true);
    expect(res.statusCode).toBeUndefined();
  });

  it('la pantalla no nombra proveedores internos', () => {
    expect(PAGINA_SPLASH).not.toMatch(/sicex|kalodata|keepa|supabase|render|stripe|wompi/i);
  });
});
