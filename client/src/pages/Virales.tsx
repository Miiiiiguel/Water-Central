import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import {
  ArrowLeft, BookmarkCheck, Check, ChevronDown, ChevronUp, Clapperboard, Copy, Download, ExternalLink, Eye, Flame, Lightbulb, Loader2, Maximize2, MessageCircle, Pause, Pencil, Play, Plus, RefreshCw, ScrollText, Search, ShoppingCart, Sparkles, Trash2, Video as IconoVideo, X, FileJson,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { openExternal } from '@/lib/native';
import { fetchQuota, type ResearchQuota } from '@/lib/research';
import CrearVideoIA, { EstadoVideo } from '@/components/CrearVideoIA';
import DemoVideosIA from '@/components/DemoVideosIA';
import { descargarJSON, guardarVideos, misVideos, trabajo, type VideoIA } from '@/lib/videoIA';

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

// "Mis guiones": los últimos guiones que pidió el cliente, en este navegador.
// Cada uno costó una consulta: cerrar el panel no puede perderlo.
interface GuionGuardado {
  clave: string;
  fecha: string;
  area: string;
  producto: string;
  video: Pick<Video, 'id' | 'titulo' | 'creador' | 'url'>;
  guion: Guion;
}
const MAX_GUARDADOS = 30;
function leerGuardados(): GuionGuardado[] {
  try {
    const x = JSON.parse(localStorage.getItem('virales.guiones') ?? '[]') as GuionGuardado[];
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}
function escribirGuardados(lista: GuionGuardado[]) {
  try {
    localStorage.setItem('virales.guiones', JSON.stringify(lista.slice(0, MAX_GUARDADOS)));
  } catch {
    /* sin almacenamiento */
  }
}

// La última búsqueda, para que volver a la página no obligue a buscar otra vez.
interface Ultima {
  videos: Video[];
  buscada: string;
  mercado: string;
}
function leerUltima(): Ultima | null {
  try {
    const x = JSON.parse(sessionStorage.getItem('virales.ultima') ?? 'null') as Ultima | null;
    return x && Array.isArray(x.videos) ? x : null;
  } catch {
    return null;
  }
}
function guardarUltima(u: Ultima) {
  try {
    sessionStorage.setItem('virales.ultima', JSON.stringify(u));
  } catch {
    /* sin almacenamiento */
  }
}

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

/**
 * Teleprompter: el guion en letra grande y desplazándose solo, para leerlo
 * mientras se graba con el celular. La pantalla no se apaga mientras está
 * abierto (si el navegador lo permite).
 */
const sinSignos = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9ñ ]/g, '').replace(/\s+/g, ' ').trim();
const mismaFrase = (a: string, b: string) => {
  const x = sinSignos(a);
  const y = sinSignos(b);
  return Boolean(x) && (y.startsWith(x) || x.startsWith(y));
};

