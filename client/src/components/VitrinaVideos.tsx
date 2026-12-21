import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Coins, Eye, FileText, Play, ShoppingCart, TrendingUp, X } from 'lucide-react';

// La vitrina del banner: los videos de TikTok Shop que más venden en dos
// áreas de ejemplo (shampoo y fajas), con sus resultados de venta y el
// guion. Los datos los da /api/virales/vitrina (público, sin cobro).

export interface GuionBreve {
  gancho: string;
  pasos: Array<{ segundos: string; texto: string }>;
  cierre: string;
  porQue: string | null;
  conIA: boolean;
}

export interface VideoVitrina {
  id: string;
  titulo: string;
  creador: string | null;
  vistas: number | null;
  ventas: number | null;
  ingresos: number | null;
  factor: number | null;
  portada: string | null;
  url: string | null;
  guion: GuionBreve;
}

export interface LadoVitrina {
  id: 'shampoo' | 'fajas';
  es: string;
  en: string;
  videos: VideoVitrina[];
}

export interface DatosVitrina {
  moneda: string;
  lados: LadoVitrina[];
}

/** null mientras carga; lados vacíos si la fuente no está o falló. */
export function useVitrina(): DatosVitrina | null {
  const [datos, setDatos] = useState<DatosVitrina | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/virales/vitrina')
      .then((r) => (r.ok ? r.json() : { moneda: 'USD', lados: [] }))
      .then((d: DatosVitrina) => vivo && setDatos({ moneda: d.moneda || 'USD', lados: Array.isArray(d.lados) ? d.lados.filter((l) => l.videos?.length) : [] }))
      .catch(() => vivo && setDatos({ moneda: 'USD', lados: [] }));
    return () => {
      vivo = false;
    };
  }, []);
  return datos;
}

