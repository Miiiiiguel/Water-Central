import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL, aServidor, activas, partes } from './canalVenta';

describe('canal de ventas (navegador)', () => {
  it('sin responder no manda canal', () => {
    expect(aServidor(ESTADO_INICIAL)).toEqual({ canal: null, ugcPct: null });
  });

  it('distribuidores manda su descuento como comisión de la red y nada de plataforma', () => {
    const r = aServidor({ ...ESTADO_INICIAL, tipo: 'distribuidores', descuentoDistribuidor: 0.35 });
    expect(r.ugcPct).toBe(0.35);
    expect(r.canal).toMatchObject({ tipo: 'distribuidores', platformPct: 0, platformFijo: 0, platformMensual: 0 });
  });

  it('e-commerce con Amazon, TikTok y Shopify a partes iguales promedia comisiones y suma mensualidades', () => {
    const r = aServidor({ ...ESTADO_INICIAL, tipo: 'ecommerce' });
    expect(r.canal!.platformPct).toBeCloseTo((0.15 + 0.06 + 0.029) / 3, 9);
    expect(r.canal!.platformFijo).toBeCloseTo(0.3 / 3, 9);
    expect(r.canal!.platformMensual).toBeCloseTo(39.99 + 39, 9);
  });

  it('sin tienda propia y con partes elegidas', () => {
    const e = {
      ...ESTADO_INICIAL,
      tipo: 'ecommerce' as const,
      amazon: { ...ESTADO_INICIAL.amazon, parte: 0.75 },
      tiktok: { ...ESTADO_INICIAL.tiktok, parte: 0.25 },
      tienda: { ...ESTADO_INICIAL.tienda, cual: 'ninguna' as const, activa: false },
    };
    expect(activas(e)).toEqual(['amazon', 'tiktok']);
    expect(partes(e).amazon).toBeCloseTo(0.75, 9);
    expect(aServidor(e).canal!.platformPct).toBeCloseTo(0.75 * 0.15 + 0.25 * 0.06, 9);
    expect(aServidor(e).canal!.platformMensual).toBeCloseTo(39.99, 9);
  });
});
