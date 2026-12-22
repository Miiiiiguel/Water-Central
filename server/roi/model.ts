import { promoDelMes, type Promociones } from '../../client/src/lib/temporadas';
// Financial model behind the ROI calculator.
//
// This is Easycomex's own model, ported verbatim from the spreadsheet
// logic: the ramps, the tariffs, the growth assumptions and the order of
// operations are exactly as the team defined them. Keep it that way —
// the numbers a client sees here are the ones the team will defend in a
// meeting, so a "small improvement" to a formula is a bug.
//
// Everything is pure: no DOM, no fetch, no formatting. That is what lets
// server/roi/model.test.ts check the money math.
//
// It lives on the server on purpose: the ramps, the fixed costs and the
// reciprocal surcharge are Easycomex's know-how. The browser sends the
// client's numbers to /api/roi/proyeccion (server/roi/route.ts) and gets
// back results, never these assumptions.
//
// Tariffs: when the client picks their HTS code, the duty is the real
// rate of that code in the loaded US tariff schedule (lib/tasaArancel.ts
// turns it into dollars per unit). Without a code, the team's original
// assumption (8% unless the product qualifies) still applies, so the
// default projection is unchanged.

import { derechoPorUnidad, type Tasa } from '../../client/src/lib/tasaArancel';

// ---------------------------------------------------------------------
// Fixed assumptions (Easycomex's model, not user-editable in the UI)
// ---------------------------------------------------------------------

