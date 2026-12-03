import { useEffect, useMemo, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowLeft, Check, Clapperboard, Copy, Download, ExternalLink, Eye, Flame, Loader2, MessageCircle, RefreshCw, Search, ShoppingCart, Sparkles, X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { openExternal } from '@/lib/native';
import { fetchQuota, type ResearchQuota } from '@/lib/research';

// Videos virales por área + guion para el producto del cliente.
// El servidor (server/virales) busca los videos de TikTok Shop que más se
// salieron de lo normal en esa área y, por cada uno, escribe un guion
// nuevo para lo que vende el cliente. Cada búsqueda y cada guion cuentan
// como una consulta de Marco Polo.

interface Video {
  id: string;
  titulo: string;
  creador: string | null;
  vistas: number | null;
  ventas: number | null;
  ingresos: number | null;
  gpm: number | null;
  factor: number | null;
  url: string | null;
  portada: string | null;
  producto: string | null;
  duracion: number | null;
}

interface Escena {
  segundos: string;
  visual: string;
  voz: string;
  texto_pantalla: string;
}

interface Guion {
  por_que_funciono: string;
  formato: string;
  gancho: string;
  ganchos_alternativos: string[];
  escenas: Escena[];
  llamado_a_la_accion: string;
  duracion_segundos: number;
  hashtags: string[];
  consejos_de_grabacion: string[];
}

type Orden = 'virales' | 'ventas' | 'vistas';
type Tono = 'natural' | 'divertido' | 'profesional' | 'emocional';

const AREAS: Array<{ emoji: string; es: string; en: string; buscar: string }> = [
  { emoji: '💄', es: 'Belleza', en: 'Beauty', buscar: 'beauty' },
  { emoji: '💇‍♀️', es: 'Cabello', en: 'Hair care', buscar: 'hair care' },
  { emoji: '💋', es: 'Maquillaje', en: 'Makeup', buscar: 'makeup' },
  { emoji: '👗', es: 'Moda', en: 'Fashion', buscar: 'fashion' },
  { emoji: '🏠', es: 'Hogar', en: 'Home', buscar: 'home' },
  { emoji: '🍳', es: 'Cocina', en: 'Kitchen', buscar: 'kitchen' },
  { emoji: '🐶', es: 'Mascotas', en: 'Pets', buscar: 'pet' },
  { emoji: '💪', es: 'Fitness', en: 'Fitness', buscar: 'fitness' },
  { emoji: '🌿', es: 'Bienestar', en: 'Wellness', buscar: 'supplement' },
  { emoji: '🍼', es: 'Bebés', en: 'Baby', buscar: 'baby' },
  { emoji: '📱', es: 'Tecnología', en: 'Tech', buscar: 'phone accessories' },
  { emoji: '☕', es: 'Café y snacks', en: 'Coffee & snacks', buscar: 'coffee' },
];

const MERCADOS = [
  { iso: 'US', bandera: '🇺🇸', es: 'EE. UU.', en: 'US' },
  { iso: 'MX', bandera: '🇲🇽', es: 'México', en: 'Mexico' },
  { iso: 'ES', bandera: '🇪🇸', es: 'España', en: 'Spain' },
  { iso: 'BR', bandera: '🇧🇷', es: 'Brasil', en: 'Brazil' },
  { iso: 'GB', bandera: '🇬🇧', es: 'Reino Unido', en: 'UK' },
];

const TONOS: Array<{ id: Tono; es: string; en: string }> = [
  { id: 'natural', es: 'Natural', en: 'Natural' },
  { id: 'divertido', es: 'Divertido', en: 'Funny' },
  { id: 'profesional', es: 'Experto', en: 'Expert' },
  { id: 'emocional', es: 'Historia', en: 'Story' },
];

const compacto = (n: number | null) =>
  n === null ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(Math.round(n));

// Lo que el navegador recuerda entre visitas (área, mercado, producto). Si no se puede, no pasa nada.
const leer = (k: string, porDefecto = '') => {
  try {
    return localStorage.getItem(`virales.${k}`) ?? porDefecto;
  } catch {
    return porDefecto;
  }
};
const guardar = (k: string, v: string) => {
  try {
    localStorage.setItem(`virales.${k}`, v);
  } catch {
    /* sin almacenamiento */
  }
};

type Respuesta<T> = { ok: true; data: T } | { ok: false; status: number; message: string };

async function llamar<T>(url: string, token: string | null, cuerpo: unknown): Promise<Respuesta<T>> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(cuerpo),
    });
    const data = (await res.json().catch(() => ({}))) as T & { message?: string };
    if (!res.ok) return { ok: false, status: res.status, message: data.message ?? 'Algo salió mal. Inténtalo de nuevo.' };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: 'No hubo conexión. Revisa tu internet e inténtalo de nuevo.' };
  }
}

