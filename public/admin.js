// Panel de administración de USACARGOS SHOP
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = n => '$' + Math.round(n || 0).toLocaleString('es-CO');
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dt = d => d ? new Date(d).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : '';
const dshort = d => d ? new Date(d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : '';
const SVGNS = 'http://www.w3.org/2000/svg';
function icon(id, cls = '') { const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('class', `ico ${cls}`.trim()); s.setAttribute('aria-hidden', 'true'); const u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', `#${id}`); s.append(u); return s; }
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}
const STAGE = { awaiting_payment: 'Pendiente de pago', preparing: 'Por despachar', packed: 'Empacado', shipped: 'Enviado', delivered: 'Entregado', cancelled: 'Cancelado', failed: 'Pago fallido' };
const stChip = s => h('span', { class: `st ${s}` }, STAGE[s] || s);
const pmChip = m => h('span', { class: 'pmc' }, icon(m === 'contraentrega' ? 'i-wallet' : 'i-card'), m === 'contraentrega' ? 'Contra entrega' : 'Mercado Pago');
const EV = { created: 'Pedido creado', paid: 'Pago confirmado', packed: 'Empacado', shipped: 'Despachado', delivered: 'Entregado', cancelled: 'Cancelado', refunded: 'Reembolsado', payment_failed: 'Pago fallido', note: 'Nota interna', commission_paid: 'Comisión pagada', invoiced: 'Factura electrónica', invoice_error: 'Error de facturación', invoice_note: 'Factura por anular' };
let ME = {}, ORDERS = null;

function toast(msg, ok = true) {
  const t = h('div', { class: 'toast', role: 'status' }, icon(ok ? 'i-check' : 'i-alert'), h('span', {}, msg));
  $('#toasts').append(t); setTimeout(() => t.remove(), 3500);
}
async function api(path, opts = {}) {
  const r = await fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (r.status === 401 && path !== '/api/admin/login') { showLogin(); throw new Error('Sesión vencida'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Error');
  return j;
}
function modal(content) {
  const m = $('#modal'), prev = document.activeElement;
  const close = () => { m.hidden = true; m.replaceChildren(); document.removeEventListener('keydown', key); prev?.focus?.(); };
  const key = e => { if (e.key === 'Escape') close(); };
  m.replaceChildren(content(close)); m.hidden = false; document.addEventListener('keydown', key);
  m.onclick = e => { if (e.target === m) close(); };
  setTimeout(() => $('input,select,textarea,button', m)?.focus(), 30);
}
function confirmBox(title, text, okLabel, danger) {
  return new Promise(res => modal(close => h('div', { class: 'mbox', role: 'dialog', 'aria-modal': 'true' }, h('h2', {}, title), h('p', { class: 'muted', style: 'margin:0' }, text),
    h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', on: { click: () => { close(); res(false); } } }, 'Volver'),
      h('button', { class: `btn ${danger ? 'navy' : 'primary'}`, type: 'button', on: { click: () => { close(); res(true); } } }, okLabel)))));
}
const waLink = (phone, text) => { let d = String(phone || '').replace(/\D/g, ''); if (d.length === 10) d = '57' + d; return `https://wa.me/${d}?text=${encodeURIComponent(text)}`; };
const pageHead = (title, sub, ...actions) => h('div', { class: 'pg-head' }, h('div', {}, h('h1', {}, title), sub ? h('p', {}, sub) : null), actions.length ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, actions) : null);

// ---------- Inicio ----------
function barChart(series) {
  const W = 720, H = 220, pad = 24, max = Math.max(1, ...series.map(s => s.total)), bw = (W - pad * 2) / series.length;
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Ventas de los últimos 30 días. Total ${fmt(series.reduce((s, x) => s + x.total, 0))}`);
  svg.innerHTML = '<defs><linearGradient id="gbar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FD6301"/><stop offset="1" stop-color="#FF8A33"/></linearGradient></defs>';
  series.forEach((s, i) => {
    const bh = s.total ? Math.max(4, (s.total / max) * (H - 50)) : 2;
    const r = document.createElementNS(SVGNS, 'rect');
    Object.entries({ x: pad + i * bw + 2, y: H - 24 - bh, width: Math.max(2, bw - 4), height: bh, rx: 4, class: 'b' }).forEach(([k, v]) => r.setAttribute(k, v));
    if (!s.total) r.setAttribute('style', 'fill:var(--line)');
    const t = document.createElementNS(SVGNS, 'title'); t.textContent = `${s.day}: ${fmt(s.total)} · ${s.orders} pedido(s)`; r.append(t); svg.append(r);
    if (i % 5 === 0 || i === series.length - 1) { const tx = document.createElementNS(SVGNS, 'text'); tx.setAttribute('x', pad + i * bw + bw / 2); tx.setAttribute('y', H - 6); tx.setAttribute('text-anchor', 'middle'); tx.textContent = s.day.slice(8, 10) + '/' + s.day.slice(5, 7); svg.append(tx); }
  });
  return svg;
}
async function viewHome(m) {
  m.append(pageHead('Hola, bienvenido', 'Así va tu tienda hoy.', notifyButton(), h('button', { class: 'btn sm', type: 'button', on: { click: () => route() } }, icon('i-refresh', 'sm'), 'Actualizar')));
  const d = await api('/api/admin/dashboard');
  setBadges(d.toShip); setMsgBadge(d.messagesNew || 0); setRvBadge(d.reviewsPending || 0);
  if (d.reviewsPending) m.append(h('a', { class: 'card2 alert-msg', href: '#/resenas' }, icon('i-star'), h('span', {}, h('b', {}, `${d.reviewsPending} reseña${d.reviewsPending === 1 ? '' : 's'} por revisar`), h('small', { class: 'muted' }, 'Publícalas para que aparezcan en la tienda.')), icon('i-chev-r', 'sm')));
  if (d.messagesNew) m.append(h('a', { class: 'card2 alert-msg', href: '#/mensajes' }, icon('i-msg'), h('span', {}, h('b', {}, `Tienes ${d.messagesNew} mensaje${d.messagesNew === 1 ? '' : 's'} nuevo${d.messagesNew === 1 ? '' : 's'} de clientes`), h('small', { class: 'muted' }, 'Peticiones, quejas, reclamos o garantías por responder.')), icon('i-chev-r', 'sm')));
  m.append(
    h('div', { class: 'kgrid' },
      h('div', { class: 'kc hot' }, h('span', { class: 'lbl' }, icon('i-trend'), 'Ventas de hoy'), h('b', {}, fmt(d.salesToday)), h('small', {}, 'Pagos confirmados')),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-trend'), 'Últimos 7 días'), h('b', {}, fmt(d.sales7))),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-receipt'), 'Últimos 30 días'), h('b', {}, fmt(d.sales30)), h('small', {}, `${d.orders30} pedidos pagados`)),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-card'), 'Ticket promedio'), h('b', {}, fmt(d.aov)), h('small', {}, 'Últimos 30 días'))),
    h('div', { class: 'kgrid', style: 'margin-top:12px' },
      h('a', { class: 'kc navy', href: '#/pedidos?f=ship' }, h('span', { class: 'lbl' }, icon('i-package'), 'Por despachar'), h('b', {}, String(d.toShip)), h('small', {}, d.toShip ? 'Empácalos y envíalos' : 'Todo al día')),
      h('a', { class: 'kc', href: '#/pedidos?f=transit' }, h('span', { class: 'lbl' }, icon('i-truck'), 'En camino'), h('b', {}, String(d.inTransit))),
      h('a', { class: 'kc', href: '#/pedidos?f=cod' }, h('span', { class: 'lbl' }, icon('i-wallet'), 'Contra entrega por cobrar'), h('b', {}, String(d.codPending))),
      h('a', { class: 'kc', href: '#/vendedores' }, h('span', { class: 'lbl' }, icon('i-users'), 'Comisiones por pagar'), h('b', {}, fmt(d.commissionsOwed)), h('small', {}, `${d.affiliates} vendedores`))),
    h('div', { class: 'cols2' },
      h('div', { class: 'card2' }, h('h2', {}, 'Ventas de los últimos 30 días'), barChart(d.series)),
      h('div', { class: 'card2' }, h('h2', {}, 'Más vendidos (30 días)'),
        d.topProducts.length ? d.topProducts.map(p => h('div', { class: 'row-i' }, p.image ? h('img', { src: p.image.replace('/fotos/', '/fotos/s/'), alt: '' }) : h('span'), h('div', {}, h('div', { class: 't' }, p.name), h('div', { class: 's' }, `${p.qty} unidades`)), h('b', {}, fmt(p.revenue)))) : h('p', { class: 'empty-s' }, 'Aún no hay ventas pagadas.'))),
    h('div', { class: 'cols2' },
      h('div', { class: 'card2' }, h('h2', {}, 'Pedidos recientes', h('a', { href: '#/pedidos?f=all' }, 'Ver todos')),
        d.recent.length ? d.recent.map(o => h('a', { class: 'row-i', href: `#/pedidos/${o.id}`, style: 'grid-template-columns:1fr auto auto' }, h('div', {}, h('div', { class: 't' }, `#${o.code} · ${o.name || ''}`), h('div', { class: 's' }, `${dt(o.date)} · ${o.city || ''}`)), stChip(o.stage), h('b', {}, fmt(o.total)))) : h('p', { class: 'empty-s' }, 'Aún no hay pedidos. Cuando un cliente compre aparecerá aquí.')),
      h('div', { class: 'card2' }, h('h2', {}, 'Inventario bajo', h('a', { href: '#/productos?f=low' }, 'Ver')),
        d.lowStock.length ? d.lowStock.map(p => h('div', { class: 'row-i' }, p.image ? h('img', { src: p.image.replace('/fotos/', '/fotos/s/'), alt: '' }) : h('span'), h('div', { class: 't' }, p.name), h('b', { style: `color:${p.stock ? 'var(--warn)' : 'var(--err)'}` }, p.stock ? `${p.stock} und.` : 'Agotado'))) : h('p', { class: 'empty-s' }, 'Todo el inventario está bien.'))));
}

