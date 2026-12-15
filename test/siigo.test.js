// Facturación en Siigo contra un Siigo simulado (no se conecta a Siigo real).
// Ejecutar: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4100 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const DB = path.join(os.tmpdir(), `ucs-siigo-test-${process.pid}.json`);
let srv, mock, cookie = '';

// ---------- Siigo simulado ----------
const S = { customers: [], products: [], invoices: [], idem: new Map(), calls: [], failNext: 0, rejectNext: 0 };
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const TAXES = [{ id: 13156, name: 'IVA 19%', type: 'IVA', percentage: 19, active: true }];
function siigoMock(req, res, body) {
  const u = new URL(req.url, 'http://x'), send = (st, j) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j)); };
  const err = (st, Code, Message) => send(st, { Status: st, Errors: [{ Code, Message, Params: [] }] });
  S.calls.push(`${req.method} ${u.pathname}`);
  if (!/^[A-Za-z0-9]{3,100}$/.test(req.headers['partner-id'] || '')) return err(400, 'invalid_partner', 'Partner-Id requerido');
  if (u.pathname === '/auth') return body.username === 'api@usacargos.test' && body.access_key === 'clave-siigo' ? send(201, { access_token: 'tok1', expires_in: 86400, token_type: 'Bearer', scope: 'Siigo API' }) : err(401, 'invalid_credentials', 'Credenciales inválidas');
  if (req.headers.authorization !== 'Bearer tok1') return err(401, 'unauthorized', 'Token inválido');
  const p = u.pathname, q = u.searchParams;
  if (p === '/v1/document-types') return send(200, [{ id: 24446, code: '1', name: 'Factura electrónica de venta', type: 'FV', active: true, decimals: true, electronic_type: 'ElectronicInvoice' }]);
  if (p === '/v1/payment-types') return send(200, [{ id: 5636, name: 'Crédito', type: 'Cartera', active: true, due_date: true }, { id: 4520, name: 'Efectivo', active: true, due_date: false }, { id: 4521, name: 'Mercado Pago', active: true, due_date: false }]);
  if (p === '/v1/taxes') return send(200, TAXES);
  if (p === '/v1/users') return send(200, { pagination: { page: 1, page_size: 100, total_results: 1 }, results: [{ id: 629, first_name: 'Ana', last_name: 'Ventas', active: true }] });
  if (p === '/v1/account-groups') return send(200, [{ id: 1253, name: 'Productos', active: true }]);
  if (p === '/v1/customers' && req.method === 'GET') return send(200, { results: S.customers.filter(c => c.identification === q.get('identification')) });
  if (p === '/v1/customers' && req.method === 'POST') {
    const c = body;
    if (!['Person', 'Company'].includes(c.person_type) || !c.id_type || !c.identification || !Array.isArray(c.name) || !c.name[0]) return err(400, 'invalid_customer', 'Cliente incompleto');
    if (c.person_type === 'Person' && c.name.length !== 2) return err(400, 'invalid_name', 'Persona: nombres y apellidos');
    if (!c.address?.city?.state_code || !/^\d{5}$/.test(c.address.city.city_code) || !c.address.city.city_code.startsWith(c.address.city.state_code)) return err(400, 'invalid_city', 'Ciudad inválida');
    if (!c.contacts?.length || !c.contacts[0].first_name) return err(400, 'customer_settings', 'Contactos requeridos');
    if (S.customers.some(x => x.identification === c.identification)) return err(400, 'already_exists', 'Ya existe');
    const row = { id: crypto.randomUUID(), ...c }; S.customers.push(row); return send(201, row);
  }
  if (p === '/v1/products' && req.method === 'GET') return send(200, { results: S.products.filter(x => x.code === q.get('code')) });
  if (p === '/v1/products' && req.method === 'POST') {
    if (!body.code || !body.name || body.account_group !== 1253) return err(400, 'invalid_product', 'Producto inválido');
    const row = { id: crypto.randomUUID(), ...body }; S.products.push(row); return send(201, row);
  }
  if (p === '/v1/invoices' && req.method === 'POST') {
    const key = req.headers['idempotency-key'];
    if (key && S.idem.has(key)) return send(201, S.idem.get(key));
    if (S.failNext > 0) { S.failNext--; return err(500, 'internal', 'Falla temporal'); }
    if (S.rejectNext > 0) { S.rejectNext--; return err(400, 'invalid_reference', 'Rechazo simulado'); }
    const b = body;
    if (b.document?.id !== 24446) return err(400, 'invalid_document', 'Documento inválido');
    if (b.date !== new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })) return err(400, 'invalid_date', 'Fecha inválida');
    if (!S.customers.some(c => c.identification === b.customer?.identification)) return err(400, 'invalid_customer', 'El cliente no existe');
    let total = 0;
    for (const it of b.items || []) {
      if (!S.products.some(x => x.code === it.code)) return err(400, 'invalid_product', `El producto ${it.code} no existe`);
      const base = r2(it.quantity * it.price), pct = (it.taxes || []).reduce((s, t) => s + (TAXES.find(x => x.id === t.id)?.percentage || 0), 0);
      total += base + r2(base * pct / 100);
    }
    total = r2(total);
    const paid = r2((b.payments || []).reduce((s, x) => s + x.value, 0));
    if (paid !== total) return err(400, 'invalid_total_payments', `Pagos ${paid} ≠ total ${total}`);
    const n = S.invoices.length + 1;
    const inv = { id: crypto.randomUUID(), document: b.document, prefix: 'FV', number: n, name: `FV-1-${n}`, date: b.date, customer: b.customer, total, balance: 0, items: b.items, payments: b.payments, observations: b.observations, stamp: { status: b.stamp?.send ? 'Accepted' : 'Draft', cufe: b.stamp?.send ? `cufe${n}` : null }, mail: { status: b.mail?.send ? 'sent' : 'not_sent' }, _key: key };
    S.invoices.push(inv); if (key) S.idem.set(key, inv); return send(201, inv);
  }
  const m = p.match(/^\/v1\/invoices\/([^/]+)(\/pdf|\/stamp)?$/);
  if (m) {
    const inv = S.invoices.find(x => x.id === m[1]); if (!inv) return err(404, 'not_found', 'No existe');
    if (m[2] === '/pdf') return send(200, { id: inv.id, base64: Buffer.from(`%PDF-1.4 factura ${inv.name}`).toString('base64') });
    if (m[2] === '/stamp') { inv.stamp = { status: 'Accepted', cufe: `cufe${inv.number}` }; return send(200, inv); }
    return send(200, inv);
  }
  err(404, 'not_found', `Ruta ${p}`);
}

