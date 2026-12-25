import { Compass, Share2, LineChart, Gauge, Eye, ShoppingCart, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSpotlight } from '@/lib/useSpotlight';
import CashChart from '@/components/roi/CashChart';
import { LogoMarca } from '@/components/LogoMarca';
import { compacto, useVitrina } from '@/components/VitrinaVideos';

// "¿Cuántas agencias te prometieron…?": cada cuadro lleva una imagen de
// lo que dice. La gráfica es la misma de la calculadora ROI (con números
// de ejemplo), los canales llevan sus logos, crecer afuera lleva banderas,
// los datos son un video real con sus ventas y el margen es un resultado
// del ROI.

// Un caso de ejemplo para la gráfica: el saldo acumulado de un año.
const CONSERVADOR = [-6200, -9800, -11500, -11200, -9400, -6300, -2100, 3200, 9500, 16800, 25100, 34400];
const OPTIMISTA = [-5200, -7400, -6800, -3600, 1800, 9200, 18400, 29500, 42300, 56800, 73100, 91200];

function Grafica({ es }: { es: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white p-3 text-primary shadow-xl">
      <CashChart
        conservative={CONSERVADOR}
        optimistic={OPTIMISTA}
        inversion={15000}
        labels={{
          conservative: es ? 'Conservador' : 'Conservative',
          optimistic: es ? 'Optimista' : 'Optimistic',
          month: (n) => (es ? `Mes ${n}` : `Month ${n}`),
          monthShort: (n) => `M${n}`,
          title: es ? 'Saldo acumulado del año 1 (ejemplo)' : 'Year-1 cumulative balance (example)',
          breakEven: es ? 'Caja en positivo' : 'Cash positive',
          payback: es ? 'Recuperas lo invertido' : 'Investment back',
          investment: es ? 'Inversión' : 'Investment',
          units: es ? 'unidades' : 'units',
          lossZone: es ? 'Zona de pérdida' : 'Loss zone',
        }}
      />
    </div>
  );
}

function Canales() {
  const marcas = [
    { m: 'tiktok' as const, n: 'TikTok Shop', c: 'bg-black text-white' },
    { m: 'amazon' as const, n: 'Amazon', c: 'bg-[#FF9900] text-black' },
    { m: 'shopify' as const, n: 'Shopify', c: 'bg-[#95BF47] text-white' },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {marcas.map((x) => (
        <div key={x.m} className="flex flex-col items-center gap-2 rounded-2xl border border-gray-100 bg-gray-50 px-2 py-5">
          <span className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm ${x.c}`}>
            <LogoMarca marca={x.m} titulo={x.n} className="h-8 w-8" />
          </span>
          <span className="text-[11px] font-bold text-primary">{x.n}</span>
        </div>
      ))}
    </div>
  );
}

const PAISES = [
  ['us', 'EE. UU.', 'US'],
  ['ca', 'Canadá', 'Canada'],
  ['mx', 'México', 'Mexico'],
  ['es', 'España', 'Spain'],
  ['gb', 'Reino Unido', 'UK'],
  ['de', 'Alemania', 'Germany'],
  ['fr', 'Francia', 'France'],
  ['ae', 'Emiratos', 'UAE'],
  ['sa', 'Arabia S.', 'Saudi A.'],
  ['jp', 'Japón', 'Japan'],
] as const;

export function Banderas({ es, grande = false }: { es: boolean; grande?: boolean }) {
  return (
    <div className={`grid grid-cols-5 ${grande ? 'gap-x-3 gap-y-5' : 'gap-2'}`}>
      {PAISES.map(([iso, nEs, nEn]) => (
        <div key={iso} className="flex flex-col items-center gap-1" title={es ? nEs : nEn}>
          <img
            src={`https://flagcdn.com/w80/${iso}.png`}
            srcSet={`https://flagcdn.com/w160/${iso}.png 2x`}
            alt={es ? nEs : nEn}
            width={40}
            height={28}
            loading="lazy"
            className={`${grande ? 'h-9 w-12 sm:h-11 sm:w-16' : 'h-7 w-10'} rounded-md object-cover shadow-sm ring-1 ring-black/5`}
          />
          <span className={`${grande ? 'text-[11px] sm:text-xs' : 'text-[9px]'} font-semibold text-muted-foreground`}>{es ? nEs : nEn}</span>
        </div>
      ))}
    </div>
  );
}