/** Units sold per month, year 1: slow and steady. */
export const CONS_UNITS_Y1 = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200];
/** Units sold per month, year 1: campaign peaks in the second half. */
export const OPT_UNITS_Y1 = [100, 300, 500, 800, 1100, 1300, 1500, 2000, 2300, 2500, 3000, 2000];
export const CONS_UNITS_Y2 = [800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
export const OPT_UNITS_Y2 = [2000, 2300, 2500, 2700, 3000, 3200, 3500, 3700, 3800, 4100, 4500, 4000];

/**
 * The sales ramps, sized to the client's goal: `unitsMonth` is how many
 * units a month they expect to be selling once the first year is done
 * (the conservative month 12). Every ramp keeps its shape and scales by
 * the same factor; null keeps the reference ramps (1,200 a month).
 */
export function salesRamps(unitsMonth: number | null) {
  const factor = unitsMonth && unitsMonth > 0 ? unitsMonth / CONS_UNITS_Y1[11] : 1;
  const scale = (arr: number[]) => arr.map((u) => Math.max(1, Math.round(u * factor)));
  return { cons1: scale(CONS_UNITS_Y1), opt1: scale(OPT_UNITS_Y1), cons2: scale(CONS_UNITS_Y2), opt2: scale(OPT_UNITS_Y2) };
}

/**
 * The first shipment that goes with that goal: the first three months of
 * conservative sales (the start-up capital also covers three months of
 * marketing).
 */
export function firstShipment(unitsMonth: number): number {
  return salesRamps(unitsMonth).cons1.slice(0, 3).reduce((a, b) => a + b, 0);
}

/** Monthly contingency budget. */
export const IMPREV_Y1 = [500, 500, 500, 500, 500, 500, 600, 600, 600, 600, 600, 600];
export const IMPREV_Y2 = [600, 600, 700, 700, 700, 700, 700, 700, 700, 700, 700, 700];

export const FREIGHT_USD_KG = 6.9;
/** Above this price the seller absorbs domestic US shipping. */
export const FREE_SHIP_THRESHOLD = 35;
export const DOMESTIC_SHIP = 7;

/** Additional US surcharge on the production cost for a Colombian product. The real one, by origin, is set in server/roi/recargos.ts. */
export const RECIPROCAL_TARIFF = 0.125;
/** Only charged when the product does NOT qualify under a trade agreement. */
export const TRADE_AGREEMENT_TARIFF = 0.08;

/** Extra ad spend from month 4, as a share of the previous month's revenue. */
export const ADS_INCREMENT_Y1 = 0.08;
export const PRICE_GROWTH_Y2 = 0.04;
export const COST_GROWTH_Y2 = 0.06;
/** Year 2 ad spend, as a share of revenue. */
export const ADS_PCT_Y2 = 0.06;

/** Inventory handling and prep, per unit. */
export const WAREHOUSING = { conservador: 3.5, optimista: 3.0 } as const;

export type Scenario = 'conservador' | 'optimista';

// ---------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------

export interface RoiInputs {
  /** Selling price in the US, USD. */
  price: number;
  /** Production cost in Latin America, USD. */
  cost: number;
  /** Packed weight per unit, grams. */
  weightG: number;
  /** Initial inventory, units. */
  lot: number;
  /**
   * Units a month the client expects to sell once the first year is done.
   * Sizes the sales ramps (see salesRamps); null keeps the reference ones.
   */
  unitsMonth: number | null;
  /** Returns, as a fraction of price (0.02 = 2%). */
  returnsPct: number;
  /** Marketplace commission, as a fraction of price. */
  platformPct: number;
  /** Fixed fee per order on the sales channel (payment gateway), USD. */
  platformFixed: number;
  /** Monthly fees of the sales channel (Amazon plan, Shopify plan…), USD. */
  platformMonthly: number;
  /** Sales-network commission, as a fraction of price. */
  ugcPct: number;
  /** True when the product qualifies under a trade agreement (no extra tariff). */
  meetsAgreement: boolean;
  /** Reciprocal / additional surcharge on the production cost, as a fraction. */
  reciprocalPct: number;
  /**
   * The HTS code the client picked and the rate that applies to it (the
   * general one, or the preferential one when the product qualifies).
   * Null: the team's 8% assumption is used instead.
   */
  hts: { codigo: string; tasa: Tasa } | null;
  /** Liters per unit, for rates charged per liter. */
  litersPerUnit: number;
  /**
   * Real US domestic shipping per order, USD, quoted from the client's
   * warehouse ZIP. Null: the team's fixed DOMESTIC_SHIP is used.
   */
  domesticShipUsd: number | null;
  /**
   * What the duty is charged on in the destination: 'fob' (the US: the
   * product's value) or 'cif' (UK, EU: product + international freight).
   */
  dutyBase: 'fob' | 'cif';
  /**
   * Discounts on special dates (Black Friday, Prime Day...): that month
   * the price drops and more units sell. Null: no promotions.
   */
  promos: Promociones | null;
  /** Monthly budgets, USD. */
  adsBudget: number;
  contentBudget: number;
  channelBudget: number;
}

export const DEFAULT_INPUTS: RoiInputs = {
  price: 54.9,
  cost: 12,
  weightG: 350,
  lot: 500,
  unitsMonth: null,
  returnsPct: 0.02,
  platformPct: 0.07,
  platformFixed: 0,
  platformMonthly: 0,
  ugcPct: 0.15,
  meetsAgreement: false,
  reciprocalPct: RECIPROCAL_TARIFF,
  hts: null,
  litersPerUnit: 0,
  domesticShipUsd: null,
  dutyBase: 'fob',
  promos: null,
  adsBudget: 999,
  contentBudget: 600,
  channelBudget: 999,
};

// ---------------------------------------------------------------------
// Per-unit cost
// ---------------------------------------------------------------------

export interface CostBreakdown {
  price: number;
  product: number;
  reciprocalTariff: number;
  freight: number;
  domesticShip: number;
  tradeTariff: number;
  returns: number;
  platform: number;
  warehousing: number;
  channel: number;
  ads: number;
  content: number;
  ugc: number;
  total: number;
}

/**
 * Cost of selling one unit in a month where `units` were sold.
 *
 * The fixed monthly budgets (ads, content, channel) are spread across the
 * units of that month, which is why the per-unit cost falls as volume
 * grows — that effect is the whole point of the model.
 */
export function costBreakdown(units: number, inp: RoiInputs, warehousing: number, totalFreight: number): CostBreakdown {
  const freightPerUnit = totalFreight / inp.lot;
  const domesticShip = inp.price >= FREE_SHIP_THRESHOLD ? inp.domesticShipUsd ?? DOMESTIC_SHIP : 0;
  const tradeAgreement = dutyPerUnit(inp);

  const b: CostBreakdown = {
    price: inp.price,
    product: inp.cost,
    reciprocalTariff: inp.cost * inp.reciprocalPct,
    freight: freightPerUnit,
    domesticShip,
    tradeTariff: tradeAgreement,
    returns: inp.price * inp.returnsPct,
    platform: inp.price * inp.platformPct + inp.platformFixed + inp.platformMonthly / units,
    warehousing,
    channel: inp.channelBudget / units,
    ads: inp.adsBudget / units,
    content: inp.contentBudget / units,
    ugc: inp.price * inp.ugcPct,
    total: 0,
  };

  b.total =
    b.product + b.reciprocalTariff + b.freight + b.domesticShip + b.tradeTariff +
    b.returns + b.platform + b.warehousing + b.channel + b.ads + b.content + b.ugc;

  return b;
}

/**
 * Import duty per unit. With an HTS code: that code's rate on the
 * production cost (and weight or volume for specific rates). A rate that
 * cannot be computed from one price (garment ensembles, watches priced
 * per part) uses the 8 % estimate and the page says it must be confirmed.
 * In a CIF destination (UK, EU) the rate applies to the product plus the
 * international freight per unit, which is how those customs value goods.
 */
export function dutyPerUnit(inp: RoiInputs): number {
  if (!inp.hts) return inp.meetsAgreement ? 0 : inp.cost * TRADE_AGREEMENT_TARIFF;
  const freightPerUnit = inp.dutyBase === 'cif' ? totalFreightFor(inp) / inp.lot : 0;
  const valor = inp.cost + freightPerUnit;
  const d = derechoPorUnidad(inp.hts.tasa, { valor, pesoKg: inp.weightG / 1000, litros: inp.litersPerUnit });
  // A rate that cannot be computed (compound, or missing the volume) is
  // never a silent $0: the estimate stands in until it is confirmed.
  return d.calculable ? d.usd : valor * TRADE_AGREEMENT_TARIFF;
}

export function costPerUnit(units: number, inp: RoiInputs, warehousing: number, totalFreight: number): number {
  return costBreakdown(units, inp, warehousing, totalFreight).total;
}

/**
 * El punto de equilibrio: las unidades al mes desde las que el MES
 * completo cierra en positivo con al menos `retornoMin` (1 %) sobre lo
 * que se gastó, con el precio normal (sin fechas especiales). Cuenta lo
 * mismo que la fila "Utilidad o pérdida del mes" de un mes ya en marcha:
 * el costo de las unidades (con los presupuestos fijos repartidos), la
 * publicidad adicional (8 % de las ventas, desde el mes 4) y los
 * imprevistos del mes (el más alto del año 1). Null si ni con infinitas
 * unidades se llega.
 */
export function resultadoMesRegular(u: number, inp: RoiInputs, warehousing: number, totalFreight: number) {
  const ventas = inp.price * u;
  const egresos = costPerUnit(u, inp, warehousing, totalFreight) * u + ventas * ADS_INCREMENT_Y1 + Math.max(...IMPREV_Y1);
  return { ventas, egresos, utilidad: ventas - egresos };
}

export function unidadesEquilibrio(inp: RoiInputs, warehousing: number, totalFreight: number, retornoMin = 0.01): number | null {
  const fijo = inp.platformMonthly + inp.channelBudget + inp.adsBudget + inp.contentBudget;
  const variable = costPerUnit(1, inp, warehousing, totalFreight) - fijo;
  const k = 1 + retornoMin;
  // Lo que deja cada unidad extra, ya con el 1 % exigido sobre lo gastado.
  const margen = inp.price - k * (variable + inp.price * ADS_INCREMENT_Y1);
  if (margen <= 0) return null;
  const cumple = (n: number) => {
    const r = resultadoMesRegular(n, inp, warehousing, totalFreight);
    return r.egresos > 0 ? r.utilidad / r.egresos >= retornoMin : true;
  };
  let u = Math.max(1, Math.ceil((k * (fijo + Math.max(...IMPREV_Y1))) / margen));
  // Ajuste por redondeo: el menor entero que cumple.
  for (let i = 0; i < 10_000 && u > 1 && cumple(u - 1); i++) u--;
  for (let i = 0; i < 10_000 && !cumple(u); i++) u++;
  return cumple(u) ? u : null;
}

/** El primer mes del año 1 que cierra con al menos `retornoMin` sobre lo gastado (índice desde 0), o null. */
export function mesEquilibrio(y: Pick<YearOne, 'profitMonth' | 'egresosArr'>, retornoMin = 0.01): number | null {
  const i = y.profitMonth.findIndex((ut, k) => y.egresosArr[k] > 0 && ut / y.egresosArr[k] >= retornoMin);
  return i < 0 ? null : i;
}

// ---------------------------------------------------------------------
// Year 1 / Year 2
// ---------------------------------------------------------------------

export interface YearOne {
  revenue: number;
  egresos: number;
  utilidad: number;
  saldo: number[];
  month7Cost: number;
  units: number[];
  ticket: number[];
  revenueArr: number[];
  cogsArr: number[];
  adsIncrArr: number[];
  imprevArr: number[];
  egresosArr: number[];
  costUnit: number[];
  profitUnit: number[];
  profitMonth: number[];
  roiUnit: number[];
  breakdown: CostBreakdown[];
}

export function computeYear1(unitsArr: number[], inp: RoiInputs, warehousing: number, totalFreight: number): YearOne {
  const revenue: number[] = [];
  const cogs: number[] = [];
  const adsIncrArr: number[] = [];
  const egresos: number[] = [];
  const utilidad: number[] = [];
  const saldo: number[] = [];
  const costUnitArr: number[] = [];
  const profitUnitArr: number[] = [];
  const roiUnitArr: number[] = [];
  const breakdownArr: CostBreakdown[] = [];
  let acc = 0;

  const tickets: number[] = [];
  const unidades: number[] = [];

  for (let i = 0; i < unitsArr.length; i++) {
    // A special-date month: lower price, more units. The price-based costs
    // (commissions, returns, duty base stays on cost) follow the lower price.
    const promo = promoDelMes(inp.promos, i);
    const u = Math.round(unitsArr[i] * promo.alza);
    const price = inp.price * (1 - promo.descuento);
    const inpMes = promo.descuento ? { ...inp, price } : inp;
    const rev = price * u;
    const bd = costBreakdown(u, inpMes, warehousing, totalFreight);
    const cpu = bd.total;
    const cg = cpu * u;
    // Extra ad spend kicks in from month 4, based on last month's revenue.
    const adsIncr = i >= 3 ? revenue[i - 1] * ADS_INCREMENT_Y1 : 0;
    const eg = cg + adsIncr + IMPREV_Y1[i];
    const ut = rev - eg;
    acc += ut;

    revenue.push(rev);
    cogs.push(cg);
    adsIncrArr.push(adsIncr);
    egresos.push(eg);
    utilidad.push(ut);
    saldo.push(acc);
    costUnitArr.push(cpu);
    profitUnitArr.push(price - cpu);
    roiUnitArr.push(cpu > 0 ? (price - cpu) / cpu : 0);
    breakdownArr.push(bd);
    tickets.push(price);
    unidades.push(u);
  }

  return {
    revenue: revenue.reduce((a, b) => a + b, 0),
    egresos: egresos.reduce((a, b) => a + b, 0),
    utilidad: acc,
    saldo,
    // Year 2 grows from the month-7 cost, where the model is "matured".
    // (Without the promotion: a regular month.)
    month7Cost: costPerUnit(unitsArr[6], inp, warehousing, totalFreight),
    units: unidades,
    ticket: tickets,
    revenueArr: revenue,
    cogsArr: cogs,
    adsIncrArr,
    imprevArr: IMPREV_Y1,
    egresosArr: egresos,
    costUnit: costUnitArr,
    profitUnit: profitUnitArr,
    profitMonth: utilidad,
    roiUnit: roiUnitArr,
    breakdown: breakdownArr,
  };
}

export interface YearTwo {
  revenue: number;
  egresos: number;
  utilidad: number;
  units: number[];
  ticket: number[];
  revenueArr: number[];
  cogsArr: number[];
  adsIncrArr: number[];
  imprevArr: number[];
  egresosArr: number[];
  profitMonth: number[];
  saldo: number[];
}

export function computeYear2(unitsArr: number[], inp: RoiInputs, month7Cost: number): YearTwo {
  const baseCost = month7Cost * (1 + COST_GROWTH_Y2);
  const ticket2 = inp.price * (1 + PRICE_GROWTH_Y2);

  const revenueArr: number[] = [];
  const cogsArr: number[] = [];
  const adsArr: number[] = [];
  const egresosArr: number[] = [];
  const utilidadArr: number[] = [];
  const saldoArr: number[] = [];
  let revenue = 0;
  let egresos = 0;
  let acc = 0;

  const tickets: number[] = [];
  const unidades: number[] = [];

  for (let i = 0; i < unitsArr.length; i++) {
    // Year 2 is months 13-24: the same calendar months as year 1.
    const promo = promoDelMes(inp.promos, i);
    const u = Math.round(unitsArr[i] * promo.alza);
    const ticket = ticket2 * (1 - promo.descuento);
    const rev = ticket * u;
    const cg = baseCost * u;
    const ads = rev * ADS_PCT_Y2;
    const eg = cg + ads + IMPREV_Y2[i];
    const ut = rev - eg;
    acc += ut;
    revenue += rev;
    egresos += eg;

    revenueArr.push(rev);
    cogsArr.push(cg);
    adsArr.push(ads);
    egresosArr.push(eg);
    utilidadArr.push(ut);
    saldoArr.push(acc);
    tickets.push(ticket);
    unidades.push(u);
  }

  return {
    revenue,
    egresos,
    utilidad: revenue - egresos,
    units: unidades,
    ticket: tickets,
    revenueArr,
    cogsArr,
    adsIncrArr: adsArr,
    imprevArr: IMPREV_Y2,
    egresosArr,
    profitMonth: utilidadArr,
    saldo: saldoArr,
  };
}

// ---------------------------------------------------------------------
// Start-up capital
// ---------------------------------------------------------------------

export interface Investment {
  productCost: number;
  logistics: number;
  marketing3: number;
  total: number;
}

export function computeInvestment(inp: RoiInputs, totalFreight: number): Investment {
  const productCost = inp.lot * inp.cost;
  const logistics = totalFreight + WAREHOUSING.conservador * inp.lot;
  const marketing3 = (inp.channelBudget + inp.adsBudget + inp.contentBudget) * 3;
  return { productCost, logistics, marketing3, total: productCost + logistics + marketing3 };
}

/** Total outbound freight for the initial lot, USD. */
export function totalFreightFor(inp: RoiInputs): number {
  return ((inp.lot * inp.weightG) / 1000) * FREIGHT_USD_KG;
}

/** 1-based month in which the running balance first reaches `threshold`. */
export function findMonth(saldo: number[], threshold: number): number | null {
  for (let i = 0; i < saldo.length; i++) if (saldo[i] >= threshold) return i + 1;
  return null;
}

// ---------------------------------------------------------------------
// One call that produces everything the page renders
// ---------------------------------------------------------------------

export interface RoiProjection {
  cons1: YearOne;
  opt1: YearOne;
  cons2: YearTwo;
  opt2: YearTwo;
  investment: Investment;
  totalFreight: number;
}

export function project(inp: RoiInputs): RoiProjection {
  const totalFreight = totalFreightFor(inp);
  const ramps = salesRamps(inp.unitsMonth);
  const cons1 = computeYear1(ramps.cons1, inp, WAREHOUSING.conservador, totalFreight);
  const opt1 = computeYear1(ramps.opt1, inp, WAREHOUSING.optimista, totalFreight);
  return {
    cons1,
    opt1,
    cons2: computeYear2(ramps.cons2, inp, cons1.month7Cost),
    opt2: computeYear2(ramps.opt2, inp, opt1.month7Cost),
    investment: computeInvestment(inp, totalFreight),
    totalFreight,
  };
}