const j = async (url, opts = {}) => {
  const r = await fetch(B + url, { ...opts, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  let body = null; try { body = await r.clone().json(); } catch {}
  return { status: r.status, body, headers: r.headers, raw: r };
};
const wait = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 100)); } return null; };
const order = async (customer, items) => {
  const r = await j('/api/checkout', { method: 'POST', body: { items, customer, payment_method: 'contraentrega' } });
  assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body.orderId;
};
const products = async () => (await j('/api/products')).body.filter(p => p.stock > 5 && p.price > 0);
const base = { email: 'compras@acme.co', phone: '3001234567', address: 'Calle 10 # 20-30', city: 'Envigado', dept: 'Antioquia' };

before(async () => {
  mock = http.createServer((req, res) => { let d = ''; req.on('data', c => d += c); req.on('end', () => { let b = {}; try { b = d ? JSON.parse(d) : {}; } catch {} siigoMock(req, res, b); }); });
  await new Promise(r => mock.listen(0, r));
  const env = {
    ...process.env, PORT: String(PORT), NODE_ENV: 'production', BASE_URL: B, ADMIN_PASSWORD: 'clave-de-prueba', SESSION_SECRET: 'x', COD_ENABLED: 'true', RATE_LIMIT_FACTOR: '10',
    LOCAL_DB_FILE: DB, SIIGO_API_BASE: `http://localhost:${mock.address().port}`, SIIGO_USERNAME: 'api@usacargos.test', SIIGO_ACCESS_KEY: 'clave-siigo', SIIGO_PARTNER_ID: 'USACARGOSSHOP', SIIGO_GAP_MS: '0',
  };
  for (const k of ['SUPABASE_URL', 'SUPABASE_KEY', 'SHOP_API_SECRET', 'MP_ACCESS_TOKEN']) delete env[k];
  fs.rmSync(DB, { force: true });
  srv = spawn(process.execPath, ['server.js'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${B}/healthz`)).ok) break; } catch {} await new Promise(r => setTimeout(r, 100)); }
  const l = await j('/api/admin/login', { method: 'POST', body: { password: 'clave-de-prueba' } });
  cookie = l.headers.get('set-cookie').split(';')[0];
});
after(() => { srv?.kill(); mock?.close(); fs.rmSync(DB, { force: true }); });

test('Siigo: conexión, catálogos y configuración', async () => {
  const s = await j('/api/admin/siigo');
  assert.equal(s.body.configured, true);
  assert.equal(s.body.ready, false);
  assert.ok(!JSON.stringify(s.body).includes('clave-siigo'), 'la access key nunca se expone');
  const t = await j('/api/admin/siigo/test', { method: 'POST', body: {} });
  assert.equal(t.status, 200, JSON.stringify(t.body));
  assert.equal(t.body.documentTypes[0].id, 24446);
  assert.equal(t.body.users[0].name, 'Ana Ventas');
  assert.equal((await j('/api/admin/siigo/settings', { method: 'POST', body: { auto: 'paid' } })).status, 400, 'auto sin tipo de factura');
  const cfg = await j('/api/admin/siigo/settings', { method: 'POST', body: { document_id: '24446', seller_id: '629', pay_mp: '4521', pay_cod: '4520', tax_id: '13156', ship_tax_id: '', account_group: '1253', items_mode: 'product', ship_code: 'envio', auto: 'paid', stamp: true, mail: true } });
  assert.equal(cfg.status, 200, JSON.stringify(cfg.body));
  assert.equal(cfg.body.ready, true);
  assert.equal(cfg.body.settings.ship_code, 'ENVIO');
  assert.ok(cfg.body.settings.since);
  assert.equal((await j('/api/admin/me')).body.siigo, true);
});

test('Siigo: factura automática al entregar un pedido contra entrega (empresa con NIT)', async () => {
  const [p1, p2] = await products();
  const id = await order({ ...base, name: 'Juan Carlos Pérez Gómez', doc_type: 'NIT', doc: '9005299025', company: 'ACME S.A.S.' }, [{ id: p1.id, qty: 2 }, { id: p2.id, qty: 1 }]);
  const before = S.invoices.length;
  assert.equal((await j(`/api/admin/orders/${id}/action`, { method: 'POST', body: { action: 'ship', carrier: 'Servientrega', tracking: '123' } })).status, 200);
  assert.equal(S.invoices.length, before, 'en modo "pagado" no se factura al despachar un contra entrega');
  assert.equal((await j(`/api/admin/orders/${id}/action`, { method: 'POST', body: { action: 'deliver' } })).status, 200);
  const o = await wait(async () => { const r = (await j(`/api/admin/orders/${id}`)).body; return r.order.invoice?.status === 'ok' ? r : null; });
  assert.ok(o, 'la factura se crea sola al confirmarse el pago');
  const inv = S.invoices.at(-1);
  assert.equal(o.order.invoice.name, inv.name);
  assert.equal(o.order.invoice.stamp, 'Accepted');
  assert.ok(Math.abs(inv.total - o.order.total) <= 0.05, `total Siigo ${inv.total} ≈ total pedido ${o.order.total}`);
  assert.equal(inv.payments[0].id, 4520, 'forma de pago de contra entrega');
  assert.equal(inv.items.length, 3, 'dos productos + envío');
  assert.ok(inv.items.slice(0, 2).every(i => i.taxes?.[0]?.id === 13156), 'productos con IVA');
  assert.ok(!inv.items[2].taxes && inv.items[2].code === 'ENVIO', 'envío sin IVA');
  const c = S.customers.find(x => x.identification === '900529902');
  assert.ok(c, 'NIT sin dígito de verificación');
  assert.equal(c.id_type, '31'); assert.equal(c.person_type, 'Company'); assert.deepEqual(c.name, ['ACME S.A.S.']);
  assert.equal(c.address.city.city_code, '05266', 'Envigado (DANE)');
  assert.ok(S.products.some(x => x.code === p1.id) && S.products.some(x => x.code === 'ENVIO' && x.type === 'Service'));
  assert.ok(o.events.some(e => e.type === 'invoiced'));
  // PDF para el admin y para el cliente
  const pdf = await fetch(`${B}/api/admin/orders/${id}/factura.pdf`, { headers: { cookie } });
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.match(await pdf.text(), /^%PDF/);
  const pub = await fetch(`${B}/api/orders/${id}/factura.pdf`);
  assert.equal(pub.status, 200);
  assert.equal((await j(`/api/orders/${id}/status`)).body.invoice.name, inv.name);
  // No se duplica
  const again = await j(`/api/admin/orders/${id}/invoice`, { method: 'POST', body: {} });
  assert.equal(again.status, 200); assert.equal(S.invoices.filter(x => x.name === inv.name).length, 1);
});

test('Siigo: factura manual a consumidor final, con falla temporal y rechazo', async () => {
  const [, , p3] = await products();
  const id = await order({ ...base, name: 'Laura', city: 'Bogotá', dept: 'Bogotá D.C.' }, [{ id: p3.id, qty: 1 }]);
  // Rechazo (400): queda en error y el siguiente intento usa otra llave de idempotencia
  S.rejectNext = 1;
  const r1 = await j(`/api/admin/orders/${id}/invoice`, { method: 'POST', body: {} });
  assert.equal(r1.status, 400); assert.match(r1.body.error, /Rechazo simulado/);
  const o1 = (await j(`/api/admin/orders/${id}`)).body.order;
  assert.equal(o1.invoice.status, 'error'); assert.equal(o1.invoice.n, 2);
  // Falla temporal (500): se reintenta solo con la misma llave y se crea una sola factura
  S.failNext = 1;
  const n0 = S.invoices.length;
  const r2 = await j(`/api/admin/orders/${id}/invoice`, { method: 'POST', body: {} });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.equal(S.invoices.length, n0 + 1);
  assert.match(S.invoices.at(-1)._key, /N2$/);
  const c = S.customers.find(x => x.identification === '222222222222');
  assert.ok(c, 'sin documento → consumidor final');
  assert.equal(S.invoices.at(-1).customer.identification, '222222222222');
  // Al cancelar un pedido facturado se avisa que falta la nota crédito
  assert.equal((await j(`/api/admin/orders/${id}/action`, { method: 'POST', body: { action: 'cancel', note: 'prueba' } })).status, 200);
  const ev = (await j(`/api/admin/orders/${id}`)).body.events;
  assert.ok(ev.some(e => e.type === 'invoice_note'));
  // Panel: resumen y lista de movimientos
  const s = await j('/api/admin/siigo');
  assert.ok(s.body.counts.ok >= 2);
  assert.ok(s.body.recent.length >= 2);
});

test('Siigo: refrescar y enviar a la DIAN una factura en borrador', async () => {
  await j('/api/admin/siigo/settings', { method: 'POST', body: { stamp: false, auto: 'off' } });
  const [, , , p4] = await products();
  const id = await order({ ...base, name: 'Pedro Gómez', doc_type: 'CC', doc: '80123456' }, [{ id: p4.id, qty: 1 }]);
  const r = await j(`/api/admin/orders/${id}/invoice`, { method: 'POST', body: {} });
  assert.equal(r.status, 200); assert.equal(r.body.invoice.stamp, 'Draft');
  const s = await j(`/api/admin/orders/${id}/invoice/refresh`, { method: 'POST', body: { stamp: true } });
  assert.equal(s.status, 200); assert.equal(s.body.invoice.stamp, 'Accepted'); assert.ok(s.body.invoice.cufe);
  assert.deepEqual(S.customers.find(x => x.identification === '80123456').name, ['Pedro', 'Gómez']);
});

test('Siigo: el checkout guarda el tipo de documento y la razón social solo para NIT', async () => {
  const [p] = await products();
  const id = await order({ ...base, name: 'Ana Ruiz', doc_type: 'CC', doc: '52123456', company: 'No aplica' }, [{ id: p.id, qty: 1 }]);
  const o = (await j(`/api/admin/orders/${id}`)).body.order;
  assert.equal(o.customer.doc_type, 'CC'); assert.equal(o.customer.company, '');
});
