import { useState } from 'react';
import { Link } from 'wouter';
import { ArrowLeft, Clapperboard, Copy, Check, ExternalLink, Flame, Loader2, Search, Sparkles, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { openExternal } from '@/lib/native';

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

const AREAS: Array<{ es: string; en: string; buscar: string }> = [
  { es: 'Belleza', en: 'Beauty', buscar: 'beauty' },
  { es: 'Cuidado del cabello', en: 'Hair care', buscar: 'hair care' },
  { es: 'Maquillaje', en: 'Makeup', buscar: 'makeup' },
  { es: 'Moda', en: 'Fashion', buscar: 'fashion' },
  { es: 'Hogar', en: 'Home', buscar: 'home' },
  { es: 'Cocina', en: 'Kitchen', buscar: 'kitchen' },
  { es: 'Mascotas', en: 'Pets', buscar: 'pet' },
  { es: 'Fitness', en: 'Fitness', buscar: 'fitness' },
  { es: 'Salud y bienestar', en: 'Health', buscar: 'supplement' },
  { es: 'Bebés', en: 'Baby', buscar: 'baby' },
  { es: 'Tecnología', en: 'Tech', buscar: 'phone accessories' },
  { es: 'Café y snacks', en: 'Coffee & snacks', buscar: 'coffee' },
];

const MERCADOS = [
  { iso: 'US', es: 'EE. UU.', en: 'US' },
  { iso: 'MX', es: 'México', en: 'Mexico' },
  { iso: 'ES', es: 'España', en: 'Spain' },
  { iso: 'BR', es: 'Brasil', en: 'Brazil' },
  { iso: 'GB', es: 'Reino Unido', en: 'UK' },
];

const compacto = (n: number | null) =>
  n === null ? '—' : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : String(Math.round(n));

async function llamar<T>(url: string, token: string | null, cuerpo: unknown): Promise<{ ok: true; data: T } | { ok: false; status: number; message: string }> {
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

function textoGuion(g: Guion): string {
  return [
    `GANCHO (0-3 s): ${g.gancho}`,
    `Formato: ${g.formato} · ${g.duracion_segundos} s`,
    '',
    ...g.escenas.map((e) => `[${e.segundos} s] ${e.visual}\n  Voz: ${e.voz}${e.texto_pantalla ? `\n  Texto: ${e.texto_pantalla}` : ''}`),
    '',
    `Llamado a la acción: ${g.llamado_a_la_accion}`,
    `Otros ganchos: ${g.ganchos_alternativos.join(' / ')}`,
    `Hashtags: ${g.hashtags.join(' ')}`,
  ].join('\n');
}

function VistaGuion({ g, es }: { g: Guion; es: boolean }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-orange-50 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{es ? 'Gancho · primeros 3 segundos' : 'Hook · first 3 seconds'}</p>
        <p className="mt-1 text-lg font-black leading-snug text-primary">{g.gancho}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {g.formato} · {g.duracion_segundos} s
        </p>
      </div>
      <ol className="space-y-2">
        {g.escenas.map((e, i) => (
          <li key={i} className="rounded-2xl border border-gray-100 bg-white p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{e.segundos} s</p>
            <p className="mt-1 text-sm text-primary">
              <b>{es ? 'Se ve:' : 'Shot:'}</b> {e.visual}
            </p>
            <p className="mt-1 text-sm text-primary">
              <b>{es ? 'Se dice:' : 'Voice:'}</b> {e.voz}
            </p>
            {e.texto_pantalla && (
              <p className="mt-1 text-sm text-primary">
                <b>{es ? 'Texto en pantalla:' : 'On-screen text:'}</b> {e.texto_pantalla}
              </p>
            )}
          </li>
        ))}
      </ol>
      <p className="rounded-2xl bg-secondary/60 p-3.5 text-sm text-primary">
        <b>{es ? 'Llamado a la acción:' : 'Call to action:'}</b> {g.llamado_a_la_accion}
      </p>
      {g.ganchos_alternativos.length > 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-3.5 text-sm">
          <p className="font-bold text-primary">{es ? 'Otros ganchos para probar' : 'Other hooks to test'}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-primary">
            {g.ganchos_alternativos.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-2xl border border-gray-100 bg-white p-3.5 text-sm">
        <p className="font-bold text-primary">{es ? 'Por qué funcionó el original' : 'Why the original worked'}</p>
        <p className="mt-1 text-muted-foreground">{g.por_que_funciono}</p>
        {g.consejos_de_grabacion.length > 0 && (
          <>
            <p className="mt-3 font-bold text-primary">{es ? 'Para grabarlo' : 'Filming tips'}</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
              {g.consejos_de_grabacion.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </>
        )}
        {g.hashtags.length > 0 && <p className="mt-3 text-xs font-semibold text-accent">{g.hashtags.join(' ')}</p>}
      </div>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(textoGuion(g)).then(() => setCopiado(true))}
        className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-primary"
      >
        {copiado ? <Check size={15} /> : <Copy size={15} />}
        {copiado ? (es ? 'Copiado' : 'Copied') : es ? 'Copiar guion' : 'Copy script'}
      </button>
    </div>
  );
}

/**
 * El video, reproducible ahí mismo con el reproductor oficial de TikTok.
 * Los iframes cargan cuando se acercan a la pantalla (loading="lazy"),
 * así 24 videos no pesan al abrir la página. Sin id numérico, la portada.
 */
function Reproductor({ video, alto = false }: { video: Video; alto?: boolean }) {
  if (video.id && /^\d+$/.test(video.id)) {
    return (
      <div className={`relative mx-auto w-full bg-black ${alto ? 'max-w-[340px] rounded-2xl overflow-hidden' : ''}`} style={{ aspectRatio: '9 / 16' }}>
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
    <img src={video.portada} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-[9/16] w-full bg-gray-100 object-cover" />
  ) : (
    <span className="flex aspect-[9/16] w-full items-center justify-center bg-secondary text-primary">
      <Clapperboard size={28} />
    </span>
  );
}

function PanelGuion({ video, area, es, token, onCerrar }: { video: Video; area: string; es: boolean; token: string | null; onCerrar: () => void }) {
  const [producto, setProducto] = useState(() => {
    try {
      return localStorage.getItem('virales.producto') ?? '';
    } catch {
      return '';
    }
  });
  const [ocupado, setOcupado] = useState(false);
  const [guion, setGuion] = useState<Guion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pedir = async (e: React.FormEvent) => {
    e.preventDefault();
    if (producto.trim().length < 3) return;
    try {
      localStorage.setItem('virales.producto', producto.trim());
    } catch {
      /* sin almacenamiento */
    }
    setOcupado(true);
    setError(null);
    const r = await llamar<{ guion: Guion }>('/api/virales/guion', token, { area, producto: producto.trim(), idioma: es ? 'es' : 'en', video });
    setOcupado(false);
    if (r.ok) setGuion(r.data.guion);
    else setError(r.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-modal="true">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-gray-50 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-3xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{es ? 'Tu guion, inspirado en' : 'Your script, inspired by'}</p>
            <p className="line-clamp-2 font-bold text-primary">{video.titulo || (es ? 'Video sin título' : 'Untitled video')}</p>
            {video.creador && <p className="text-xs text-muted-foreground">@{video.creador}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm rounded-full bg-white p-2 text-primary">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4">
          <Reproductor video={video} alto />
        </div>

        {!guion && (
          <form onSubmit={(e) => void pedir(e)} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-bold text-primary">{es ? '¿Qué producto vendes?' : 'What product do you sell?'}</span>
              <textarea
                value={producto}
                onChange={(e) => setProducto(e.target.value)}
                rows={3}
                maxLength={400}
                placeholder={es ? 'Ej.: Café de origen colombiano, tostado medio, bolsa de 340 g, notas a chocolate. Lo vendo en Amazon.' : 'E.g. Colombian single-origin coffee, medium roast, 12 oz bag, chocolate notes. Sold on Amazon.'}
                className="w-full rounded-2xl border-[1.5px] border-gray-200 bg-white p-3 text-sm text-primary outline-none focus:border-accent"
              />
              <span className="mt-1 block text-xs text-muted-foreground">
                {es ? 'Entre más detalles (qué es, para quién, qué lo hace distinto, dónde se vende), mejor el guion. Usa una consulta.' : 'The more detail (what it is, who it is for, what makes it different, where it sells), the better the script. Uses one lookup.'}
              </span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={ocupado || producto.trim().length < 3}
              className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50"
            >
              {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {ocupado ? (es ? 'Escribiendo tu guion…' : 'Writing your script…') : es ? 'Hacer mi guion' : 'Write my script'}
            </button>
          </form>
        )}
        {guion && <VistaGuion g={guion} es={es} />}
      </div>
    </div>
  );
}

export default function Virales() {
  const { user, loading, getAccessToken } = useAuth();
  const { language } = useLanguage();
  const es = language === 'es';
  const [area, setArea] = useState('');
  const [mercado, setMercado] = useState('US');
  const [ocupado, setOcupado] = useState(false);
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [buscada, setBuscada] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [elegido, setElegido] = useState<Video | null>(null);

  const buscar = async (termino: string) => {
    const t = termino.trim();
    if (t.length < 2) return;
    setOcupado(true);
    setError(null);
    const r = await llamar<{ videos: Video[] }>('/api/virales/buscar', getAccessToken(), { area: t, pais: mercado, idioma: es ? 'es' : 'en' });
    setOcupado(false);
    if (r.ok) {
      setVideos(r.data.videos);
      setBuscada(t);
    } else setError(r.message);
  };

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
          className="rounded-3xl border border-gray-100 bg-white p-5 app-shadow"
        >
          <label htmlFor="area" className="mb-2 block text-sm font-bold text-primary">
            {es ? '¿Cuál es tu área o qué vendes?' : 'What is your niche or what do you sell?'}
          </label>
          <div className="flex gap-2">
            <input
              id="area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder={es ? 'Ej.: café, shampoo, ropa deportiva, collares para perro' : 'E.g. coffee, shampoo, activewear, dog collars'}
              className="min-w-0 flex-1 rounded-full border-[1.5px] border-gray-200 bg-secondary/40 px-4 py-2.5 text-sm font-semibold text-primary outline-none focus:border-accent focus:bg-white"
            />
            <button type="submit" disabled={ocupado || area.trim().length < 2} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              {es ? 'Buscar' : 'Search'}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {AREAS.map((a) => (
              <button
                key={a.buscar}
                type="button"
                disabled={ocupado}
                onClick={() => {
                  setArea(a.buscar);
                  void buscar(a.buscar);
                }}
                className="tap-scale-sm rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-primary hover:border-accent/50"
              >
                {es ? a.es : a.en}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">{es ? 'Mercado:' : 'Market:'}</span>
            {MERCADOS.map((m) => (
              <button
                key={m.iso}
                type="button"
                aria-pressed={mercado === m.iso}
                onClick={() => setMercado(m.iso)}
                className={`rounded-full px-2.5 py-1 font-bold ${mercado === m.iso ? 'bg-primary text-white' : 'bg-secondary/60 text-primary'}`}
              >
                {es ? m.es : m.en}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {es
              ? 'Videos de TikTok Shop de los últimos 30 días, ordenados por cuántas veces superan las vistas de un video típico de tu área. Cada búsqueda usa una consulta. Busca en inglés para EE. UU. ("coffee", "hair care").'
              : 'TikTok Shop videos from the last 30 days, ranked by how many times they beat a typical video in your niche. Each search uses one lookup.'}
          </p>
        </form>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        {videos && videos.length === 0 && (
          <p className="mt-6 text-center text-muted-foreground">
            {es ? `No encontramos videos para "${buscada}". Prueba con una palabra más general o en inglés. No se te descontó la consulta.` : `No videos for "${buscada}". Try a broader word. You were not charged.`}
          </p>
        )}

        {videos && videos.length > 0 && (
          <>
            <h2 className="mb-3 mt-6 text-lg font-black text-primary">{es ? `Lo que está pegando en "${buscada}"` : `What's hot in "${buscada}"`}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((v) => (
                <article key={v.id || v.titulo} className="overflow-hidden rounded-3xl border border-gray-100 bg-white app-shadow">
                  <Reproductor video={v} />
                  <div className="p-3.5">
                    {v.factor !== null && v.factor >= 1.5 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-black text-accent">
                        <Flame size={12} /> {v.factor.toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: 1 })}× {es ? 'lo normal' : 'typical'}
                      </span>
                    )}
                    <p className="mt-1 line-clamp-2 text-sm font-bold text-primary">{v.titulo || (es ? 'Video sin título' : 'Untitled video')}</p>
                    {v.creador && <p className="text-xs text-muted-foreground">@{v.creador}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {compacto(v.vistas)} {es ? 'vistas' : 'views'}
                      {v.ventas !== null && ` · ${compacto(v.ventas)} ${es ? 'ventas' : 'sales'}`}
                      {v.ingresos !== null && ` · US$ ${compacto(v.ingresos)}`}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => setElegido(v)} className="tap-scale-sm inline-flex items-center gap-1 rounded-full bg-accent px-3.5 py-2 text-xs font-bold text-white">
                        <Sparkles size={13} /> {es ? 'Hacer mi guion' : 'Write my script'}
                      </button>
                      {v.url && (
                        <button type="button" onClick={() => openExternal(v.url!)} className="tap-scale-sm inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-primary">
                          <ExternalLink size={13} /> {es ? 'Abrir en TikTok' : 'Open in TikTok'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {elegido && <PanelGuion video={elegido} area={buscada} es={es} token={getAccessToken()} onCerrar={() => setElegido(null)} />}
      </>
    );

  return (
    <div className="min-h-screen bg-gray-50/60 pb-24 md:pb-0">
      <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-3 md:h-20">
          <Link href="/dashboard" className="tap-scale-sm flex items-center gap-2 py-2 font-logo text-xl tracking-tight md:text-2xl">
            <ArrowLeft size={18} className="text-muted-foreground" />
            <span>
              <span className="text-accent">easy</span>
              <span className="text-primary">comex</span>
            </span>
          </Link>
          <span className="rounded-full border border-gray-200 bg-secondary/60 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">{es ? 'Videos virales' : 'Viral videos'}</span>
        </div>
      </header>
      <div className="container max-w-4xl py-8 md:py-12">
        <h1 className="text-3xl font-black text-primary">{es ? 'Videos virales de tu área' : 'Viral videos in your niche'}</h1>
        <p className="mb-6 mt-2 text-muted-foreground">
          {es ? 'Mira qué videos están vendiendo en TikTok en tu área y pide un guion para grabar el tuyo con tu producto.' : 'See which videos are selling on TikTok in your niche and get a script to film your own.'}
        </p>
        {cuerpo}
      </div>
    </div>
  );
}
