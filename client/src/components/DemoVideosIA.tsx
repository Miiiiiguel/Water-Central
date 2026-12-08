import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, Download, Eye, FileJson, FileText, Pause, Play, Search, ShoppingCart, Sparkles, TrendingUp, Wand2 } from 'lucide-react';

// La demo de "Videos que venden + avatares IA": cómo se buscan y analizan
// los videos que venden, cómo sale el guion y cómo se crea el video con un
// avatar (listo o con tus fotos). Son pantallas de muestra, animadas paso
// a paso; avanza sola y se puede tocar cualquier paso.

interface Paso {
  titulo: { es: string; en: string };
  texto: { es: string; en: string };
  icono: typeof Search;
}

const PASOS: Paso[] = [
  {
    icono: Search,
    titulo: { es: 'Elige tu categoría', en: 'Pick your category' },
    texto: { es: 'Toca un área (belleza, fajas, hogar…) o escribe lo que vendes, y el país donde quieres vender.', en: 'Tap a niche (beauty, shapewear, home…) or type what you sell, and the country you sell in.' },
  },
  {
    icono: TrendingUp,
    titulo: { es: 'Mira los que de verdad venden', en: 'See the ones that really sell' },
    texto: { es: 'Los videos de TikTok Shop de los últimos 30 días, con lo que vendieron, sus unidades y cuántas veces superan a un video normal.', en: 'TikTok Shop videos from the last 30 days, with revenue, units and how many times they beat a normal video.' },
  },
  {
    icono: Eye,
    titulo: { es: 'Analiza por qué funcionó', en: 'See why it worked' },
    texto: { es: 'El gancho de los primeros 3 segundos, el formato y la prueba social: lo que puedes copiar sin copiar el video.', en: 'The 3-second hook, the format and the social proof: what you can reuse without copying the video.' },
  },
  {
    icono: FileText,
    titulo: { es: 'Recibe el guion para tu producto', en: 'Get the script for your product' },
    texto: { es: 'Gancho, escenas, texto en pantalla y cierre, en el tono que elijas. Lo grabas tú o lo hace la IA.', en: 'Hook, scenes, on-screen text and close, in your tone. Film it yourself or let AI do it.' },
  },
  {
    icono: Wand2,
    titulo: { es: 'Créalo con un avatar IA', en: 'Make it with an AI avatar' },
    texto: { es: 'Elige un avatar listo o crea el tuyo con 3 a 20 fotos tuyas. Subes la foto de tu producto y la IA graba el video vertical con voz.', en: 'Pick a ready avatar or build yours from 3–20 photos. Add your product photo and AI films the vertical video with voice.' },
  },
  {
    icono: Download,
    titulo: { es: 'Descárgalo y publícalo', en: 'Download and post it' },
    texto: { es: 'Descarga el video, el guion y toda la información en JSON. Listo para TikTok, Reels o tus anuncios.', en: 'Download the video, the script and all the data as JSON. Ready for TikTok, Reels or your ads.' },
  },
];

const MS_POR_PASO = 4500;

