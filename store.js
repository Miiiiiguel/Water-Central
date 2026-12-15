// Capa de datos de USACARGOS SHOP.
// - Producción: Supabase, vía la función protegida public.shop_api (esquema "shop" no expuesto).
// - Local/pruebas: archivo data/db.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { SUPABASE_URL, SUPABASE_KEY, SHOP_API_SECRET } = process.env;
export const backend = SUPABASE_URL && SUPABASE_KEY && SHOP_API_SECRET ? 'supabase' : 'local';

// ---------- Supabase (RPC) ----------
async function rpc(action, args = {}) {
  const r = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/shop_api`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: SHOP_API_SECRET, p_action: action, p_args: args }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`db ${action}: ${r.status} ${j?.message || ''}`);
  return j;
}
const remote = {
  products: () => rpc('products'),
  productUpdate: (id, patch) => rpc('product_update', { id, ...patch }),
  stockAdjust: (items, sign) => rpc('stock_adjust', { items: items.map(i => ({ id: i.id, qty: i.qty })), sign }),
  createAffiliate: a => rpc('affiliate_create', a),
  getAffiliate: (field, value) => rpc('affiliate_get', { field, value }),
  listAffiliates: () => rpc('affiliates'),
  incClicks: code => rpc('inc_clicks', { code }),
  createOrder: o => rpc('order_create', o),
  getOrder: id => rpc('order_get', { id }),
  getOrderByCode: code => rpc('order_by_code', { code }),
  updateOrder: (id, patch) => rpc('order_update', { id, patch }),
  listOrders: ({ ref, limit } = {}) => rpc('orders', { ...(ref ? { ref } : {}), ...(limit ? { limit } : {}) }),
  addEvent: (order_id, type, detail = '') => rpc('event_add', { order_id, type, detail }),
  listEvents: order_id => rpc('events', { order_id }),
  createMessage: m => rpc('message_create', m),
  listMessages: ({ limit } = {}) => rpc('messages', limit ? { limit } : {}),
  updateMessage: (id, patch) => rpc('message_update', { id, ...patch }),
  getCoupon: code => rpc('coupon_get', { code }),
  listCoupons: () => rpc('coupons'),
  upsertCoupon: c => rpc('coupon_upsert', c),
  useCoupon: code => rpc('coupon_use', { code }),
  releaseCoupon: code => rpc('coupon_release', { code }),
  createReview: r => rpc('review_create', r),
  statsAdd: rows => rpc('stats_add', { rows }),
  listStats: since => rpc('stats', { since }),
  listReviews: (f = {}) => rpc('reviews', f),
  updateReview: (id, patch) => rpc('review_update', { id, ...patch }),
  getSetting: key => rpc('setting_get', { key }),
  setSetting: (key, value) => rpc('setting_set', { key, value }),
};

// ---------- Local (JSON) ----------
const DB_FILE = process.env.LOCAL_DB_FILE ? path.resolve(process.env.LOCAL_DB_FILE) : path.join(__dirname, 'data', 'db.json'); // LOCAL_DB_FILE: solo pruebas
const SEED = path.join(__dirname, 'data', 'products.json');
function read() {
  let db;
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = {}; }
  db.affiliates ??= []; db.orders ??= []; db.events ??= []; db.messages ??= []; db.coupons ??= []; db.reviews ??= []; db.stats ??= []; db.settings ??= {};
  if (!db.products) {
    const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'));
    db.products = seed.map((p, i) => ({ active: true, sort: i, cost: null, ...p, updated_at: new Date().toISOString() }));
    write(db);
  }
  return db;
}
function write(db) { fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 1)); }
const now = () => new Date().toISOString();
const local = {
  async products() { return read().products; },
  async productUpdate(id, patch) {
    const db = read(), p = db.products.find(x => x.id === id); if (!p) return null;
    for (const k of ['price', 'stock', 'active', 'name', 'description']) if (patch[k] !== undefined && patch[k] !== null) p[k] = patch[k];
    p.updated_at = now(); write(db); return p;
  },
  async stockAdjust(items, sign) {
    const db = read();
    for (const i of items) { const p = db.products.find(x => x.id === i.id); if (p) p.stock = Math.max(0, p.stock + sign * i.qty); }
    write(db); return {};
  },
  async createAffiliate(a) { const db = read(); const row = { id: crypto.randomUUID(), clicks: 0, created_at: now(), ...a }; db.affiliates.push(row); write(db); return row; },
  async getAffiliate(field, value) { return read().affiliates.find(a => a[field] === value) || null; },
  async listAffiliates() { return read().affiliates; },
  async incClicks(code) { const db = read(); const a = db.affiliates.find(x => x.code === code); if (a) { a.clicks++; write(db); } return {}; },
  async createOrder(o) {
    const db = read(), id = crypto.randomUUID();
    const row = {
      id, code: id.replace(/-/g, '').slice(0, 8).toUpperCase(), status: 'pending', payment_method: 'mercadopago', fulfillment: 'unfulfilled',
      commission: 0, commission_status: 'none', stock_applied: false, discount: 0, coupon: null, carrier: null, tracking: null, admin_note: null,
      created_at: now(), updated_at: now(), paid_at: null, packed_at: null, shipped_at: null, delivered_at: null, cancelled_at: null, invoice: null, ...o,
    };
    db.orders.push(row); write(db); return row;
  },
  async getOrder(id) { return read().orders.find(o => o.id === id) || null; },
  async getOrderByCode(code) { return read().orders.find(o => o.code === code) || null; },
  async updateOrder(id, patch) { const db = read(), o = db.orders.find(x => x.id === id); if (!o) return null; Object.assign(o, patch, { updated_at: now() }); write(db); return o; },
  async listOrders({ ref, limit = 2000 } = {}) {
    let r = read().orders; if (ref) r = r.filter(o => o.ref_code === ref);
    return r.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  },
  async addEvent(order_id, type, detail = '') { const db = read(); db.events.push({ id: db.events.length + 1, order_id, type, detail, created_at: now() }); write(db); return {}; },
  async listEvents(order_id) { return read().events.filter(e => e.order_id === order_id); },
  async createMessage(m) {
    const db = read(), id = crypto.randomUUID();
    const row = { id, code: 'PQR-' + id.replace(/-/g, '').slice(0, 6).toUpperCase(), status: 'nuevo', admin_note: null, created_at: now(), updated_at: now(), ...m };
    db.messages.push(row); write(db); return row;
  },
  async listMessages({ limit = 500 } = {}) { return read().messages.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit); },
  async getCoupon(code) { return read().coupons.find(c => c.code === code) || null; },
  async listCoupons() { return read().coupons.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)); },
  async upsertCoupon(c) {
    const db = read(); let row = db.coupons.find(x => x.code === c.code);
    if (row) Object.assign(row, c); else { row = { uses: 0, created_at: now(), ...c }; db.coupons.push(row); }
    write(db); return row;
  },
  async useCoupon(code) {
    const db = read(), c = db.coupons.find(x => x.code === code);
    if (!c || !c.active || (c.max_uses && c.uses >= c.max_uses)) return null;
    c.uses++; write(db); return c;
  },
  async releaseCoupon(code) { const db = read(), c = db.coupons.find(x => x.code === code); if (c && c.uses > 0) { c.uses--; write(db); } return c || null; },
  async statsAdd(rows) {
    const db = read();
    for (const r of rows) { const e = db.stats.find(x => x.day === r.day && x.kind === r.kind && x.key === r.key); if (e) e.n += r.n; else db.stats.push({ ...r }); }
    write(db); return {};
  },
  async listStats(since) { return read().stats.filter(r => r.day >= since); },
  async createReview(r) {
    const db = read();
    if (db.reviews.some(x => x.order_id === r.order_id && x.product_id === r.product_id)) return null;
    const row = { id: crypto.randomUUID(), status: 'pendiente', reply: null, created_at: now(), ...r }; db.reviews.push(row); write(db); return row;
  },
  async listReviews({ status, order_id, product_id } = {}) {
    return read().reviews.filter(r => (!status || r.status === status) && (!order_id || r.order_id === order_id) && (!product_id || r.product_id === product_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async updateReview(id, patch) {
    const db = read(), r = db.reviews.find(x => x.id === id); if (!r) return null;
    for (const k of ['status', 'reply']) if (patch[k] !== undefined) r[k] = patch[k];
    write(db); return r;
  },
  async updateMessage(id, patch) {
    const db = read(), m = db.messages.find(x => x.id === id); if (!m) return null;
    for (const k of ['status', 'admin_note']) if (patch[k] !== undefined) m[k] = patch[k];
    m.updated_at = now(); write(db); return m;
  },
  async getSetting(key) { return read().settings[key] ?? null; },
  async setSetting(key, value) { const db = read(); db.settings[key] = value; write(db); return value; },
};

export const db = backend === 'supabase' ? remote : local;
