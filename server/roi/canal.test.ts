import { describe, expect, it } from 'vitest';
import { aInputs, entradaSchema } from './route';
import { costBreakdown } from './model';

const BASE = {
  price: 50, cost: 12, weightG: 350, lot: 500, returnsPct: 0.02, ugcPct: 0.15, meetsAgreement: false,
  litersPerUnit: 0, domesticShipUsd: null, adsBudget: 999, contentBudget: 600, channelBudget: 999,
  destino: 'US', origen: 'CO', hts: null,
};

describe('canal de ventas', () => {
  it('una página vieja (sin canal) sigue con el 7 % de siempre', () => {
    const inp = aInputs(entradaSchema.parse(BASE));
    expect(inp.platformPct).toBe(0.07);
    expect(inp.platformFixed).toBe(0);
    expect(inp.platformMonthly).toBe(0);
  });

  it('e-commerce: comisión, cargo fijo por pedido y mensualidades repartidas en las unidades del mes', () => {
    const inp = aInputs(entradaSchema.parse({ ...BASE, canal: { tipo: 'ecommerce', platformPct: 0.15, platformFijo: 0.3, platformMensual: 79 } }));
    const b = costBreakdown(100, inp, 0, 0);
    expect(b.platform).toBeCloseTo(50 * 0.15 + 0.3 + 79 / 100, 9);
  });

  it('distribuidores: sin plataforma ni envío pedido a pedido', () => {
    const inp = aInputs(entradaSchema.parse({ ...BASE, ugcPct: 0.3, canal: { tipo: 'distribuidores', platformPct: 0, platformFijo: 0, platformMensual: 0 } }));
    const b = costBreakdown(100, inp, 0, 0);
    expect(b.platform).toBe(0);
    expect(b.domesticShip).toBe(0);
    expect(b.ugc).toBeCloseTo(15, 9);
  });

  it('rechaza comisiones imposibles', () => {
    expect(entradaSchema.safeParse({ ...BASE, canal: { platformPct: 2, platformFijo: 0, platformMensual: 0 } }).success).toBe(false);
  });
});
