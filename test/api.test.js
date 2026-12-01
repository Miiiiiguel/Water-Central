// Pruebas de punta a punta de la API (modo local, sin tocar la base de datos real).
// Ejecutar: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3900 + Math.floor(Math.random() * 90);
const B = `http://localhost:${PORT}`;
const DB = path.join(root, 'data', 'db.json');
let srv, backup = null, cookie = '';

const j = async (url, opts = {}) => {
  const r = await fetch(B + url, { ...opts, headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}), ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined, redirect: 'manual' });
  let body = null; try { body = await r.json(); } catch {}
  return { status: r.status, body, headers: r.headers };
};
const customer = { name: 'Cliente Prueba', email: 'cliente@prueba.co', phone: '3001234567', address: 'Calle 10 # 20-30', city: 'Cali', dept: 'Valle del Cauca' };

before(async () => {
  if (fs.existsSync(DB)) backup = fs.readFileSync(DB);
  fs.rmSync(DB, { force: true });
  const env = { ...process.env, PORT: String(PORT), NODE_ENV: 'production', BASE_URL: B, ADMIN_PASSWORD: 'clave-de-prueba', SESSION_SECRET: 'x', COD_ENABLED: 'true', RATE_LIMIT_FACTOR: '10' };
  for (const k of ['SUPABASE_URL', 'SUPABASE_KEY', 'SHOP_API_SECRET', 'MP_ACCESS_TOKEN']) delete env[k];
  srv = spawn(process.execPath, ['server.js'], { cwd: root, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`${B}/healthz`)).ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); }
  throw new Error('El servidor no arrancó');
});
after(() => { srv?.kill(); fs.rmSync(DB, { force: true }); if (backup) fs.writeFileSync(DB, backup); });

test('catálogo y configuración', async () => {
  const c = await j('/api/config');
  assert.equal(c.body.payments.contraentrega, true);
  assert.equal(c.body.payments.mercadopago, false, 'sin token no se ofrece Mercado Pago en producción');
  const p = await j('/api/products');
  assert.ok(p.body.length > 100);
  assert.ok(p.body.every(x => !('cost' in x)), 'el costo nunca se expone al público');
});

test('cabeceras de seguridad y recursos versionados', async () => {
  const r = await fetch(`${B}/`);
  const html = await r.text();
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  const v = html.match(/\/app\.js\?v=([a-f0-9]{10})/);
  assert.ok(v, 'app.js se referencia con versión');
  const a = await fetch(`${B}/app.js?v=${v[1]}`);
  assert.match(a.headers.get('cache-control'), /immutable/);
});

test('el demo de pagos no existe en producción', async () => {
  assert.equal((await j('/api/demo/pay/00000000-0000-0000-0000-000000000000', { method: 'POST' })).status, 404);
});