function textoGuion(g: Guion, es: boolean): string {
  return [
    `${es ? 'GANCHO (0-3 s)' : 'HOOK (0-3 s)'}: ${g.gancho}`,
    `${es ? 'Formato' : 'Format'}: ${g.formato} · ${g.duracion_segundos} s`,
    '',
    ...g.escenas.map((e) => `[${e.segundos} s] ${e.visual}\n  ${es ? 'Voz' : 'Voice'}: ${e.voz}${e.texto_pantalla ? `\n  ${es ? 'Texto' : 'Text'}: ${e.texto_pantalla}` : ''}`),
    '',
    `${es ? 'Llamado a la acción' : 'Call to action'}: ${g.llamado_a_la_accion}`,
    `${es ? 'Otros ganchos' : 'Other hooks'}: ${g.ganchos_alternativos.join(' / ')}`,
    `Hashtags: ${g.hashtags.join(' ')}`,
  ].join('\n');
}

function Aviso({ error, es }: { error: { status: number; message: string }; es: boolean }) {
  return (
    <div role="alert" className="mt-4 rounded-2xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700">
      {error.message}
      {error.status === 402 && (
        <Link href="/tokens" className="ml-1 font-bold underline">
          {es ? 'Ver paquetes de tokens' : 'See token packs'}
        </Link>
      )}
    </div>
  );
}

/**
 * El video, reproducible ahí mismo con el reproductor oficial de TikTok.
 * Los iframes cargan cuando se acercan a la pantalla (loading="lazy"),
 * así 24 videos no pesan al abrir la página. Sin id numérico, la portada.
 */