export function compacto(n: number | null, es: boolean): string {
  if (n === null || !Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(es ? 'es-CO' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

function Reproductor({ v, activo, onPlay }: { v: VideoVitrina; activo: boolean; onPlay: () => void }) {
  // Sin portada (TikTok ya no la entrega), el video arranca solo y en
  // silencio, como un banner; se monta un momento después de cargar la
  // página para no frenar lo primero que se ve.
  const [listo, setListo] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setListo(true), 1200);
    return () => window.clearTimeout(t);
  }, []);
  const solo = !v.portada && !activo;
  if (activo || solo) {
    if (solo && !listo) return <span className="absolute inset-0 animate-pulse bg-gradient-to-br from-indigo-900 via-primary to-orange-900" />;
    return (
      <iframe
        title={v.titulo || 'TikTok'}
        src={`https://www.tiktok.com/player/v1/${v.id}?autoplay=1${solo ? '&muted=1&loop=1' : ''}&music_info=0&description=0&rel=0&controls=1&progress_bar=1&play_button=1&volume_control=1&fullscreen_button=1`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        className="absolute inset-0 h-full w-full border-0"
      />
    );
  }
  return (
    <button type="button" onClick={onPlay} className="group absolute inset-0 h-full w-full cursor-pointer" aria-label="Reproducir el video">
      {v.portada ? (
        <img src={v.portada} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span className="absolute inset-0 bg-gradient-to-br from-indigo-900 via-primary to-orange-900" />
      )}
      <span className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/70" />
      <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-primary shadow-xl transition-transform group-hover:scale-110">
        <Play size={24} className="ml-0.5" fill="currentColor" />
      </span>
      <span className="absolute inset-x-3 bottom-3 text-left">
        {v.creador && <span className="block text-xs font-bold text-white">@{v.creador}</span>}
        {v.titulo && <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-white/80">{v.titulo}</span>}
      </span>
    </button>
  );
}

/** Una columna del banner: el teléfono con el video, los resultados y el guion. */
export function ColumnaVitrina({ lado, moneda, es, compacta = false }: { lado: LadoVitrina; moneda: string; es: boolean; compacta?: boolean }) {
  const [i, setI] = useState(0);
  const [jugando, setJugando] = useState(false);
  const [guion, setGuion] = useState(false);
  const v = lado.videos[i % lado.videos.length];
  const n = lado.videos.length;
  const mover = (d: number) => {
    setJugando(false);
    setGuion(false);
    setI((x) => (x + d + n) % n);
  };
  const dinero = (x: number | null) => (x === null ? '—' : `${moneda === 'USD' ? '$' : `${moneda} `}${compacto(x, es)}`);
  // Lo que deja cada mil vistas: dice si el video vende, no sólo si se ve.
  const porMil = v.ingresos !== null && v.vistas ? (v.ingresos / v.vistas) * 1000 : null;

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white/85">
          <TrendingUp size={12} className="text-orange-300" />
          {es ? lado.es : lado.en}
        </span>
        <span className="text-[11px] font-semibold text-white/50">
          #{i + 1} {es ? 'en ventas' : 'in sales'}
        </span>
      </div>

      <div className={`relative mx-auto overflow-hidden rounded-[1.6rem] border-[5px] border-white/15 bg-black shadow-2xl ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`} style={{ aspectRatio: '9 / 16' }}>
        <Reproductor key={v.id} v={v} activo={jugando} onPlay={() => setJugando(true)} />
        <AnimatePresence>
          {guion && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-10 overflow-y-auto bg-primary/95 p-3 text-left backdrop-blur-md"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-orange-300">{es ? 'Guion' : 'Script'}</span>
                <button type="button" onClick={() => setGuion(false)} className="cursor-pointer rounded-full p-1 text-white/70 hover:bg-white/10" aria-label={es ? 'Cerrar guion' : 'Close script'}>
                  <X size={14} />
                </button>
              </div>
              <p className="text-[10px] font-bold uppercase text-white/50">{es ? 'Gancho (0-3 s)' : 'Hook (0-3 s)'}</p>
              <p className="mb-2 text-xs font-bold leading-snug text-white">“{v.guion.gancho}”</p>
              <ol className="space-y-1.5">
                {v.guion.pasos.map((p, k) => (
                  <li key={k} className="text-[11px] leading-snug text-white/80">
                    <span className="mr-1 font-bold text-orange-300">{p.segundos}s</span>
                    {p.texto}
                  </li>
                ))}
              </ol>
              <p className="mt-2 rounded-lg bg-white/10 px-2 py-1.5 text-[11px] font-semibold leading-snug text-white">{v.guion.cierre}</p>
              {v.guion.porQue && <p className="mt-2 text-[10px] leading-snug text-white/55">{v.guion.porQue}</p>}
              <a
                href="/tokens"
                className="tap-scale-sm mt-3 flex items-center justify-center gap-1.5 rounded-full bg-orange-500 px-3 py-2 text-[11px] font-black text-white shadow-lg hover:bg-orange-600"
              >
                <Coins size={12} />
                {es ? 'Recarga tokens y crea el tuyo' : 'Top up tokens and make yours'}
              </a>
            </motion.div>
          )}
        </AnimatePresence>
        {n > 1 && !guion && (
          <>
            <button type="button" onClick={() => mover(-1)} className="absolute left-1 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full bg-black/40 p-1 text-white hover:bg-black/60" aria-label={es ? 'Video anterior' : 'Previous video'}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={() => mover(1)} className="absolute right-1 top-1/2 z-10 -translate-y-1/2 cursor-pointer rounded-full bg-black/40 p-1 text-white hover:bg-black/60" aria-label={es ? 'Siguiente video' : 'Next video'}>
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </div>

      <div className={`mx-auto mt-2.5 grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-white/[0.07] p-2 text-center backdrop-blur ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`}>
        <div>
          <p className="text-[13px] font-black text-white tabular-nums">{dinero(v.ingresos)}</p>
          <p className="text-[9px] font-semibold uppercase text-white/50">{es ? 'vendido' : 'revenue'}</p>
        </div>
        <div>
          {v.ventas !== null ? (
            <>
              <p className="flex items-center justify-center gap-0.5 text-[13px] font-black text-white tabular-nums">
                <ShoppingCart size={10} className="text-orange-300" />
                {compacto(v.ventas, es)}
              </p>
              <p className="text-[9px] font-semibold uppercase text-white/50">{es ? 'unidades' : 'units'}</p>
            </>
          ) : (
            <>
              <p className="flex items-center justify-center gap-0.5 text-[13px] font-black text-white tabular-nums">
                <TrendingUp size={10} className="text-orange-300" />
                {porMil !== null ? `$${porMil.toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: porMil < 10 ? 1 : 0 })}` : '—'}
              </p>
              <p className="text-[9px] font-semibold uppercase leading-tight text-white/50">{es ? 'por mil vistas' : 'per 1k views'}</p>
            </>
          )}
        </div>
        <div>
          <p className="flex items-center justify-center gap-0.5 text-[13px] font-black text-white tabular-nums">
            <Eye size={10} className="text-orange-300" />
            {compacto(v.vistas, es)}
          </p>
          <p className="text-[9px] font-semibold uppercase text-white/50">{es ? 'vistas' : 'views'}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setGuion((g) => !g)}
        aria-pressed={guion}
        className={`tap-scale-sm mx-auto mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20 ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`}
      >
        <FileText size={13} />
        {guion ? (es ? 'Ver el video' : 'See the video') : es ? 'Ver el guion' : 'See the script'}
      </button>
      <a
        href="/tokens"
        className={`mx-auto mt-1.5 flex w-full items-center justify-center gap-1 text-[11px] font-bold text-orange-300 underline-offset-2 hover:underline ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`}
      >
        <Coins size={11} />
        {es ? '¿Quieres uno así para tu producto? Recarga tokens' : 'Want one like this for your product? Top up tokens'}
      </a>
    </div>
  );
}

/** El lugar que ocupa una columna mientras carga (evita que la página salte). */
export function ColumnaCargando({ compacta = false }: { compacta?: boolean }) {
  return (
    <div className="w-full">
      <div className="mb-2 h-6 w-24 animate-pulse rounded-full bg-white/10" />
      <div className={`mx-auto animate-pulse rounded-[1.6rem] bg-white/10 ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`} style={{ aspectRatio: '9 / 16' }} />
      <div className={`mx-auto mt-2.5 h-12 animate-pulse rounded-2xl bg-white/10 ${compacta ? 'max-w-[11rem]' : 'max-w-[14.5rem]'}`} />
    </div>
  );
}