function Teleprompter({ g, es, onCerrar }: { g: Guion; es: boolean; onCerrar: () => void }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const [andando, setAndando] = useState(false);
  const [velocidad, setVelocidad] = useState(1);

  useEffect(() => {
    let candado: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((c) => (candado = c)).catch(() => undefined);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === ' ') {
        e.preventDefault();
        setAndando((x) => !x);
      }
    };
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      void candado?.release().catch(() => undefined);
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [onCerrar]);

  useEffect(() => {
    if (!andando) return;
    let id = 0;
    let antes = performance.now();
    const paso = (ahora: number) => {
      const el = caja.current;
      if (el) {
        el.scrollTop += ((ahora - antes) / 1000) * 38 * velocidad;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) setAndando(false);
      }
      antes = ahora;
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [andando, velocidad]);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black text-white" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+10px)]">
        <span className="text-xs font-bold uppercase tracking-wider text-white/60">Teleprompter</span>
        <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm rounded-full bg-white/15 p-2">
          <X size={20} />
        </button>
      </div>
      <div ref={caja} onClick={() => setAndando((x) => !x)} className="min-h-0 flex-1 overflow-y-auto px-6 [&::-webkit-scrollbar]:hidden">
        <div className="h-[35vh]" />
        {/* El gancho suele ser la primera frase de la primera escena: no se repite. */}
        {!mismaFrase(g.gancho, g.escenas[0]?.voz ?? '') && (
          <p className="mb-10 text-3xl font-black leading-snug text-orange-400 sm:text-4xl">{g.gancho.replace(/^["“]|["”]$/g, '')}</p>
        )}
        {g.escenas.map((e, i) => (
          <div key={i} className="mb-10">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-white/40">
              {e.segundos} s · {e.visual}
            </p>
            <p className="text-3xl font-bold leading-snug sm:text-4xl">{e.voz}</p>
          </div>
        ))}
        <p className="mb-10 text-3xl font-black leading-snug text-orange-400 sm:text-4xl">{g.llamado_a_la_accion}</p>
        <div className="h-[60vh]" />
      </div>
      <div className="flex items-center justify-center gap-3 px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-3">
        <button type="button" onClick={() => setAndando((x) => !x)} className="tap-scale inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-bold">
          {andando ? <Pause size={18} /> : <Play size={18} />} {andando ? (es ? 'Pausa' : 'Pause') : es ? 'Empezar' : 'Start'}
        </button>
        <div className="flex rounded-full bg-white/15 p-1 text-xs font-bold">
          {[
            [0.6, es ? 'Lento' : 'Slow'],
            [1, 'Normal'],
            [1.6, es ? 'Rápido' : 'Fast'],
          ].map(([v, n]) => (
            <button key={String(v)} type="button" onClick={() => setVelocidad(v as number)} className={`rounded-full px-3 py-2 ${velocidad === v ? 'bg-white text-black' : 'text-white/80'}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Hasta dónde llega el guion, según el final de la última escena ("12-18" → 18). */
const finDeEscenas = (escenas: Guion['escenas']) => Math.max(0, ...escenas.map((e) => Number(String(e.segundos).split('-').pop()) || 0));
const conMarcadores = (t: string) => /\[[^\]]*\]/.test(t);

/** Editar el guion a mano: gancho, cada escena y el cierre. Se guarda en "Mis guiones". */
function EditorGuion({ g, es, onGuardar, onCancelar }: { g: Guion; es: boolean; onGuardar: (g: Guion) => void; onCancelar: () => void }) {
  const [b, setB] = useState<Guion>(() => ({ ...g, escenas: g.escenas.map((e) => ({ ...e })) }));
  const escena = (i: number, campo: keyof Guion['escenas'][number], valor: string) =>
    setB((x) => ({ ...x, escenas: x.escenas.map((e, j) => (j === i ? { ...e, [campo]: valor } : e)) }));
  const quitar = (i: number) => setB((x) => ({ ...x, escenas: x.escenas.filter((_, j) => j !== i) }));
  const agregar = () =>
    setB((x) => {
      const desde = finDeEscenas(x.escenas);
      return { ...x, escenas: [...x.escenas, { segundos: `${desde}-${Math.min(30, desde + 4)}`, visual: '', voz: '', texto_pantalla: '' }] };
    });
  const pendientes = [b.gancho, b.llamado_a_la_accion, ...b.escenas.flatMap((e) => [e.voz, e.texto_pantalla])].some(conMarcadores);
  const valido = b.gancho.trim().length > 0 && b.escenas.some((e) => e.voz.trim() || e.visual.trim());
  const guardar = () => {
    const escenas = b.escenas
      .map((e) => ({ segundos: e.segundos.trim(), visual: e.visual.trim(), voz: e.voz.trim(), texto_pantalla: e.texto_pantalla.trim() }))
      .filter((e) => e.voz || e.visual);
    const fin = finDeEscenas(escenas);
    onGuardar({ ...b, gancho: b.gancho.trim(), llamado_a_la_accion: b.llamado_a_la_accion.trim(), escenas, duracion_segundos: fin > 0 ? Math.min(60, fin) : b.duracion_segundos });
  };
  const campo = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-primary outline-none focus:border-accent';
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-secondary/60 px-3.5 py-2.5 text-xs text-primary">
        {es ? 'Cambia lo que quieras. Lo que pongas en "Lo que dice" es exactamente lo que dirá el avatar.' : 'Change anything. "What they say" is exactly what the avatar will say.'}
      </div>
      <label className="block">
        <span className="text-xs font-black uppercase tracking-wider text-accent">{es ? 'Gancho · primeros 3 segundos' : 'Hook · first 3 seconds'}</span>
        <textarea rows={2} value={b.gancho} onChange={(e) => setB({ ...b, gancho: e.target.value })} className={`mt-1 ${campo}`} />
      </label>
      <ol className="space-y-2">
        {b.escenas.map((e, i) => (
          <li key={i} className="space-y-2 rounded-2xl border border-gray-100 bg-white p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-accent">{es ? `Escena ${i + 1}` : `Scene ${i + 1}`}</span>
              <input value={e.segundos} onChange={(ev) => escena(i, 'segundos', ev.target.value)} aria-label={es ? 'Segundos' : 'Seconds'} placeholder="0-3" className="w-20 rounded-lg border border-gray-200 px-2 py-1 text-xs text-primary" />
              <span className="text-xs text-muted-foreground">s</span>
              {b.escenas.length > 1 && (
                <button type="button" onClick={() => quitar(i)} aria-label={es ? 'Quitar escena' : 'Remove scene'} className="ml-auto rounded-full p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={15} />
                </button>
              )}
            </div>
            <label className="block">
              <span className="text-[11px] font-bold text-muted-foreground">🎬 {es ? 'Qué se ve' : 'What we see'}</span>
              <textarea rows={2} value={e.visual} onChange={(ev) => escena(i, 'visual', ev.target.value)} className={campo} />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-muted-foreground">🎙️ {es ? 'Lo que dice' : 'What they say'}</span>
              <textarea rows={2} value={e.voz} onChange={(ev) => escena(i, 'voz', ev.target.value)} className={`${campo} ${conMarcadores(e.voz) ? 'border-amber-400' : ''}`} />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-muted-foreground">{es ? 'Texto en pantalla (opcional)' : 'On-screen text (optional)'}</span>
              <input value={e.texto_pantalla} onChange={(ev) => escena(i, 'texto_pantalla', ev.target.value)} className={campo} />
            </label>
          </li>
        ))}
      </ol>
      <button type="button" onClick={agregar} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full border border-dashed border-gray-300 bg-white px-4 py-2 text-sm font-bold text-primary">
        <Plus size={15} /> {es ? 'Agregar escena' : 'Add scene'}
      </button>
      <label className="block">
        <span className="text-xs font-black uppercase tracking-wider text-accent">👉 {es ? 'Cierre' : 'Close'}</span>
        <textarea rows={2} value={b.llamado_a_la_accion} onChange={(e) => setB({ ...b, llamado_a_la_accion: e.target.value })} className={`mt-1 ${campo}`} />
      </label>
      {pendientes && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          {es ? 'Hay datos entre corchetes, como [precio]. Cámbialos por el dato real: el avatar no los dice.' : 'There are [placeholders]. Replace them with the real data.'}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onCancelar} className="tap-scale-sm rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-primary">
          {es ? 'Cancelar' : 'Cancel'}
        </button>
        <button type="button" disabled={!valido} onClick={guardar} className="tap-scale inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
          <Check size={17} /> {es ? 'Guardar cambios' : 'Save changes'}
        </button>
      </div>
    </div>
  );
}

function VistaGuion({ g, es, onOtro, onVideoIA, onEditar }: { g: Guion; es: boolean; onOtro: () => void; onVideoIA?: () => void; onEditar?: (g: Guion) => void }) {
  const [copiado, setCopiado] = useState(false);
  const [prompter, setPrompter] = useState(false);
  const [editando, setEditando] = useState(false);
  const texto = textoGuion(g, es);
  const descargar = () => {
    const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = es ? 'guion.txt' : 'script.txt';
    a.click();
    URL.revokeObjectURL(url);
  };
  if (editando && onEditar)
    return (
      <EditorGuion
        g={g}
        es={es}
        onCancelar={() => setEditando(false)}
        onGuardar={(nuevo) => {
          onEditar(nuevo);
          setEditando(false);
          setCopiado(false);
        }}
      />
    );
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
            {e.visual && (
              <p className="mt-1 text-sm text-primary">
                <span className="font-bold">🎬 </span>
                {e.visual}
              </p>
            )}
            {e.voz && (
              <p className="mt-1 text-sm text-primary">
                <span className="font-bold">🎙️ </span>“{e.voz}”
              </p>
            )}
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

      {onEditar && (
        <button type="button" onClick={() => setEditando(true)} className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full border-2 border-accent bg-white px-5 py-3 font-bold text-accent">
          <Pencil size={17} /> {es ? 'Editar guion' : 'Edit script'}
        </button>
      )}
      <button type="button" onClick={() => setPrompter(true)} className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white">
        <ScrollText size={17} /> {es ? 'Grabar con teleprompter' : 'Record with teleprompter'}
      </button>
      {prompter && <Teleprompter g={g} es={es} onCerrar={() => setPrompter(false)} />}
      {onVideoIA && (
        <button type="button" onClick={onVideoIA} className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 font-bold text-white">
          <IconoVideo size={17} /> {es ? 'Crear este video con IA (avatar)' : 'Create this video with AI (avatar)'}
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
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
        <button type="button" onClick={() => descargarJSON(g, es ? 'guion.json' : 'script.json')} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-primary">
          <FileJson size={15} /> JSON
        </button>
        <button type="button" onClick={onOtro} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-primary">
          <RefreshCw size={15} /> {es ? 'Otro guion' : 'Another'}
        </button>
      </div>
    </div>
  );
}

function PanelGuion({
  video, area, es, token, onCerrar, onQuota, inicial = null, claveInicial = null, productoInicial = null, onGuardado,
}: {
  video: Video; area: string; es: boolean; token: string | null; onCerrar: () => void; onQuota: (q: ResearchQuota) => void;
  inicial?: Guion | null; claveInicial?: string | null; productoInicial?: string | null; onGuardado?: (g: GuionGuardado) => void;
}) {
  const [producto, setProducto] = useState(() => productoInicial ?? leer('producto'));
  const [clave, setClave] = useState<string | null>(claveInicial);
  const [tono, setTono] = useState<Tono>(() => (leer('tono', 'natural') as Tono) || 'natural');
  const [idioma, setIdioma] = useState<'es' | 'en'>(() => (leer('idioma', es ? 'es' : 'en') === 'en' ? 'en' : 'es'));
  const [conIA, setConIA] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [guion, setGuion] = useState<Guion | null>(inicial);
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
    guardar('idioma', idioma);
    setOcupado(true);
    setError(null);
    const r = await llamar<{ guion: Guion; quota?: ResearchQuota }>('/api/virales/guion', token, { area, producto: producto.trim(), idioma, tono, video });
    setOcupado(false);
    if (r.ok) {
      setGuion(r.data.guion);
      if (r.data.quota) onQuota(r.data.quota);
      const nueva = `${Date.now()}`;
      setClave(nueva);
      onGuardado?.({
        clave: nueva,
        fecha: new Date().toISOString(),
        area,
        producto: producto.trim(),
        video: { id: video.id, titulo: video.titulo, creador: video.creador, url: video.url },
        guion: r.data.guion,
      });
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
                  <span className="mb-1 block text-sm font-bold text-primary">{es ? 'Idioma del video' : 'Video language'}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['es', es ? '🇪🇸 Español' : '🇪🇸 Spanish'],
                        ['en', es ? '🇺🇸 Inglés (EE. UU.)' : '🇺🇸 English (US)'],
                      ] as Array<['es' | 'en', string]>
                    ).map(([id, nombre]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={idioma === id}
                        onClick={() => setIdioma(id)}
                        className={`tap-scale-sm rounded-full px-3 py-1.5 text-xs font-bold ${idioma === id ? 'bg-primary text-white' : 'border border-gray-200 bg-white text-primary'}`}
                      >
                        {nombre}
                      </button>
                    ))}
                  </div>
                </div>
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
              <>
                <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[11px] font-bold text-green-700">
                  <BookmarkCheck size={13} /> {es ? 'Guardado en Mis guiones' : 'Saved to My scripts'}
                </p>
                <VistaGuion
                  g={guion}
                  es={es}
                  onOtro={() => setGuion(null)}
                  onVideoIA={() => setConIA(true)}
                  onEditar={(editado) => {
                    setGuion(editado);
                    const k = clave ?? `${Date.now()}`;
                    setClave(k);
                    onGuardado?.({
                      clave: k,
                      fecha: new Date().toISOString(),
                      area,
                      producto: producto.trim() || area,
                      video: { id: video.id, titulo: video.titulo, creador: video.creador, url: video.url },
                      guion: editado,
                    });
                  }}
                />
                {conIA && (
                  <CrearVideoIA
                    guion={guion}
                    producto={producto.trim() || area}
                    idioma={idioma}
                    es={es}
                    token={token}
                    videoOriginal={video.url}
                    onCerrar={() => setConIA(false)}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Los videos a pantalla completa, uno a la vez, como en TikTok: se pasa al
 * siguiente con las flechas, deslizando sobre la franja de abajo o con el
 * teclado. Sólo hay un reproductor cargado a la vez.
 */
function Visor({ videos, inicio, es, onCerrar, onGuion }: { videos: Video[]; inicio: number; es: boolean; onCerrar: () => void; onGuion: (v: Video) => void }) {
  const [i, setI] = useState(inicio);
  const v = videos[i];
  const ir = useCallback((d: number) => setI((x) => Math.min(videos.length - 1, Math.max(0, x + d))), [videos.length]);
  const toque = useRef<number | null>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') ir(1);
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ir(-1);
    };
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [ir, onCerrar]);

  if (!v) return null;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black text-white" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-[calc(env(safe-area-inset-top)+10px)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-black">
            {i + 1} / {videos.length}
          </span>
          {v.factor !== null && v.factor >= 1.5 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-black">
              <Flame size={12} /> {v.factor.toLocaleString(es ? 'es-CO' : 'en-US', { maximumFractionDigits: 1 })}× {es ? 'lo normal' : 'typical'}
            </span>
          )}
        </div>
        <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm rounded-full bg-white/15 p-2">
          <X size={20} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
        <div key={`${v.id}-${i}`} className="h-full max-h-full" style={{ aspectRatio: '9 / 16', maxWidth: '100%' }}>
          <Reproductor video={v} className="h-full rounded-2xl" />
        </div>
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 flex-col gap-2">
          <button type="button" disabled={i === 0} onClick={() => ir(-1)} aria-label={es ? 'Anterior' : 'Previous'} className="tap-scale-sm rounded-full bg-white/20 p-2.5 backdrop-blur disabled:opacity-30">
            <ChevronUp size={22} />
          </button>
          <button type="button" disabled={i === videos.length - 1} onClick={() => ir(1)} aria-label={es ? 'Siguiente' : 'Next'} className="tap-scale-sm rounded-full bg-white/20 p-2.5 backdrop-blur disabled:opacity-30">
            <ChevronDown size={22} />
          </button>
        </div>
      </div>

      <div
        className="px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3"
        onTouchStart={(e) => (toque.current = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (toque.current === null) return;
          const d = e.changedTouches[0].clientY - toque.current;
          toque.current = null;
          if (Math.abs(d) > 40) ir(d < 0 ? 1 : -1);
        }}
      >
        <p className="line-clamp-2 text-sm font-bold">{v.titulo || (es ? 'Video sin título' : 'Untitled video')}</p>
        <p className="mt-0.5 text-xs text-white/70">
          {v.creador ? `@${v.creador} · ` : ''}
          {compacto(v.vistas)} {es ? 'vistas' : 'views'}
          {v.ventas !== null && ` · ${compacto(v.ventas)} ${es ? 'ventas' : 'sales'}`}
          {v.ingresos !== null && ` · US$ ${compacto(v.ingresos)}`}
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => onGuion(v)} className="tap-scale inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-3 text-sm font-bold">
            <Sparkles size={16} /> {es ? 'Hacer mi guion con este' : 'Write my script from this'}
          </button>
          {v.url && (
            <button type="button" onClick={() => openExternal(v.url!)} aria-label={es ? 'Abrir en TikTok' : 'Open in TikTok'} className="tap-scale-sm rounded-full bg-white/15 px-4">
              <ExternalLink size={16} />
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-[11px] text-white/50">{es ? 'Desliza aquí arriba o abajo para cambiar de video' : 'Swipe here to change video'}</p>
      </div>
    </div>
  );
}

function MisGuiones({ lista, es, onAbrir, onBorrar, onCerrar }: { lista: GuionGuardado[]; es: boolean; onAbrir: (g: GuionGuardado) => void; onBorrar: (clave: string) => void; onCerrar: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-gray-50 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black text-primary">{es ? 'Mis guiones' : 'My scripts'}</h2>
          <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm rounded-full bg-white p-2 text-primary shadow-sm">
            <X size={18} />
          </button>
        </div>
        {!lista.length && <p className="text-sm text-muted-foreground">{es ? 'Todavía no has pedido guiones. Toca "Hacer mi guion" en un video.' : 'No scripts yet.'}</p>}
        <ul className="space-y-2">
          {lista.map((g) => (
            <li key={g.clave} className="flex items-start gap-2 rounded-2xl border border-gray-100 bg-white p-3">
              <button type="button" onClick={() => onAbrir(g)} className="min-w-0 flex-1 text-left">
                <p className="line-clamp-2 text-sm font-bold text-primary">{g.guion.gancho}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                  {g.producto} · {new Date(g.fecha).toLocaleDateString(es ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' })}
                </p>
              </button>
              <button type="button" onClick={() => onBorrar(g.clave)} aria-label={es ? 'Borrar' : 'Delete'} className="tap-scale-sm rounded-full p-2 text-muted-foreground hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Lo que se puede aprender de la búsqueda, con los números que trae (sin IA). */
function Aprendizajes({ videos, es }: { videos: Video[]; es: boolean }) {
  const top = [...videos].sort((a, b) => (b.factor ?? 0) - (a.factor ?? 0)).slice(0, 5);
  const duraciones = top.map((v) => v.duracion).filter((d): d is number => d !== null && d > 0);
  const durMedia = duraciones.length ? Math.round(duraciones.reduce((a, b) => a + b, 0) / duraciones.length) : null;
  const conVentas = videos.filter((v) => (v.ventas ?? 0) > 0 || (v.ingresos ?? 0) > 0).length;
  const ingresos = videos.reduce((s, v) => s + (v.ingresos ?? 0), 0);
  const porCreador = new Map<string, number>();
  for (const v of videos) if (v.creador) porCreador.set(v.creador, (porCreador.get(v.creador) ?? 0) + 1);
  const repetidos = Array.from(porCreador.entries()).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const maxFactor = top[0]?.factor ?? null;
  const ideas: string[] = [];
  if (maxFactor && maxFactor >= 2) ideas.push(es ? `El más viral tuvo ${maxFactor.toLocaleString('es-CO', { maximumFractionDigits: 1 })} veces las vistas de un video típico: ahí está el gancho a estudiar.` : `The top video got ${maxFactor}× the views of a typical one.`);
  if (durMedia) ideas.push(es ? `Los 5 más virales duran ${durMedia} segundos en promedio: apunta a esa duración.` : `The top 5 last ${durMedia} s on average.`);
  if (videos.length) ideas.push(es ? `${conVentas} de ${videos.length} videos vendieron${ingresos > 0 ? `, US$ ${compacto(ingresos)} entre todos en 30 días` : ''}.` : `${conVentas} of ${videos.length} videos sold.`);
  if (repetidos.length) ideas.push(es ? `Creadores que se repiten (buenos para colaborar): ${repetidos.map(([c, n]) => `@${c} (${n})`).join(', ')}.` : `Recurring creators: ${repetidos.map(([c]) => `@${c}`).join(', ')}.`);
  if (!ideas.length) return null;
  return (
    <div className="mb-4 rounded-3xl border border-orange-100 bg-orange-50/60 p-4">
      <p className="flex items-center gap-1.5 text-sm font-black text-primary">
        <Lightbulb size={16} className="text-accent" /> {es ? 'Qué aprender de esta búsqueda' : 'What to learn from this search'}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-primary">
        {ideas.map((x, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-accent">•</span>
            <span>{x}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Los videos con IA del cliente: los terminados para ver y descargar, y los que siguen en proceso. */
function MisVideosIA({ es, token, onCerrar }: { es: boolean; token: string | null; onCerrar: () => void }) {
  const [lista, setLista] = useState<VideoIA[]>(() => misVideos());
  useEffect(() => {
    const revisar = async () => {
      const actual = misVideos();
      let cambio = false;
      for (let i = 0; i < actual.length; i++) {
        const v = actual[i];
        if (v.estado !== 'en_proceso') continue;
        const r = await trabajo(token, v.ficha);
        if (!r.ok) continue;
        actual[i] = { ...v, ficha: r.data.ficha ?? v.ficha, estado: r.data.estado, etapa: r.data.etapa ?? v.etapa, url: r.data.url ?? v.url, vence: r.data.vence ?? v.vence, motivo: r.data.motivo ?? null };
        cambio = true;
      }
      if (cambio) {
        guardarVideos(actual);
        setLista([...actual]);
      }
    };
    void revisar();
    const id = setInterval(() => void revisar(), 12_000);
    return () => clearInterval(id);
  }, [token]);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-gray-50 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-3xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black text-primary">{es ? 'Mis videos con IA' : 'My AI videos'}</h2>
          <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm rounded-full bg-white p-2 text-primary shadow-sm">
            <X size={18} />
          </button>
        </div>
        <ul className="space-y-3">
          {lista.map((v) => (
            <li key={v.ficha} className="rounded-2xl border border-gray-100 bg-white p-3.5">
              <p className="line-clamp-2 text-sm font-bold text-primary">{v.gancho}</p>
              <p className="mb-2 text-xs text-muted-foreground">
                {v.producto} · {new Date(v.fecha).toLocaleDateString(es ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' })}
                {v.tokens ? ` · ${v.tokens} tokens` : ''}
              </p>
              <EstadoVideo v={v} es={es} token={token} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Tarjeta({ v, puesto, es, onGuion, onVer }: { v: Video; puesto: number; es: boolean; onGuion: () => void; onVer: () => void }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-gray-100 bg-white app-shadow">
      <div className="relative">
        <Reproductor video={v} />
        <button
          type="button"
          onClick={onVer}
          aria-label={es ? 'Ver en pantalla completa' : 'Full screen'}
          className="tap-scale-sm absolute right-2.5 top-2.5 rounded-full bg-black/60 p-2 text-white backdrop-blur"
        >
          <Maximize2 size={15} />
        </button>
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
  const [visor, setVisor] = useState<number | null>(null);
  const [guardados, setGuardados] = useState<GuionGuardado[]>(() => leerGuardados());
  const [verGuardados, setVerGuardados] = useState(false);
  const [abierto, setAbierto] = useState<GuionGuardado | null>(null);
  const [videosIA, setVideosIA] = useState<VideoIA[]>(() => misVideos());
  const [verVideosIA, setVerVideosIA] = useState(false);
  useEffect(() => {
    // Se relee al cerrar paneles: el asistente de video guarda ahí sus avances.
    const id = setInterval(() => setVideosIA(misVideos()), 4000);
    return () => clearInterval(id);
  }, []);

  // Al volver a la página, la última búsqueda sigue ahí.
  useEffect(() => {
    const u = leerUltima();
    if (u && !videos) {
      setVideos(u.videos);
      setBuscada(u.buscada);
      setMercado(u.mercado);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guardarGuion = (g: GuionGuardado) => {
    setGuardados((l) => {
      // Un guion editado reemplaza al que ya estaba guardado (misma clave).
      const nueva = [g, ...l.filter((x) => x.clave !== g.clave)].slice(0, MAX_GUARDADOS);
      escribirGuardados(nueva);
      return nueva;
    });
  };
  const borrarGuion = (clave: string) => {
    setGuardados((l) => {
      const nueva = l.filter((g) => g.clave !== clave);
      escribirGuardados(nueva);
      return nueva;
    });
  };

  useEffect(() => {
    if (user) void fetchQuota(getAccessToken()).then((q) => q && setQuota(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Por defecto, sólo los videos que vendieron: un viral sin ventas no sirve de modelo para vender.
  const [soloVentas, setSoloVentas] = useState(true);
  const ordenados = useMemo(() => {
    if (!videos) return null;
    const base = soloVentas ? videos.filter((v) => (v.ventas ?? 0) > 0 || (v.ingresos ?? 0) > 0) : videos;
    const clave = orden === 'ventas' ? (v: Video) => v.ingresos ?? v.ventas ?? 0 : orden === 'vistas' ? (v: Video) => v.vistas ?? 0 : (v: Video) => v.factor ?? 0;
    return [...base].sort((a, b) => clave(b) - clave(a) || (b.ingresos ?? 0) - (a.ingresos ?? 0));
  }, [videos, orden, soloVentas]);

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
      if (r.data.videos?.length) guardarUltima({ videos: r.data.videos, buscada: t, mercado: enMercado });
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
      <p className="mt-8 rounded-2xl border border-orange-100 bg-orange-50 p-4 text-center text-sm text-primary">
        {es ? 'Crea tu cuenta gratis o entra para buscar los videos que venden en tu área.' : 'Create your free account or sign in to find the videos that sell in your niche.'}{' '}
        <Link href="/login" className="font-bold text-accent hover:underline">
          {es ? 'Ingresar o crear cuenta →' : 'Sign in or sign up →'}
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
            <div className="flex items-center gap-2">
            {videosIA.length > 0 && (
              <button type="button" onClick={() => setVerVideosIA(true)} className="tap-scale-sm inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-white">
                <IconoVideo size={13} /> {es ? 'Mis videos IA' : 'My AI videos'} ({videosIA.length})
              </button>
            )}
            {guardados.length > 0 && (
              <button type="button" onClick={() => setVerGuardados(true)} className="tap-scale-sm inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold text-accent">
                <BookmarkCheck size={13} /> {es ? 'Mis guiones' : 'My scripts'} ({guardados.length})
              </button>
            )}
            {restantes !== null && (
              <span className="text-xs font-semibold text-muted-foreground">
                {es ? `Te quedan ${restantes} consulta${restantes === 1 ? '' : 's'}` : `${restantes} lookup${restantes === 1 ? '' : 's'} left`}
              </span>
            )}
            </div>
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
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setVisor(0)} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-white">
                  <Maximize2 size={14} /> {es ? 'Verlos como en TikTok' : 'Watch like TikTok'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    descargarJSON(
                      {
                        busqueda: buscada,
                        mercado,
                        fuente: 'TikTok Shop',
                        periodo: 'últimos 30 días',
                        generado: new Date().toISOString(),
                        orden,
                        soloLosQueVenden: soloVentas,
                        videos: ordenados.map((v, i) => ({ puesto: i + 1, ...v })),
                      },
                      `virales-${buscada.replace(/\W+/g, '-')}-${mercado}.json`,
                    )
                  }
                  className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-primary"
                >
                  <FileJson size={14} /> {es ? 'Descargar JSON' : 'Download JSON'}
                </button>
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
            {videos && <Aprendizajes videos={videos} es={es} />}
            <label className="mb-3 inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-primary">
              <input type="checkbox" checked={soloVentas} onChange={(e) => setSoloVentas(e.target.checked)} className="h-4 w-4 accent-[#FF5A36]" />
              {es ? 'Solo los que venden' : 'Only videos that sell'}
            </label>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ordenados.map((v, i) => (
                <Tarjeta key={`${v.id}-${i}`} v={v} puesto={i + 1} es={es} onGuion={() => setElegido(v)} onVer={() => setVisor(i)} />
              ))}
            </div>
          </>
        )}
        {visor !== null && ordenados && (
          <Visor
            videos={ordenados}
            inicio={visor}
            es={es}
            onCerrar={() => setVisor(null)}
            onGuion={(v) => {
              setVisor(null);
              setElegido(v);
            }}
          />
        )}
        {elegido && (
          <PanelGuion video={elegido} area={buscada} es={es} token={getAccessToken()} onCerrar={() => setElegido(null)} onQuota={setQuota} onGuardado={guardarGuion} />
        )}
        {verVideosIA && <MisVideosIA es={es} token={getAccessToken()} onCerrar={() => setVerVideosIA(false)} />}
        {verGuardados && (
          <MisGuiones
            lista={guardados}
            es={es}
            onCerrar={() => setVerGuardados(false)}
            onBorrar={borrarGuion}
            onAbrir={(g) => {
              setVerGuardados(false);
              setAbierto(g);
            }}
          />
        )}
        {abierto && (
          <PanelGuion
            video={{ ...abierto.video, vistas: null, ventas: null, ingresos: null, gpm: null, factor: null, portada: null, producto: null, duracion: null }}
            area={abierto.area}
            es={es}
            token={getAccessToken()}
            inicial={abierto.guion}
            claveInicial={abierto.clave}
            productoInicial={abierto.producto}
            onCerrar={() => setAbierto(null)}
            onQuota={setQuota}
            onGuardado={guardarGuion}
          />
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
          {es ? 'Mira lo que está vendiendo en TikTok, entiende por qué funcionó, pide el guion para tu producto y créalo con un avatar IA o con tu propia cara.' : 'See what sells on TikTok, why it worked, get the script for your product and make it with an AI avatar or your own face.'}
        </p>
        <details open={!loading && !user} className="group mb-5 rounded-2xl border border-gray-100 bg-white app-shadow">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-bold text-primary">
            <span>▶ {es ? '¿Cómo funciona? Mira la demo paso a paso' : 'How does it work? Watch the step-by-step demo'}</span>
            <span className="text-xs text-accent group-open:hidden">{es ? 'Ver' : 'Show'}</span>
            <span className="hidden text-xs text-accent group-open:inline">{es ? 'Ocultar' : 'Hide'}</span>
          </summary>
          <div className="border-t border-gray-100 p-4">
            <DemoVideosIA es={es} />
          </div>
        </details>
        {cuerpo}
      </div>
    </div>
  );
}