test('flujo completo: referido → compra contra entrega → despacho → comisión', async () => {
  const a = await j('/api/affiliates', { method: 'POST', body: { name: 'Vendedora Prueba', email: 'vendedora@prueba.co', phone: '3109998877' } });
  assert.equal(a.status, 200);
  const token = new URL(a.body.panel).searchParams.get('token');
  assert.equal((await j('/api/affiliates', { method: 'POST', body: { name: 'Otra', email: 'vendedora@prueba.co', phone: '3109998877' } })).status, 409, 'no permite correos duplicados');

  const before = (await j('/api/products')).body.find(p => p.id === 'UCS-0028');
  const o = await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0028', qty: 2, price: 1 }], customer, ref: a.body.code, payment_method: 'contraentrega' } });
  assert.equal(o.status, 200);
  const st = await j(`/api/orders/${o.body.orderId}/status`);
  assert.equal(st.body.subtotal, before.price * 2, 'el precio lo calcula el servidor, no el cliente');
  assert.equal(st.body.stage, 'preparing');
  assert.ok(!('customer' in st.body), 'el seguimiento público no expone datos personales');
  const after1 = (await j('/api/products')).body.find(p => p.id === 'UCS-0028');
  assert.equal(after1.stock, before.stock - 2, 'contra entrega reserva inventario');

  assert.equal((await j('/api/admin/orders')).status, 401, 'administración protegida');
  assert.equal((await j('/api/admin/login', { method: 'POST', body: { password: 'mala' } })).status, 401);
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  assert.match(login.headers.get('set-cookie'), /HttpOnly/);

  const act = (action, extra = {}) => j(`/api/admin/orders/${o.body.orderId}/action`, { method: 'POST', body: { action, ...extra } });
  assert.equal((await act('deliver')).status, 400, 'no se entrega sin despachar');
  assert.equal((await act('pack')).body.stage, 'packed');
  assert.equal((await act('ship', { carrier: 'Servientrega' })).status, 400, 'pide número de guía');
  assert.equal((await act('ship', { carrier: 'Servientrega', tracking: '123456' })).body.stage, 'shipped');
  const done = await act('deliver');
  assert.equal(done.body.stage, 'delivered');
  assert.equal(done.body.status, 'paid', 'contra entrega queda pagado al entregar');
  assert.equal(done.body.commission, Math.round(before.price * 2 * 0.1));

  const pub = await j(`/api/affiliates/${a.body.code}/stats?token=${token}`);
  assert.equal(pub.body.pending, done.body.commission);
  assert.equal(pub.body.sales, 1);
  assert.equal((await j(`/api/affiliates/${a.body.code}/stats?token=malo`)).status, 404);

  const pay = await j(`/api/admin/affiliates/${a.body.code}/payout`, { method: 'POST', body: {} });
  assert.equal(pay.body.amount, done.body.commission);
  assert.equal((await j(`/api/affiliates/${a.body.code}/stats?token=${token}`)).body.paidOut, done.body.commission);
  cookie = '';
});

test('cancelar devuelve el inventario', async () => {
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const before = (await j('/api/products')).body.find(p => p.id === 'UCS-0001');
  const o = await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0001', qty: 1 }], customer: { ...customer, email: 'otro@prueba.co' }, payment_method: 'contraentrega' } });
  const r = await j(`/api/admin/orders/${o.body.orderId}/action`, { method: 'POST', body: { action: 'cancel', note: 'prueba' } });
  assert.equal(r.body.stage, 'cancelled');
  assert.equal((await j('/api/products')).body.find(p => p.id === 'UCS-0001').stock, before.stock);
  cookie = '';
});

