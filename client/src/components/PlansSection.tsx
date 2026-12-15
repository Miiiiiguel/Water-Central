import { Link } from 'wouter';
import { scrollToAnchor } from '@/lib/scrollToAnchor';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Check, Sparkles, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { trackInitiateCheckout } from '@/lib/analytics';
import { startCheckout as openCheckout, checkoutMessage, fetchCatalog, type CheckoutPlan } from '@/lib/checkout';
import { useAuth } from '@/contexts/AuthContext';
import { useSpotlight } from '@/lib/useSpotlight';
import { isNative, openExternal } from '@/lib/native';
import CheckoutSheet, { type CheckoutItem } from '@/components/CheckoutSheet';

interface Plan {
  id: string;
  grupo: 'diagnostico' | 'canales';
  title: { es: string; en: string };
  price: { es: string; en: string };
  features: { es: string[]; en: string[] };
  highlighted?: boolean;
  checkoutPlan?: string;
  // Una ruta propia en vez de un pago directo: el diagnóstico se hace (y
  // se paga, si se quieren los pasos a seguir) dentro de /ruta.
  secondaryLink?: { href: string; label: { es: string; en: string } };
}

// Lo que se cobra (dic. 2026). Los números tienen que coincidir con
// server/catalog.ts; si el catálogo contesta, manda él.
const plans: Plan[] = [
  {
    id: 'diagnostico_basico',
    grupo: 'diagnostico',
    title: { es: 'Diagnóstico básico', en: 'Basic diagnosis' },
    price: { es: 'Gratis', en: 'Free' },
    features: {
      es: ['17 preguntas, 3 minutos: tu nivel de madurez exportadora', 'Tu ruta de 7 pasos para vender afuera, sin llamada de ventas'],
      en: ['17 questions, 3 minutes: your export maturity level', 'Your 7-step roadmap to sell abroad, with no sales call'],
    },
    secondaryLink: { href: '/ruta', label: { es: 'Hacer el diagnóstico gratis →', en: 'Take the free diagnosis →' } },
  },
  {
    id: 'diagnostico_madurez',
    grupo: 'diagnostico',
    title: { es: 'Diagnóstico con pasos a seguir', en: 'Diagnosis with next steps' },
    price: { es: 'USD 69', en: 'USD 69' },
    features: {
      es: ['Todo el diagnóstico básico', 'Los pasos a seguir para cerrar cada brecha: qué hacer, en qué orden y con qué herramienta', 'Incluye una llamada con uno de nuestros especialistas'],
      en: ['Everything in the basic diagnosis', 'The next steps to close every gap: what to do, in what order and with which tool', 'Includes a call with one of our specialists'],
    },
    secondaryLink: { href: '/ruta', label: { es: 'Empezar por el diagnóstico →', en: 'Start with the diagnosis →' } },
  },
  {
    id: 'analisis_mercado',
    grupo: 'canales',
    title: { es: 'Investigación de mercado', en: 'Market research' },
    price: { es: 'USD 499', en: 'USD 499' },
    features: {
      es: ['Analizamos 5 marcas en tendencia o referentes que tú nos indiques, dentro de TikTok Shop y Amazon', 'Sus productos más vendidos y sus videos más exitosos', 'Los creadores que sí impactan con su contenido'],
      en: ['We analyze 5 trending or benchmark brands you choose, on TikTok Shop and Amazon', 'Their best-selling products and most successful videos', 'The creators whose content really drives sales'],
    },
    checkoutPlan: 'analisis_mercado',
  },
  {
    id: 'estructuracion_canal',
    grupo: 'canales',
    title: { es: 'Estructuración del canal comercial', en: 'Sales-channel setup' },
    price: { es: 'USD 499', en: 'USD 499' },
    features: {
      es: ['Estructura de tu canal comercial', 'Retorno de inversión y flujo de caja', 'Las inversiones recomendadas, con números'],
      en: ['Your sales-channel structure', 'Return on investment and cash flow', 'The recommended investments, with numbers'],
    },
    checkoutPlan: 'estructuracion_canal',
  },
  {
    id: 'plan_completo',
    grupo: 'canales',
    title: { es: 'Todo incluido', en: 'All included' },
    price: { es: 'USD 1.200', en: 'USD 1,200' },
    features: {
      es: ['Investigación de mercado + estructuración del canal', 'Plan de contenido con 3 videos diarios generados con IA', 'Un mes de acceso a Marco Polo IA (200 tokens)'],
      en: ['Market research + sales-channel setup', 'Content plan with 3 AI-generated videos a day', 'One month of Marco Polo AI (200 tokens)'],
    },
    checkoutPlan: 'plan_completo',
  },
  {
    id: 'plan_apertura',
    grupo: 'canales',
    title: { es: 'Todo incluido + apertura', en: 'All included + opening' },
    price: { es: 'USD 1.999', en: 'USD 1,999' },
    features: {
      es: ['Todo lo del plan Todo incluido', 'Apertura de un canal de venta: TikTok Shop, Amazon o Shopify*', 'Capacitación y acompañamiento por 30 días'],
      en: ['Everything in the All included plan', 'Opening one sales channel: TikTok Shop, Amazon or Shopify*', 'Training and support for 30 days'],
    },
    highlighted: true,
    checkoutPlan: 'plan_apertura',
  },
];