// ---------- Pedidos ----------
const FILTERS = [
  ['ship', 'Por despachar', o => ['preparing', 'packed'].includes(o.stage)],
  ['pay', 'Pendientes de pago', o => o.stage === 'awaiting_payment'],
  ['cod', 'Contra entrega por cobrar', o => o.payment_method === 'contraentrega' && o.status === 'pending' && o.stage !== 'cancelled'],
  ['transit', 'En camino', o => o.stage === 'shipped'],
  ['done', 'Entregados', o => o.stage === 'delivered'],
  ['cancel', 'Cancelados', o => ['cancelled', 'failed'].includes(o.stage)],
  ['all', 'Todos', () => true],
];
async function viewOrders(m, q) {
  const f = q.get('f') || 'ship';
  ORDERS = await api('/api/admin/orders');
  setBadges(ORDERS.filter(FILTERS[0][2]).length);
  const current = () => ORDERS.filter((FILTERS.find(x => x[0] === f) || FILTERS[0])[2]);
  m.append(pageHead('Pedidos', 'Todas las ventas en línea de la tienda. Empaca, despacha y entrega desde aquí.',
    f === 'ship' ? h('button', { class: 'btn primary sm', type: 'button', on: { click: () => printSlips(current()) } }, icon('i-print', 'sm'), 'Imprimir todas') : null,
    h('button', { class: 'btn sm', type: 'button', on: { click: () => exportCSV(current(), `pedidos-${f}`) } }, icon('i-download', 'sm'), 'Exportar a Excel')));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtrar pedidos' }, FILTERS.map(([k, label, fn]) => { const n = ORDERS.filter(fn).length; return h('button', { type: 'button', 'aria-pressed': String(k === f), on: { click: () => { location.hash = `#/pedidos?f=${k}`; } } }, label, n && k !== 'all' && k !== 'done' && k !== 'cancel' ? h('span', { class: 'n' }, String(n)) : null); }));
  const input = h('input', { type: 'search', placeholder: 'Buscar por número, nombre, celular o ciudad', 'aria-label': 'Buscar pedidos', value: q.get('q') || '' });
  const list = h('div', { class: 'olist' });
  const draw = () => {
    const fn = (FILTERS.find(x => x[0] === f) || FILTERS[0])[2], term = norm(input.value);
    const rows = ORDERS.filter(fn).filter(o => !term || norm(`${o.code} ${o.customer?.name} ${o.customer?.phone} ${o.customer?.city} ${o.ref_code || ''}`).includes(term));
    list.replaceChildren(...(rows.length ? rows.map(o => h('a', { class: 'orow', href: `#/pedidos/${o.id}` },
      h('div', { class: 'top' }, h('span', { class: 'code' }, `#${o.code}`)),
      h('div', {}, h('div', { style: 'font-weight:700' }, o.customer?.name || ''), h('div', { class: 'who' }, `${o.customer?.city || ''}, ${o.customer?.dept || ''} · ${dt(o.created_at)}`)),
      h('div', { class: 'top' }, stChip(o.stage), pmChip(o.payment_method)),
      h('div', { class: 'who' }, `${o.items.reduce((s, i) => s + i.qty, 0)} producto(s)${o.ref_code ? ` · ref. ${o.ref_code}` : ''}`),
      h('div', { class: 'amt' }, fmt(o.total)))) : [h('div', { class: 'card2', style: 'text-align:center' }, h('p', { class: 'empty-s' }, f === 'ship' ? '¡Todo despachado! No hay pedidos pendientes por enviar.' : 'No hay pedidos en esta vista.'))]));
  };
  input.addEventListener('input', draw);
  m.append(seg, h('div', { class: 'srch' }, icon('i-search'), input), list); draw();
}
const escH = v => String(v ?? '').replace(/[&<>"]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]);
function slipHTML(o) {
  const c = o.customer || {}, cod = o.payment_method === 'contraentrega' && o.status !== 'paid';
  return `<section class="slip"><div class="top"><div><h1>USACARGOS SHOP</h1><div>Orden de despacho</div></div><div style="text-align:right"><div class="big">#${escH(o.code)}</div><div>${escH(dt(o.created_at))}</div></div></div>
  ${cod ? `<div class="cod">COBRAR AL ENTREGAR: ${escH(fmt(o.total))}</div>` : '<div class="box"><b>PAGADO</b> — no cobrar al cliente.</div>'}
  <div class="box"><div style="color:#555">Destinatario</div><div class="big">${escH(c.name)}</div><div>Cel: ${escH(c.phone)}${c.doc ? ` · CC ${escH(c.doc)}` : ''}</div>
  <div style="margin-top:8px" class="big">${escH(c.address)}</div><div class="big">${escH(c.city)}, ${escH(c.dept)}</div>${c.notes ? `<div style="margin-top:6px">Indicaciones: ${escH(c.notes)}</div>` : ''}</div>
  <table><thead><tr><th>Ref.</th><th>Producto</th><th class="r">Cant.</th><th class="r">Valor</th></tr></thead><tbody>
  ${o.items.map(i => `<tr><td>${escH(i.id)}</td><td>${escH(i.name)}</td><td class="r"><b>${i.qty}</b></td><td class="r">${escH(fmt(i.price * i.qty))}</td></tr>`).join('')}
  ${o.discount ? `<tr><td></td><td>Cupón ${escH(o.coupon || '')}</td><td></td><td class="r">−${escH(fmt(o.discount))}</td></tr>` : ''}<tr><td></td><td>Envío</td><td></td><td class="r">${o.shipping ? escH(fmt(o.shipping)) : 'Gratis'}</td></tr><tr><td></td><td><b>Total</b></td><td></td><td class="r"><b>${escH(fmt(o.total))}</b></td></tr></tbody></table>
  ${o.carrier ? `<p>Transportadora: <b>${escH(o.carrier)}</b>${o.tracking ? ` · Guía: <b>${escH(o.tracking)}</b>` : ''}</p>` : ''}
  <p style="margin-top:24px">Empacado por: ____________________ &nbsp; Fecha: ____________</p></section>`;
}
function printSlips(list) {
  if (!list.length) { toast('No hay pedidos para imprimir', false); return; }
  const w = window.open('', '_blank', 'width=820,height=900'); if (!w) { toast('Permite ventanas emergentes para imprimir', false); return; }
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${list.length === 1 ? `Orden de despacho #${escH(list[0].code)}` : `${list.length} órdenes de despacho`}</title><style>
  body{font:14px/1.45 Arial,sans-serif;color:#111;margin:28px}h1{font-size:22px;margin:0}.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #111;padding-bottom:12px;margin-bottom:16px}
  .box{border:2px solid #111;border-radius:8px;padding:14px;margin:12px 0}.big{font-size:20px;font-weight:700}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border-bottom:1px solid #999;padding:8px;text-align:left}td.r,th.r{text-align:right}
  .cod{background:#111;color:#fff;padding:14px;border-radius:8px;font-size:20px;font-weight:700;text-align:center;margin:12px 0}.slip+.slip{break-before:page;margin-top:40px}</style></head><body>${list.map(slipHTML).join('')}</body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 350);
}
const printSlip = o => printSlips([o]);
function exportCSV(rows, name) {
  const cols = ['Pedido', 'Fecha', 'Estado', 'Pago', 'Cliente', 'Celular', 'Correo', 'Cédula', 'Dirección', 'Ciudad', 'Departamento', 'Indicaciones', 'Productos', 'Unidades', 'Subtotal', 'Envío', 'Total', 'Transportadora', 'Guía', 'Vendedor'];
  const q = v => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const lines = rows.map(o => { const c = o.customer || {}; return [o.code, dt(o.created_at), STAGE[o.stage] || o.stage, o.payment_method === 'contraentrega' ? 'Contra entrega' : 'Mercado Pago', c.name, c.phone, c.email, c.doc, c.address, c.city, c.dept, c.notes, o.items.map(i => `${i.qty}x ${i.name} (${i.id})`).join(' | '), o.items.reduce((s, i) => s + i.qty, 0), o.subtotal, o.shipping, o.total, o.carrier, o.tracking, o.ref_code].map(q).join(';'); });
  const blob = new Blob(['﻿' + [cols.join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`${rows.length} pedido(s) exportados`);
}
async function viewOrder(m, id) {
  const { order: o, events, affiliate } = await api(`/api/admin/orders/${id}`);
  api('/api/admin/orders').then(list => setBadges(list.filter(x => ['preparing', 'packed'].includes(x.stage)).length)).catch(() => {});
  const c = o.customer || {}, cod = o.payment_method === 'contraentrega';
  const run = async (action, extra = {}, okMsg) => {
    try { const r = await api(`/api/admin/orders/${o.id}/action`, { method: 'POST', body: { action, ...extra } }); toast(okMsg); return r; }
    catch (e) { toast(e.message, false); return null; }
  };
  const shipMsg = (carrier, tracking) => `Hola ${c.name?.split(' ')[0] || ''}, ¡tu pedido #${o.code} de USACARGOS SHOP ya va en camino! Transportadora: ${carrier}${tracking ? `, guía ${tracking}` : ''}.${cod ? ` Recuerda tener listos ${fmt(o.total)} para pagar al recibir.` : ''} Sigue tu pedido aquí: ${ME.baseUrl}/pedido/${o.id}`;
  const shipModal = () => modal(close => {
    const sel = h('select', { required: true }, h('option', { value: '' }, 'Elige la transportadora'), (ME.carriers || []).map(x => h('option', { value: x, selected: x === o.carrier }, x)));
    const guia = h('input', { placeholder: 'Ej: 1234567890', inputmode: 'numeric', value: o.tracking || '' });
    const notify = h('input', { type: 'checkbox', checked: true, style: 'width:20px;min-height:20px' });
    const err = h('p', { class: 'alert', hidden: true });
    return h('form', { class: 'mbox', on: { submit: async e => {
      e.preventDefault(); err.hidden = true;
      const r = await run('ship', { carrier: sel.value, tracking: guia.value }, `Pedido #${o.code} despachado`);
      if (r) { close(); if (notify.checked && c.phone) window.open(waLink(c.phone, shipMsg(sel.value, guia.value)), '_blank'); route({ silent: true }); }
    } } }, h('h2', {}, `Despachar #${o.code}`),
      h('label', {}, 'Transportadora', sel), h('label', {}, 'Número de guía', guia),
      h('label', { style: 'display:flex;align-items:center;gap:10px;font-weight:600' }, notify, 'Avisar al cliente por WhatsApp con la guía'), err,
      h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', on: { click: close } }, 'Cancelar'), h('button', { class: 'btn primary', type: 'submit' }, icon('i-truck', 'sm'), 'Marcar como enviado')));
  });
  const cancelModal = () => modal(close => {
    const reason = h('textarea', { placeholder: 'Ej: el cliente desistió, sin stock…', rows: 3 });
    return h('form', { class: 'mbox', on: { submit: async e => { e.preventDefault(); if (await run('cancel', { note: reason.value }, `Pedido #${o.code} cancelado`)) { close(); route({ silent: true }); } } } },
      h('h2', {}, `Cancelar #${o.code}`), h('p', { class: 'muted', style: 'margin:0' }, o.status === 'paid' && !cod ? 'El pedido está pagado por Mercado Pago: recuerda hacer el reembolso desde tu cuenta de Mercado Pago. El inventario se devuelve si no se ha despachado.' : 'El inventario se devuelve automáticamente si el pedido no se ha despachado.'),
      h('label', {}, 'Motivo', reason),
      h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', on: { click: close } }, 'Volver'), h('button', { class: 'btn navy', type: 'submit' }, 'Cancelar pedido')));
  });
  const primary = [];
  if (o.stage === 'preparing') primary.push(h('button', { class: 'btn primary', type: 'button', on: { click: async () => { if (await run('pack', {}, 'Pedido empacado')) route({ silent: true }); } } }, icon('i-package', 'sm'), 'Marcar empacado'), h('button', { class: 'btn navy', type: 'button', on: { click: shipModal } }, icon('i-truck', 'sm'), 'Despachar'));
  if (o.stage === 'packed') primary.push(h('button', { class: 'btn primary', type: 'button', on: { click: shipModal } }, icon('i-truck', 'sm'), 'Despachar'));
  if (o.stage === 'shipped') primary.push(h('button', { class: 'btn primary', type: 'button', on: { click: async () => { if (await confirmBox('¿Marcar como entregado?', cod ? `Confirma que el cliente recibió y pagó ${fmt(o.total)} en efectivo.` : 'Confirma que el cliente recibió el pedido.', 'Sí, entregado') && await run('deliver', {}, 'Pedido entregado')) route({ silent: true }); } } }, icon('i-check', 'sm'), cod ? 'Entregado y cobrado' : 'Marcar entregado'));
  const secondary = [
    h('button', { class: 'btn', type: 'button', on: { click: () => printSlip(o) } }, icon('i-print', 'sm'), 'Imprimir orden'),
    c.phone ? h('a', { class: 'btn wa', target: '_blank', rel: 'noopener', href: waLink(c.phone, o.stage === 'shipped' ? shipMsg(o.carrier, o.tracking) : `Hola ${c.name?.split(' ')[0] || ''}, te escribimos de USACARGOS SHOP por tu pedido #${o.code}.`) }, icon('i-msg', 'sm'), 'WhatsApp') : null,
    o.status === 'pending' && o.stage !== 'cancelled' ? h('button', { class: 'btn', type: 'button', on: { click: async () => { if (await confirmBox('¿Confirmar pago?', `Marca el pedido #${o.code} como pagado (${fmt(o.total)}).`, 'Confirmar pago') && await run('mark_paid', {}, 'Pago confirmado')) route({ silent: true }); } } }, icon('i-wallet', 'sm'), 'Marcar pagado') : null,
    !['delivered', 'cancelled'].includes(o.stage) ? h('button', { class: 'btn ghost', type: 'button', on: { click: cancelModal } }, icon('i-x', 'sm'), 'Cancelar') : null,
  ];
  const note = h('textarea', { class: 'note', placeholder: 'Nota interna (solo la ves tú)' }, o.admin_note || '');
  const addr = `${c.name}\n${c.address}\n${c.city}, ${c.dept}\nCel: ${c.phone}`;
  m.append(
    h('a', { class: 'back', href: '#/pedidos' }, icon('i-chev-l', 'sm'), 'Pedidos'),
    pageHead(`Pedido #${o.code}`, dt(o.created_at), stChip(o.stage), pmChip(o.payment_method)),
    h('div', { class: 'od' },
      h('div', {},
        h('div', { class: 'actionbar' }, primary, secondary),
        cod && o.status !== 'paid' && o.stage !== 'cancelled' ? h('div', { class: 'cod-box' }, `Contra entrega: el mensajero debe cobrar ${fmt(o.total)} en efectivo.`) : null,
        h('div', { class: 'card2' }, h('h2', {}, 'Productos'),
          o.items.map(i => h('div', { class: 'row-i' }, h('img', { src: `/fotos/${i.id}.webp`, alt: '' }), h('div', {}, h('div', { class: 't' }, i.name), h('div', { class: 's' }, `${i.id} · ${fmt(i.price)} × ${i.qty}`)), h('b', {}, fmt(i.price * i.qty)))),
          h('dl', { class: 'kv' }, h('dt', {}, 'Subtotal'), h('dd', {}, fmt(o.subtotal)), o.discount ? [h('dt', {}, `Cupón ${o.coupon || ''}`), h('dd', { style: 'color:var(--ok)' }, `−${fmt(o.discount)}`)] : null, h('dt', {}, 'Envío'), h('dd', {}, o.shipping ? fmt(o.shipping) : 'Gratis'), h('dt', {}, 'Total'), h('dd', { style: 'font-size:1.2rem' }, fmt(o.total)))),
        h('div', { class: 'card2' }, h('h2', {}, 'Historial'), h('ul', { class: 'events' }, events.map(e => h('li', {}, h('div', {}, h('b', {}, EV[e.type] || e.type), h('span', {}, `${dt(e.created_at)}${e.detail ? ` · ${e.detail}` : ''}`))))))),
      h('div', {},
        h('div', { class: 'card2' }, h('h2', {}, 'Cliente'),
          h('dl', { class: 'kv' }, h('dt', {}, 'Nombre'), h('dd', {}, c.name), h('dt', {}, 'Celular'), h('dd', {}, h('a', { href: `tel:${c.phone}` }, c.phone)), h('dt', {}, 'Correo'), h('dd', {}, c.email), c.doc ? [h('dt', {}, ({ NIT: 'NIT', CE: 'Cédula extranjería', PA: 'Pasaporte' })[c.doc_type] || 'Cédula'), h('dd', {}, c.doc)] : null, c.company ? [h('dt', {}, 'Empresa'), h('dd', {}, c.company)] : null)),
        invoiceCard(o),
        h('div', { class: 'card2' }, h('h2', {}, 'Dirección de envío', h('button', { class: 'btn sm', type: 'button', on: { click: () => navigator.clipboard.writeText(addr).then(() => toast('Dirección copiada')) } }, icon('i-copy', 'sm'), 'Copiar')),
          h('div', { class: 'addr' }, `${c.address}\n${c.city}, ${c.dept}`), c.notes ? h('p', { class: 'muted', style: 'margin:0' }, `Indicaciones: ${c.notes}`) : null,
          o.carrier ? h('dl', { class: 'kv' }, h('dt', {}, 'Transportadora'), h('dd', {}, o.carrier), h('dt', {}, 'Guía'), h('dd', {}, o.tracking || '—')) : null),
        affiliate ? h('div', { class: 'card2' }, h('h2', {}, 'Vendido por referido'), h('dl', { class: 'kv' }, h('dt', {}, 'Vendedor'), h('dd', {}, h('a', { href: `#/vendedores/${affiliate.code}` }, affiliate.name)), h('dt', {}, 'Comisión'), h('dd', {}, `${fmt(o.commission || Math.round(o.subtotal * (ME.commissionPct || 10) / 100))} · ${({ none: 'por confirmar', pending: 'por pagar', paid: 'pagada', cancelled: 'cancelada' })[o.commission_status]}`))) : null,
        h('div', { class: 'card2' }, h('h2', {}, 'Nota interna'), note, h('button', { class: 'btn sm', type: 'button', on: { click: async () => { try { await api(`/api/admin/orders/${o.id}/note`, { method: 'POST', body: { note: note.value } }); toast('Nota guardada'); } catch (e) { toast(e.message, false); } } } }, 'Guardar nota')))));
}

// ---------- Productos ----------
async function viewProducts(m, q) {
  const list = await api('/api/admin/products');
  let f = q.get('f') || 'all';
  m.append(pageHead('Productos', `${list.length} productos · inventario de tu bodega. Los cambios se guardan solos.`));
  const seg = h('div', { class: 'seg' }, [['all', 'Todos'], ['low', 'Bajo inventario'], ['off', 'Ocultos']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === f), on: { click: () => { f = k; $$('button', seg).forEach(b => b.setAttribute('aria-pressed', String(b.textContent === l))); draw(); } } }, l)));
  const input = h('input', { type: 'search', placeholder: 'Buscar por nombre, referencia o categoría', 'aria-label': 'Buscar productos' });
  const box = h('div', { class: 'ptable' });
  const save = async (p, patch, el) => {
    try { const r = await api(`/api/admin/products/${p.id}`, { method: 'POST', body: patch }); Object.assign(p, r); toast(`${p.name}: guardado`); if (el) el.classList.toggle('low', p.stock <= 5); }
    catch (e) { toast(e.message, false); }
  };
  const draw = () => {
    const t = norm(input.value);
    const rows = list.filter(p => (f === 'all' || (f === 'low' && p.active && p.stock <= 5) || (f === 'off' && !p.active)) && (!t || norm(`${p.name} ${p.id} ${p.category}`).includes(t)));
    box.replaceChildren(...rows.slice(0, 300).map(p => {
      const price = h('input', { type: 'number', min: 0, step: 100, value: p.price, 'aria-label': `Precio de ${p.name}` });
      const stock = h('input', { type: 'number', min: 0, step: 1, value: p.stock, class: p.stock <= 5 ? 'low' : '', 'aria-label': `Inventario de ${p.name}` });
      const act = h('input', { type: 'checkbox', checked: p.active, 'aria-label': `Mostrar ${p.name} en la tienda` });
      price.addEventListener('change', () => save(p, { price: price.value }));
      stock.addEventListener('change', () => save(p, { stock: stock.value }, stock));
      act.addEventListener('change', () => save(p, { active: act.checked }));
      const margin = p.cost ? Math.round((p.price - p.cost) / p.price * 100) : null;
      const edit = () => modal(close => {
        const nm = h('input', { value: p.name, maxlength: 80, required: true }), ds = h('textarea', { rows: 8, maxlength: 2000 });
        ds.value = p.description || '';
        return h('form', { class: 'mbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Editar ${p.name}`, on: { submit: async e => {
          e.preventDefault(); if (nm.value.trim().length < 3) return toast('El nombre es muy corto', false);
          await save(p, { name: nm.value.trim(), description: ds.value }); close(); draw();
        } } }, h('h2', {}, 'Editar textos'), h('p', { class: 'muted small', style: 'margin:0' }, `${p.id} · Usa una línea que empiece con “•” para cada característica.`),
          h('label', { class: 'fl' }, 'Nombre', nm), h('label', { class: 'fl' }, 'Descripción', ds),
          h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', on: { click: close } }, 'Cancelar'), h('button', { class: 'btn primary', type: 'submit' }, 'Guardar')));
      });
      return h('div', { class: 'prow' }, h('img', { src: p.image.replace('/fotos/', '/fotos/s/'), alt: '', loading: 'lazy' }),
        h('div', { class: 'nm' }, h('b', {}, p.name), h('span', {}, `${p.id} · ${p.category}`), margin != null ? h('div', { class: 'margin' }, `Costo ${fmt(p.cost)} · margen ${margin}%`) : null,
          h('button', { class: 'lnk', type: 'button', on: { click: edit } }, 'Editar nombre y descripción')),
        h('div', { class: 'ed' }, h('label', {}, 'Precio', price), h('label', {}, 'Inventario', stock), h('label', {}, 'Visible', h('span', { class: 'sw' }, act, h('span')))));
    }));
    if (!rows.length) box.append(h('p', { class: 'empty-s' }, 'No hay productos en esta vista.'));
  };
  input.addEventListener('input', draw);
  m.append(seg, h('div', { class: 'srch' }, icon('i-search'), input), box); draw();
}

// ---------- Vendedores ----------
async function viewSellers(m) {
  const list = await api('/api/admin/affiliates');
  const owed = list.reduce((s, a) => s + a.pending, 0), rev = list.reduce((s, a) => s + a.revenue, 0);
  m.append(pageHead('Vendedores', 'Tus referidos: lo que venden, lo que ganan y su panel.'),
    h('div', { class: 'kgrid', style: 'margin-bottom:16px' },
      h('div', { class: 'kc navy' }, h('span', { class: 'lbl' }, icon('i-users'), 'Vendedores'), h('b', {}, String(list.length))),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-trend'), 'Ventas por referidos'), h('b', {}, fmt(rev))),
      h('div', { class: 'kc hot' }, h('span', { class: 'lbl' }, icon('i-wallet'), 'Comisiones por pagar'), h('b', {}, fmt(owed))),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-check'), 'Comisiones pagadas'), h('b', {}, fmt(list.reduce((s, a) => s + a.paidOut, 0))))));
  if (!list.length) { m.append(h('div', { class: 'card2', style: 'text-align:center' }, h('p', { class: 'empty-s' }, 'Aún no hay vendedores. Comparte el enlace de registro:'), h('a', { class: 'btn primary', href: '/afiliados.html', target: '_blank' }, 'Abrir página de referidos'))); return; }
  m.append(h('div', { class: 'vlist' }, list.map(a => h('a', { class: 'vrow', href: `#/vendedores/${a.code}` },
    h('span', { class: 'av' }, (a.name || '?').trim()[0].toUpperCase()),
    h('div', {}, h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, h('b', {}, a.name), h('span', { class: `lvl ${a.level}` }, a.level)),
      h('div', { class: 'meta2' }, h('span', {}, `${a.sales} ventas`), h('span', {}, `${fmt(a.revenue)} vendidos`), h('span', {}, `${a.clicks} visitas`), h('span', {}, `${a.conversion}% conversión`))),
    h('div', { style: 'text-align:right' }, h('div', { class: 'muted small' }, 'Por pagar'), h('b', { style: `font-size:1.1rem;color:${a.pending ? 'var(--brand-600)' : 'inherit'}` }, fmt(a.pending)))))));
}
async function viewSeller(m, code) {
  const s = await api(`/api/admin/affiliates/${encodeURIComponent(code)}/stats`);
  m.append(h('a', { class: 'back', href: '#/vendedores' }, icon('i-chev-l', 'sm'), 'Vendedores'),
    pageHead(s.name, `${s.email} · ${s.phone} · desde ${dshort(s.created_at)}`,
      s.pending ? h('button', { class: 'btn primary', type: 'button', on: { click: async () => {
        if (!await confirmBox('¿Registrar pago de comisiones?', `Confirma que ya le pagaste ${fmt(s.pending)} a ${s.name}. Las comisiones quedarán como pagadas.`, 'Sí, ya pagué')) return;
        try { const r = await api(`/api/admin/affiliates/${encodeURIComponent(code)}/payout`, { method: 'POST', body: {} }); toast(`Registrado: ${fmt(r.amount)} pagados`); route({ silent: true }); } catch (e) { toast(e.message, false); }
      } } }, icon('i-wallet', 'sm'), `Pagar ${fmt(s.pending)}`) : null,
      h('a', { class: 'btn wa', target: '_blank', rel: 'noopener', href: waLink(s.phone, `Hola ${s.name.split(' ')[0]}, te escribimos de USACARGOS SHOP.`) }, icon('i-msg', 'sm'), 'WhatsApp'),
      h('button', { class: 'btn', type: 'button', on: { click: () => navigator.clipboard.writeText(s.panel).then(() => toast('Enlace del panel copiado: envíaselo si lo perdió')) } }, icon('i-copy', 'sm'), 'Copiar enlace de su panel')),
    h('iframe', { class: 'frame', src: `/afiliados.html?code=${encodeURIComponent(code)}&admin=1`, title: `Panel de ${s.name}` }));
}

// ---------- Estadísticas ----------
function visitsChart(series) {
  const W = 720, H = 220, pad = 24, max = Math.max(1, ...series.map(s => s.visits)), bw = (W - pad * 2) / series.length;
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'chart'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Visitas por día: ${series.reduce((t, x) => t + x.visits, 0)} en total y ${series.reduce((t, x) => t + x.orders, 0)} pedidos`);
  svg.innerHTML = '<defs><linearGradient id="gvis" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0049A2"/><stop offset="1" stop-color="#7B8CF0"/></linearGradient></defs>';
  const step = Math.max(1, Math.round(series.length / 6));
  series.forEach((s, i) => {
    const bh = s.visits ? Math.max(4, (s.visits / max) * (H - 60)) : 2;
    const r = document.createElementNS(SVGNS, 'rect');
    Object.entries({ x: pad + i * bw + 2, y: H - 24 - bh, width: Math.max(2, bw - 4), height: bh, rx: 4, fill: s.visits ? 'url(#gvis)' : 'var(--line)' }).forEach(([k, v]) => r.setAttribute(k, v));
    const t = document.createElementNS(SVGNS, 'title'); t.textContent = `${s.day}: ${s.visits} visitas · ${s.orders} pedido(s)`; r.append(t); svg.append(r);
    if (s.orders) { const c = document.createElementNS(SVGNS, 'circle'); Object.entries({ cx: pad + i * bw + bw / 2, cy: H - 30 - bh, r: 6, fill: '#FD6301', stroke: '#fff', 'stroke-width': 2 }).forEach(([k, v]) => c.setAttribute(k, v)); svg.append(c); }
    if (i % step === 0 || i === series.length - 1) { const tx = document.createElementNS(SVGNS, 'text'); tx.setAttribute('x', pad + i * bw + bw / 2); tx.setAttribute('y', H - 6); tx.setAttribute('text-anchor', 'middle'); tx.textContent = s.day.slice(8, 10) + '/' + s.day.slice(5, 7); svg.append(tx); }
  });
  return svg;
}
const SRC_NAMES = { whatsapp: 'WhatsApp', tiktok: 'TikTok', youtube: 'YouTube', 'x / twitter': 'X / Twitter', 'mercado libre': 'Mercado Libre' };
const srcName = t => SRC_NAMES[t] || (t ? t[0].toUpperCase() + t.slice(1) : t);
async function viewStats(m, q) {
  const days = [7, 30, 90].includes(Number(q.get('d'))) ? Number(q.get('d')) : 30;
  const d = await api(`/api/admin/stats?days=${days}`);
  const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '—';
  m.append(pageHead('Estadísticas', 'Cómo llegan, qué miran y qué compran tus clientes. Anónimas: sin cookies ni datos personales.'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Periodo' }, [[7, 'Últimos 7 días'], [30, 'Últimos 30 días'], [90, 'Últimos 90 días']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === days), on: { click: () => { location.hash = `#/estadisticas?d=${k}`; } } }, l))),
    h('div', { class: 'kgrid' },
      h('div', { class: 'kc navy' }, h('span', { class: 'lbl' }, icon('i-users'), 'Visitas'), h('b', {}, d.visits.toLocaleString('es-CO')), h('small', {}, `${d.pageviews.toLocaleString('es-CO')} páginas vistas`)),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-package'), 'Productos vistos'), h('b', {}, d.productViews.toLocaleString('es-CO'))),
      h('div', { class: 'kc' }, h('span', { class: 'lbl' }, icon('i-receipt'), 'Pedidos'), h('b', {}, String(d.orders)), h('small', {}, fmt(d.revenue))),
      h('div', { class: 'kc hot' }, h('span', { class: 'lbl' }, icon('i-trend'), 'Conversión'), h('b', {}, `${String(d.conversion).replace('.', ',')}%`), h('small', {}, 'pedidos por cada 100 visitas'))));
  if (!d.visits && !d.orders) { m.append(h('div', { class: 'card2', style: 'margin-top:16px' }, h('p', { class: 'empty-s' }, 'Aún no hay datos en este periodo. Las visitas se empiezan a contar desde ahora; vuelve en unas horas.'))); }
  const steps = [['Visitas', d.visits], ['Vieron un producto', Math.min(d.visits, d.productViews)], ['Agregaron al carrito', d.carts], ['Iniciaron el pago', d.checkouts], ['Hicieron el pedido', d.orders]];
  const top = Math.max(1, steps[0][1]);
  m.append(h('div', { class: 'cols2' },
    h('div', { class: 'card2' }, h('h2', {}, 'Visitas y pedidos por día'), visitsChart(d.series), h('p', { class: 'muted small', style: 'margin:6px 0 0' }, 'Barras: visitas. Puntos: días con pedidos.')),
    h('div', { class: 'card2' }, h('h2', {}, 'Embudo de compra'), h('div', { class: 'funnel' }, steps.map(([l, n], i) => h('div', { class: 'fn-row' },
      h('div', { class: 'fn-l' }, h('span', {}, l), h('b', {}, n.toLocaleString('es-CO'))),
      h('div', { class: 'fn-bar' }, h('i', { style: `width:${Math.max(2, n / top * 100)}%` })),
      i ? h('small', { class: 'muted' }, `${pct(n, steps[i - 1][1])} del paso anterior`) : null))))));
  const table = (title, rows, empty, cols) => h('div', { class: 'card2' }, h('h2', {}, title), rows.length ? h('div', { class: 'stl' }, rows.map(r => h('div', { class: 'st-row' }, ...cols(r)))) : h('p', { class: 'empty-s' }, empty));
  m.append(h('div', { class: 'cols2' },
    table('Productos más vistos', d.top, 'Aún no hay vistas de productos.', p => [p.image ? h('img', { src: p.image.replace('/fotos/', '/fotos/s/'), alt: '' }) : h('span'), h('span', { class: 't' }, p.name), h('span', { class: 'nums' }, h('b', {}, `${p.views}`), ' vistas · ', h('b', {}, `${p.carts}`), ' al carrito · ', h('b', {}, `${p.sold}`), ' vendidos')]),
    h('div', { style: 'display:grid;gap:16px;align-content:start' },
      table('Lo que buscan y no encuentran', d.noResults, 'Todas las búsquedas encontraron productos.', ([t, n]) => [h('span', { class: 't' }, `“${t}”`), h('b', {}, String(n))]),
      table('Búsquedas más frecuentes', d.searches, 'Aún no hay búsquedas.', ([t, n]) => [h('span', { class: 't' }, `“${t}”`), h('b', {}, String(n))]))));
  m.append(h('div', { class: 'cols2' },
    table('De dónde llegan', d.sources, 'Aún no hay datos.', ([t, n]) => [h('span', { class: 't' }, srcName(t)), h('b', {}, `${n} · ${pct(n, d.visits)}`)]),
    table('Dispositivos', d.devices, 'Aún no hay datos.', ([t, n]) => [h('span', { class: 't' }, srcName(t)), h('b', {}, `${n} · ${pct(n, d.visits)}`)])));
  if (d.noResults.length) m.append(h('p', { class: 'muted small' }, 'Consejo: “Lo que buscan y no encuentran” son productos que la gente quiere y aún no tienes, o que buscan con otro nombre. Puedes pedírselos al proveedor o agregar esa palabra a la descripción.'));
}
// ---------- Reseñas ----------
const RV_ST = { pendiente: ['Por revisar', 'preparing'], aprobada: ['Publicada', 'delivered'], oculta: ['Oculta', 'cancelled'] };
const starTxt = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
function setRvBadge(n) { for (const id of ['nbRv']) { const b = document.getElementById(id); if (b) { b.textContent = n; b.hidden = !n; } } }
async function viewReviews(m, q) {
  const list = await api('/api/admin/reviews'), f = q.get('f') || 'pendiente';
  setRvBadge(list.filter(r => r.status === 'pendiente').length);
  const F = [['pendiente', 'Por revisar'], ['aprobada', 'Publicadas'], ['oculta', 'Ocultas'], ['all', 'Todas']];
  m.append(pageHead('Reseñas', 'Opiniones de clientes que recibieron su pedido. Publica las que quieras mostrar en la tienda.'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtrar reseñas' }, F.map(([k, l]) => { const n = k === 'all' ? list.length : list.filter(r => r.status === k).length; return h('button', { type: 'button', 'aria-pressed': String(k === f), on: { click: () => { location.hash = `#/resenas?f=${k}`; } } }, l, n && k === 'pendiente' ? h('span', { class: 'n' }, String(n)) : null); })));
  const rows = list.filter(r => f === 'all' || r.status === f);
  if (!rows.length) { m.append(h('div', { class: 'card2' }, h('p', { class: 'empty-s' }, f === 'pendiente' ? 'No hay reseñas por revisar.' : 'No hay reseñas en esta lista.'))); return; }
  m.append(h('div', { class: 'msgs' }, rows.map(r => {
    const set = async (patch, ok) => { try { await api(`/api/admin/reviews/${r.id}`, { method: 'POST', body: patch }); toast(ok); route({ silent: true }); } catch (e) { toast(e.message, false); } };
    const reply = h('textarea', { rows: 2, placeholder: 'Respuesta pública de la tienda (opcional)', 'aria-label': `Respuesta a ${r.name}` }); reply.value = r.reply || '';
    return h('article', { class: 'card2 msg' },
      h('div', { class: 'msg-h' }, r.product_image ? h('img', { src: r.product_image.replace('/fotos/', '/fotos/s/'), alt: '', class: 'rv-img' }) : null,
        h('b', {}, r.product_name), h('span', { class: `st ${RV_ST[r.status]?.[1] || ''}` }, RV_ST[r.status]?.[0] || r.status), h('span', { class: 'muted small' }, dt(r.created_at))),
      h('div', { class: 'msg-who' }, h('span', { class: 'rv-stars', 'aria-label': `${r.rating} de 5 estrellas` }, starTxt(r.rating)), h('b', {}, r.name)),
      r.body ? h('p', { class: 'msg-t' }, r.body) : h('p', { class: 'muted small', style: 'margin:0' }, 'Solo dejó la calificación, sin comentario.'),
      h('div', { class: 'msg-a' }, reply,
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
          r.status !== 'aprobada' ? h('button', { class: 'btn sm primary', type: 'button', on: { click: () => set({ status: 'aprobada', reply: reply.value }, 'Reseña publicada') } }, icon('i-check', 'sm'), 'Publicar') : h('button', { class: 'btn sm', type: 'button', on: { click: () => set({ reply: reply.value }, 'Respuesta guardada') } }, 'Guardar respuesta'),
          r.status !== 'oculta' ? h('button', { class: 'btn sm', type: 'button', on: { click: () => set({ status: 'oculta' }, 'Reseña oculta') } }, icon('i-x', 'sm'), 'Ocultar') : null)));
  })));
}
// ---------- Más (menú en celular) ----------
function viewMore(m) {
  m.append(pageHead('Más secciones', 'Todo lo de tu tienda en un solo lugar.'),
    h('div', { class: 'more' }, [['#/facturacion', 'i-file', 'Facturación', 'Facturas electrónicas en Siigo'], ['#/estadisticas', 'i-trend', 'Estadísticas', 'Visitas, embudo y búsquedas'], ['#/vendedores', 'i-users', 'Vendedores', 'Referidos, comisiones y su panel'], ['#/cupones', 'i-ticket', 'Cupones', 'Descuentos para tus campañas'], ['#/resenas', 'i-star', 'Reseñas', 'Opiniones por publicar'], ['/', 'i-ext', 'Ver tienda', 'Abre la tienda en otra pestaña']]
      .map(([href, i, t, d]) => h('a', { class: 'card2 more-i', href, target: href === '/' ? '_blank' : null, rel: href === '/' ? 'noopener' : null }, icon(i), h('span', {}, h('b', {}, t), h('small', { class: 'muted' }, d)), icon('i-chev-r', 'sm')))));
}
// ---------- Cupones ----------
async function viewCoupons(m) {
  const list = await api('/api/admin/coupons');
  const now = Date.now();
  const state = c => !c.active ? ['Pausado', 'cancelled'] : c.expires_at && new Date(c.expires_at).getTime() < now ? ['Vencido', 'cancelled'] : c.max_uses && c.uses >= c.max_uses ? ['Agotado', 'cancelled'] : ['Activo', 'delivered'];
  const label = c => c.kind === 'percent' ? `${c.value}%` : fmt(c.value);
  const shareLink = code => `${location.origin}/?cupon=${encodeURIComponent(code)}`;
  const form = (c = {}) => modal(close => {
    const code = h('input', { name: 'code', required: true, maxlength: 24, value: c.code || '', placeholder: 'Ej. BIENVENIDO10', readonly: !!c.code, style: 'text-transform:uppercase' });
    const kind = h('select', { name: 'kind' }, h('option', { value: 'percent', selected: c.kind !== 'fixed' }, 'Porcentaje (%)'), h('option', { value: 'fixed', selected: c.kind === 'fixed' }, 'Valor fijo ($)'));
    const value = h('input', { name: 'value', type: 'number', min: 1, required: true, value: c.value || '' });
    const min = h('input', { name: 'min_subtotal', type: 'number', min: 0, step: 1000, value: c.min_subtotal || '' , placeholder: '0' });
    const max = h('input', { name: 'max_uses', type: 'number', min: 1, value: c.max_uses || '', placeholder: 'Ilimitado' });
    const exp = h('input', { name: 'expires_at', type: 'date', value: c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-CA', { timeZone: 'America/Bogota' }) : '' });
    const note = h('input', { name: 'note', maxlength: 120, value: c.note || '', placeholder: 'Ej. Campaña de Navidad en Instagram' });
    const act = h('input', { type: 'checkbox', checked: c.active !== false });
    return h('form', { class: 'mbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': c.code ? `Editar cupón ${c.code}` : 'Nuevo cupón', on: { submit: async e => {
      e.preventDefault();
      try { await api('/api/admin/coupons', { method: 'POST', body: { code: code.value, kind: kind.value, value: value.value, min_subtotal: min.value, max_uses: max.value, expires_at: exp.value, note: note.value, active: act.checked } }); toast(c.code ? 'Cupón actualizado' : 'Cupón creado'); close(); route({ silent: true }); }
      catch (x) { toast(x.message, false); }
    } } }, h('h2', {}, c.code ? `Cupón ${c.code}` : 'Nuevo cupón'),
      h('label', { class: 'fl' }, 'Código', code),
      h('div', { class: 'cols2' }, h('label', { class: 'fl' }, 'Tipo de descuento', kind), h('label', { class: 'fl' }, 'Valor', value)),
      h('div', { class: 'cols2' }, h('label', { class: 'fl' }, 'Compra mínima ($)', min), h('label', { class: 'fl' }, 'Usos máximos', max)),
      h('div', { class: 'cols2' }, h('label', { class: 'fl' }, 'Vence (opcional)', exp), h('label', { class: 'fl' }, 'Activo', h('span', { class: 'sw' }, act, h('span')))),
      h('label', { class: 'fl' }, 'Nota interna', note),
      h('p', { class: 'muted small', style: 'margin:0' }, 'El descuento se aplica sobre los productos (no sobre el envío). La comisión de los vendedores se calcula sobre el valor con descuento.'),
      h('div', { class: 'acts' }, h('button', { class: 'btn', type: 'button', on: { click: close } }, 'Cancelar'), h('button', { class: 'btn primary', type: 'submit' }, 'Guardar')));
  });
  m.append(pageHead('Cupones', 'Descuentos para tus campañas. Comparte el enlace y el cupón se aplica solo.', h('button', { class: 'btn primary', type: 'button', on: { click: () => form() } }, icon('i-ticket', 'sm'), 'Nuevo cupón')));
  if (!list.length) { m.append(h('div', { class: 'card2', style: 'text-align:center' }, h('p', { class: 'empty-s' }, 'Aún no tienes cupones. Crea uno, por ejemplo BIENVENIDO10 con 10% de descuento para la primera compra.'), h('button', { class: 'btn primary', type: 'button', on: { click: () => form({ code: '', kind: 'percent', value: 10 }) } }, 'Crear mi primer cupón'))); return; }
  m.append(h('div', { class: 'cpl' }, list.map(c => { const [st, cls] = state(c); return h('div', { class: 'card2 cprow' },
    h('div', { class: 'cp-code' }, h('b', {}, c.code), h('span', { class: `st ${cls}` }, st)),
    h('div', { class: 'cp-val' }, h('b', {}, label(c)), h('span', { class: 'muted small' }, c.min_subtotal ? `desde ${fmt(c.min_subtotal)}` : 'sin compra mínima')),
    h('div', { class: 'cp-use' }, h('b', {}, `${c.uses}${c.max_uses ? ` / ${c.max_uses}` : ''}`), h('span', { class: 'muted small' }, c.expires_at ? `usos · vence ${new Date(c.expires_at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' })}` : 'usos · sin vencimiento')),
    h('div', { class: 'cp-act' },
      h('button', { class: 'btn sm', type: 'button', on: { click: () => navigator.clipboard.writeText(shareLink(c.code)).then(() => toast('Enlace copiado: al abrirlo, el cupón se aplica solo')) } }, icon('i-copy', 'sm'), 'Copiar enlace'),
      h('button', { class: 'btn sm', type: 'button', on: { click: () => form(c) } }, 'Editar')),
    c.note ? h('p', { class: 'muted small cp-note' }, c.note) : null); })));
}

// ---------- Mensajes (PQRS) ----------
const KIND = { peticion: 'Petición', queja: 'Queja', reclamo: 'Reclamo', sugerencia: 'Sugerencia', garantia: 'Garantía', retracto: 'Retracto', otro: 'Otro' };
const MSG_ST = { nuevo: ['Nuevo', 'preparing'], en_proceso: ['En proceso', 'packed'], resuelto: ['Resuelto', 'delivered'] };
function setMsgBadge(n) { for (const id of ['nbMsg', 'nbMsg2']) { const b = document.getElementById(id); if (b) { b.textContent = n; b.hidden = !n; } } }
async function viewMessages(m, q) {
  const list = await api('/api/admin/messages'), f = q.get('f') || 'nuevo';
  setMsgBadge(list.filter(x => x.status === 'nuevo').length);
  const F = [['nuevo', 'Nuevos'], ['en_proceso', 'En proceso'], ['resuelto', 'Resueltos'], ['all', 'Todos']];
  m.append(pageHead('Mensajes', 'Peticiones, quejas, reclamos, garantías y retractos que llegan desde la página de contacto.', h('a', { class: 'btn sm', href: '/contacto', target: '_blank', rel: 'noopener' }, icon('i-ext', 'sm'), 'Ver formulario')),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtrar mensajes' }, F.map(([k, l]) => { const n = k === 'all' ? list.length : list.filter(x => x.status === k).length; return h('button', { type: 'button', 'aria-pressed': String(k === f), on: { click: () => { location.hash = `#/mensajes?f=${k}`; } } }, l, n && k !== 'all' && k !== 'resuelto' ? h('span', { class: 'n' }, String(n)) : null); })));
  const rows = list.filter(x => f === 'all' || x.status === f);
  if (!rows.length) { m.append(h('div', { class: 'card2' }, h('p', { class: 'empty-s' }, f === 'nuevo' ? 'No tienes mensajes nuevos. ¡Todo al día!' : 'No hay mensajes en esta lista.'))); return; }
  m.append(h('div', { class: 'msgs' }, rows.map(x => {
    const save = async (patch, ok) => { try { await api(`/api/admin/messages/${x.id}`, { method: 'POST', body: patch }); toast(ok); } catch (e) { toast(e.message, false); } };
    const sel = h('select', { 'aria-label': `Estado de ${x.code}`, on: { change: async () => { await save({ status: sel.value }, 'Estado actualizado'); route({ silent: true }); } } }, Object.entries(MSG_ST).map(([k, [l]]) => h('option', { value: k, selected: k === x.status }, l)));
    const note = h('textarea', { rows: 2, placeholder: 'Nota interna (qué respondiste, acuerdos, etc.)', 'aria-label': `Nota interna de ${x.code}`, on: { change: () => save({ admin_note: note.value }, 'Nota guardada') } });
    note.value = x.admin_note || '';
    const subj = `Respuesta a tu solicitud ${x.code} · USACARGOS SHOP`;
    return h('article', { class: 'card2 msg' },
      h('div', { class: 'msg-h' }, h('b', {}, x.code), h('span', { class: `st ${MSG_ST[x.status]?.[1] || ''}` }, MSG_ST[x.status]?.[0] || x.status), h('span', { class: 'kind' }, KIND[x.kind] || x.kind), h('span', { class: 'muted small' }, dt(x.created_at))),
      h('div', { class: 'msg-who' }, h('b', {}, x.name), h('a', { href: `mailto:${x.email}?subject=${encodeURIComponent(subj)}` }, x.email), x.phone ? h('a', { href: waLink(x.phone, `Hola ${x.name.split(' ')[0]}, te escribimos de USACARGOS SHOP sobre tu solicitud ${x.code}.`), target: '_blank', rel: 'noopener' }, `WhatsApp ${x.phone}`) : null,
        x.order_code ? h('a', { href: `#/pedidos?f=all&q=${encodeURIComponent(x.order_code)}` }, `Pedido #${x.order_code}`) : null),
      h('p', { class: 'msg-t' }, x.message),
      h('div', { class: 'msg-a' }, h('label', {}, 'Estado ', sel), note,
        h('a', { class: 'btn sm primary', href: `mailto:${x.email}?subject=${encodeURIComponent(subj)}` }, icon('i-msg', 'sm'), 'Responder por correo')));
  })));
}

// ---------- Facturación electrónica (Siigo) ----------
const INV_ST = { ok: ['Facturado', 'delivered'], error: ['Error al facturar', 'failed'], retry: ['Reintentando', 'awaiting_payment'] };
const DIAN = { Accepted: ['Aceptada por la DIAN', 'delivered'], Rejected: ['Rechazada por la DIAN', 'failed'], Draft: ['Sin enviar a la DIAN', 'packed'] };
const invChip = inv => {
  if (!inv) return h('span', { class: 'st packed' }, 'Sin factura');
  if (inv.status === 'ok') { const d = DIAN[inv.stamp] || [inv.stamp ? `DIAN: ${inv.stamp}` : 'Factura creada', 'shipped']; return h('span', { class: `st ${d[1]}` }, d[0]); }
  const s = INV_ST[inv.status] || [inv.status, 'packed']; return h('span', { class: `st ${s[1]}` }, s[0]);
};
const AUTO = { off: 'Manual: yo facturo desde el panel', paid: 'Automática al confirmarse el pago (recomendado)', shipped: 'Automática al despachar el pedido' };
function siigoSetup() {
  const step = (n, title, ...body) => h('li', {}, h('b', {}, `${n}. ${title}`), h('div', { class: 'muted' }, ...body));
  return h('div', { class: 'card2' },
    h('h2', {}, 'Conecta tu cuenta de Siigo Nube'),
    h('p', { class: 'muted', style: 'margin:0' }, 'Con la conexión, cada pedido pagado crea el cliente y la factura electrónica en Siigo y la envía a la DIAN. Solo falta hacerlo una vez:'),
    h('ol', { class: 'steps-s' },
      step(1, 'Genera tu credencial API en Siigo', 'En Siigo Nube entra a ', h('b', {}, 'Alianzas → Mi Credencial API'), ' y copia el usuario y la ', h('b', {}, 'access key'), '. Si no ves esa opción, pide a soporte de Siigo que active la API para tu NIT.'),
      step(2, 'Agrégala al servidor de la tienda', 'En Render abre el servicio de la tienda → ', h('b', {}, 'Environment'), ' y agrega ', h('code', {}, 'SIIGO_USERNAME'), ' y ', h('code', {}, 'SIIGO_ACCESS_KEY'), '. Por seguridad las claves no se escriben en este panel.'),
      step(3, 'Vuelve aquí', 'Cuando el servidor se reinicie verás tus tipos de factura, formas de pago e impuestos de Siigo para elegirlos.')));
}
let BILL_POLL = 0;
async function viewBilling(m) {
  clearTimeout(BILL_POLL); m.classList.add('bill');
  const s = await api('/api/admin/siigo');
  m.append(pageHead('Facturación electrónica', 'Facturas de tus pedidos en Siigo Nube, enviadas a la DIAN.',
    s.configured ? h('button', { class: 'btn', type: 'button', on: { click: () => route({ silent: true }) } }, icon('i-refresh', 'sm'), 'Actualizar') : null));
  if (!s.configured) { m.append(siigoSetup()); return; }
  const cfg = s.settings;
  const kpi = (n, t, cls = '') => h('div', { class: `card2 bill-k ${cls}` }, h('b', {}, String(n)), h('span', { class: 'muted' }, t));
  m.append(h('div', { class: 'bill-kpis' }, kpi(s.counts.ok, 'Facturados'), kpi(s.counts.pending, 'Por facturar', s.counts.pending ? 'warn' : ''), kpi(s.counts.error + s.counts.retry, 'Con error', s.counts.error ? 'bad' : '')));
  if (!s.ready) m.append(h('div', { class: 'card2 alert-msg' }, icon('i-alert'), h('span', {}, h('b', {}, 'Falta completar la configuración'), h('small', { class: 'muted' }, 'Elige el tipo de factura y las formas de pago para empezar a facturar.'))));

  // --- Configuración ---
  const box = h('div', { class: 'card2' }, h('h2', {}, 'Configuración'), h('p', { class: 'muted', style: 'margin:0' }, `Conectando con Siigo (${s.account.username || 'usuario API'})…`));
  m.append(box);
  api('/api/admin/siigo/test', { method: 'POST', body: {} }).then(c => box.replaceChildren(...billingForm(c, cfg, s.account)))
    .catch(e => box.replaceChildren(h('h2', {}, 'Configuración'), h('p', { class: 'alert', style: 'margin:0' }, e.message), h('div', {}, h('button', { class: 'btn', type: 'button', on: { click: () => route({ silent: true }) } }, icon('i-refresh', 'sm'), 'Reintentar'))));

  // --- Pedidos por facturar ---
  const pend = h('div', { class: 'card2' }, h('h2', {}, 'Pedidos por facturar'));
  if (s.bulk.running) {
    pend.append(h('p', { class: 'muted', role: 'status', style: 'margin:0' }, `Facturando… ${s.bulk.done + s.bulk.failed} de ${s.bulk.total}`));
    BILL_POLL = setTimeout(() => { if (location.hash.startsWith('#/facturacion')) route({ silent: true }); }, 3000);
  } else if (!s.pending.length) pend.append(h('p', { class: 'empty-s', style: 'margin:0' }, 'No tienes pedidos pagados o despachados pendientes de factura.'));
  else {
    const sel = new Set(s.pending.filter(o => !o.invoice).map(o => o.id));
    const btn = h('button', { class: 'btn primary', type: 'button', disabled: !s.ready }, icon('i-receipt', 'sm'), 'Facturar seleccionados');
    const paint = () => { btn.lastChild.textContent = `Facturar seleccionados (${sel.size})`; btn.disabled = !s.ready || !sel.size; };
    btn.addEventListener('click', async () => {
      if (!(await confirmBox('¿Facturar en Siigo?', `Se crearán ${sel.size} factura(s) electrónicas${cfg.stamp ? ' y se enviarán a la DIAN' : ''}. Revisa que no sean pedidos de prueba.`, 'Sí, facturar'))) return;
      try { await api('/api/admin/siigo/run', { method: 'POST', body: { ids: [...sel] } }); toast('Facturación iniciada'); route({ silent: true }); } catch (e) { toast(e.message, false); }
    });
    pend.append(h('p', { class: 'muted', style: 'margin:0' }, 'Pedidos pagados o despachados que aún no tienen factura. Desmarca los que no quieras facturar (por ejemplo, pedidos de prueba).'),
      h('div', { class: 'ilist' }, s.pending.map(o => {
        const ck = h('input', { type: 'checkbox', checked: sel.has(o.id), 'aria-label': `Facturar pedido ${o.code}`, on: { change: e => { e.target.checked ? sel.add(o.id) : sel.delete(o.id); paint(); } } });
        return h('label', { class: 'irow' }, ck,
          h('span', { class: 'irow-m' }, h('span', {}, h('a', { href: `#/pedidos/${o.id}` }, `#${o.code}`), ` · ${o.name || ''}`), h('small', { class: 'muted' }, `${dshort(o.date)} · ${o.payment_method === 'contraentrega' ? 'Contra entrega' : 'Mercado Pago'}${o.invoice?.error ? ` · ${o.invoice.error}` : ''}`)),
          h('span', { class: 'irow-r' }, h('b', {}, fmt(o.total)), o.invoice ? invChip(o.invoice) : null));
      })), h('div', {}, btn));
    paint();
  }
  m.append(pend);

  // --- Últimas facturas ---
  m.append(h('div', { class: 'card2' }, h('h2', {}, 'Últimos movimientos'),
    s.recent.length ? h('div', { class: 'ilist' }, s.recent.map(o => h('a', { class: 'irow nock', href: `#/pedidos/${o.id}` },
      h('span', { class: 'irow-m' }, h('span', {}, h('b', {}, o.invoice.status === 'ok' ? o.invoice.name || 'Factura' : `#${o.code}`), ` · ${o.name || ''}`),
        h('small', { class: 'muted' }, `Pedido #${o.code} · ${dt(o.invoice.at)}${o.invoice.status !== 'ok' && o.invoice.error ? ` · ${o.invoice.error}` : ''}`)),
      h('span', { class: 'irow-r' }, h('b', {}, fmt(o.total)), invChip(o.invoice)))))
      : h('p', { class: 'empty-s', style: 'margin:0' }, 'Aún no hay facturas.')));
}
function billingForm(c, cfg, account) {
  const opt = (list, cur, label, none) => {
    const o = list.map(x => h('option', { value: x.id, selected: String(x.id) === String(cur ?? '') }, label(x)));
    if (cur && !list.some(x => String(x.id) === String(cur))) o.unshift(h('option', { value: cur, selected: true }, `ID ${cur} (guardado, ya no aparece en Siigo)`));
    return [h('option', { value: '' }, none), ...o];
  };
  const sel = (name, list, label, none) => h('select', { name }, opt(list, cfg[name], label, none));
  const fld = (t, el, help) => h('label', {}, t, el, help ? h('small', {}, help) : null);
  const iva = c.taxes.filter(t => /iva/i.test(`${t.type} ${t.name}`));
  const taxes = iva.length ? iva : c.taxes;
  const docs = c.documentTypes, pays = c.paymentTypes;
  const f = {
    document_id: sel('document_id', docs, d => `${d.name}${d.code ? ` (${d.code})` : ''}${d.electronic && /electronic/i.test(d.electronic) ? ' · electrónica' : ''}`, 'Elige el tipo de factura'),
    seller_id: sel('seller_id', c.users, u => u.name, 'Sin vendedor'),
    pay_mp: sel('pay_mp', pays, p => p.name, 'Elige la forma de pago'),
    pay_cod: sel('pay_cod', pays, p => p.name, 'Elige la forma de pago'),
    tax_id: sel('tax_id', taxes, t => `${t.name} (${t.percentage}%)`, 'Sin IVA (no responsable de IVA)'),
    ship_tax_id: sel('ship_tax_id', taxes, t => `${t.name} (${t.percentage}%)`, 'Sin IVA'),
    items_mode: h('select', { name: 'items_mode' }, h('option', { value: 'product', selected: cfg.items_mode !== 'generic' }, 'Cada producto con su código de la tienda (UCS-…)'), h('option', { value: 'generic', selected: cfg.items_mode === 'generic' }, 'Un solo producto genérico de Siigo')),
    generic_code: h('input', { name: 'generic_code', type: 'text', value: cfg.generic_code || '', placeholder: 'Ej. VENTAWEB', maxlength: 30 }),
    account_group: sel('account_group', c.accountGroups, g => g.name, 'No crear: ya existen en Siigo'),
    ship_code: h('input', { name: 'ship_code', type: 'text', value: cfg.ship_code || 'ENVIO', maxlength: 30 }),
    auto: h('select', { name: 'auto' }, Object.entries(AUTO).map(([k, t]) => h('option', { value: k, selected: (cfg.auto || 'off') === k }, t))),
    stamp: h('input', { type: 'checkbox', name: 'stamp', checked: cfg.stamp !== false }),
    mail: h('input', { type: 'checkbox', name: 'mail', checked: cfg.mail !== false }),
  };
  const gen = fld('Código del producto genérico', f.generic_code, 'Debe existir en Siigo. La descripción de cada línea lleva el nombre del producto.');
  const grp = fld('Crear en Siigo los productos que falten', f.account_group, 'Grupo de inventario donde se crean los productos nuevos de la tienda.');
  const sync = () => { const g = f.items_mode.value === 'generic'; gen.hidden = !g; };
  f.items_mode.addEventListener('change', sync); sync();
  const errs = Object.entries(c.errors || {}).map(([k, v]) => `${k}: ${v}`);
  const save = h('button', { class: 'btn primary', type: 'submit' }, icon('i-check', 'sm'), 'Guardar configuración');
  const form = h('form', { class: 'bill-form', on: { submit: async e => {
    e.preventDefault(); save.disabled = true;
    const body = {}; for (const [k, el] of Object.entries(f)) body[k] = el.type === 'checkbox' ? el.checked : el.value;
    try { await api('/api/admin/siigo/settings', { method: 'POST', body }); toast('Configuración de Siigo guardada'); route({ silent: true }); } catch (x) { toast(x.message, false); save.disabled = false; }
  } } },
    h('div', { class: 'fgrid' },
      fld('Tipo de factura', f.document_id, 'Usa el comprobante de factura electrónica de venta (FV).'),
      fld('Vendedor', f.seller_id, 'Usuario de Siigo al que se asignan las ventas en línea.'),
      fld('Forma de pago · Mercado Pago', f.pay_mp),
      fld('Forma de pago · Contra entrega', f.pay_cod),
      fld('IVA de los productos', f.tax_id, 'Los precios de la tienda incluyen IVA: la factura separa la base y el impuesto.'),
      fld('IVA del envío', f.ship_tax_id, 'Confírmalo con tu contador.'),
      fld('Productos en la factura', f.items_mode), gen, grp,
      fld('Código del envío en Siigo', f.ship_code, 'Servicio que se usa para cobrar el envío.'),
      fld('Facturación', f.auto, 'Al activarla, solo se facturan automáticamente los pedidos desde ese momento.')),
    h('label', { class: 'chk' }, f.stamp, 'Enviar la factura a la DIAN al crearla'),
    h('label', { class: 'chk' }, f.mail, 'Enviar la factura por correo al cliente'),
    errs.length ? h('p', { class: 'alert', style: 'margin:0' }, `Algunas listas no cargaron: ${errs.join(' · ')}`) : null,
    h('div', {}, save));
  return [h('h2', {}, 'Configuración'), h('p', { class: 'muted', style: 'margin:0' }, h('span', { class: 'st delivered' }, 'Conectado'), ` Siigo Nube · ${account.username || 'usuario API'}`), form];
}
function invoiceCard(o) {
  const inv = o.invoice, can = !['cancelled', 'failed', 'awaiting_payment'].includes(o.stage);
  const card = h('div', { class: 'card2' }, h('h2', {}, 'Factura electrónica'));
  const add = (...k) => card.append(...k.flat().filter(x => x != null && x !== false));
  const act = async (url, body, ok, btn) => {
    if (btn) btn.disabled = true;
    try { await api(url, { method: 'POST', body }); toast(ok); route({ silent: true }); } catch (e) { toast(e.message, false); if (btn) btn.disabled = false; }
  };
  if (inv?.status === 'ok') {
    const refresh = h('button', { class: 'btn sm', type: 'button', on: { click: e => act(`/api/admin/orders/${o.id}/invoice/refresh`, {}, 'Estado actualizado', e.currentTarget) } }, icon('i-refresh', 'sm'), 'Actualizar estado');
    const stamp = ['Accepted'].includes(inv.stamp) ? null : h('button', { class: 'btn sm', type: 'button', on: { click: e => act(`/api/admin/orders/${o.id}/invoice/refresh`, { stamp: true }, 'Enviada a la DIAN', e.currentTarget) } }, 'Enviar a la DIAN');
    const errs = Array.isArray(inv.stamp_errors) ? inv.stamp_errors.map(x => typeof x === 'string' ? x : x.Message || x.message || JSON.stringify(x)).join(' · ') : inv.stamp_errors;
    add(
      h('dl', { class: 'kv' }, h('dt', {}, 'Número'), h('dd', {}, inv.name || '—'), h('dt', {}, 'Estado'), h('dd', {}, invChip(inv)),
        h('dt', {}, 'Cliente'), h('dd', {}, inv.final ? 'Consumidor final' : inv.customer), inv.total != null ? [h('dt', {}, 'Total Siigo'), h('dd', {}, fmt(inv.total))] : null,
        inv.cufe ? [h('dt', {}, 'CUFE'), h('dd', { class: 'cufe' }, inv.cufe)] : null, h('dt', {}, 'Creada'), h('dd', {}, dt(inv.at))),
      errs ? h('p', { class: 'alert', style: 'margin:0' }, errs) : null,
      o.stage === 'cancelled' ? h('p', { class: 'alert', style: 'margin:0' }, 'El pedido se canceló: crea la nota crédito de esta factura en Siigo Nube.') : null,
      h('div', { class: 'actionbar' }, h('a', { class: 'btn sm', href: `/api/admin/orders/${o.id}/factura.pdf`, target: '_blank', rel: 'noopener' }, icon('i-download', 'sm'), 'Ver PDF'), refresh, stamp));
    return card;
  }
  if (!ME.siigo) { add(h('p', { class: 'muted', style: 'margin:0' }, 'Conecta Siigo para facturar este pedido.'), h('a', { class: 'btn sm', href: '#/facturacion' }, 'Configurar facturación')); return card; }
  if (inv?.error) add(h('p', { class: 'alert', style: 'margin:0' }, `${inv.status === 'retry' ? 'Se reintentará automáticamente. ' : ''}${inv.error}`));
  if (!can) { add(h('p', { class: 'muted', style: 'margin:0' }, o.stage === 'cancelled' ? 'Pedido cancelado: no se factura.' : 'Se podrá facturar cuando el pago esté confirmado.')); return card; }
  const go = h('button', { class: 'btn navy sm', type: 'button', on: { click: async e => {
    if (await confirmBox('¿Facturar en Siigo?', `Se creará la factura electrónica del pedido #${o.code} por ${fmt(o.total)}.`, 'Sí, facturar')) act(`/api/admin/orders/${o.id}/invoice`, {}, 'Factura creada en Siigo', e.target.closest('button'));
  } } }, icon('i-receipt', 'sm'), inv ? 'Reintentar factura' : 'Facturar en Siigo');
  add(inv ? null : h('p', { class: 'muted', style: 'margin:0' }, 'Este pedido aún no tiene factura.'), h('div', {}, go));
  return card;
}

// ---------- Router ----------
let baseTitle = 'USACARGOS ADMIN', pendingShip = 0;
const paintTitle = () => { document.title = (pendingShip ? `(${pendingShip}) ` : '') + baseTitle; };
function setBadges(n) { pendingShip = n; for (const id of ['nbShip', 'nbShip2']) { const b = document.getElementById(id); b.textContent = n; b.hidden = !n; } paintTitle(); }
async function route(opts = {}) {
  const m = $('#main'), [path, qs] = (location.hash.slice(1) || '/inicio').split('?'), q = new URLSearchParams(qs || ''), y = scrollY;
  const parts = path.split('/').filter(Boolean), sec = parts[0] || 'inicio';
  const tabSec = ['vendedores', 'cupones', 'resenas', 'estadisticas', 'facturacion'].includes(sec) ? 'mas' : sec;
  for (const a of $$('[data-r]')) (a.dataset.r === sec || (a.closest('.tabs') && a.dataset.r === tabSec)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (!opts.silent) m.replaceChildren(h('div', { class: 'sk', style: 'height:140px;border-radius:18px' }));
  try {
    const frag = h('div', { class: opts.silent ? '' : 'view-enter' });
    if (sec === 'pedidos' && parts[1]) await viewOrder(frag, parts[1]);
    else if (sec === 'pedidos') await viewOrders(frag, q);
    else if (sec === 'productos') await viewProducts(frag, q);
    else if (sec === 'vendedores' && parts[1]) await viewSeller(frag, parts[1]);
    else if (sec === 'vendedores') await viewSellers(frag);
    else if (sec === 'mensajes') await viewMessages(frag, q);
    else if (sec === 'cupones') await viewCoupons(frag);
    else if (sec === 'facturacion') await viewBilling(frag);
    else if (sec === 'resenas') await viewReviews(frag, q);
    else if (sec === 'estadisticas') await viewStats(frag, q);
    else if (sec === 'mas') viewMore(frag);
    else await viewHome(frag);
    m.replaceChildren(frag);
    if (opts.silent) scrollTo(0, y); else { scrollTo(0, 0); m.focus({ preventScroll: true }); }
    baseTitle = `${$('h1', frag)?.textContent || 'Administración'} · USACARGOS ADMIN`; paintTitle();
  } catch (e) { if (e.message !== 'Sesión vencida') m.replaceChildren(h('div', { class: 'card2' }, h('h2', {}, 'No pudimos cargar esta sección'), h('p', { class: 'muted' }, e.message), h('button', { class: 'btn primary', on: { click: route } }, 'Reintentar'))); }
}
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; setTimeout(() => $('#pw').focus(), 30); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); const err = $('#loginErr'); err.hidden = true;
  try { await api('/api/admin/login', { method: 'POST', body: { password: $('#pw').value } }); $('#pw').value = ''; start(); }
  catch (x) { err.textContent = x.message; err.hidden = false; }
});
$('#logout').addEventListener('click', async () => { await fetch('/api/admin/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' } }); showLogin(); });
async function start() {
  ME = await fetch('/api/admin/me').then(r => r.json());
  if (!ME.admin) return showLogin();
  $('#login').hidden = true; $('#app').hidden = false; route(); checkNewOrders();
}
addEventListener('hashchange', () => { if (!$('#app').hidden) route(); });

// ---------- Aviso de pedidos nuevos ----------
let lastSeen = null;
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), t = ctx.currentTime;
    for (const [i, fq] of [[0, 880], [0.16, 1175]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = fq; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t + i); g.gain.exponentialRampToValueAtTime(0.25, t + i + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i + 0.22);
      o.connect(g).connect(ctx.destination); o.start(t + i); o.stop(t + i + 0.25);
    }
  } catch {}
}
async function checkNewOrders() {
  if ($('#app').hidden) return;
  try {
    const list = await api('/api/admin/orders');
    const ids = list.map(o => o.id);
    if (lastSeen) {
      const fresh = list.filter(o => !lastSeen.has(o.id));
      if (fresh.length) {
        const o = fresh[0], msg = fresh.length === 1 ? `Nuevo pedido #${o.code} · ${fmt(o.total)}` : `${fresh.length} pedidos nuevos`;
        beep(); toast(msg);
        if ('Notification' in window && Notification.permission === 'granted') {
          const n = new Notification('USACARGOS SHOP', { body: `${msg}${o.customer?.city ? ` · ${o.customer.city}` : ''}`, icon: '/icons/icon-192.png', tag: 'pedido-nuevo' });
          n.onclick = () => { window.focus(); location.hash = `#/pedidos/${o.id}`; n.close(); };
        }
        setBadges(list.filter(x => ['preparing', 'packed'].includes(x.stage)).length);
        if (/^#\/(inicio)?$|^#\/pedidos(\?.*)?$/.test(location.hash || '#/') && !document.activeElement?.matches?.('input,textarea,select')) route({ silent: true });
      }
    }
    lastSeen = new Set(ids);
  } catch {}
}
function notifyButton() {
  if (!('Notification' in window) || Notification.permission === 'granted') return null;
  if (Notification.permission === 'denied') return null;
  return h('button', { class: 'btn sm', type: 'button', on: { click: async e => { const r = await Notification.requestPermission(); if (r === 'granted') { toast('Listo: te avisaremos cuando entre un pedido'); e.currentTarget.remove?.(); } } } }, '🔔 Avisarme de pedidos nuevos');
}
setInterval(() => { if (!document.hidden) checkNewOrders(); }, 45_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewOrders(); });
setInterval(() => {
  if (document.hidden || $('#app').hidden || !$('#modal').hidden || document.activeElement?.matches?.('input,textarea,select')) return;
  if (/^#\/(inicio)?$|^#\/pedidos(\?.*)?$/.test(location.hash || '#/')) route({ silent: true });
}, 60_000);
start();