function Reproductor({ video, className = '' }: { video: Video; className?: string }) {
  if (video.id && /^\d+$/.test(video.id)) {
    return (
      <div className={`relative w-full overflow-hidden bg-black ${className}`} style={{ aspectRatio: '9 / 16' }}>
        <iframe
          title={video.titulo || 'TikTok'}
          src={`https://www.tiktok.com/player/v1/${video.id}?music_info=1&description=1&rel=0&controls=1&progress_bar=1&play_button=1&volume_control=1&fullscreen_button=1&timestamp=1`}
          loading="lazy"
          allow="encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    );
  }
  return video.portada ? (
    <img src={video.portada} alt="" loading="lazy" referrerPolicy="no-referrer" className={`aspect-[9/16] w-full bg-gray-100 object-cover ${className}`} />
  ) : (
    <span className={`flex aspect-[9/16] w-full items-center justify-center bg-secondary text-primary ${className}`}>
      <Clapperboard size={28} />
    </span>
  );
}

function Esqueleto() {
  return (
    <div className="overflow-hidden rounded-3xl border border-gray-100 bg-white app-shadow">
      <div className="aspect-[9/16] w-full animate-pulse bg-gray-100" />
      <div className="space-y-2 p-3.5">
        <div className="h-3 w-24 animate-pulse rounded-full bg-gray-100" />
        <div className="h-3.5 w-full animate-pulse rounded-full bg-gray-100" />
        <div className="h-3 w-2/3 animate-pulse rounded-full bg-gray-100" />
      </div>
    </div>
  );
}

function VistaGuion({ g, es, onOtro }: { g: Guion; es: boolean; onOtro: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const texto = textoGuion(g, es);
  const descargar = () => {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = es ? 'guion.txt' : 'script.txt';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-4 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider text-orange-100">{es ? 'Gancho · primeros 3 segundos' : 'Hook · first 3 seconds'}</p>
        <p className="mt-1 text-lg font-black leading-snug">{g.gancho}</p>
        <p className="mt-1.5 text-xs font-semibold text-orange-100">
          {g.formato} · {g.duracion_segundos} s
        </p>
      </div>

      <ol className="relative space-y-2 border-l-2 border-orange-100 pl-4">
        {g.escenas.map((e, i) => (
          <li key={i} className="relative rounded-2xl border border-gray-100 bg-white p-3.5">
            <span className="absolute -left-[25px] top-4 h-3 w-3 rounded-full border-2 border-white bg-accent" />
            <p className="text-[11px] font-black uppercase tracking-wider text-accent">{e.segundos} s</p>
            <p className="mt-1 text-sm text-primary">
              <span className="font-bold">🎬 </span>
              {e.visual}
            </p>
            <p className="mt-1 text-sm text-primary">
              <span className="font-bold">🎙️ </span>“{e.voz}”
            </p>
            {e.texto_pantalla && (
              <p className="mt-1.5 inline-block rounded-lg bg-primary px-2 py-1 text-xs font-bold text-white">{e.texto_pantalla}</p>
            )}
          </li>
        ))}
      </ol>

      <p className="rounded-2xl bg-secondary/60 p-3.5 text-sm text-primary">
        <b>👉 {es ? 'Cierre:' : 'Close:'}</b> {g.llamado_a_la_accion}
      </p>

      {g.ganchos_alternativos.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-3.5 text-sm">
          <p className="font-bold text-primary">{es ? 'Otros ganchos para probar' : 'Other hooks to test'}</p>
          <ul className="mt-1.5 space-y-1 text-primary">
            {g.ganchos_alternativos.map((h, i) => (
              <li key={i} className="rounded-xl bg-orange-50/60 px-3 py-2">
                {h}
              </li>
            ))}
          </ul>
        </div>
      )}

      <details className="rounded-2xl border border-gray-100 bg-white p-3.5 text-sm" open>
        <summary className="cursor-pointer font-bold text-primary">{es ? 'Por qué funcionó el original y cómo grabarlo' : 'Why it worked and how to film it'}</summary>
        <p className="mt-2 text-muted-foreground">{g.por_que_funciono}</p>
        {g.consejos_de_grabacion.length > 0 && (
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {g.consejos_de_grabacion.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        )}
        {g.hashtags.length > 0 && <p className="mt-3 text-xs font-semibold text-accent">{g.hashtags.join(' ')}</p>}
      </details>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" onClick={() => void navigator.clipboard.writeText(texto).then(() => setCopiado(true))} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 text-sm font-bold text-white">
          {copiado ? <Check size={15} /> : <Copy size={15} />}
          {copiado ? (es ? 'Copiado' : 'Copied') : es ? 'Copiar' : 'Copy'}
        </button>
        <button type="button" onClick={() => openExternal(`https://wa.me/?text=${encodeURIComponent(texto)}`)} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 py-2.5 text-sm font-bold text-white">
          <MessageCircle size={15} /> WhatsApp
        </button>
        <button type="button" onClick={descargar} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-primary">
          <Download size={15} /> {es ? 'Descargar' : 'Download'}
        </button>
        <button type="button" onClick={onOtro} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-primary">
          <RefreshCw size={15} /> {es ? 'Otro guion' : 'Another'}
        </button>
      </div>
    </div>
  );
}

function PanelGuion({
  video, area, es, token, onCerrar, onQuota,
}: {
  video: Video; area: string; es: boolean; token: string | null; onCerrar: () => void; onQuota: (q: ResearchQuota) => void;
}) {
  const [producto, setProducto] = useState(() => leer('producto'));
  const [tono, setTono] = useState<Tono>(() => (leer('tono', 'natural') as Tono) || 'natural');
  const [ocupado, setOcupado] = useState(false);
  const [guion, setGuion] = useState<Guion | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [verVideo, setVerVideo] = useState(false);

  // Escape cierra; el fondo no se desplaza mientras el panel está abierto.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [onCerrar]);

  const pedir = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (producto.trim().length < 3) return;
    guardar('producto', producto.trim());
    guardar('tono', tono);
    setOcupado(true);
    setError(null);
    const r = await llamar<{ guion: Guion; quota?: ResearchQuota }>('/api/virales/guion', token, { area, producto: producto.trim(), idioma: es ? 'es' : 'en', tono, video });
    setOcupado(false);
    if (r.ok) {
      setGuion(r.data.guion);
      if (r.data.quota) onQuota(r.data.quota);
    } else setError(r);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" onClick={onCerrar}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-gray-50 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-3xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{es ? 'Tu guion, inspirado en' : 'Your script, inspired by'}</p>
            <p className="line-clamp-2 font-bold text-primary">{video.titulo || (es ? 'Video sin título' : 'Untitled video')}</p>
            {video.creador && <p className="text-xs text-muted-foreground">@{video.creador}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm flex-shrink-0 rounded-full bg-white p-2 text-primary shadow-sm">
            <X size={18} />
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          {/* Con el guion ya escrito, en el celular el video se esconde para que el guion quede arriba. */}
          {guion && (
            <button type="button" onClick={() => setVerVideo((x) => !x)} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-primary sm:hidden">
              <Clapperboard size={14} /> {verVideo ? (es ? 'Ocultar el video' : 'Hide the video') : es ? 'Ver el video original' : 'Watch the original'}
            </button>
          )}
          <div className={guion && !verVideo ? 'hidden sm:block' : ''}>
            <Reproductor video={video} className="mx-auto max-w-[220px] rounded-2xl" />
            {video.url && (
              <button type="button" onClick={() => openExternal(video.url!)} className="mx-auto mt-2 flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-accent">
                <ExternalLink size={12} /> {es ? '¿No carga? Ábrelo en TikTok' : 'Not loading? Open in TikTok'}
              </button>
            )}
          </div>
          <div className="min-w-0">
            {!guion ? (
              <form onSubmit={(e) => void pedir(e)} className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-sm font-bold text-primary">{es ? '¿Qué producto vendes?' : 'What product do you sell?'}</span>
                  <textarea
                    value={producto}
                    onChange={(e) => setProducto(e.target.value)}
                    rows={4}
                    maxLength={400}
                    placeholder={es ? 'Ej.: Café de origen colombiano, tostado medio, bolsa de 340 g, notas a chocolate. Lo vendo en Amazon.' : 'E.g. Colombian single-origin coffee, medium roast, 12 oz bag, chocolate notes. Sold on Amazon.'}
                    className="w-full rounded-2xl border-[1.5px] border-gray-200 bg-white p-3 text-sm text-primary outline-none focus:border-accent"
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {es ? 'Qué es, para quién, qué lo hace distinto y dónde se vende: entre más detalle, mejor guion.' : 'What it is, who it is for, what makes it different and where it sells.'}
                  </span>
                </label>
                <div>
                  <span className="mb-1 block text-sm font-bold text-primary">{es ? 'Tono' : 'Tone'}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {TONOS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={tono === t.id}
                        onClick={() => setTono(t.id)}
                        className={`tap-scale-sm rounded-full px-3 py-1.5 text-xs font-bold ${tono === t.id ? 'bg-primary text-white' : 'border border-gray-200 bg-white text-primary'}`}
                      >
                        {es ? t.es : t.en}
                      </button>
                    ))}
                  </div>
                </div>
                {error && <Aviso error={error} es={es} />}
                <button
                  type="submit"
                  disabled={ocupado || producto.trim().length < 3}
                  className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50"
                >
                  {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {ocupado ? (es ? 'Escribiendo tu guion… (unos segundos)' : 'Writing your script…') : es ? 'Hacer mi guion · 1 consulta' : 'Write my script · 1 lookup'}
                </button>
              </form>
            ) : (
              <VistaGuion g={guion} es={es} onOtro={() => setGuion(null)} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tarjeta({ v, puesto, es, onGuion }: { v: Video; puesto: number; es: boolean; onGuion: () => void }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-gray-100 bg-white app-shadow">
      <div className="relative">
        <Reproductor video={v} />
        <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-black text-white backdrop-blur">#{puesto}</span>
          {v.factor !== null && v.factor >= 1.5 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-black text-white shadow">
              <Flame size={12} /> {v.factor.toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: 1 })}× {es ? 'lo normal' : 'typical'}
            </span>
          )}
        </div>
      </div>
      <div className="p-3.5">
        <p className="line-clamp-2 text-sm font-bold text-primary">{v.titulo || (es ? 'Video sin título' : 'Untitled video')}</p>
        {v.creador && <p className="mt-0.5 text-xs text-muted-foreground">@{v.creador}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-bold text-primary">
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary/70 px-2 py-1">
            <Eye size={12} /> {compacto(v.vistas)}
          </span>
          {v.ventas !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/70 px-2 py-1">
              <ShoppingCart size={12} /> {compacto(v.ventas)}
            </span>
          )}
          {v.ingresos !== null && <span className="rounded-full bg-green-50 px-2 py-1 text-green-700">US$ {compacto(v.ingresos)}</span>}
        </div>
        <div className="mt-3 flex gap-1.5">
          <button type="button" onClick={onGuion} className="tap-scale-sm inline-flex flex-1 items-center justify-center gap-1 rounded-full bg-accent px-3 py-2.5 text-xs font-bold text-white">
            <Sparkles size={14} /> {es ? 'Hacer mi guion' : 'Write my script'}
          </button>
          {v.url && (
            <button
              type="button"
              onClick={() => openExternal(v.url!)}
              aria-label={es ? 'Abrir en TikTok' : 'Open in TikTok'}
              className="tap-scale-sm inline-flex items-center justify-center rounded-full border border-gray-200 bg-white px-3 py-2.5 text-primary"
            >
              <ExternalLink size={15} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function Virales() {
  const { user, loading, getAccessToken } = useAuth();
  const { language } = useLanguage();
  const es = language === 'es';
  const [area, setArea] = useState(() => leer('area'));
  const [mercado, setMercado] = useState(() => leer('mercado', 'US') || 'US');
  const [ocupado, setOcupado] = useState(false);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [buscada, setBuscada] = useState('');
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [elegido, setElegido] = useState<Video | null>(null);
  const [orden, setOrden] = useState<Orden>('virales');
  const [quota, setQuota] = useState<ResearchQuota | null>(null);

  useEffect(() => {
    if (user) void fetchQuota(getAccessToken()).then((q) => q && setQuota(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const ordenados = useMemo(() => {
    if (!videos) return null;
    const clave = orden === 'ventas' ? (v: Video) => v.ingresos ?? v.ventas ?? 0 : orden === 'vistas' ? (v: Video) => v.vistas ?? 0 : (v: Video) => v.factor ?? 0;
    return [...videos].sort((a, b) => clave(b) - clave(a));
  }, [videos, orden]);

  const buscar = async (termino: string, enMercado = mercado) => {
    const t = termino.trim();
    if (t.length < 2) return;
    guardar('area', t);
    guardar('mercado', enMercado);
    setOcupado(true);
    setError(null);
    setVideos(null);
    const r = await llamar<{ videos: Video[]; quota?: ResearchQuota }>('/api/virales/buscar', getAccessToken(), { area: t, pais: enMercado, idioma: es ? 'es' : 'en' });
    setOcupado(false);
    if (r.ok) {
      setVideos(r.data.videos ?? []);
      setBuscada(t);
      setOrden('virales');
      if (r.data.quota) setQuota(r.data.quota);
    } else setError(r);
  };

  const suma = quota && !quota.unlimited ? (quota.freeRemaining ?? 0) + (quota.planTokens ?? 0) + (quota.credits ?? 0) : NaN;
  const restantes = Number.isFinite(suma) ? suma : null;
  const mercadoActual = MERCADOS.find((m) => m.iso === mercado) ?? MERCADOS[0];

  let cuerpo: React.ReactNode;
  if (loading) cuerpo = <Loader2 className="mx-auto mt-24 animate-spin text-accent" size={28} />;
  else if (!user)
    cuerpo = (
      <p className="mt-16 text-center text-muted-foreground">
        {es ? 'Entra con tu cuenta para ver los videos virales de tu área.' : 'Sign in to see the viral videos in your niche.'}{' '}
        <Link href="/login" className="font-semibold text-accent hover:underline">
          {es ? 'Ingresar' : 'Sign in'}
        </Link>
      </p>
    );
  else
    cuerpo = (
      <>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void buscar(area);
          }}
          className="rounded-3xl border border-gray-100 bg-white p-4 app-shadow sm:p-5"
        >
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                id="area"
                aria-label={es ? 'Tu área o lo que vendes' : 'Your niche or what you sell'}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={es ? 'Tu área o producto: coffee, shampoo…' : 'Your niche: coffee, shampoo…'}
                className="w-full rounded-full border-[1.5px] border-gray-200 bg-secondary/40 py-3 pl-10 pr-4 text-sm font-semibold text-primary outline-none focus:border-accent focus:bg-white"
              />
            </div>
            <button type="submit" disabled={ocupado || area.trim().length < 2} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
              {ocupado ? <Loader2 size={16} className="animate-spin" /> : es ? 'Buscar' : 'Search'}
            </button>
          </div>

          <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
            {AREAS.map((a) => (
              <button
                key={a.buscar}
                type="button"
                disabled={ocupado}
                onClick={() => {
                  setArea(a.buscar);
                  void buscar(a.buscar);
                }}
                className={`tap-scale-sm flex-shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${buscada === a.buscar ? 'border-accent bg-orange-50 text-accent' : 'border-gray-200 bg-white text-primary hover:border-accent/50'}`}
              >
                {a.emoji} {es ? a.es : a.en}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {MERCADOS.map((m) => (
                <button
                  key={m.iso}
                  type="button"
                  aria-pressed={mercado === m.iso}
                  title={es ? m.es : m.en}
                  onClick={() => {
                    setMercado(m.iso);
                    guardar('mercado', m.iso);
                    if (buscada) void buscar(buscada, m.iso);
                  }}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold ${mercado === m.iso ? 'bg-primary text-white' : 'bg-secondary/60 text-primary'}`}
                >
                  {m.bandera} {m.iso}
                </button>
              ))}
            </div>
            {restantes !== null && (
              <span className="text-xs font-semibold text-muted-foreground">
                {es ? `Te quedan ${restantes} consulta${restantes === 1 ? '' : 's'}` : `${restantes} lookup${restantes === 1 ? '' : 's'} left`}
              </span>
            )}
          </div>
        </form>

        {error && <Aviso error={error} es={es} />}

        {!ocupado && !videos && !error && (
          <ol className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { n: 1, t: es ? 'Elige tu área' : 'Pick your niche', d: es ? 'O escribe lo que vendes. En EE. UU., mejor en inglés.' : 'Or type what you sell.' },
              { n: 2, t: es ? 'Mira lo que vende' : 'Watch what sells', d: es ? 'Los videos de TikTok Shop que más superan lo normal en los últimos 30 días.' : 'The TikTok Shop videos that beat the norm most in the last 30 days.' },
              { n: 3, t: es ? 'Pide tu guion' : 'Get your script', d: es ? 'Uno nuevo para tu producto: gancho, escenas y cierre, listo para grabar.' : 'A new one for your product, ready to film.' },
            ].map((p) => (
              <li key={p.n} className="flex gap-3 rounded-2xl border border-gray-100 bg-white p-4">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-orange-50 text-sm font-black text-accent">{p.n}</span>
                <span>
                  <span className="block font-bold text-primary">{p.t}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{p.d}</span>
                </span>
              </li>
            ))}
          </ol>
        )}

        {ocupado && (
          <>
            <p className="mb-3 mt-6 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Loader2 size={15} className="animate-spin text-accent" /> {es ? 'Buscando los videos que más están vendiendo…' : 'Finding the videos that sell the most…'}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Esqueleto key={i} />
              ))}
            </div>
          </>
        )}

        {ordenados && ordenados.length === 0 && (
          <div className="mt-8 rounded-3xl border border-dashed border-gray-200 bg-white p-6 text-center">
            <p className="font-bold text-primary">{es ? `No encontramos videos para "${buscada}"` : `No videos for "${buscada}"`}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {es ? 'Prueba con una palabra más general o en inglés (p. ej. "coffee" en vez de "café de origen"). No se te descontó la consulta.' : 'Try a broader word. You were not charged.'}
            </p>
          </div>
        )}

        {ordenados && ordenados.length > 0 && (
          <>
            <div className="mb-3 mt-6 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-black text-primary">{es ? `Lo que está vendiendo en "${buscada}"` : `What's selling in "${buscada}"`}</h2>
                <p className="text-xs text-muted-foreground">
                  {ordenados.length} {es ? 'videos' : 'videos'} · TikTok Shop {mercadoActual.bandera} {es ? mercadoActual.es : mercadoActual.en} · {es ? 'últimos 30 días' : 'last 30 days'}
                </p>
              </div>
              <div className="flex rounded-full bg-secondary/60 p-1 text-xs font-bold">
                {(
                  [
                    ['virales', es ? 'Más virales' : 'Most viral'],
                    ['ventas', es ? 'Más ventas' : 'Top sales'],
                    ['vistas', es ? 'Más vistas' : 'Most views'],
                  ] as Array<[Orden, string]>
                ).map(([id, nombre]) => (
                  <button key={id} type="button" aria-pressed={orden === id} onClick={() => setOrden(id)} className={`rounded-full px-3 py-1.5 ${orden === id ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'}`}>
                    {nombre}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ordenados.map((v, i) => (
                <Tarjeta key={`${v.id}-${i}`} v={v} puesto={i + 1} es={es} onGuion={() => setElegido(v)} />
              ))}
            </div>
          </>
        )}
        {elegido && (
          <PanelGuion video={elegido} area={buscada} es={es} token={getAccessToken()} onCerrar={() => setElegido(null)} onQuota={setQuota} />
        )}
      </>
    );

  return (
    <div className="min-h-screen bg-gray-50/60 pb-28 md:pb-8">
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-3 md:h-20">
          <Link href="/dashboard" className="tap-scale-sm flex items-center gap-2 py-2 font-logo text-xl tracking-tight md:text-2xl">
            <ArrowLeft size={18} className="text-muted-foreground" />
            <span>
              <span className="text-accent">easy</span>
              <span className="text-primary">comex</span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-secondary/60 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
            <Flame size={13} className="text-accent" /> {es ? 'Virales' : 'Viral'}
          </span>
        </div>
      </header>
      <div className="container max-w-5xl py-6 md:py-10">
        <h1 className="text-2xl font-black text-primary sm:text-3xl">{es ? 'Videos virales de tu área' : 'Viral videos in your niche'}</h1>
        <p className="mb-5 mt-1.5 text-sm text-muted-foreground sm:text-base">
          {es ? 'Mira lo que está vendiendo en TikTok y pide un guion para grabar el tuyo.' : 'See what sells on TikTok and get a script to film your own.'}
        </p>
        {cuerpo}
      </div>
    </div>
  );
}