// *Abrir un solo canal, sin lo demás.
const APERTURAS = [
  { plan: 'apertura_tiktok', nombre: 'TikTok Shop' },
  { plan: 'apertura_amazon', nombre: 'Amazon' },
  { plan: 'apertura_shopify', nombre: 'Shopify' },
] as const;

const GRUPOS = [
  { id: 'diagnostico' as const, es: 'Diagnóstico', en: 'Diagnosis', sub: { es: 'Saber dónde estás antes de gastar.', en: 'Know where you stand before you spend.' } },
  { id: 'canales' as const, es: 'Nuevos canales de venta', en: 'New sales channels', sub: { es: 'Amazon, TikTok Shop y tu tienda, con números y contenido.', en: 'Amazon, TikTok Shop and your store, with numbers and content.' } },
];

export default function PlansSection() {
  const { language } = useLanguage();
  const { getAccessToken } = useAuth();
  const spotlight = useSpotlight();
  const [isVisible, setIsVisible] = useState(false);
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  // El precio que se va a cobrar, dicho por el servidor. El texto escrito
  // en la tarjeta es el respaldo: si el catálogo contesta, manda él, y la
  // página no puede anunciar una cifra distinta de la que cobra.
  const [prices, setPrices] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    fetchCatalog()
      .then((items) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const item of items) {
          if (item.displayCop) next[item.plan] = item.displayUsd ? `${item.displayCop} · ${item.displayUsd}` : item.displayCop;
        }
        setPrices(next);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const priceOf = (plan: Plan) =>
    (plan.checkoutPlan && prices[plan.checkoutPlan]) || (language === 'es' ? plan.price.es : plan.price.en);
  // The order summary shown before Stripe opens (see CheckoutSheet).
  const [sheetItem, setSheetItem] = useState<CheckoutItem | null>(null);

  const openSheet = (item: CheckoutItem) => {
    setCheckoutError(null);
    setSheetItem(item);
  };

  const startCheckout = async (checkoutPlan: string) => {
    setCheckoutError(null);
    setCheckingOut(checkoutPlan);
    trackInitiateCheckout({ plan: checkoutPlan });
    try {
      // When logged in, the server verifies this token itself and ties
      // the payment to the account — the client never sends a user id.
      const outcome = await openCheckout(checkoutPlan as CheckoutPlan, getAccessToken());
      if (!outcome.ok) {
        setCheckoutError(checkoutMessage(outcome.reason, language === 'es'));
        setCheckingOut(null);
        return;
      }
      if (isNative) {
        // En la app el pago salió al navegador del sistema; la hoja se
        // cierra y el dashboard se refresca al volver al frente.
        setCheckingOut(null);
        setSheetItem(null);
      }
      return;
    } catch {
      setCheckoutError(
        language === 'es'
          ? checkoutMessage('red', true)
          : checkoutMessage('red', false)
      );
      setCheckingOut(null);
    }
  };

  const handlePlanClick = (plan: Plan) => {
    if (!plan.checkoutPlan) {
      scrollToAnchor('#contacto');
      return;
    }
    openSheet({
      plan: plan.checkoutPlan,
      title: language === 'es' ? plan.title.es : plan.title.en,
      features: language === 'es' ? plan.features.es : plan.features.en,
      priceLabel: priceOf(plan),
    });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setIsVisible(true); },
      { threshold: 0.1 }
    );
    const el = document.getElementById('planes');
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="py-20 md:py-32 bg-gradient-to-b from-white to-gray-50 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-orange-600/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="container relative z-10">
        <div className={`text-center mb-12 md:mb-16 transition-all duration-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/10 border border-orange-500/30 rounded-full mb-6">
            <Sparkles size={16} className="text-orange-600" />
            <span className="text-orange-700 font-semibold text-sm">
              {language === 'es' ? 'Elige cómo quieres empezar' : 'Choose how you want to start'}
            </span>
          </div>
          <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold text-primary mb-4">
            {language === 'es' ? 'Un plan para' : 'A plan for'}
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-orange-600">
              {language === 'es' ? 'cada etapa de tu marca' : 'every stage of your brand'}
            </span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {language === 'es'
              ? 'Del diagnóstico gratis a tus nuevos canales de venta con contenido hecho con IA. Empieza donde estés hoy y paga solo por lo que de verdad necesitas.'
              : 'From a free diagnosis to new sales channels with AI-made content. Start where you are today and pay only for what you actually need.'}
          </p>
        </div>

        {GRUPOS.map((grupo) => {
          const lista = plans.filter((p) => p.grupo === grupo.id);
          return (
            <div key={grupo.id} className={`mx-auto mb-14 max-w-6xl transition-all duration-700 delay-200 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
              <div className="mb-6 text-center">
                <h3 className="text-2xl font-black text-primary md:text-3xl">{language === 'es' ? grupo.es : grupo.en}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{language === 'es' ? grupo.sub.es : grupo.sub.en}</p>
              </div>
              <div className={`grid grid-cols-1 gap-8 ${lista.length === 2 ? 'mx-auto max-w-4xl md:grid-cols-2' : lista.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4 xl:gap-5' : 'lg:grid-cols-3'}`}>
          {lista.map((plan) => (
            <div
              key={plan.id}
              className={plan.highlighted ? 'gradient-border-animated shadow-glow-lg lg:-translate-y-4 transition-transform duration-300 lg:hover:-translate-y-5' : 'contents'}
            >
            <div
              {...spotlight}
              className={`card-spotlight relative rounded-3xl p-8 border flex flex-col h-full transition-transform duration-300 ${
                plan.highlighted
                  ? 'bg-gradient-to-b from-primary to-indigo-950 text-white border-transparent'
                  : 'bg-white border-gray-100 app-shadow hover:shadow-premium-lg hover:-translate-y-1'
              }`}
            >
              {plan.highlighted && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-1 bg-orange-400 text-primary text-xs font-bold rounded-full shadow-glow">
                  {language === 'es' ? 'Todo lo anterior y más' : 'Everything above and more'}
                </span>
              )}
              <h3 className={`text-xl font-bold mb-2 ${plan.highlighted ? 'text-white' : 'text-primary'}`}>
                {language === 'es' ? plan.title.es : plan.title.en}
              </h3>
              <p className={`text-2xl font-bold mb-6 ${plan.highlighted ? 'text-orange-200' : 'text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-orange-600'}`}>
                {priceOf(plan)}
              </p>
              <ul className="space-y-3 mb-8 flex-1">
                {(language === 'es' ? plan.features.es : plan.features.en).map((feature, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={18} className={`flex-shrink-0 mt-0.5 ${plan.highlighted ? 'text-orange-300' : 'text-orange-600'}`} />
                    <span className={`text-sm ${plan.highlighted ? 'text-orange-50' : 'text-muted-foreground'}`}>{feature}</span>
                  </li>
                ))}
              </ul>
              {plan.checkoutPlan ? (
                <Button
                  disabled={checkingOut !== null}
                  className={
                    'tap-scale btn-shine ' + (plan.highlighted
                      ? 'rounded-full bg-white text-primary hover:bg-gray-100 border-0 font-bold'
                      : 'rounded-full bg-accent hover:bg-accent/90 text-white border-0')
                  }
                  onClick={() => handlePlanClick(plan)}
                >
                  {checkingOut === plan.checkoutPlan ? <Loader2 size={18} className="animate-spin" /> : language === 'es' ? 'Comprar' : 'Buy'}
                </Button>
              ) : plan.secondaryLink ? (
                <Link
                  href={plan.secondaryLink.href}
                  className="tap-scale btn-shine flex w-full items-center justify-center rounded-full bg-accent py-2.5 text-sm font-bold text-white hover:bg-accent/90"
                >
                  {language === 'es' ? plan.secondaryLink.label.es : plan.secondaryLink.label.en}
                </Link>
              ) : null}
              {checkoutError && checkingOut === null && plan.checkoutPlan && sheetItem?.plan === plan.checkoutPlan && (
                <p className={`text-xs mt-2 ${plan.highlighted ? 'text-orange-200' : 'text-red-500'}`}>{checkoutError}</p>
              )}
            </div>
            </div>
          ))}
              </div>
              {grupo.id === 'canales' && (
                <div className="mt-8 rounded-3xl border border-dashed border-accent/40 bg-orange-50/60 p-5 md:p-6">
                  <p className="text-sm font-black text-primary">
                    {language === 'es' ? '* ¿Sólo quieres abrir un canal?' : '* Only want to open one channel?'}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {language === 'es'
                      ? 'Cada canal tiene un costo de apertura de USD 999, con capacitación y acompañamiento personalizado: 4 sesiones durante un mes.'
                      : 'Each channel costs USD 999 to open, with personalized training and support: 4 sessions over a month.'}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {APERTURAS.map((a) => (
                      <button
                        key={a.plan}
                        type="button"
                        disabled={checkingOut !== null}
                        onClick={() =>
                          openSheet({
                            plan: a.plan,
                            title: language === 'es' ? `Apertura de ${a.nombre}` : `${a.nombre} opening`,
                            features:
                              language === 'es'
                                ? [`Apertura de tu tienda en ${a.nombre}`, 'Capacitación personalizada', 'Acompañamiento: 4 sesiones durante un mes']
                                : [`Opening your ${a.nombre} store`, 'Personalized training', 'Support: 4 sessions over a month'],
                            priceLabel: prices[a.plan] || 'USD 999',
                          })
                        }
                        className="tap-scale-sm rounded-full bg-white px-4 py-2 text-sm font-bold text-primary shadow-sm ring-1 ring-gray-200 hover:ring-accent disabled:opacity-60"
                      >
                        {language === 'es' ? `Abrir ${a.nombre} · USD 999` : `Open ${a.nombre} · USD 999`}
                      </button>
                    ))}
                  </div>
                  {checkoutError && checkingOut === null && sheetItem && APERTURAS.some((a) => a.plan === sheetItem.plan) && (
                    <p className="mt-2 text-xs text-red-500">{checkoutError}</p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-gray-100 bg-white p-6 app-shadow">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">{language === 'es' ? 'Análisis financiero' : 'Financial analysis'}</p>
            <p className="mt-1 font-bold text-primary">{language === 'es' ? 'Gratis, con reportes para desbloquear' : 'Free, with reports to unlock'}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {language === 'es'
                ? 'El desglose de costos mes a mes (con el valor del arancel) y el pronóstico a 2 años se desbloquean dentro del análisis.'
                : 'The month-by-month cost breakdown (with the duty amount) and the 2-year forecast unlock inside the analysis.'}
            </p>
            <button type="button" onClick={() => scrollToAnchor('#roi')} className="mt-3 cursor-pointer text-sm font-bold text-accent hover:underline">
              {language === 'es' ? 'Ir al análisis financiero →' : 'Go to the financial analysis →'}
            </button>
          </div>
          <div className="rounded-3xl border border-gray-100 bg-white p-6 app-shadow">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">{language === 'es' ? 'Planes de tokens' : 'Token packs'}</p>
            <p className="mt-1 font-bold text-primary">10 tokens · USD 19.90 — 50 · USD 85 — 100 · USD 150</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {language === 'es'
                ? 'Para inteligencia de mercado y de aduanas, videos que venden y guiones. No son válidos para el análisis financiero.'
                : 'For market and customs intelligence, best-selling videos and scripts. Not valid for the financial analysis.'}
            </p>
            <Link href="/tokens" className="mt-3 inline-block text-sm font-bold text-accent hover:underline">
              {language === 'es' ? 'Ver planes de tokens →' : 'See token packs →'}
            </Link>
          </div>
        </div>

      </div>

      <CheckoutSheet
        item={sheetItem}
        open={sheetItem !== null}
        busy={checkingOut !== null}
        error={checkoutError}
        onConfirm={() => sheetItem && startCheckout(sheetItem.plan)}
        onClose={() => { if (checkingOut === null) setSheetItem(null); }}
      />
    </section>
  );
}
