// Cliente de la API de Siigo Nube (https://developers.siigo.com) para facturar los pedidos de la tienda.
// Credenciales: Siigo Nube → Alianzas → "Mi Credencial API" (usuario + access key). Solo por variables de entorno.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const BASE = (env.SIIGO_API_BASE || 'https://api.siigo.com').replace(/\/$/, '');
const USER = (env.SIIGO_USERNAME || '').trim();
const KEY = (env.SIIGO_ACCESS_KEY || '').trim();
const PARTNER = (env.SIIGO_PARTNER_ID || 'USACARGOSSHOP').replace(/[^A-Za-z0-9]/g, '').slice(0, 100) || 'USACARGOSSHOP';
const GAP_MS = Number(env.SIIGO_GAP_MS ?? 700); // ≈85 llamadas/min; el límite de Siigo es 100/min
const TIMEOUT_MS = 120_000; // Siigo recomienda esperar hasta 120 s

export const configured = () => !!(USER && KEY);
export const account = () => ({ username: USER ? USER.replace(/^(.{2})[^@]*/, '$1…') : '', partnerId: PARTNER, base: BASE });

export class SiigoError extends Error {
  constructor(message, { status = 0, code = '', errors = [] } = {}) { super(message); this.status = status; this.code = code; this.errors = errors; }
  // Errores de red, límite de velocidad o fallas de Siigo: se pueden reintentar con la misma llave de idempotencia
  get transient() { return !this.status || this.status === 429 || this.status >= 500; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errText = j => (Array.isArray(j?.Errors) && j.Errors.length)
  ? j.Errors.map(e => [e.Message || e.Code, e.Params?.length ? `(${e.Params.join(', ')})` : ''].filter(Boolean).join(' ')).join(' · ')
  : (j?.message || j?.Message || j?.error || '');

// ---------- Autenticación (token por 24 h) ----------
let token = '', tokenExp = 0, tokenP = null;
async function auth(force = false) {
  if (!configured()) throw new SiigoError('Faltan las credenciales de Siigo (SIIGO_USERNAME y SIIGO_ACCESS_KEY).', { code: 'not_configured' });
  if (!force && token && Date.now() < tokenExp) return token;
  tokenP ??= (async () => {
    try {
      const r = await fetch(`${BASE}/auth`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Partner-Id': PARTNER },
        body: JSON.stringify({ username: USER, access_key: KEY }), signal: AbortSignal.timeout(30_000),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.access_token) throw new SiigoError(r.status === 401 || r.status === 400 ? 'Siigo rechazó las credenciales. Revisa el usuario y la access key.' : `No se pudo iniciar sesión en Siigo (${r.status}). ${errText(j)}`.trim(), { status: r.status, code: 'auth' });
      token = j.access_token;
      tokenExp = Date.now() + Math.max(60, (Number(j.expires_in) || 86400) - 600) * 1000;
      return token;
    } catch (e) { throw e instanceof SiigoError ? e : new SiigoError(`No hay conexión con Siigo: ${e.message}`, { code: 'network' }); }
    finally { tokenP = null; }
  })();
  return tokenP;
}

// ---------- Llamadas (en fila, respetando el límite de velocidad) ----------
let gate = Promise.resolve(), last = 0;
function queued(fn) {
  const run = gate.then(async () => { const wait = last + GAP_MS - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); return fn(); });
  gate = run.catch(() => {});
  return run;
}
async function call(method, url, body, { idem, tries = 3 } = {}) {
  let refreshed = false;
  for (let attempt = 1; ; attempt++) {
    const t = await auth();
    let r, j;
    try {
      r = await queued(() => fetch(`${BASE}${url}`, {
        method, signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Authorization: `Bearer ${t}`, 'Partner-Id': PARTNER, 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }));
      j = await r.json().catch(() => null);
    } catch (e) {
      // Sin respuesta: solo se reintenta si es seguro (consulta o envío con llave de idempotencia)
      if ((method === 'GET' || idem) && attempt < tries) { await sleep(1500 * attempt); continue; }
      throw new SiigoError(`Sin respuesta de Siigo: ${e.name === 'TimeoutError' ? 'tiempo de espera agotado' : e.message}`, { code: 'network' });
    }
    if (r.ok) return j;
    if (r.status === 401 && !refreshed) { refreshed = true; await auth(true); attempt--; continue; }
    if ((r.status === 429 || (r.status >= 500 && (method === 'GET' || idem))) && attempt < tries) {
      await sleep(Math.min(30_000, (Number(r.headers.get('retry-after')) || 2 ** attempt) * 1000)); continue;
    }
    const errors = Array.isArray(j?.Errors) ? j.Errors : [];
    throw new SiigoError(errText(j) || `Siigo respondió ${r.status}`, { status: r.status, code: errors[0]?.Code || '', errors });
  }
}
const list = j => Array.isArray(j) ? j : Array.isArray(j?.results) ? j.results : [];

// ---------- Catálogos (para la configuración en el panel) ----------
const cache = new Map();
async function cached(key, fn, ttl = 10 * 60_000) {
  const c = cache.get(key); if (c && c.exp > Date.now()) return c.v;
  const v = await fn(); cache.set(key, { v, exp: Date.now() + ttl }); return v;
}
export const clearCache = () => cache.clear();
export const documentTypes = () => cached('doc', async () => list(await call('GET', '/v1/document-types?type=FV')));
export const paymentTypes = () => cached('pay', async () => list(await call('GET', '/v1/payment-types?document_type=FV')));
export const taxes = () => cached('tax', async () => list(await call('GET', '/v1/taxes')));
export const users = () => cached('usr', async () => list(await call('GET', '/v1/users?page=1&page_size=100')));
export const accountGroups = () => cached('grp', async () => list(await call('GET', '/v1/account-groups')));
export async function catalogs() {
  const out = {}, errors = {};
  for (const [k, fn] of Object.entries({ documentTypes, paymentTypes, taxes, users, accountGroups })) {
    try { out[k] = await fn(); } catch (e) { out[k] = []; errors[k] = e.message; if (e.code === 'auth' || e.code === 'not_configured') throw e; }
  }
  return { ...out, errors };
}

// ---------- Ciudades (códigos DANE, exigidos por Siigo para crear clientes) ----------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIVIPOLA = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'divipola.json'), 'utf8'));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const DEPT_CODE = new Map(Object.entries(DIVIPOLA).map(([code, d]) => [norm(d.n), code]));
DEPT_CODE.set('sanandresyprovidencia', '88'); DEPT_CODE.set('sanandres', '88'); DEPT_CODE.set('bogota', '11'); DEPT_CODE.set('valle', '76');
export function cityCodes(dept, city) {
  let state = DEPT_CODE.get(norm(dept));
  const c = norm(String(city || '').replace(/\(.*?\)/g, '').split(',')[0]);
  if (!state) { // departamento desconocido: buscar la ciudad en todo el país
    const hit = Object.entries(DIVIPOLA).find(([, d]) => d.m[c]);
    state = hit ? hit[0] : '11';
  }
  const code = DIVIPOLA[state]?.m[c] || (state === '11' ? '11001' : null);
  return { country_code: 'Co', state_code: state, city_code: code || `${state}001`, exact: !!code };
}

// ---------- Cliente ----------
export const ID_TYPES = { CC: ['13', 'Cédula de ciudadanía'], NIT: ['31', 'NIT'], CE: ['22', 'Cédula de extranjería'], PA: ['41', 'Pasaporte'] };
export const FINAL_CONSUMER = '222222222222';
// Dígito de verificación DIAN de un NIT
export function nitDv(nit) {
  const w = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71], d = String(nit).replace(/\D/g, '').split('').reverse();
  const s = d.reduce((a, x, i) => a + Number(x) * w[i], 0) % 11;
  return s > 1 ? 11 - s : s;
}
export function customerFromOrder(order) {
  const c = order.customer || {};
  const type = ID_TYPES[c.doc_type] ? c.doc_type : 'CC';
  let id = type === 'PA' ? String(c.doc || '').toUpperCase().replace(/[^A-Z0-9]/g, '') : String(c.doc || '').split('-')[0].replace(/\D/g, '');
  if (type === 'NIT' && !String(c.doc).includes('-') && id.length === 10 && Number(id.slice(-1)) === nitDv(id.slice(0, 9))) id = id.slice(0, 9);
  const phone = String(c.phone || '').replace(/\D/g, '').replace(/^57(?=3\d{9}$)/, '').slice(-10);
  const words = String(c.name || '').trim().split(/\s+/).filter(Boolean);
  const cut = words.length >= 4 ? 2 : 1;
  const first = words.slice(0, cut).join(' ').slice(0, 50) || 'Cliente', lastName = words.slice(cut).join(' ').slice(0, 50);
  const final = id.length < 5;
  if (final) id = FINAL_CONSUMER;
  const company = type === 'NIT' && !final;
  const city = cityCodes(c.dept, c.city);
  return {
    final, cityExact: city.exact,
    body: {
      person_type: company ? 'Company' : 'Person',
      id_type: final ? '13' : ID_TYPES[type][0],
      identification: id,
      branch_office: 0,
      name: company ? [String(c.company || c.name).trim().slice(0, 100)] : final ? ['Consumidor', 'Final'] : [first, lastName || first],
      ...(company && c.company && c.company !== c.name ? { commercial_name: String(c.company).slice(0, 100) } : {}),
      vat_responsible: false,
      fiscal_responsibilities: [{ code: 'R-99-PN' }],
      address: { address: String(c.address || 'Sin dirección').slice(0, 256), city: { country_code: city.country_code, state_code: city.state_code, city_code: city.city_code } },
      phones: phone ? [{ indicative: '57', number: phone }] : [],
      contacts: [{ first_name: final ? 'Consumidor' : first, last_name: final ? 'Final' : lastName, email: String(c.email || '').slice(0, 100), ...(phone ? { phone: { indicative: '57', number: phone } } : {}) }],
      comments: `Cliente de la tienda en línea · pedido #${order.code}`,
    },
  };
}
export async function ensureCustomer(body) {
  const found = list(await call('GET', `/v1/customers?identification=${encodeURIComponent(body.identification)}&branch_office=0`));
  if (found.length) return { customer: found[0], created: false };
  try { return { customer: await call('POST', '/v1/customers', body), created: true }; } catch (e) {
    if (e.status === 400 && /exist/i.test(e.code + e.message)) { // creado en paralelo
      const again = list(await call('GET', `/v1/customers?identification=${encodeURIComponent(body.identification)}&branch_office=0`));
      if (again.length) return { customer: again[0], created: false };
    }
    throw e;
  }
}

