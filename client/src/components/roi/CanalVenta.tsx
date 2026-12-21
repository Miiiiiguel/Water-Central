import { Check, Megaphone, Store } from 'lucide-react';
import { openExternal } from '@/lib/native';
import { fmtMoney2 } from '@/lib/roiFormat';
import {
  TARIFAS, activas, costoPorVenta, disponibles, partes, partesEscritas, ponerParte, prender, sumaPartes,
  type EstadoCanal, type IdPlataforma, type Plataforma, type TipoTienda,
} from '@/lib/canalVenta';

// El canal de ventas (e-commerce): los canales que existen en el país de
// destino, con sus comisiones. TikTok Shop arranca con el 100 % de las
// ventas (donde no hay TikTok Shop, la página propia); la página propia y
// Amazon son opcionales y, al marcarlos, arrancan en 0 %.

const redondo = (v: number) => Math.round(v * 100) / 100;

function Casilla({
  id, label, value, onChange, prefix, suffix, step = 1, ayuda,
}: {
  id: string; label: string; value: number; onChange: (v: number) => void; prefix?: string; suffix?: string; step?: number; ayuda?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-muted-foreground">{label}</label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={String(redondo(value))}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            onChange(Number.isFinite(v) ? Math.max(0, v) : 0);
          }}
          className={`w-full rounded-xl border-[1.5px] border-gray-200 bg-secondary/60 py-2 font-bold text-primary outline-none focus:border-accent focus:bg-white ${prefix ? 'pl-7' : 'pl-3'} ${suffix ? 'pr-8' : 'pr-3'}`}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">{suffix}</span>}
      </div>
      {ayuda && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

export default function CanalVenta({
  es, estado, onChange, precio, pais,
}: {
  es: boolean; estado: EstadoCanal; onChange: (e: EstadoCanal) => void; precio: number;
  /** El país de destino: Amazon y TikTok Shop sólo se ofrecen donde existen. */
  pais: { iso: string; nombre: string };
}) {
  const disp = disponibles(pais.iso);
  const cambiar = (id: IdPlataforma, cambio: Partial<Plataforma>) =>
    // Prender un canal lo suma en 0 %; apagarlo le pasa su parte a la página propia.
    onChange('activa' in cambio ? prender(estado, id, !!cambio.activa) : { ...estado, [id]: { ...estado[id], ...cambio } });
  const ids = activas(estado);
  const p = partes(estado);
  const varias = ids.length > 1;
  const comisionMedia = ids.reduce((s, id) => s + p[id] * costoPorVenta(estado[id], precio), 0);
  const mensual = ids.reduce((s, id) => s + estado[id].mensual, 0);

  const escritas = partesEscritas(estado);
  const suma = sumaPartes(estado);
  const cuadra = Math.abs(suma - 1) < 0.005;
  const cambiarParte = (id: IdPlataforma, v: number) => onChange(ponerParte(estado, id, v));

  const tienda = (cual: TipoTienda) => {
    if (cual !== 'ninguna') onChange({ ...estado, tienda: { ...estado.tienda, ...TARIFAS[cual], cual } });
  };

  const tarjeta = (id: IdPlataforma, titulo: string, nota: React.ReactNode, extra?: React.ReactNode) => {
    const pl = estado[id];
    const on = ids.includes(id);
    if ((id === 'amazon' && !disp.amazon) || (id === 'tiktok' && !disp.tiktok)) {
      return (
        <div className="flex items-center gap-2 rounded-2xl border border-dashed border-gray-200 bg-secondary/20 p-3.5 opacity-80">
          <input type="checkbox" checked={false} disabled className="h-4 w-4" aria-label={titulo} />
          <span className="font-black text-muted-foreground line-through decoration-1">{titulo}</span>
          <span className="ml-auto text-right text-xs text-muted-foreground">{es ? `No tiene tienda para vendedores en ${pais.nombre}` : `No seller store in ${pais.nombre}`}</span>
        </div>
      );
    }
    return (
      <div className={`rounded-2xl border p-3.5 ${on ? 'border-accent/40 bg-white' : 'border-gray-100 bg-secondary/30'}`}>
        <div className="flex items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 font-black text-primary">
            <input type="checkbox" checked={on} onChange={(e) => cambiar(id, { activa: e.target.checked })} className="h-4 w-4 accent-[#FF5A36]" />
            {titulo}
          </label>
          {on && <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-accent">{fmtMoney2(costoPorVenta(pl, precio))} {es ? 'por venta' : 'per sale'}</span>}
        </div>
        {on && extra}
        {on && (
          <div className={`mt-3 grid gap-3 ${varias ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'}`}>
            <Casilla id={`${id}_pct`} label={es ? 'Comisión' : 'Commission'} suffix="%" step={0.1} value={pl.pct * 100} onChange={(v) => cambiar(id, { pct: v / 100 })} />
            {id === 'tienda' && <Casilla id={`${id}_fijo`} label={es ? 'Fijo por pedido' : 'Fixed per order'} prefix="$" step={0.05} value={pl.fijo} onChange={(v) => cambiar(id, { fijo: v })} />}
            <Casilla id={`${id}_mes`} label={es ? 'Plan al mes' : 'Monthly plan'} prefix="$" step={1} value={pl.mensual} onChange={(v) => cambiar(id, { mensual: v })} />
            {varias && <Casilla id={`${id}_parte`} label={es ? '% de ventas proyectadas' : '% of projected sales'} suffix="%" step={5} value={escritas[id] * 100} onChange={(v) => cambiarParte(id, v)} />}
          </div>
        )}
        {on && <div className="mt-2 text-[11px] leading-snug text-muted-foreground">{nota}</div>}
      </div>
    );
  };

  return (
    <div>
      <p className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
        <Megaphone size={16} className="mt-0.5 shrink-0" />
        <span>
          {es
            ? 'Cada canal de ventas requiere una inversión diferente en pauta y ADS.'
            : 'Each sales channel needs a different investment in paid media and ADS.'}
          <span className="mt-0.5 block text-xs">
            {es
              ? '(De acuerdo a tu proyección depende la inversión en pauta y ADS.)'
              : '(Your paid media and ADS investment depends on your projection.)'}
          </span>
        </span>
      </p>

      <div className="space-y-2.5">
          <p className="text-sm font-bold text-primary">
            {es ? `Tus canales de e-commerce en ${pais.nombre}: marca los opcionales y ajusta el % de ventas de cada uno.` : `Your e-commerce channels in ${pais.nombre}: tick the optional ones and adjust each one’s share of sales.`}
          </p>
          {!disp.amazon && !disp.tiktok && (
            <p className="rounded-xl bg-orange-50 px-3.5 py-2.5 text-sm text-primary">
              {es
                ? `En ${pais.nombre} no hay Amazon ni TikTok Shop para vendedores: vendes por tu página propia.`
                : `${pais.nombre} has neither Amazon nor TikTok Shop for sellers: you sell through your own store.`}
            </p>
          )}
          {tarjeta(
            'tiktok',
            'TikTok Shop',
            es
              ? 'Comisión por referencia: 6 % en la mayoría de categorías (algunas al 5 %; confirma la tuya en el Seller Center). Sin mensualidad. La comisión a creadores va en el paso de mercadeo.'
              : 'Referral fee: 6% in most categories (some at 5%; confirm yours in Seller Center). No monthly fee. Creator commissions go in the marketing step.',
          )}
          {tarjeta(
            'amazon',
            es ? 'Amazon (opcional)' : 'Amazon (optional)',
            <>
              {es ? 'Comisión por referencia: 15 % en la mayoría de categorías (entre 8 % y 15 % según la categoría). Plan Profesional: US$ 39,99 al mes.' : 'Referral fee: 15% in most categories (8%–15% by category). Professional plan: US$39.99 a month.'}{' '}
              <button type="button" onClick={() => openExternal(es ? 'https://sell.amazon.com/es/pricing' : 'https://sell.amazon.com/pricing')} className="cursor-pointer border-0 bg-transparent p-0 font-bold text-accent hover:underline">
                {es ? 'Ver tarifas ↗' : 'See fees ↗'}
              </button>
            </>,
          )}
          {tarjeta(
            'tienda',
            disp.tiktok ? (es ? 'Tu página propia (opcional)' : 'Your own store (optional)') : es ? 'Tu página propia' : 'Your own store',
            estado.tienda.cual === 'shopify'
              ? es
                ? 'Shopify Payments: 2,9 % + US$ 0,30 por pedido. Plan Basic: US$ 39 al mes (29 si pagas el año).'
                : 'Shopify Payments: 2.9% + US$0.30 per order. Basic plan: US$39 a month (29 billed yearly).'
              : es
                ? 'La pasarela de pagos (Stripe, PayPal, Mercado Pago…) suele cobrar 2,9 % + US$ 0,30 por pedido. Pon lo que te cuesta tu página al mes.'
                : 'The payment gateway (Stripe, PayPal…) usually charges 2.9% + US$0.30 per order. Enter what your site costs a month.',
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {(
                [
                  ['shopify', 'Shopify'],
                  ['otra', es ? 'Otra página' : 'Other site'],
                ] as Array<[TipoTienda, string]>
              ).map(([cual, nombre]) => (
                <button
                  key={cual}
                  type="button"
                  aria-pressed={estado.tienda.cual === cual}
                  onClick={() => tienda(cual)}
                  className={`tap-scale-sm inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold ${estado.tienda.cual === cual ? 'border-accent bg-accent text-white' : 'border-gray-200 bg-white text-primary'}`}
                >
                  {estado.tienda.cual === cual && <Check size={12} />}
                  {cual === 'shopify' ? <Store size={12} /> : null}
                  {nombre}
                </button>
              ))}
            </div>,
          )}
          {varias && (
            <div className={`rounded-xl border px-3.5 py-2.5 text-sm ${cuadra ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
              <p className="font-bold text-primary">
                {es ? '¿Qué % de las ventas proyectas en estos canales de venta?' : 'What % of your sales do you project on each of these channels?'}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {es ? 'Entre tu página y los marketplaces deben sumar 100 %.' : 'Your store and the marketplaces together must add up to 100%.'}
              </p>
              <p className={`mt-1.5 font-bold tabular-nums ${cuadra ? 'text-green-700' : 'text-red-700'}`}>
                {es ? 'Suma' : 'Total'}: {(suma * 100).toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: 1 })} %
                {cuadra
                  ? ' ✓'
                  : suma < 1
                    ? es ? ` · te falta ${((1 - suma) * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %` : ` · ${((1 - suma) * 100).toFixed(1)}% missing`
                    : es ? ` · te sobra ${((suma - 1) * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %` : ` · ${((suma - 1) * 100).toFixed(1)}% over`}
              </p>
            </div>
          )}
          {ids.length ? (
            <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/50 px-3.5 py-2 text-sm">
              <span className="text-muted-foreground">{varias ? (es ? 'Comisión promedio por venta' : 'Average commission per sale') : es ? 'Comisión por venta' : 'Commission per sale'}</span>
              <b className="tabular-nums text-primary">
                {fmtMoney2(comisionMedia)} {precio > 0 && <span className="font-semibold text-muted-foreground">({((comisionMedia / precio) * 100).toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: 1 })} %)</span>}
                {mensual > 0 && <span className="font-semibold text-muted-foreground"> + {fmtMoney2(mensual)} {es ? 'al mes' : 'a month'}</span>}
              </b>
            </p>
          ) : (
            <p className="rounded-xl bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700">{es ? 'Elige al menos un canal: Amazon, TikTok Shop o tu tienda.' : 'Pick at least one channel: Amazon, TikTok Shop or your store.'}</p>
          )}
      </div>
    </div>
  );
}