/** Un video real que vende, con sus números (el primero de la vitrina). */
function VideoConVentas({ es }: { es: boolean }) {
  const datos = useVitrina();
  const v = datos?.lados.flatMap((l) => l.videos).find((x) => x.portada) ?? datos?.lados[0]?.videos[0] ?? null;
  const moneda = datos?.moneda === 'USD' || !datos ? '$' : `${datos.moneda} `;
  const ingresos = v ? `${moneda}${compacto(v.ingresos, es)}` : '$1,2 M';
  const porMil = v && v.ingresos !== null && v.vistas ? Math.round((v.ingresos / v.vistas) * 1000) : null;
  const ventas = v ? (v.ventas !== null ? compacto(v.ventas, es) : porMil !== null ? `$${porMil}` : '—') : '38,4 mil';
  const ventasLabel = v && v.ventas === null ? (es ? 'x mil vistas' : 'per 1k views') : es ? 'unidades' : 'units';
  const vistas = v ? compacto(v.vistas, es) : '9,7 M';
  return (
    <div className="flex items-stretch gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-2.5">
      <div className="relative w-[4.5rem] flex-none overflow-hidden rounded-xl bg-gradient-to-br from-indigo-900 via-primary to-orange-800" style={{ aspectRatio: '9 / 16' }}>
        {v?.portada && <img src={v.portada} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />}
        <span className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary">
          <Play size={12} className="ml-0.5" fill="currentColor" />
        </span>
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-accent">{v ? (es ? 'Video real · 30 días' : 'Real video · 30 days') : es ? 'Ejemplo' : 'Example'}</p>
        <p className="mt-0.5 line-clamp-2 text-xs font-semibold leading-snug text-primary">{v?.titulo || (es ? 'Reseña de producto en TikTok Shop' : 'TikTok Shop product review')}</p>
        <div className="mt-2 grid grid-cols-3 gap-1 text-center">
          <div className="rounded-lg bg-white px-1 py-1.5">
            <p className="text-[12px] font-black tabular-nums text-primary">{ingresos}</p>
            <p className="text-[8.5px] font-semibold uppercase text-muted-foreground">{es ? 'vendido' : 'revenue'}</p>
          </div>
          <div className="rounded-lg bg-white px-1 py-1.5">
            <p className="flex items-center justify-center gap-0.5 text-[12px] font-black tabular-nums text-primary">
              <ShoppingCart size={9} className="text-accent" />
              {ventas}
            </p>
            <p className="text-[8.5px] font-semibold uppercase text-muted-foreground">{ventasLabel}</p>
          </div>
          <div className="rounded-lg bg-white px-1 py-1.5">
            <p className="flex items-center justify-center gap-0.5 text-[12px] font-black tabular-nums text-primary">
              <Eye size={9} className="text-accent" />
              {vistas}
            </p>
            <p className="text-[8.5px] font-semibold uppercase text-muted-foreground">{es ? 'vistas' : 'views'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Lo que muestra la calculadora ROI: lo que queda después de todo. */
function ResultadoRoi({ es }: { es: boolean }) {
  const filas: Array<[string, string, string?]> = [
    [es ? 'Precio de venta' : 'Selling price', '$54,90'],
    [es ? 'Comisiones, flete, aranceles y ADS' : 'Fees, freight, duties and ads', '−$43,41', 'text-red-600'],
  ];
  return (
    <div className="rounded-2xl border border-gray-100 bg-gray-50 p-3">
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-accent">{es ? 'Análisis financiero · ejemplo' : 'Financial analysis · example'}</p>
      {filas.map(([k, v, c]) => (
        <p key={k} className="flex items-center justify-between gap-2 py-0.5 text-xs">
          <span className="text-muted-foreground">{k}</span>
          <b className={`tabular-nums ${c ?? 'text-primary'}`}>{v}</b>
        </p>
      ))}
      <p className="mt-1 flex items-center justify-between gap-2 border-t border-gray-200 pt-1.5 text-xs">
        <span className="font-bold text-primary">{es ? 'Te queda por unidad' : 'You keep per unit'}</span>
        <b className="tabular-nums text-green-700">$11,49 · 20,9 %</b>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1.5 text-center">
        <div className="rounded-xl bg-white py-1.5">
          <p className="text-base font-black text-green-700">182 %</p>
          <p className="text-[9px] font-semibold uppercase text-muted-foreground">{es ? 'retorno año 1' : 'year-1 return'}</p>
        </div>
        <div className="rounded-xl bg-white py-1.5">
          <p className="text-base font-black text-primary">{es ? 'Mes 8' : 'Month 8'}</p>
          <p className="text-[9px] font-semibold uppercase text-muted-foreground">{es ? 'recuperas lo invertido' : 'investment back'}</p>
        </div>
      </div>
    </div>
  );
}

export default function BenefitsSection() {
  const { t, language } = useLanguage();
  const es = language === 'es';
  const spotlight = useSpotlight();

  const benefits: Array<{ icon: typeof Compass; title: string; description: string; visual: ReactNode }> = [
    { icon: Compass, title: t('benefits.benefit1'), description: t('benefits.benefit1_desc'), visual: <Grafica es={es} /> },
    { icon: Share2, title: t('benefits.benefit2'), description: t('benefits.benefit2_desc'), visual: <Canales /> },
    // «Crece fuera de tu país» con las banderas va sólo arriba, en el banner.
    { icon: LineChart, title: t('benefits.benefit4'), description: t('benefits.benefit4_desc'), visual: <VideoConVentas es={es} /> },
    { icon: Gauge, title: t('benefits.benefit5'), description: t('benefits.benefit5_desc'), visual: <ResultadoRoi es={es} /> },
  ];

  const [featured, ...rest] = benefits;
  const FeaturedIcon = featured.icon;

  return (
    <section className="py-20 md:py-32 bg-gradient-to-b from-white to-gray-50 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 right-10 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 left-10 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-primary mb-4">
            {t('benefits.title')}
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-orange-600">
              {t('benefits.subtitle')}
            </span>
          </h2>
        </motion.div>

        {/* Bento grid: one featured tile + four supporting tiles */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6 }}
            {...spotlight}
            className="card-spotlight md:col-span-2 relative rounded-3xl bg-gradient-to-br from-primary via-indigo-950 to-primary p-6 md:p-8 text-white overflow-hidden app-shadow"
          >
            <div className="absolute -top-20 -right-20 w-72 h-72 bg-accent/25 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute -bottom-24 -left-10 w-64 h-64 bg-indigo-400/15 rounded-full blur-3xl pointer-events-none"></div>
            <div className="relative grid items-center gap-6 lg:grid-cols-[0.75fr_1.25fr]">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center mb-5 shadow-glow-lg">
                  <FeaturedIcon className="text-white" size={26} />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold mb-3">{featured.title}</h3>
                <p className="text-white/70 leading-relaxed">{featured.description}</p>
              </div>
              {featured.visual}
            </div>
          </motion.div>

          {rest.map((benefit, index) => {
            const Icon = benefit.icon;
            return (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, delay: (index + 1) * 0.08 }}
                whileHover={{ y: -6 }}
                {...spotlight}
                className={`card-spotlight group relative flex flex-col rounded-3xl bg-white border border-gray-100 app-shadow hover:shadow-premium-lg transition-shadow duration-300 p-6 ${rest.length % 3 === 0 && index === rest.length - 1 ? 'md:col-span-2' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 flex-none rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-glow">
                    <Icon className="text-white" size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-primary mb-1">{benefit.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{benefit.description}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-1 flex-col justify-center">{benefit.visual}</div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