// ---------- Productos ----------
const known = new Set();
export async function ensureProduct({ code, name, price, service, taxId, accountGroup }) {
  if (known.has(code)) return false;
  const found = list(await call('GET', `/v1/products?code=${encodeURIComponent(code)}`));
  if (found.some(p => p.code === code)) { known.add(code); return false; }
  if (!accountGroup) throw new SiigoError(`El producto ${code} no existe en Siigo. Créalo en Siigo Nube o elige un grupo de inventario en Facturación para crearlo automáticamente.`, { status: 400, code: 'product_missing' });
  await call('POST', '/v1/products', {
    code, name: String(name).slice(0, 100), account_group: Number(accountGroup), type: service ? 'Service' : 'Product',
    stock_control: false, active: true, tax_classification: taxId ? 'Taxed' : 'Excluded', tax_included: !!taxId,
    taxes: taxId ? [{ id: Number(taxId) }] : [],
    prices: [{ currency_code: 'COP', price_list: [{ position: 1, value: Number(price) || 0 }] }],
  });
  known.add(code); return true;
}

// ---------- Factura ----------
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const rN = (n, d) => { const f = 10 ** d; return Math.round((n + Number.EPSILON) * f) / f; };
export const todayCO = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
// Convierte los precios de la tienda (IVA incluido) en líneas de Siigo (precio antes de IVA) y calcula el total como lo hace Siigo:
// base = redondeo(cantidad × precio, 2); IVA = redondeo(base × %, 2). El cupón se reparte en el precio de cada producto.
export function invoiceLines(order, { genericCode, shipCode = 'ENVIO', taxPct = 0, shipTaxPct = 0, taxId, shipTaxId, decimals = true }) {
  const sub = order.subtotal || order.items.reduce((s, i) => s + i.price * i.qty, 0);
  const factor = sub > 0 ? Math.max(0, 1 - (order.discount || 0) / sub) : 1;
  const d = decimals ? 6 : 0;
  const lines = order.items.map(i => {
    const unit = rN(i.price * factor / (1 + taxPct / 100), d);
    return {
      code: genericCode || i.id,
      description: `${genericCode ? `${i.id} · ` : ''}${i.name}${factor < 1 ? ` (con descuento${order.coupon ? ` cupón ${order.coupon}` : ''})` : ''}`.slice(0, 250),
      quantity: i.qty, price: unit, ...(taxId ? { taxes: [{ id: Number(taxId) }] } : {}),
      _pct: taxPct,
    };
  });
  if (order.shipping > 0) lines.push({ code: shipCode, description: 'Envío a domicilio', quantity: 1, price: rN(order.shipping / (1 + shipTaxPct / 100), d), ...(shipTaxId ? { taxes: [{ id: Number(shipTaxId) }] } : {}), _pct: shipTaxPct });
  let total = 0;
  for (const l of lines) { const base = r2(l.quantity * l.price); total += base + r2(base * l._pct / 100); }
  return { items: lines.map(({ _pct, ...l }) => l), total: r2(total) };
}
export function buildInvoice({ order, settings, customerId, docType, payType, taxPct, shipTaxPct, observations }) {
  const { items, total } = invoiceLines(order, {
    genericCode: settings.items_mode === 'generic' ? settings.generic_code : null, shipCode: settings.ship_code || 'ENVIO',
    taxPct, shipTaxPct, taxId: settings.tax_id, shipTaxId: settings.ship_tax_id, decimals: docType?.decimals !== false,
  });
  const date = todayCO();
  return {
    total,
    body: {
      document: { id: Number(settings.document_id) },
      date,
      customer: { identification: customerId, branch_office: 0 },
      ...(settings.seller_id ? { seller: Number(settings.seller_id) } : {}),
      observations: String(observations || '').slice(0, 4000),
      items,
      payments: [{ id: Number(payType.id), value: total, ...(payType.due_date ? { due_date: date } : {}) }],
      stamp: { send: !!settings.stamp },
      mail: { send: !!settings.mail },
    },
  };
}
export const createInvoice = (body, idem) => call('POST', '/v1/invoices', body, { idem });
export const getInvoice = id => call('GET', `/v1/invoices/${encodeURIComponent(id)}`);
export const invoicePdf = id => call('GET', `/v1/invoices/${encodeURIComponent(id)}/pdf`);
export const stampErrors = id => call('GET', `/v1/invoices/${encodeURIComponent(id)}/stamp/errors`).catch(() => null);
export const stampInvoice = id => call('POST', `/v1/invoices/${encodeURIComponent(id)}/stamp`, {});
// Resumen que se guarda en el pedido
export function summary(inv) {
  const st = inv?.stamp?.status || '';
  return {
    id: inv.id, name: inv.name || [inv.prefix, inv.number].filter(Boolean).join('-'), number: inv.number ?? null, date: inv.date || null,
    total: inv.total ?? null, stamp: st || null, cufe: inv.stamp?.cufe || null, mail: inv.mail?.status || null,
    stamp_errors: inv.stamp?.errors || null, annulled: !!inv.annulled,
  };
}
