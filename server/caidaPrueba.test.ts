import { describe, expect, it, vi } from 'vitest';
import { CAIDA_MS, GRACIA_MS, caidaDemo, demoEncendida, esApiInterna, esPublica, leerCookie, parsearEstado, serializar } from './caidaPrueba';

describe('demo de caída (sólo el navegador que la activa)', () => {
  it('distingue la home y lo público de las secciones internas', () => {
    expect(esApiInterna('/api/academia')).toBe(true);
    expect(esApiInterna('/api/roi/proyeccion')).toBe(true);
    expect(esApiInterna('/api/hts/buscar')).toBe(true);
    expect(esApiInterna('/api/checkout/catalog')).toBe(false); // la home y el pago siguen vivos
    expect(esApiInterna('/api/health')).toBe(false);
    expect(esApiInterna('/api/stripe-webhook')).toBe(false);
    expect(esApiInterna('/')).toBe(false);
    expect(esPublica('/api/checkout')).toBe(true);
    expect(esPublica('/api/inventario/webhooks/shopify/1')).toBe(true);
  });

  it('lee la cookie y entiende los estados', () => {
    expect(leerCookie('a=1; ecx_demo=on; b=2')).toBe('on');
    expect(leerCookie('ecx_demo=d%3A123')).toBe('d:123');
    expect(leerCookie('otra=1')).toBeNull();
    expect(leerCookie(undefined)).toBeNull();
    expect(parsearEstado('on')).toEqual({ modo: 'on' });
    expect(parsearEstado('d:500')).toEqual({ modo: 'caida', hasta: 500 });
    expect(parsearEstado('g:900')).toEqual({ modo: 'gracia', hasta: 900 });
    expect(parsearEstado('cualquiercosa')).toBeNull();
    expect(serializar({ modo: 'caida', hasta: 500 })).toBe('d:500');
  });

  it('lee el interruptor CAIDA_DEMO', () => {
    expect(demoEncendida('on')).toBe(true);
    expect(demoEncendida('sí')).toBe(true);
    expect(demoEncendida('')).toBe(false);
    expect(demoEncendida(undefined)).toBe(false);
    expect(demoEncendida('off')).toBe(false);
  });

  // Respuesta de mentira para el middleware.
  const resp = () => {
    const res: any = { headers: {} as Record<string, string>, cookies: [] as string[] };
    res.set = (k: string, v: string) => ((res.headers[k] = v), res);
    res.status = (s: number) => ((res.statusCode = s), res);
    res.json = (b: unknown) => ((res.body = b), res);
    res.cookie = (k: string, v: string) => (res.cookies.push(`${k}=${v}`), res);
    return res;
  };
  const req = (path: string, cookie?: string) => ({ path, headers: cookie ? { cookie } : {} }) as never;
  const T = 1_000_000;

  it('apagada no toca nada; y /caida-demo/off exime a ese navegador', () => {
    const apagada = caidaDemo(false, () => T);
    const n1 = vi.fn();
    apagada(req('/api/academia'), resp(), n1);
    expect(n1).toHaveBeenCalledTimes(1);

    const mw = caidaDemo(true, () => T);
    const n2 = vi.fn();
    mw(req('/api/academia', 'ecx_demo=off'), resp(), n2); // se salió
    expect(n2).toHaveBeenCalledTimes(1);
  });

  it('la home y el pago cargan aunque la caída esté activa', () => {
    const mw = caidaDemo(true, () => T);
    for (const ruta of ['/', '/academia', '/api/checkout/catalog']) {
      const next = vi.fn();
      mw(req(ruta), resp(), next); // sin cookie: visitante normal
      expect(next).toHaveBeenCalledTimes(1);
    }
  });

  it('cualquier visitante: abrir una sección la cae 2 min, se recupera y da 30 s de respiro', () => {
    let t = T;
    const mw = caidaDemo(true, () => t);
    const next = vi.fn();

    // 1) Primer clic (sin cookie): empieza la caída.
    const r1 = resp();
    mw(req('/api/academia'), r1, next);
    expect(r1.statusCode).toBe(503);
    expect(r1.headers['Retry-After']).toBe('120');
    expect(r1.cookies[0]).toBe(`ecx_demo=d:${T + CAIDA_MS}`);
    expect(next).not.toHaveBeenCalled();

    // 2) Durante los 2 min, health también cae (para que note que volvió).
    t = T + 60_000;
    const rh = resp();
    mw(req('/api/health', `ecx_demo=d:${T + CAIDA_MS}`), rh, next);
    expect(rh.statusCode).toBe(503);

    // 3) Pasados los 2 min, health responde: el servidor "volvió".
    t = T + CAIDA_MS + 1;
    const rh2 = resp();
    const nHealth = vi.fn();
    mw(req('/api/health', `ecx_demo=d:${T + CAIDA_MS}`), rh2, nHealth);
    expect(nHealth).toHaveBeenCalledTimes(1);

    // 4) La recarga vuelve a pedir la sección: ya carga, y abre el respiro.
    const rrec = resp();
    const nRec = vi.fn();
    mw(req('/api/academia', `ecx_demo=d:${T + CAIDA_MS}`), rrec, nRec);
    expect(nRec).toHaveBeenCalledTimes(1);
    expect(rrec.cookies[0]).toBe(`ecx_demo=g:${t + GRACIA_MS}`);

    // 5) Dentro del respiro, todo funciona.
    const rg = resp();
    const nG = vi.fn();
    mw(req('/api/roi', `ecx_demo=g:${t + GRACIA_MS}`), rg, nG);
    expect(nG).toHaveBeenCalledTimes(1);

    // 6) Pasado el respiro, otro clic vuelve a caer.
    t = t + GRACIA_MS + 1;
    const r6 = resp();
    mw(req('/api/roi', `ecx_demo=g:${T + CAIDA_MS + 1 + GRACIA_MS}`), r6, vi.fn());
    expect(r6.statusCode).toBe(503);
  });
});
