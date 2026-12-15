import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL, aServidor, activas, adsRecomendado, ajustarAlPais, canalListo, disponibles, partes, ponerParte, sumaPartes } from './canalVenta';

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
    const r = aServidor({ ...ESTADO_INICIAL, tipo: 'ecommerce', amazon: { ...ESTADO_INICIAL.amazon, activa: true }, tiktok: { ...ESTADO_INICIAL.tiktok, activa: true } });
    expect(r.canal!.platformPct).toBeCloseTo((0.15 + 0.06 + 0.029) / 3, 9);
    expect(r.canal!.platformFijo).toBeCloseTo(0.3 / 3, 9);
    expect(r.canal!.platformMensual).toBeCloseTo(39.99 + 39, 9);
  });

  it('sin tienda propia y con partes elegidas', () => {
    const e = {
      ...ESTADO_INICIAL,
      tipo: 'ecommerce' as const,
      amazon: { ...ESTADO_INICIAL.amazon, activa: true, parte: 0.75 },
      tiktok: { ...ESTADO_INICIAL.tiktok, activa: true, parte: 0.25 },
      tienda: { ...ESTADO_INICIAL.tienda, cual: 'ninguna' as const, activa: false },
    };
    expect(activas(e)).toEqual(['tiktok', 'amazon']);
    expect(partes(e).amazon).toBeCloseTo(0.75, 9);
    expect(aServidor(e).canal!.platformPct).toBeCloseTo(0.75 * 0.15 + 0.25 * 0.06, 9);
    expect(aServidor(e).canal!.platformMensual).toBeCloseTo(39.99, 9);
  });

  it('los marketplaces empiezan sin marcar: sólo la tienda propia', () => {
    expect(activas({ ...ESTADO_INICIAL, tipo: 'ecommerce' })).toEqual(['tienda']);
  });

  it('con dos canales, escribir la parte de uno le deja el resto al otro', () => {
    const e = { ...ESTADO_INICIAL, tipo: 'ecommerce' as const, tiktok: { ...ESTADO_INICIAL.tiktok, activa: true } };
    const r = ponerParte(e, 'tiktok', 70);
    expect(r.tiktok.parte).toBeCloseTo(0.7, 9);
    expect(r.tienda.parte).toBeCloseTo(0.3, 9);
    expect(canalListo(r)).toBe(true);
  });

  it('con tres canales las partes tienen que sumar 100 %', () => {
    const e = { ...ESTADO_INICIAL, tipo: 'ecommerce' as const, amazon: { ...ESTADO_INICIAL.amazon, activa: true }, tiktok: { ...ESTADO_INICIAL.tiktok, activa: true } };
    expect(canalListo(e)).toBe(true); // partes iguales
    const mal = ponerParte(e, 'amazon', 50);
    expect(sumaPartes(mal)).toBeCloseTo(0.5 + 2 / 3, 9);
    expect(canalListo(mal)).toBe(false);
    const bien = ponerParte(ponerParte(mal, 'tiktok', 30), 'tienda', 20);
    expect(canalListo(bien)).toBe(true);
    expect(partes(bien).amazon).toBeCloseTo(0.5, 9);
  });

  it('Amazon y TikTok Shop sólo donde existen', () => {
    expect(disponibles('us')).toEqual({ amazon: true, tiktok: true });
    expect(disponibles('CA')).toEqual({ amazon: true, tiktok: false });
    expect(disponibles('CO')).toEqual({ amazon: false, tiktok: false });
    const e = { ...ESTADO_INICIAL, tipo: 'ecommerce' as const, amazon: { ...ESTADO_INICIAL.amazon, activa: true, parte: 0.5 }, tiktok: { ...ESTADO_INICIAL.tiktok, activa: true, parte: 0.3 } };
    expect(ajustarAlPais(e, 'US')).toBe(e);
    const co = ajustarAlPais(e, 'CO');
    expect(activas(co)).toEqual(['tienda']);
    expect(canalListo(co)).toBe(true);
    expect(activas(ajustarAlPais(e, 'CA'))).toEqual(['amazon', 'tienda']);
  });

  it('recomienda la publicidad según la meta y los canales', () => {
    const tienda = { ...ESTADO_INICIAL, tipo: 'ecommerce' as const };
    expect(adsRecomendado(tienda, 50, 1000)).toEqual({ usd: 12500, pct: 0.25, ventasMeta: 50000 });
    const mezcla = { ...tienda, tiktok: { ...tienda.tiktok, activa: true, parte: 0.5 }, tienda: { ...tienda.tienda, parte: 0.5 } };
    expect(adsRecomendado(mezcla, 50, 1000)!.pct).toBeCloseTo(0.2, 9);
    const dist = { ...ESTADO_INICIAL, tipo: 'distribuidores' as const, descuentoDistribuidor: 0.3 };
    expect(adsRecomendado(dist, 50, 1000)).toEqual({ usd: 1750, pct: 0.05, ventasMeta: 35000 });
    expect(adsRecomendado(ESTADO_INICIAL, 50, 1000)).toBeNull();
  });
});
