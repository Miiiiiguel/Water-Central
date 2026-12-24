import { describe, expect, it } from 'vitest';
import { CATALOG, PLAN_IDS, copDisplay, enVenta, priceOf, usdCentsToCopCents } from './catalog';
import { buildSystemPrompt } from './chat';

// El catálogo es lo que le cobra a un cliente real. Estas pruebas fijan
// los números que ya están publicados en la web: si alguien toca la tasa
// o el redondeo, se entera acá y no en el extracto bancario.

describe('de dólares a pesos', () => {
  it('9.99 dólares son los $39.900 que dice la web', () => {
    expect(usdCentsToCopCents(999, 4000)).toBe(3_990_000);
    expect(copDisplay(3_990_000)).toBe('$39.900 COP');
  });

  it('redondea hacia abajo a la centena, nunca hacia arriba', () => {
    // 9.99 × 4000 = 39.960 pesos. Al alza serían $40.000: un peso más
    // caro que el precio publicado, en todas las compras.
    expect(usdCentsToCopCents(999, 4000) / 100).toBe(39_900);
    expect(usdCentsToCopCents(49900, 4000) / 100).toBe(1_996_000);
  });

  it('la tasa se puede cambiar sin tocar el código', () => {
    expect(priceOf('analisis_mercado', { USD_COP_RATE: '4500' })!.amountInCents / 100).toBe(2_245_500);
  });

  it('un precio fijado en pesos manda sobre la conversión', () => {
    const price = priceOf('creditos_marco_polo', { PRICE_CREDITOS_MARCO_POLO_COP: '50000' })!;
    expect(price.amountInCents).toBe(5_000_000);
    expect(price.displayCop).toBe('$50.000 COP');
  });
});

describe('el catálogo', () => {
  it('cobra en pesos, siempre', () => {
    for (const plan of PLAN_IDS) {
      const price = priceOf(plan, {});
      if (price) expect(price.currency, plan).toBe('COP');
    }
  });

  it('el plan a medida no tiene precio, y por eso no se puede comprar de un botón', () => {
    expect(CATALOG.acompanamiento.usdCents).toBeNull();
    expect(priceOf('acompanamiento', {})).toBeNull();
  });

  it('todo lo demás sí tiene precio', () => {
    for (const plan of PLAN_IDS) {
      if (plan === 'acompanamiento') continue;
      expect(priceOf(plan, {}), plan).not.toBeNull();
    }
  });

  it('el paquete de consultas promete en la etiqueta lo que entrega', () => {
    const credits = CATALOG.creditos_marco_polo.grants!.researchCredits;
    expect(CATALOG.creditos_marco_polo.label).toContain(String(credits));
    expect(CATALOG.creditos_marco_polo.labelEn).toContain(String(credits));
  });
});

describe('los tokens', () => {
  // La academia regala tokens, pero no es un paquete de tokens.
  const paquetes = PLAN_IDS.filter((p) => p !== 'academia' && CATALOG[p].grants?.researchCredits);

  it('cada paquete promete en la etiqueta los tokens que entrega', () => {
    for (const p of paquetes) {
      const n = CATALOG[p].grants!.researchCredits;
      expect(CATALOG[p].label, p).toContain(`${n} tokens`);
      expect(CATALOG[p].labelEn, p).toContain(`${n} tokens`);
    }
  });

  it('el token sale más barato cuanto más grande es el paquete', () => {
    const porToken = paquetes
      .filter(enVenta)
      .map((p) => ({ n: CATALOG[p].grants!.researchCredits, usd: CATALOG[p].usdCents! / 100 }))
      .sort((a, b) => a.n - b.n)
      .map((x) => x.usd / x.n);
    for (let i = 1; i < porToken.length; i++) expect(porToken[i]).toBeLessThan(porToken[i - 1]);
  });

  it('cada plan dice en la etiqueta cuántos tokens trae en total', () => {
    const planes = PLAN_IDS.filter((p) => CATALOG[p].grants?.tokenPlan);
    expect(planes.length).toBeGreaterThanOrEqual(3);
    for (const p of planes) {
      const { monthlyTokens, months } = CATALOG[p].grants!.tokenPlan!;
      expect(CATALOG[p].label, p).toContain(`${monthlyTokens * months} tokens`);
      expect(CATALOG[p].labelEn, p).toContain(`${monthlyTokens * months} tokens`);
    }
  });

  it('los que se venden hoy: 10, 50 y 100 tokens a USD 19.90, 85 y 150', () => {
    const venta = paquetes.filter(enVenta).map((p) => [CATALOG[p].grants!.researchCredits, CATALOG[p].usdCents]);
    expect(venta.sort((a, b) => a[0]! - b[0]!)).toEqual([[10, 1990], [50, 8500], [100, 15000]]);
    expect(PLAN_IDS.filter((p) => CATALOG[p].grants?.tokenPlan && enVenta(p))).toEqual(['plan_completo']);
  });

  it('los servicios: diagnóstico USD 69, canales 499 / 499 / 1200', () => {
    expect(CATALOG.diagnostico_madurez.usdCents).toBe(6900);
    expect(CATALOG.analisis_mercado.usdCents).toBe(49900);
    expect(CATALOG.estructuracion_canal.usdCents).toBe(49900);
    expect(CATALOG.plan_completo.usdCents).toBe(120000);
  });

  it('el paquete de 50 conserva su id: ya hay pagos registrados con ese nombre', () => {
    expect(CATALOG.creditos_marco_polo.grants!.researchCredits).toBe(50);
  });
});

describe('el guion de Marco Polo', () => {
  const prompt = buildSystemPrompt();

  it('nunca nombra de dónde salen los datos', () => {
    // Si un cliente aprende el nombre del proveedor, se va directo a
    // contratarlo. Esta es la prueba que impide que se le escape.
    expect(prompt.toLowerCase()).not.toContain('kalodata');
    expect(prompt.toLowerCase()).not.toContain('sicex');
  });

  it('lleva los precios del catálogo, no una copia vieja', () => {
    expect(prompt).toContain('100 tokens');
    expect(prompt).toContain('USD 69');
    expect(prompt).toContain('USD 19.90');
    expect(prompt).toContain('USD 499');
    expect(prompt).toContain('USD 1200');
    expect(prompt).not.toContain('600 tokens');
    expect(prompt).not.toContain('6.90');
  });

  it('le prohíbe inventar', () => {
    expect(prompt).toMatch(/nunca inventes/i);
  });
});