test('validaciones del checkout', async () => {
  assert.equal((await j('/api/checkout', { method: 'POST', body: { items: [], customer, payment_method: 'contraentrega' } })).status, 400);
  assert.equal((await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0001', qty: 1 }], customer: { ...customer, email: 'malo' }, payment_method: 'contraentrega' } })).status, 400);
  assert.equal((await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0001', qty: 999 }], customer, payment_method: 'contraentrega' } })).status, 400);
  assert.equal((await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0001', qty: 1 }], customer, payment_method: 'mercadopago' } })).status, 400, 'sin token, Mercado Pago no está disponible');
});

test('contacto (PQRS) y bandeja de mensajes', async () => {
  assert.equal((await j('/api/contact', { method: 'POST', body: { name: 'A', email: 'malo', message: 'corto' } })).status, 400);
  const r = await j('/api/contact', { method: 'POST', body: { kind: 'garantia', name: 'Cliente Prueba', email: 'cliente@prueba.co', phone: '3001234567', order_code: 'abc123', message: 'El producto llegó con una falla, necesito la garantía.' } });
  assert.equal(r.status, 200); assert.match(r.body.code, /^PQR-[0-9A-F]{6}$/);
  assert.equal((await j('/api/admin/messages')).status, 401, 'la bandeja es privada');
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const list = (await j('/api/admin/messages')).body;
  const m = list.find(x => x.code === r.body.code);
  assert.equal(m.kind, 'garantia'); assert.equal(m.status, 'nuevo'); assert.equal(m.order_code, 'ABC123');
  assert.equal((await j('/api/admin/dashboard')).body.messagesNew, 1);
  const u = await j(`/api/admin/messages/${m.id}`, { method: 'POST', body: { status: 'resuelto', admin_note: 'Se cambió el producto' } });
  assert.equal(u.body.status, 'resuelto'); assert.equal(u.body.admin_note, 'Se cambió el producto');
  assert.equal((await j(`/api/admin/messages/${m.id}`, { method: 'POST', body: { status: 'raro' } })).status, 400);
  const p = await j('/api/admin/products/UCS-0001', { method: 'POST', body: { name: 'Almohada Lumbar Pro', description: 'Texto\n• Uno' } });
  assert.equal(p.body.name, 'Almohada Lumbar Pro');
  assert.equal((await j('/api/products')).body.find(x => x.id === 'UCS-0001').name, 'Almohada Lumbar Pro', 'el cambio de nombre se ve en la tienda');
  cookie = '';
});

test('cupones: validación, descuento, comisión, límite de usos y liberación al cancelar', async () => {
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await j('/api/admin/coupons', { method: 'POST', body: { code: 'x', kind: 'percent', value: 10 } })).status, 400, 'código muy corto');
  assert.equal((await j('/api/admin/coupons', { method: 'POST', body: { code: 'MALO', kind: 'percent', value: 95 } })).status, 400, 'máximo 90%');
  const c = await j('/api/admin/coupons', { method: 'POST', body: { code: 'promo10', kind: 'percent', value: 10, min_subtotal: 50000, max_uses: 1 } });
  assert.equal(c.body.code, 'PROMO10'); assert.equal(c.body.uses, 0);
  await j('/api/admin/coupons', { method: 'POST', body: { code: 'MENOS5MIL', kind: 'fixed', value: 5000 } });
  cookie = '';
  const p = (await j('/api/products')).body.find(x => x.id === 'UCS-0028');
  const items = [{ id: p.id, qty: 2 }], sub = p.price * 2;
  assert.equal((await j('/api/coupon', { method: 'POST', body: { code: 'NOEXISTE', items } })).status, 400);
  const chk = await j('/api/coupon', { method: 'POST', body: { code: 'promo10', items } });
  assert.equal(chk.body.discount, Math.round(sub * 0.1)); assert.equal(chk.body.kind, 'percent');
  const few = await j('/api/coupon', { method: 'POST', body: { code: 'PROMO10', items: [{ id: p.id, qty: 1 }] } });
  assert.equal(few.body.discount, 0, 'no aplica por debajo de la compra mínima');
  assert.match(few.body.message, /desde/);

  const a = await j('/api/affiliates', { method: 'POST', body: { name: 'Vendedor Cupón', email: 'vcupon@prueba.co', phone: '3107776655' } });
  const o = await j('/api/checkout', { method: 'POST', body: { items, customer: { ...customer, email: 'cupon@prueba.co' }, ref: a.body.code, payment_method: 'contraentrega', coupon: 'promo10' } });
  assert.equal(o.status, 200);
  const st = (await j(`/api/orders/${o.body.orderId}/status`)).body;
  const disc = Math.round(sub * 0.1), net = sub - disc;
  assert.equal(st.discount, disc); assert.equal(st.coupon, 'PROMO10');
  assert.equal(st.shipping, net >= 150000 ? 0 : 12000);
  assert.equal(st.total, net + st.shipping, 'el total descuenta el cupón');
  assert.equal((await j('/api/checkout', { method: 'POST', body: { items, customer: { ...customer, email: 'otro2@prueba.co' }, payment_method: 'contraentrega', coupon: 'PROMO10' } })).status, 400, 'cupón agotado (1 uso)');

  const login2 = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login2.headers.get('set-cookie').split(';')[0];
  const act = (action, extra = {}) => j(`/api/admin/orders/${o.body.orderId}/action`, { method: 'POST', body: { action, ...extra } });
  await act('pack'); await act('ship', { carrier: 'Servientrega', tracking: '999' });
  const done = await act('deliver');
  assert.equal(done.body.commission, Math.round(net * 0.1), 'comisión sobre el valor con descuento');
  assert.equal((await j('/api/admin/coupons')).body.find(x => x.code === 'PROMO10').uses, 1);
  const o2 = await j('/api/checkout', { method: 'POST', body: { items: [{ id: p.id, qty: 1 }], customer: { ...customer, email: 'fijo@prueba.co' }, payment_method: 'contraentrega', coupon: 'menos5mil' } });
  assert.equal((await j(`/api/orders/${o2.body.orderId}/status`)).body.discount, 5000);
  await j(`/api/admin/orders/${o2.body.orderId}/action`, { method: 'POST', body: { action: 'cancel', note: 'prueba' } });
  assert.equal((await j('/api/admin/coupons')).body.find(x => x.code === 'MENOS5MIL').uses, 0, 'cancelar libera el uso del cupón');
  cookie = '';
});

test('reseñas verificadas: solo pedidos entregados, moderación y publicación', async () => {
  const o = await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0005', qty: 1 }, { id: 'UCS-0002', qty: 1 }], customer: { ...customer, name: 'Laura Gómez Ruiz', email: 'resena@prueba.co' }, payment_method: 'contraentrega' } });
  const id = o.body.orderId;
  assert.equal((await j(`/api/orders/${id}/reviews`, { method: 'POST', body: { reviews: [{ product_id: 'UCS-0005', rating: 5 }] } })).status, 400, 'no se opina antes de recibir');
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const act = action => j(`/api/admin/orders/${id}/action`, { method: 'POST', body: { action, carrier: 'Servientrega', tracking: '1' } });
  await act('pack'); await act('ship'); await act('deliver');
  cookie = '';
  assert.equal((await j(`/api/orders/${id}/reviews`, { method: 'POST', body: { reviews: [{ product_id: 'UCS-0099', rating: 5 }] } })).status, 400, 'solo productos del pedido');
  const r = await j(`/api/orders/${id}/reviews`, { method: 'POST', body: { reviews: [{ product_id: 'UCS-0005', rating: 5, body: 'Excelente <b>calidad</b>, llegó rápido' }, { product_id: 'UCS-0002', rating: 9 }] } });
  assert.equal(r.status, 200); assert.equal(r.body.saved, 1);
  assert.equal((await j(`/api/orders/${id}/reviews`, { method: 'POST', body: { reviews: [{ product_id: 'UCS-0005', rating: 1 }] } })).status, 400, 'una reseña por producto y pedido');
  assert.deepEqual((await j(`/api/orders/${id}/status`)).body.reviewed, ['UCS-0005']);
  assert.equal((await j('/api/products')).body.find(p => p.id === 'UCS-0005').reviews, undefined, 'no se publica sin aprobar');
  const login2 = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login2.headers.get('set-cookie').split(';')[0];
  assert.equal((await j('/api/admin/dashboard')).body.reviewsPending, 1);
  const rv = (await j('/api/admin/reviews')).body.find(x => x.product_id === 'UCS-0005');
  assert.equal(rv.name, 'Laura G.', 'solo nombre e inicial'); assert.ok(!rv.body.includes('<'), 'sin HTML');
  await j(`/api/admin/reviews/${rv.id}`, { method: 'POST', body: { status: 'aprobada', reply: '¡Gracias, Laura!' } });
  cookie = '';
  const p = (await j('/api/products')).body.find(x => x.id === 'UCS-0005');
  assert.equal(p.rating, 5); assert.equal(p.reviews, 1);
  const pub = (await j('/api/products/UCS-0005/reviews')).body;
  assert.equal(pub.list[0].reply, '¡Gracias, Laura!'); assert.ok(!('order_id' in pub.list[0]), 'no expone el pedido');
  assert.match(await (await fetch(`${B}/p/UCS-0005`)).text(), /"aggregateRating"/, 'datos estructurados con calificación');
});

test('rastrear pedido con número y celular', async () => {
  const o = await j('/api/checkout', { method: 'POST', body: { items: [{ id: 'UCS-0013', qty: 1 }], customer: { ...customer, phone: '310 555 4321', email: 'rastreo@prueba.co' }, payment_method: 'contraentrega' } });
  const code = o.body.code;
  assert.equal((await j('/api/orders/lookup', { method: 'POST', body: { code, phone: '0000' } })).status, 404, 'celular equivocado');
  assert.equal((await j('/api/orders/lookup', { method: 'POST', body: { code: 'ZZZZZZZZ', phone: '4321' } })).status, 400);
  const r = await j('/api/orders/lookup', { method: 'POST', body: { code: code.toLowerCase(), phone: '3105554321' } });
  assert.equal(r.status, 200); assert.equal(r.body.id, o.body.orderId); assert.ok(!('customer' in r.body));
  assert.equal((await fetch(`${B}/rastrear`)).status, 200);
});

test('estadísticas anónimas y prueba social', async () => {
  const send = ev => fetch(`${B}/api/e`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 prueba' }, body: JSON.stringify({ ev }) });
  assert.equal((await send([['visit', 'celular'], ['src', 'instagram'], ['pv', 'inicio'], ['prod', 'UCS-0028'], ['prod', 'UCS-0028'], ['cart', 'UCS-0028'], ['q', 'lampara'], ['q0', 'drone'], ['co', '1'], ['raro', 'x']])).status, 204);
  await fetch(`${B}/api/e`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Googlebot/2.1' }, body: JSON.stringify({ ev: [['visit', 'celular']] }) });
  const login = await fetch(`${B}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'clave-de-prueba' }) });
  cookie = login.headers.get('set-cookie').split(';')[0];
  const s = (await j('/api/admin/stats?days=7')).body;
  cookie = '';
  assert.equal(s.visits, 1, 'los robots no cuentan'); assert.equal(s.productViews, 2); assert.equal(s.carts, 1); assert.equal(s.checkouts, 1);
  assert.deepEqual(s.noResults[0], ['drone', 1]); assert.deepEqual(s.sources[0], ['instagram', 1]);
  assert.equal(s.top.find(p => p.id === 'UCS-0028').views, 2);
  assert.ok(s.orders >= 1 && s.series.length === 7);
  const social = (await j('/api/social')).body;
  assert.ok(social.recent.length >= 1, 'compras recientes reales'); assert.ok(social.recent.every(r => r.city && r.id && !('name' in r)), 'solo ciudad y producto');
});

test('páginas legales e informativas', async () => {
  for (const [u, t] of [['/terminos', 'Términos y condiciones'], ['/privacidad', 'Política de privacidad'], ['/cambios-y-garantias', 'Cambios, devoluciones y garantías'], ['/envios', 'Envíos y entregas'], ['/contacto', 'Contacto y PQRS'], ['/nosotros', 'Quiénes somos']]) {
    const r = await fetch(B + u); assert.equal(r.status, 200, u);
    assert.match(await r.text(), new RegExp(`<title>${t}`), u);
  }
  const sm = await (await fetch(`${B}/sitemap.xml`)).text();
  assert.match(sm, /\/cambios-y-garantias/);
  assert.ok((await j('/api/products')).body.every(p => p.id !== 'UCS-0138'), 'el producto sin foto no se publica');
});

test('páginas y SEO', async () => {
  const p = await (await fetch(`${B}/p/UCS-0028`)).text();
  assert.match(p, /og:image" content="[^"]+\/og\/UCS-0028\.jpg/);
  const c = await (await fetch(`${B}/c/mascotas`)).text();
  assert.match(c, /<title>Mascotas · USACARGOS SHOP<\/title>/);
  const sm = await (await fetch(`${B}/sitemap.xml`)).text();
  assert.match(sm, /\/c\/belleza/);
  assert.equal((await fetch(`${B}/no-existe`)).status, 404);
});
