import { describe, expect, it } from 'vitest';
import { ESTADO_INICIAL, aServidor, activas, adsRecomendado, ajustarAlPais, canalDelPais, canalListo, disponibles, partes, ponerParte, prender, sumaPartes } from './canalVenta';

/** La tienda propia sola (sin TikTok Shop), como en un país sin marketplaces. */
const SOLO_TIENDA = canalDelPais('CO');

describe('canal de ventas (navegador)', () => {
  it('arranca en e-commerce: TikTok Shop 90 % y la página propia 10 %, Amazon sin marcar', () => {
    expect(ESTADO_INICIAL.tipo).toBe('ecommerce');
    expect(activas(ESTADO_INICIAL)).toEqual(['tiktok', 'tienda']);
    expect(partes(ESTADO_INICIAL).tiktok).toBeCloseTo(0.9, 9);
    expect(partes(ESTADO_INICIAL).tienda).toBeCloseTo(0.1, 9);
    expect(canalListo(ESTADO_INICIAL)).toBe(true);
    expect(aServidor(ESTADO_INICIAL).canal!.platformPct).toBeCloseTo(0.9 * 0.06 + 0.1 * 0.029, 9);
  });

  it('sin TikTok Shop en el país, la página propia queda con el 100 %', () => {
    expect(activas(SOLO_TIENDA)).toEqual(['tienda']);
    expect(SOLO_TIENDA.tienda.parte).toBe(1);
    expect(activas(canalDelPais('CA'))).toEqual(['tienda']); // Amazon existe, pero es opcional
  });

  it('prender Amazon lo suma en 0 % sin tocar lo demás; apagarlo devuelve su parte a la página', () => {
    const con = prender(ESTADO_INICIAL, 'amazon', true);
    expect(activas(con)).toEqual(['tiktok', 'amazon', 'tienda']);
    expect(con.amazon.parte).toBe(0);
    expect(con.tiktok.parte).toBeCloseTo(0.9, 9);
    expect(canalListo(con)).toBe(true);
    const r = prender(ponerParte(ponerParte(con, 'amazon', 20), 'tiktok', 70), 'amazon', false);
    expect(r.tiktok.parte).toBeCloseTo(0.7, 9);
    expect(r.tienda.parte).toBeCloseTo(0.3, 9);
    expect(canalListo(r)).toBe(true);
  });

  it('sin página propia, su parte pasa a TikTok Shop; cambiar de Shopify a otra no mueve las partes', () => {
    const sin = prender(ESTADO_INICIAL, 'tienda', false, { cual: 'ninguna' });
    expect(activas(sin)).toEqual(['tiktok']);
    expect(sin.tiktok.parte).toBe(1);
    const otra = prender(ESTADO_INICIAL, 'tienda', true, { cual: 'otra' });
    expect(otra.tienda.parte).toBeCloseTo(0.1, 9);
    expect(otra.tiktok.parte).toBeCloseTo(0.9, 9);
  });

  it('distribuidores manda su descuento como comisión de la red y nada de plataforma', () => {
    const r = aServidor({ ...ESTADO_INICIAL, tipo: 'distribuidores', descuentoDistribuidor: 0.35 });
    expect(r.ugcPct).toBe(0.35);
    expect(r.canal).toMatchObject({ tipo: 'distribuidores', platformPct: 0, platformFijo: 0, platformMensual: 0 });
  });

  it('e-commerce con Amazon, TikTok y Shopify a partes iguales promedia comisiones y suma mensualidades', () => {
    const r = aServidor({ ...ESTADO_INICIAL, amazon: { ...ESTADO_INICIAL.amazon, activa: true, parte: null }, tiktok: { ...ESTADO_INICIAL.tiktok, parte: null }, tienda: { ...ESTADO_INICIAL.tienda, parte: null } });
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

  it('con dos canales, escribir la parte de uno le deja el resto al otro', () => {
    const r = ponerParte(ESTADO_INICIAL, 'tiktok', 70);
    expect(r.tiktok.parte).toBeCloseTo(0.7, 9);
    expect(r.tienda.parte).toBeCloseTo(0.3, 9);
    expect(canalListo(r)).toBe(true);
  });

  it('con tres canales las partes tienen que sumar 100 %', () => {
    const e = prender(ESTADO_INICIAL, 'amazon', true);
    expect(canalListo(e)).toBe(true); // 90 + 10 + 0
    const mal = ponerParte(e, 'amazon', 50);
    expect(sumaPartes(mal)).toBeCloseTo(1.5, 9);
    expect(canalListo(mal)).toBe(false);
    const bien = ponerParte(ponerParte(mal, 'tiktok', 30), 'tienda', 20);
    expect(canalListo(bien)).toBe(true);
    expect(partes(bien).amazon).toBeCloseTo(0.5, 9);
  });

  it('Amazon y TikTok Shop sólo donde existen', () => {
    expect(disponibles('us')).toEqual({ amazon: true, tiktok: true });
    expect(disponibles('CA')).toEqual({ amazon: true, tiktok: false });
    expect(disponibles('CO')).toEqual({ amazon: false, tiktok: false });
    expect(ajustarAlPais(ESTADO_INICIAL, 'US')).toBe(ESTADO_INICIAL);
    const e = prender(ESTADO_INICIAL, 'amazon', true);
    const co = ajustarAlPais(e, 'CO');
    expect(activas(co)).toEqual(['tienda']);
    expect(canalListo(co)).toBe(true);
    const ca = ajustarAlPais(e, 'CA');
    expect(activas(ca)).toEqual(['amazon', 'tienda']);
    expect(ca.tienda.parte).toBe(1);
    expect(canalListo(ca)).toBe(true);
    expect(ajustarAlPais(e, 'ES').tiktok.parte).toBeCloseTo(0.9, 9);
  });

  it('recomienda la publicidad según la meta y los canales', () => {
    const tienda = SOLO_TIENDA;
    expect(adsRecomendado(tienda, 50, 1000)).toEqual({ usd: 12500, pct: 0.25, ventasMeta: 50000 });
    const mezcla = { ...tienda, tiktok: { ...tienda.tiktok, activa: true, parte: 0.5 }, tienda: { ...tienda.tienda, parte: 0.5 } };
    expect(adsRecomendado(mezcla, 50, 1000)!.pct).toBeCloseTo(0.2, 9);
    const dist = { ...ESTADO_INICIAL, tipo: 'distribuidores' as const, descuentoDistribuidor: 0.3 };
    expect(adsRecomendado(dist, 50, 1000)).toEqual({ usd: 1750, pct: 0.05, ventasMeta: 35000 });
    expect(adsRecomendado({ ...ESTADO_INICIAL, tipo: null }, 50, 1000)).toBeNull();
  });
});