function Pantalla({ paso, es }: { paso: number; es: boolean }) {
  switch (paso) {
    case 0:
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-primary">
            <Search size={15} className="text-accent" />
            <span className="font-semibold">shampoo</span>
            <motion.span className="h-4 w-0.5 bg-accent" animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 1 }} />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['💄 Belleza', '🧴 Shampoo', '👗 Fajas', '🏠 Hogar', '🐶 Mascotas', '💪 Fitness'].map((a, i) => (
              <motion.span
                key={a}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${i === 1 ? 'border-accent bg-orange-50 text-accent' : 'border-gray-200 bg-white text-primary'}`}
              >
                {a}
              </motion.span>
            ))}
          </div>
          <div className="flex gap-1">
            {['🇺🇸 US', '🇲🇽 MX', '🇬🇧 GB', '🇪🇸 ES'].map((m, i) => (
              <span key={m} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${i === 0 ? 'bg-primary text-white' : 'bg-secondary text-primary'}`}>
                {m}
              </span>
            ))}
          </div>
        </div>
      );
    case 1:
      return (
        <div className="grid grid-cols-3 gap-2">
          {[
            ['US$ 1,2 M', '38 mil', '14x'],
            ['US$ 640 mil', '21 mil', '9x'],
            ['US$ 410 mil', '12 mil', '6x'],
          ].map(([v, u, f], i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }} className="overflow-hidden rounded-xl border border-gray-100 bg-white">
              <div className="relative bg-gradient-to-br from-indigo-900 via-primary to-orange-800" style={{ aspectRatio: '9 / 13' }}>
                <span className="absolute left-1 top-1 rounded-full bg-accent px-1.5 py-0.5 text-[8px] font-black text-white">#{i + 1}</span>
                <span className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-black text-primary">{f}</span>
                <Play size={14} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white" fill="currentColor" />
              </div>
              <div className="p-1.5 text-center">
                <p className="text-[10px] font-black text-primary">{v}</p>
                <p className="flex items-center justify-center gap-0.5 text-[8.5px] font-semibold text-muted-foreground">
                  <ShoppingCart size={8} /> {u}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      );
    case 2:
      return (
        <div className="space-y-2">
          {[
            [es ? 'Gancho en 2 s' : '2-second hook', es ? '"¿Tu cabello sigue igual después de lavarlo?"' : '"Is your hair still the same after washing?"'],
            [es ? 'Formato' : 'Format', es ? 'Antes y después, en la ducha, con luz natural' : 'Before & after, in the shower, natural light'],
            [es ? 'Prueba social' : 'Social proof', es ? '"38 mil personas ya lo compraron"' : '"38k people already bought it"'],
          ].map(([k, v], i) => (
            <motion.div key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }} className="flex items-start gap-2 rounded-xl border border-gray-100 bg-white p-2.5">
              <Check size={14} className="mt-0.5 flex-none text-green-600" />
              <span>
                <span className="block text-[10px] font-bold uppercase tracking-wide text-accent">{k}</span>
                <span className="block text-xs font-semibold text-primary">{v}</span>
              </span>
            </motion.div>
          ))}
        </div>
      );
    case 3:
      return (
        <div className="rounded-xl border border-gray-100 bg-white p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-accent">{es ? 'Guion · tono natural · 25 s' : 'Script · natural tone · 25 s'}</p>
          <p className="mt-1 text-sm font-black text-primary">{es ? '“Dejé de usar mi shampoo de siempre y pasó esto.”' : '“I quit my usual shampoo and this happened.”'}</p>
          <ol className="mt-2 space-y-1">
            {(es
              ? ['0-3 s · Gancho frente al espejo', '3-10 s · El problema: cabello sin brillo', '10-20 s · Aplica tu producto en la ducha', '20-25 s · Resultado + "toca el carrito naranja"']
              : ['0-3 s · Hook at the mirror', '3-10 s · The problem: dull hair', '10-20 s · Use your product in the shower', '20-25 s · Result + "tap the orange cart"']
            ).map((l, i) => (
              <motion.li key={l} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 }} className="text-[11px] text-muted-foreground">
                {l}
              </motion.li>
            ))}
          </ol>
        </div>
      );
    case 4:
      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-4 gap-1.5">
            {[
              ['👩🏽', 'Sofía'],
              ['👨🏽', 'Mateo'],
              ['👱🏻‍♀️', 'Camila'],
            ].map(([e, n], i) => (
              <div key={n} className={`flex flex-col items-center rounded-xl border p-1.5 ${i === 0 ? 'border-accent bg-orange-50' : 'border-gray-100 bg-white'}`}>
                <span className="text-2xl">{e}</span>
                <span className="text-[9px] font-bold text-primary">{n}</span>
              </div>
            ))}
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-accent/60 bg-white p-1.5 text-center">
              <Camera size={16} className="text-accent" />
              <span className="text-[8.5px] font-bold leading-tight text-accent">{es ? 'Con tus fotos' : 'From your photos'}</span>
            </div>
          </div>
          <div className="rounded-xl border border-gray-100 bg-white p-2.5">
            <p className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <Sparkles size={13} className="text-accent" /> {es ? 'Generando tu video 9:16 con voz…' : 'Generating your 9:16 video with voice…'}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-accent" initial={{ width: '5%' }} animate={{ width: '92%' }} transition={{ duration: 3.6, ease: 'easeInOut' }} />
            </div>
          </div>
        </div>
      );
    default:
      return (
        <div className="flex items-center gap-3">
          <div className="relative w-24 flex-none overflow-hidden rounded-xl bg-gradient-to-br from-orange-400 via-accent to-primary" style={{ aspectRatio: '9 / 16' }}>
            <span className="absolute inset-x-0 bottom-2 text-center text-2xl">👩🏽</span>
            <Play size={18} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white" fill="currentColor" />
          </div>
          <div className="flex-1 space-y-1.5">
            {[
              [Download, es ? 'Descargar video (MP4)' : 'Download video (MP4)'],
              [FileText, es ? 'Descargar guion' : 'Download script'],
              [FileJson, es ? 'Descargar JSON' : 'Download JSON'],
            ].map(([I, t], i) => {
              const Icono = I as typeof Download;
              return (
                <motion.span
                  key={t as string}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.12 }}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold ${i === 0 ? 'bg-accent text-white' : 'border border-gray-200 bg-white text-primary'}`}
                >
                  <Icono size={12} /> {t as string}
                </motion.span>
              );
            })}
          </div>
        </div>
      );
  }
}

export default function DemoVideosIA({ es, oscuro = false }: { es: boolean; oscuro?: boolean }) {
  const [paso, setPaso] = useState(0);
  const [pausa, setPausa] = useState(false);

  useEffect(() => {
    if (pausa) return;
    const t = window.setTimeout(() => setPaso((p) => (p + 1) % PASOS.length), MS_POR_PASO);
    return () => window.clearTimeout(t);
  }, [paso, pausa]);

  const actual = PASOS[paso];
  const Icono = actual.icono;

  return (
    <div className={`grid gap-4 md:grid-cols-[0.9fr_1.1fr] ${oscuro ? 'text-white' : ''}`}>
      <ol className="space-y-1.5">
        {PASOS.map((p, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => {
                setPaso(i);
                setPausa(true);
              }}
              aria-current={i === paso}
              className={`tap-scale-sm relative w-full cursor-pointer overflow-hidden rounded-xl px-3 py-2 text-left text-sm font-bold transition-colors ${
                i === paso ? (oscuro ? 'bg-white/15 text-white' : 'bg-orange-50 text-accent') : oscuro ? 'text-white/60 hover:bg-white/5' : 'text-muted-foreground hover:bg-secondary'
              }`}
            >
              <span className="mr-2 tabular-nums">{i + 1}.</span>
              {es ? p.titulo.es : p.titulo.en}
              {i === paso && !pausa && (
                <motion.span key={`b${paso}`} className="absolute bottom-0 left-0 h-0.5 bg-accent" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: MS_POR_PASO / 1000, ease: 'linear' }} />
              )}
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setPausa((x) => !x)}
            className={`mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${oscuro ? 'text-white/70 hover:bg-white/10' : 'text-muted-foreground hover:bg-secondary'}`}
          >
            {pausa ? <Play size={12} /> : <Pause size={12} />}
            {pausa ? (es ? 'Reanudar la demo' : 'Resume demo') : es ? 'Pausar' : 'Pause'}
          </button>
        </li>
      </ol>

      <div className={`rounded-3xl border p-4 ${oscuro ? 'border-white/10 bg-white/[0.06]' : 'border-gray-100 bg-gradient-to-b from-gray-50 to-white'}`}>
        <div className="mb-3 flex items-start gap-2.5">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <Icono size={17} />
          </span>
          <div>
            <p className={`font-black ${oscuro ? 'text-white' : 'text-primary'}`}>
              {paso + 1}. {es ? actual.titulo.es : actual.titulo.en}
            </p>
            <p className={`text-xs leading-snug ${oscuro ? 'text-white/70' : 'text-muted-foreground'}`}>{es ? actual.texto.es : actual.texto.en}</p>
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={paso} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="min-h-[13rem] text-primary">
            <Pantalla paso={paso} es={es} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
