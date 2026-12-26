import { describe, expect, it, vi } from 'vitest';
import { caidaDePrueba, exentaDeCaida, leerPlanCaida, restanteCaida } from './caidaPrueba';

const T0 = Date.parse('2026-12-26T16:40:00Z');

describe('caídas de prueba', () => {
  it('lee el plan y rechaza valores que no sirven', () => {
    expect(leerPlanCaida('2026-12-26T16:40:00Z cada=480 dura=40 veces=4')).toEqual({ inicio: T0, cada: 480_000, dura: 40_000, veces: 4 });
    expect(leerPlanCaida('')).toBeNull();
    expect(leerPlanCaida(undefined)).toBeNull();
    expect(leerPlanCaida('mañana cada=480')).toBeNull();
    expect(leerPlanCaida('2026-12-26T16:40:00Z cada=30 dura=40')).toBeNull(); // dura más de lo que espera
    expect(leerPlanCaida('2026-12-26T16:40:00Z dura=600 cada=900')!.dura).toBe(120_000); // tope de 2 min
    expect(leerPlanCaida('2026-12-26T16:40:00Z veces=93')!.veces).toBe(93); // todo el día
    expect(leerPlanCaida('2026-12-26T16:40:00Z veces=5000')!.veces).toBe(200);
  });

  it('cae 40 s cada 8 min, 4 veces, y después nunca más', () => {
    const plan = leerPlanCaida('2026-12-26T16:40:00Z cada=480 dura=40 veces=4');
    expect(restanteCaida(plan, T0 - 1)).toBe(0);
    expect(restanteCaida(plan, T0)).toBe(40_000);
    expect(restanteCaida(plan, T0 + 39_999)).toBe(1);
    expect(restanteCaida(plan, T0 + 40_000)).toBe(0);
    expect(restanteCaida(plan, T0 + 480_000 + 10_000)).toBe(30_000); // 2.ª
    expect(restanteCaida(plan, T0 + 3 * 480_000 + 5_000)).toBe(35_000); // 4.ª
    expect(restanteCaida(plan, T0 + 4 * 480_000 + 5_000)).toBe(0); // no hay 5.ª
    expect(restanteCaida(null, T0)).toBe(0);
  });

  it('no corta los webhooks de pagos ni el chequeo interno de Render', () => {
    const r = (path: string, headers: Record<string, string> = { 'x-forwarded-for': '1.2.3.4', 'user-agent': 'Mozilla/5.0' }) => exentaDeCaida({ path, headers } as never);
    expect(r('/api/stripe-webhook')).toBe(true);
    expect(r('/api/inventario/webhooks/shopify/9')).toBe(true);
    expect(r('/api/health', {})).toBe(true); // directo, sin proxy
    expect(r('/api/health', { 'x-forwarded-for': '1.2.3.4', 'user-agent': 'Render/1.0' })).toBe(true);
    expect(r('/api/health')).toBe(false); // el navegador sí ve la caída
    expect(r('/api/academia')).toBe(false);
    expect(r('/')).toBe(false);
  });

  it('durante la caída contesta 503 (JSON en la API, página en blanco que se recarga en las demás)', () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const plan = leerPlanCaida('2026-12-26T16:40:00Z cada=480 dura=40 veces=4');
    let ahora = T0 + 5_000;
    const mw = caidaDePrueba(plan, () => ahora);
    const respuesta = () => {
      const res: any = { headers: {} as Record<string, string> };
      res.set = (k: string, v: string) => ((res.headers[k] = v), res);
      res.status = (s: number) => ((res.statusCode = s), res);
      res.type = () => res;
      res.json = (b: unknown) => ((res.body = b), res);
      res.send = (b: unknown) => ((res.body = b), res);
      return res;
    };
    const req = (path: string) => ({ path, headers: { 'x-forwarded-for': '1.2.3.4' } }) as never;
    const next = vi.fn();
    const api = respuesta();
    mw(req('/api/academia'), api, next);
    expect(api.statusCode).toBe(503);
    expect(api.headers['Retry-After']).toBe('35');
    const pagina = respuesta();
    mw(req('/academia'), pagina, next);
    expect(pagina.statusCode).toBe(503);
    expect(pagina.body).toContain('http-equiv="refresh"');
    expect(pagina.body).not.toMatch(/<body>[^<]/); // sin texto, sin avisos
    expect(next).not.toHaveBeenCalled();
    ahora = T0 + 41_000;
    mw(req('/api/academia'), respuesta(), next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
