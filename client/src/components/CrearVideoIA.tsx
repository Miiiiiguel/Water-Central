import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { Camera, Check, Download, ImagePlus, Loader2, RefreshCw, Sparkles, UserRound, Users, Video, X } from 'lucide-react';
import {
  cotizar, crearAvatar, descargarVideo, estadoAvatar, generar, guardarAvatares, guardarVideos, misAvatares, misVideos, opciones, subirFoto, trabajo,
  type AvatarPropio, type GuionParaVideo, type Opciones, type PedidoVideo, type VideoIA,
} from '@/lib/videoIA';

// Paso a paso para convertir un guion en un video con IA:
//   1. Avatar: uno listo, o el propio entrenado con fotos de la persona.
//   2. Producto: la foto del producto (para que salga tal cual).
//   3. Ajustes: duración y calidad.
//   4. Costo en tokens → generar → seguir el avance → ver y descargar.

type Paso = 1 | 2 | 3 | 4;

function Pasos({ paso, es }: { paso: Paso | 5; es: boolean }) {
  const nombres = es ? ['Avatar', 'Producto', 'Ajustes', 'Video'] : ['Avatar', 'Product', 'Settings', 'Video'];
  return (
    <ol className="mb-4 flex items-center gap-1.5">
      {nombres.map((n, i) => {
        const k = i + 1;
        const hecho = paso > k;
        const actual = paso === k || (paso === 5 && k === 4);
        return (
          <li key={n} className="flex flex-1 flex-col items-center gap-1">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${hecho ? 'bg-green-500 text-white' : actual ? 'bg-accent text-white' : 'bg-gray-200 text-muted-foreground'}`}>
              {hecho ? <Check size={14} /> : k}
            </span>
            <span className={`text-[11px] font-bold ${actual ? 'text-primary' : 'text-muted-foreground'}`}>{n}</span>
          </li>
        );
      })}
    </ol>
  );
}

function SubirFotos({ multiple, onArchivos, es, children }: { multiple: boolean; onArchivos: (f: File[]) => void; es: boolean; children?: React.ReactNode }) {
  const input = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const f = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (f.length) onArchivos(f);
        }}
      />
      <button type="button" onClick={() => input.current?.click()} className="tap-scale-sm flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-gray-300 bg-white p-5 text-sm font-bold text-primary hover:border-accent">
        <ImagePlus size={22} className="text-accent" />
        {children ?? (es ? 'Elegir fotos' : 'Choose photos')}
      </button>
    </>
  );
}

export default function CrearVideoIA({
  guion, producto, idioma, es, token, onCerrar,
}: {
  guion: GuionParaVideo; producto: string; idioma: 'es' | 'en'; es: boolean; token: string | null; onCerrar: () => void;
}) {
  const [ops, setOps] = useState<Opciones | null>(null);
  const [paso, setPaso] = useState<Paso | 5>(1);
  const [pestana, setPestana] = useState<'listos' | 'propio'>('listos');
  const [avatar, setAvatar] = useState<PedidoVideo['avatar'] | null>(null);
  const [propios, setPropios] = useState<AvatarPropio[]>(() => misAvatares());
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [fotosNuevo, setFotosNuevo] = useState<File[]>([]);
  const [fotoProducto, setFotoProducto] = useState<{ url: string; vista: string } | null>(null);
  const [duracion, setDuracion] = useState(() => Math.min(30, Math.max(5, Math.round(guion.duracion_segundos || 15))));
  const [resolucion, setResolucion] = useState<'720p' | '1080p'>('720p');
  const [precio, setPrecio] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [video, setVideo] = useState<VideoIA | null>(null);

  useEffect(() => {
    void opciones(token).then((r) => (r.ok ? setOps(r.data) : setError(r)));
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Los avatares propios que todavía se están entrenando se revisan solos.
  useEffect(() => {
    const pendientes = propios.filter((a) => a.estado !== 'completed' && a.estado !== 'failed');
    if (!pendientes.length) return;
    const id = setInterval(async () => {
      const nuevos = [...propios];
      for (const a of pendientes) {
        const r = await estadoAvatar(token, a.ficha);
        if (r.ok) {
          const i = nuevos.findIndex((x) => x.ficha === a.ficha);
          nuevos[i] = { ...a, estado: r.data.estado, miniatura: r.data.miniatura ?? a.miniatura };
        }
      }
      setPropios(nuevos);
      guardarAvatares(nuevos);
    }, 15_000);
    return () => clearInterval(id);
  }, [propios, token]);

  // El video en curso se revisa cada 10 segundos.
  useEffect(() => {
    if (!video || video.estado !== 'en_proceso') return;
    const id = setInterval(async () => {
      const r = await trabajo(token, video.ficha);
      if (!r.ok) return;
      const d = r.data;
      const nuevo: VideoIA = { ...video, ficha: d.ficha ?? video.ficha, estado: d.estado, etapa: d.etapa ?? video.etapa, url: d.url ?? video.url, vence: d.vence ?? video.vence, motivo: d.motivo ?? null };
      setVideo(nuevo);
      guardarVideos([nuevo, ...misVideos().filter((x) => x.ficha !== video.ficha)]);
    }, 10_000);
    return () => clearInterval(id);
  }, [video, token]);

  const pedido = (): PedidoVideo | null =>
    avatar ? { guion, producto, idioma, avatar, fotoProducto: fotoProducto?.url ?? null, duracion, resolucion } : null;

  const entrenar = async () => {
    if (fotosNuevo.length < 3 || nombreNuevo.trim().length < 2) return;
    setError(null);
    const urls: string[] = [];
    for (let i = 0; i < fotosNuevo.length; i++) {
      setOcupado(es ? `Subiendo foto ${i + 1} de ${fotosNuevo.length}…` : `Uploading photo ${i + 1} of ${fotosNuevo.length}…`);
      const r = await subirFoto(token, fotosNuevo[i]);
      if (!r.ok) {
        setOcupado(null);
        return setError(r);
      }
      urls.push(r.data.url);
    }
    setOcupado(es ? 'Empezando el entrenamiento…' : 'Starting training…');
    const r = await crearAvatar(token, nombreNuevo.trim(), urls);
    setOcupado(null);
    if (!r.ok) return setError(r);
    const nuevo: AvatarPropio = { ficha: r.data.ficha, nombre: r.data.nombre, estado: r.data.estado, miniatura: null, creado: new Date().toISOString() };
    const lista = [nuevo, ...propios];
    setPropios(lista);
    guardarAvatares(lista);
    setFotosNuevo([]);
    setNombreNuevo('');
  };

  const subirProducto = async (f: File) => {
    setError(null);
    setOcupado(es ? 'Subiendo la foto del producto…' : 'Uploading product photo…');
    const r = await subirFoto(token, f);
    setOcupado(null);
    if (!r.ok) return setError(r);
    setFotoProducto({ url: r.data.url, vista: URL.createObjectURL(f) });
  };

  const calcular = async () => {
    const p = pedido();
    if (!p) return;
    setError(null);
    setPrecio(null);
    setOcupado(es ? 'Calculando el costo…' : 'Getting the price…');
    const r = await cotizar(token, p);
    setOcupado(null);
    if (!r.ok) return setError(r);
    setPrecio(r.data.tokens);
    setPaso(4);
  };

  const lanzar = async () => {
    const p = pedido();
    if (!p || precio === null) return;
    setError(null);
    setOcupado(es ? 'Enviando tu video…' : 'Sending your video…');
    const r = await generar(token, p, precio);
    setOcupado(null);
    if (!r.ok) {
      if (r.status === 409) void calcular();
      return setError(r);
    }
    const v: VideoIA = { ficha: r.data.ficha, fecha: new Date().toISOString(), producto, gancho: guion.gancho, estado: 'en_proceso', etapa: r.data.etapa, tokens: r.data.tokens };
    setVideo(v);
    guardarVideos([v, ...misVideos()]);
    setPaso(5);
  };

  const listos = propios.filter((a) => a.estado === 'completed');
  const elegido = (a: PedidoVideo['avatar']) => JSON.stringify(a) === JSON.stringify(avatar);

  let cuerpo: React.ReactNode;
  if (!ops) cuerpo = error ? null : <Loader2 className="mx-auto my-10 animate-spin text-accent" size={26} />;
  else if (!ops.disponible)
    cuerpo = (
      <p className="rounded-2xl bg-secondary/60 p-4 text-sm text-primary">
        {es ? 'Los videos con IA todavía no están activos en la app. Escríbenos y los activamos para tu cuenta.' : 'AI videos are not active yet.'}
      </p>
    );
  else if (paso === 1)
    cuerpo = (
      <div className="space-y-3">
        <p className="text-sm font-bold text-primary">{es ? '¿Quién va a salir en el video?' : 'Who will be in the video?'}</p>
        <div className="flex rounded-full bg-secondary/60 p-1 text-xs font-bold">
          <button type="button" onClick={() => setPestana('listos')} className={`flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-2 ${pestana === 'listos' ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'}`}>
            <Users size={14} /> {es ? 'Avatares listos' : 'Ready avatars'}
          </button>
          <button type="button" onClick={() => setPestana('propio')} className={`flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-2 ${pestana === 'propio' ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'}`}>
            <UserRound size={14} /> {es ? 'Mi propio avatar' : 'My own avatar'}
          </button>
        </div>

        {pestana === 'listos' && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ops.avatares.map((a) => {
              const v = { tipo: 'listo' as const, id: a.id };
              return (
                <button key={a.id} type="button" onClick={() => setAvatar(v)} className={`tap-scale-sm rounded-2xl border-2 p-3 text-left ${elegido(v) ? 'border-accent bg-orange-50' : 'border-gray-100 bg-white'}`}>
                  <span className="text-3xl">{a.emoji}</span>
                  <span className="mt-1 block text-sm font-black text-primary">{a.nombre}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{a.descripcion}</span>
                </button>
              );
            })}
          </div>
        )}

        {pestana === 'propio' && (
          <div className="space-y-3">
            {propios.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {propios.map((a) => {
                  const v = { tipo: 'propio' as const, ficha: a.ficha };
                  const listo = a.estado === 'completed';
                  return (
                    <button
                      key={a.ficha}
                      type="button"
                      disabled={!listo}
                      onClick={() => setAvatar(v)}
                      className={`tap-scale-sm flex items-center gap-2 rounded-2xl border-2 p-2.5 text-left disabled:opacity-70 ${elegido(v) ? 'border-accent bg-orange-50' : 'border-gray-100 bg-white'}`}
                    >
                      {a.miniatura ? <img src={a.miniatura} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary"><UserRound size={18} /></span>}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-black text-primary">{a.nombre}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {listo ? (es ? 'Listo' : 'Ready') : a.estado === 'failed' ? (es ? 'Falló (tokens devueltos)' : 'Failed') : es ? 'Entrenando… (5-15 min)' : 'Training…'}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="rounded-2xl border border-gray-100 bg-white p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-black text-primary">
                <Camera size={16} className="text-accent" /> {es ? 'Crear mi avatar con mis fotos' : 'Create my avatar from photos'}
              </p>
              <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-xs text-muted-foreground">
                <li>{es ? 'Sube de 5 a 15 fotos tuyas (mínimo 3): de frente, de lado, sonriendo, con distinta luz y ropa.' : 'Upload 5 to 15 photos of yourself (at least 3).'}</li>
                <li>{es ? 'Que se vea bien la cara, sin gafas oscuras ni filtros, y que salgas solo/a.' : 'Face clearly visible, no filters, only you.'}</li>
                <li>{es ? `Entrenarlo cuesta ${ops.tokensAvatar} tokens y tarda entre 5 y 15 minutos. Queda guardado para todos tus videos.` : `Training costs ${ops.tokensAvatar} tokens and takes 5-15 min.`}</li>
              </ol>
              <input
                value={nombreNuevo}
                onChange={(e) => setNombreNuevo(e.target.value)}
                maxLength={60}
                placeholder={es ? 'Nombre del avatar (ej.: Yo en la tienda)' : 'Avatar name'}
                className="mt-3 w-full rounded-xl border-[1.5px] border-gray-200 bg-secondary/40 px-3 py-2.5 text-sm font-semibold text-primary outline-none focus:border-accent"
              />
              <div className="mt-2">
                <SubirFotos multiple es={es} onArchivos={(f) => setFotosNuevo((x) => [...x, ...f].slice(0, 20))}>
                  {fotosNuevo.length ? (es ? `${fotosNuevo.length} foto(s) elegidas · agregar más` : `${fotosNuevo.length} photo(s) · add more`) : es ? 'Elegir mis fotos' : 'Choose my photos'}
                </SubirFotos>
              </div>
              {fotosNuevo.length > 0 && (
                <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
                  {fotosNuevo.map((f, i) => (
                    <div key={i} className="relative flex-shrink-0">
                      <img src={URL.createObjectURL(f)} alt="" className="h-16 w-16 rounded-xl object-cover" />
                      <button type="button" aria-label={es ? 'Quitar' : 'Remove'} onClick={() => setFotosNuevo((x) => x.filter((_, j) => j !== i))} className="absolute -right-1 -top-1 rounded-full bg-black/70 p-0.5 text-white">
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={Boolean(ocupado) || fotosNuevo.length < 3 || nombreNuevo.trim().length < 2}
                onClick={() => void entrenar()}
                className="tap-scale mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                <Sparkles size={15} /> {es ? `Entrenar mi avatar · ${ops.tokensAvatar} tokens` : `Train my avatar · ${ops.tokensAvatar} tokens`}
              </button>
              {listos.length === 0 && propios.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">{es ? 'Mientras tu avatar se entrena puedes cerrar esto y volver luego: queda guardado.' : 'You can close this and come back later.'}</p>
              )}
            </div>
          </div>
        )}

        <button type="button" disabled={!avatar} onClick={() => setPaso(2)} className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
          {es ? 'Siguiente: el producto' : 'Next: the product'}
        </button>
      </div>
    );
  else if (paso === 2)
    cuerpo = (
      <div className="space-y-3">
        <p className="text-sm font-bold text-primary">{es ? 'Sube una foto de tu producto' : 'Upload a photo of your product'}</p>
        <p className="text-xs text-muted-foreground">{es ? 'Fondo limpio, buena luz, la etiqueta visible. Así sale igual en el video. Si no tienes, sigue sin foto: la IA lo imagina con la descripción.' : 'Clean background, good light, label visible.'}</p>
        {fotoProducto ? (
          <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3">
            <img src={fotoProducto.vista} alt="" className="h-20 w-20 rounded-xl object-cover" />
            <button type="button" onClick={() => setFotoProducto(null)} className="text-sm font-bold text-accent">
              {es ? 'Cambiar foto' : 'Change photo'}
            </button>
          </div>
        ) : (
          <SubirFotos multiple={false} es={es} onArchivos={(f) => void subirProducto(f[0])}>
            {es ? 'Elegir foto del producto' : 'Choose product photo'}
          </SubirFotos>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={() => setPaso(1)} className="tap-scale-sm rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-primary">
            {es ? 'Atrás' : 'Back'}
          </button>
          <button type="button" disabled={Boolean(ocupado)} onClick={() => setPaso(3)} className="tap-scale inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
            {fotoProducto ? (es ? 'Siguiente: ajustes' : 'Next: settings') : es ? 'Seguir sin foto' : 'Continue without photo'}
          </button>
        </div>
      </div>
    );
  else if (paso === 3)
    cuerpo = (
      <div className="space-y-4">
        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-bold text-primary">
            {es ? 'Duración' : 'Length'} <span className="text-accent">{duracion} s</span>
          </span>
          <input type="range" min={5} max={30} value={duracion} onChange={(e) => setDuracion(Number(e.target.value))} className="mt-2 w-full accent-[#FF5A36]" />
          <span className="mt-1 block text-xs text-muted-foreground">{es ? 'Entre más largo, más cuesta. Los virales de TikTok Shop suelen durar 15 a 30 s.' : 'Longer costs more.'}</span>
        </label>
        <div>
          <span className="mb-1 block text-sm font-bold text-primary">{es ? 'Calidad' : 'Quality'}</span>
          <div className="flex gap-1.5">
            {(['720p', '1080p'] as const).map((r) => (
              <button key={r} type="button" aria-pressed={resolucion === r} onClick={() => setResolucion(r)} className={`tap-scale-sm rounded-full px-4 py-2 text-xs font-bold ${resolucion === r ? 'bg-primary text-white' : 'border border-gray-200 bg-white text-primary'}`}>
                {r === '720p' ? (es ? 'Estándar (720p)' : 'Standard (720p)') : es ? 'Alta (1080p)' : 'High (1080p)'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPaso(2)} className="tap-scale-sm rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-primary">
            {es ? 'Atrás' : 'Back'}
          </button>
          <button type="button" disabled={Boolean(ocupado)} onClick={() => void calcular()} className="tap-scale inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
            {es ? 'Ver el costo' : 'See the price'}
          </button>
        </div>
      </div>
    );
  else if (paso === 4)
    cuerpo = (
      <div className="space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-5 text-center text-white">
          <p className="text-xs font-bold uppercase tracking-wider text-orange-100">{es ? 'Este video cuesta' : 'This video costs'}</p>
          <p className="mt-1 text-4xl font-black">{precio} tokens</p>
          <p className="mt-1 text-xs text-orange-100">
            {duracion} s · 9:16 · {resolucion} · {es ? 'con voz' : 'with voice'}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          {es
            ? 'Se pagan con tokens (no con las consultas gratis del día). Si el video falla o el servicio lo rechaza, te devolvemos los tokens. Tarda entre 2 y 8 minutos.'
            : 'Paid with tokens. If it fails, tokens are refunded. Takes 2-8 minutes.'}
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={() => setPaso(3)} className="tap-scale-sm rounded-full border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-primary">
            {es ? 'Atrás' : 'Back'}
          </button>
          <button type="button" disabled={Boolean(ocupado)} onClick={() => void lanzar()} className="tap-scale inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
            <Video size={17} /> {es ? `Generar mi video · ${precio} tokens` : `Generate · ${precio} tokens`}
          </button>
        </div>
      </div>
    );
  else if (video)
    cuerpo = <EstadoVideo v={video} es={es} token={token} onReintentar={() => setPaso(4)} />;

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-gray-50 p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:rounded-3xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{es ? 'Video con IA' : 'AI video'}</p>
            <p className="line-clamp-2 font-black text-primary">{guion.gancho}</p>
          </div>
          <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar' : 'Close'} className="tap-scale-sm flex-shrink-0 rounded-full bg-white p-2 text-primary shadow-sm">
            <X size={18} />
          </button>
        </div>
        {ops?.disponible && <Pasos paso={paso} es={es} />}
        {cuerpo}
        {ocupado && (
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Loader2 size={15} className="animate-spin text-accent" /> {ocupado}
          </p>
        )}
        {error && (
          <div role="alert" className="mt-3 rounded-2xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
            {error.message}
            {error.status === 402 && (
              <Link href="/tokens" className="ml-1 font-bold underline">
                {es ? 'Comprar tokens' : 'Buy tokens'}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** El avance de un video y, al terminar, el video para ver y descargar. */
export function EstadoVideo({ v, es, token, onReintentar }: { v: VideoIA; es: boolean; token: string | null; onReintentar?: () => void }) {
  const [bajando, setBajando] = useState(false);
  if (v.estado === 'fallo')
    return (
      <div className="space-y-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700">
        <p>{v.motivo ?? (es ? 'El video no se pudo generar. Te devolvimos los tokens.' : 'The video failed. Tokens refunded.')}</p>
        {onReintentar && (
          <button type="button" onClick={onReintentar} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 font-bold text-primary">
            <RefreshCw size={14} /> {es ? 'Intentar de nuevo' : 'Try again'}
          </button>
        )}
      </div>
    );
  if (v.estado === 'en_proceso')
    return (
      <div className="rounded-2xl bg-white p-5 text-center">
        <Loader2 className="mx-auto animate-spin text-accent" size={30} />
        <p className="mt-3 font-black text-primary">
          {v.etapa === 'retrato' ? (es ? 'Creando la imagen de tu avatar…' : 'Creating your avatar image…') : es ? 'Grabando tu video con IA…' : 'Rendering your AI video…'}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {es ? 'Tarda entre 2 y 8 minutos. Puedes cerrar esto: el video queda en "Mis videos IA" y sigue avanzando.' : 'Takes 2-8 minutes. You can close this; it stays in "My AI videos".'}
        </p>
      </div>
    );
  return (
    <div className="space-y-3">
      {v.url && <video src={v.url} controls playsInline className="mx-auto aspect-[9/16] w-full max-w-[300px] rounded-2xl bg-black" />}
      <button
        type="button"
        disabled={bajando}
        onClick={async () => {
          setBajando(true);
          const ok = await descargarVideo(token, v.ficha);
          setBajando(false);
          if (!ok && v.url) window.open(v.url, '_blank', 'noopener');
        }}
        className="tap-scale inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-60"
      >
        {bajando ? <Loader2 size={16} className="animate-spin" /> : <Download size={17} />} {es ? 'Descargar el video' : 'Download the video'}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        {es ? 'Descárgalo pronto: el servicio guarda el archivo 7 días.' : 'Download it soon: the file is kept for 7 days.'}
      </p>
    </div>
  );
}
