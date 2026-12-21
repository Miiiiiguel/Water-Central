import { useEffect, useRef, useState } from 'react';
import { Link } from 'wouter';
import { Camera, Check, Copy, Download, ExternalLink, ImagePlus, Loader2, MapPin, Mic, RefreshCw, Sparkles, Square, Upload, UserRound, Users, Video, Wand2, X } from 'lucide-react';
import { openExternal } from '@/lib/native';
import {
  analizarEstilo, avataresPerdidos, cotizar, crearAvatar, recuperarAvatar, crearVoz, guardarVoces, misVoces, descargarVideo, estadoAvatar, generar, guardarAvatares, guardarVideos, misAvatares, misVideos, opciones, sincronizarMios, subirFoto, trabajo,
  type AvatarPropio, type VozPropia, type EstiloAnalizado, type FondoVideo, type GuionParaVideo, type Opciones, type PedidoVideo, type VideoIA,
} from '@/lib/videoIA';

// Paso a paso para convertir un guion en un video con IA:
//   1. Avatar: uno listo, o el propio entrenado con fotos de la persona.
//   2. Producto: la foto del producto (para que salga tal cual).
//   3. Fondo y ajustes: el fondo (automático, un escenario, una foto del
//      lugar del cliente o el estilo de un video viral) y duración/calidad.
//   4. Costo en tokens → generar → seguir el avance → ver y descargar.

type Paso = 1 | 2 | 3 | 4;

function Pasos({ paso, es }: { paso: Paso | 5; es: boolean }) {
  const nombres = es ? ['Avatar', 'Producto', 'Fondo y ajustes', 'Video'] : ['Avatar', 'Product', 'Background', 'Video'];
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

const TEXTO_PARA_LEER =
  'Hola, soy yo y esta es mi voz. Hoy te quiero contar por qué este producto se volvió parte de mi rutina. Lo probé por primera vez hace unas semanas y, la verdad, no esperaba mucho. Pero desde el primer día noté la diferencia. Es fácil de usar, se siente de buena calidad y el precio vale la pena. Si estás buscando algo que de verdad funcione, te lo recomiendo. Toca el carrito naranja y pídelo hoy; te va a encantar. Gracias por verme, y nos vemos en el próximo video.';

/** "¿Con qué voz habla?": la de la IA, o la propia (clonada con 1-2 min de audio). */
function SeccionVoz({
  es, token, voces, voz, onElegir, onCreada, tokensVoz, ocupado, onError,
}: {
  es: boolean; token: string | null; voces: VozPropia[]; voz: string | null; onElegir: (f: string | null) => void; onCreada: (v: VozPropia) => void;
  tokensVoz: number; ocupado: boolean; onError: (e: { status: number; message: string } | null) => void;
}) {
  const [modo, setModo] = useState<'ia' | 'mia'>(voz ? 'mia' : 'ia');
  const [nombre, setNombre] = useState('');
  const [audio, setAudio] = useState<{ blob: Blob; vista: string; segundos: number | null } | null>(null);
  const [grabando, setGrabando] = useState(false);
  const [seg, setSeg] = useState(0);
  const [permiso, setPermiso] = useState(false);
  const [creando, setCreando] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const archivo = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!grabando) return;
    const id = setInterval(() => setSeg((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [grabando]);

  const grabar = async () => {
    onError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const tipo = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) ?? '';
      const r = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
      const partes: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && partes.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(partes, { type: (r.mimeType || 'audio/webm').split(';')[0] });
        setAudio({ blob, vista: URL.createObjectURL(blob), segundos: null });
      };
      rec.current = r;
      setSeg(0);
      setAudio(null);
      r.start(1000);
      setGrabando(true);
    } catch {
      onError({ status: 0, message: es ? 'No pudimos usar el micrófono. Revisa el permiso del navegador o sube un audio.' : 'Could not use the microphone. Check the browser permission or upload an audio.' });
    }
  };

  const parar = () => {
    rec.current?.stop();
    setGrabando(false);
  };

  const crear = async () => {
    if (!audio || !permiso || nombre.trim().length < 2) return;
    onError(null);
    setCreando(true);
    const r = await crearVoz(token, nombre.trim(), audio.blob);
    setCreando(false);
    if (!r.ok) return onError(r);
    onCreada({ ficha: r.data.ficha, nombre: r.data.nombre, creado: new Date().toISOString() });
    setAudio(null);
    setNombre('');
    setPermiso(false);
  };

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-3.5">
      <p className="text-sm font-bold text-primary">{es ? '¿Con qué voz habla?' : 'Which voice?'}</p>
      <div className="mt-2 flex rounded-full bg-secondary/60 p-1 text-xs font-bold">
        <button type="button" onClick={() => { setModo('ia'); onElegir(null); }} className={`flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-2 ${modo === 'ia' ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'}`}>
          <Sparkles size={13} /> {es ? 'Voz de la IA' : 'AI voice'}
        </button>
        <button type="button" onClick={() => setModo('mia')} className={`flex flex-1 items-center justify-center gap-1 rounded-full px-3 py-2 ${modo === 'mia' ? 'bg-white text-primary shadow-sm' : 'text-muted-foreground'}`}>
          <Mic size={13} /> {es ? 'Mi voz' : 'My voice'}
        </button>
      </div>

      {modo === 'mia' && (
        <div className="mt-3 space-y-3">
          {voces.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {voces.map((v) => (
                <button key={v.ficha} type="button" aria-pressed={voz === v.ficha} onClick={() => onElegir(v.ficha)} className={`tap-scale-sm inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${voz === v.ficha ? 'bg-primary text-white' : 'border border-gray-200 bg-white text-primary'}`}>
                  <Mic size={12} /> {v.nombre}
                </button>
              ))}
            </div>
          )}
          <div className="rounded-xl bg-secondary/40 p-3">
            <p className="text-xs font-black text-primary">{es ? 'Crear mi voz' : 'Create my voice'}</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-[11.5px] text-muted-foreground">
              <li>{es ? 'Graba o sube de 1 a 2 minutos hablando natural, en un lugar silencioso, sin música.' : 'Record or upload 1-2 minutes of natural speech, in a quiet place, no music.'}</li>
              <li>{es ? 'Si no sabes qué decir, lee el texto de abajo con calma.' : 'If unsure what to say, read the text below calmly.'}</li>
              <li>{es ? `Crearla cuesta ${tokensVoz} tokens y tarda unos segundos. Queda guardada para todos tus videos.` : `It costs ${tokensVoz} tokens and takes seconds.`}</li>
            </ol>
            <p className="mt-2 rounded-lg bg-white p-2.5 text-[11.5px] italic leading-relaxed text-primary">{TEXTO_PARA_LEER}</p>
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder={es ? 'Nombre de la voz (ej.: Mi voz)' : 'Voice name'} className="mt-2 w-full rounded-xl border-[1.5px] border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-primary outline-none focus:border-accent" />
            <div className="mt-2 flex gap-2">
              {grabando ? (
                <button type="button" onClick={parar} className="tap-scale-sm inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-red-600 px-4 py-2.5 text-sm font-bold text-white">
                  <Square size={13} fill="currentColor" /> {es ? `Detener · ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')}` : `Stop · ${seg}s`}
                </button>
              ) : (
                <button type="button" onClick={() => void grabar()} className="tap-scale-sm inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white">
                  <Mic size={14} /> {audio ? (es ? 'Grabar de nuevo' : 'Record again') : es ? 'Grabar' : 'Record'}
                </button>
              )}
              <input ref={archivo} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setAudio({ blob: f, vista: URL.createObjectURL(f), segundos: null }); }} />
              <button type="button" disabled={grabando} onClick={() => archivo.current?.click()} className="tap-scale-sm inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-primary disabled:opacity-50">
                <Upload size={14} /> {es ? 'Subir audio' : 'Upload'}
              </button>
            </div>
            {grabando && seg < 45 && <p className="mt-1.5 text-[11px] text-muted-foreground">{es ? 'Sigue hablando: lo ideal es más de un minuto.' : 'Keep talking: over a minute is best.'}</p>}
            {audio && <audio src={audio.vista} controls className="mt-2 w-full" />}
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-[11.5px] text-primary">
              <input type="checkbox" checked={permiso} onChange={(e) => setPermiso(e.target.checked)} className="mt-0.5 h-4 w-4 flex-none accent-[#FF5A36]" />
              <span>{es ? 'Confirmo que esta voz es mía o que tengo permiso de su dueño para clonarla y usarla en videos.' : 'I confirm this is my voice or I have its owner’s permission to clone and use it.'}</span>
            </label>
            <button
              type="button"
              disabled={ocupado || creando || grabando || !audio || !permiso || nombre.trim().length < 2}
              onClick={() => void crear()}
              className="tap-scale mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {creando ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {es ? `Crear mi voz · ${tokensVoz} tokens` : `Create my voice · ${tokensVoz} tokens`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type ModoFondo = FondoVideo['tipo'];

export default function CrearVideoIA({
  guion, producto, idioma, es, token, onCerrar, videoOriginal = null,
}: {
  guion: GuionParaVideo; producto: string; idioma: 'es' | 'en'; es: boolean; token: string | null; onCerrar: () => void;
  /** El video viral del que salió el guion, para tomarle la captura si se quiere replicar su estilo. */
  videoOriginal?: string | null;
}) {
  const [ops, setOps] = useState<Opciones | null>(null);
  const [paso, setPaso] = useState<Paso | 5>(1);
  const [pestana, setPestana] = useState<'listos' | 'propio'>('listos');
  const [avatar, setAvatar] = useState<PedidoVideo['avatar'] | null>(null);
  const [propios, setPropios] = useState<AvatarPropio[]>(() => misAvatares());
  const [nombreNuevo, setNombreNuevo] = useState('');
  const [fotosNuevo, setFotosNuevo] = useState<File[]>([]);
  const [fotoProducto, setFotoProducto] = useState<{ url: string; vista: string } | null>(null);
  const [modoFondo, setModoFondo] = useState<ModoFondo>('auto');
  const [escenario, setEscenario] = useState<string | null>(null);
  const [fotoLugar, setFotoLugar] = useState<{ url: string; vista: string } | null>(null);
  const [estilo, setEstilo] = useState<(EstiloAnalizado & { vista: string }) | null>(null);
  const [voces, setVoces] = useState<VozPropia[]>(() => misVoces());
  const [voz, setVoz] = useState<string | null>(null);
  const [duracion, setDuracion] = useState(() => Math.min(30, Math.max(5, Math.round(guion.duracion_segundos || 15))));
  const [resolucion, setResolucion] = useState<'720p' | '1080p'>('720p');
  const [acento, setAcento] = useState<'colombia' | 'mexico' | 'neutro'>('colombia');
  const [precio, setPrecio] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [video, setVideo] = useState<VideoIA | null>(null);
  const [perdidos, setPerdidos] = useState<Array<{ ref: string; nombre: string; estado: string; miniatura: string | null; creado: string | null }> | null>(null);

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

  // Los avatares y voces guardados en la cuenta (creados en otro celular o
  // por otra cuenta del equipo) se traen al abrir.
  const traerMios = async (quitar: string[] = []) => {
    if (!token) return;
    const r = await sincronizarMios(token, misAvatares(), misVoces(), quitar);
    if (!r.ok) return;
    const locales = misAvatares();
    const avs: AvatarPropio[] = r.data.avatares.map((a) => {
      const l = locales.find((x) => x.ficha === a.ficha);
      return { ficha: a.ficha, nombre: a.nombre, creado: a.creado ?? l?.creado ?? new Date().toISOString(), estado: l?.estado === 'completed' ? 'completed' : a.estado ?? l?.estado ?? 'queued', miniatura: l?.miniatura ?? a.miniatura ?? null, ...(a.compartido ? { compartido: true } : {}) };
    });
    setPropios(avs);
    guardarAvatares(avs);
    setVoces(r.data.voces);
    guardarVoces(r.data.voces);
  };
  useEffect(() => {
    void traerMios();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Los avatares propios que todavía se están entrenando se revisan solos.
  useEffect(() => {
    const pendientes = propios.filter((a) => a.estado !== 'completed' && a.estado !== 'failed');
    if (!pendientes.length) return;
    const revisar = async () => {
      const nuevos = [...propios];
      for (const a of pendientes) {
        const r = await estadoAvatar(token, a.ficha);
        if (r.ok) {
          const i = nuevos.findIndex((x) => x.ficha === a.ficha);
          nuevos[i] = { ...a, estado: r.data.estado, miniatura: r.data.miniatura ?? a.miniatura };
        }
      }
      if (nuevos.some((x, i) => x.estado !== propios[i].estado || x.miniatura !== propios[i].miniatura)) {
        setPropios(nuevos);
        guardarAvatares(nuevos);
      }
    };
    // La primera revisión va de una vez (al abrir), luego cada 15 s.
    const primera = setTimeout(revisar, 500);
    const id = setInterval(revisar, 15_000);
    return () => {
      clearTimeout(primera);
      clearInterval(id);
    };
  }, [propios, token]);

  // El video en curso se revisa cada 10 segundos.
  useEffect(() => {
    if (!video || video.estado !== 'en_proceso') return;
    const id = setInterval(async () => {
      const r = await trabajo(token, video.ficha);
      if (!r.ok) return;
      const d = r.data;
      const nuevo: VideoIA = { ...video, ficha: d.ficha ?? video.ficha, estado: d.estado, etapa: d.etapa ?? video.etapa, url: d.url ?? video.url, vence: d.vence ?? video.vence, motivo: d.motivo ?? null, audio: d.audio ?? video.audio ?? null };
      setVideo(nuevo);
      guardarVideos([nuevo, ...misVideos().filter((x) => x.ficha !== video.ficha)]);
    }, 10_000);
    return () => clearInterval(id);
  }, [video, token]);

  const fondo = (): FondoVideo =>
    modoFondo === 'escenario' && escenario
      ? { tipo: 'escenario', id: escenario }
      : modoFondo === 'foto' && fotoLugar
        ? { tipo: 'foto', url: fotoLugar.url }
        : modoFondo === 'replicar' && estilo
          ? { tipo: 'replicar', ficha: estilo.ficha }
          : { tipo: 'auto' };
  const fondoListo = modoFondo === 'auto' || fondo().tipo !== 'auto';

  const pedido = (): PedidoVideo | null =>
    avatar ? { guion, producto, idioma, avatar, fotoProducto: fotoProducto?.url ?? null, fondo: fondo(), voz, duracion, resolucion, acento: idioma === 'en' ? 'eeuu' : acento } : null;

  const vozCreada = (v: VozPropia) => {
    const lista = [v, ...voces];
    setVoces(lista);
    guardarVoces(lista);
    setVoz(v.ficha);
  };

  const subirLugar = async (f: File) => {
    setError(null);
    setOcupado(es ? 'Subiendo la foto del lugar…' : 'Uploading the place photo…');
    const r = await subirFoto(token, f);
    setOcupado(null);
    if (!r.ok) return setError(r);
    setFotoLugar({ url: r.data.url, vista: URL.createObjectURL(f) });
  };

  const analizar = async (f: File) => {
    setError(null);
    setOcupado(es ? 'Analizando el estilo del video…' : 'Analyzing the video style…');
    const r = await analizarEstilo(token, f);
    setOcupado(null);
    if (!r.ok) return setError(r);
    setEstilo({ ...r.data, vista: URL.createObjectURL(f) });
  };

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
    if (voz && r.data.duracion) setDuracion(r.data.duracion);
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
    const v: VideoIA = { ficha: r.data.ficha, fecha: new Date().toISOString(), producto, gancho: guion.gancho, estado: 'en_proceso', etapa: r.data.etapa, tokens: r.data.tokens, audio: null };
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
        {ops.sinCreditos
          ? es
            ? 'En este momento no hay créditos para crear videos ni avatares con IA. Vuelve a intentarlo más tarde.'
            : 'There are no credits right now to create AI videos or avatars. Please try again later.'
          : es
            ? 'Los videos con IA todavía no están activos en la app. Escríbenos y los activamos para tu cuenta.'
            : 'AI videos are not active yet.'}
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
                  // Más de una hora entrenando ya no es normal (tarda 5-15 min).
                  const atascado = !listo && a.estado !== 'failed' && Date.now() - Date.parse(a.creado) > 60 * 60_000;
                  const quitar = () => {
                    const lista = propios.filter((x) => x.ficha !== a.ficha);
                    setPropios(lista);
                    guardarAvatares(lista);
                    if (elegido(v)) setAvatar(null);
                    void traerMios([a.ficha]);
                  };
                  return (
                    <div key={a.ficha} className="relative">
                    <button
                      type="button"
                      disabled={!listo}
                      onClick={() => setAvatar(v)}
                      className={`tap-scale-sm flex w-full items-center gap-2 rounded-2xl border-2 p-2.5 pr-7 text-left disabled:opacity-70 ${elegido(v) ? 'border-accent bg-orange-50' : 'border-gray-100 bg-white'}`}
                    >
                      {a.miniatura ? <img src={a.miniatura} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary"><UserRound size={18} /></span>}
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-black text-primary">{a.nombre}</span>
                        {a.compartido && <span className="block text-[10px] font-bold uppercase tracking-wide text-accent">{es ? 'Del equipo' : 'Team'}</span>}
                        <span className="block text-[11px] text-muted-foreground">
                          {listo
                            ? es ? 'Listo' : 'Ready'
                            : a.estado === 'failed'
                              ? es ? 'Falló (tokens devueltos)' : 'Failed'
                              : atascado
                                ? es ? 'Tarda más de lo normal: lo estamos revisando' : 'Taking longer than usual'
                                : es ? 'Entrenando… (5-15 min)' : 'Training…'}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={quitar}
                      aria-label={es ? `Quitar ${a.nombre}` : `Remove ${a.nombre}`}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
                    >
                      <X size={13} />
                    </button>
                    </div>
                  );
                })}
              </div>
            )}
            {ops.equipo && (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-white p-3">
                {perdidos === null ? (
                  <button
                    type="button"
                    disabled={Boolean(ocupado)}
                    onClick={async () => {
                      setError(null);
                      setOcupado(es ? 'Buscando avatares guardados…' : 'Looking for saved avatars…');
                      const r = await avataresPerdidos(token);
                      setOcupado(null);
                      if (!r.ok) return setError(r);
                      setPerdidos(r.data.avatares);
                    }}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-bold text-accent"
                  >
                    <RefreshCw size={13} /> {es ? 'Recuperar un avatar que ya entrenamos' : 'Recover an avatar we already trained'}
                  </button>
                ) : perdidos.length === 0 ? (
                  <p className="text-center text-xs text-muted-foreground">{es ? 'No hay más avatares guardados para recuperar: ya están todos en la lista.' : 'Nothing else to recover.'}</p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-primary">{es ? 'Avatares entrenados que no están en la lista:' : 'Trained avatars not in the list:'}</p>
                    {perdidos.map((p) => (
                      <div key={p.ref} className="flex items-center gap-2">
                        {p.miniatura ? <img src={p.miniatura} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary"><UserRound size={15} /></span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-primary">{p.nombre}</span>
                          <span className="block text-[11px] text-muted-foreground">
                            {p.estado === 'completed' ? (es ? 'Listo' : 'Ready') : p.estado === 'failed' ? (es ? 'Falló' : 'Failed') : es ? 'Entrenando' : 'Training'}
                            {p.creado ? ` · ${new Date(p.creado).toLocaleDateString(es ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' })}` : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(ocupado) || p.estado === 'failed'}
                          onClick={async () => {
                            setError(null);
                            setOcupado(es ? 'Recuperando el avatar…' : 'Recovering the avatar…');
                            const r = await recuperarAvatar(token, p.ref);
                            if (!r.ok) {
                              setOcupado(null);
                              return setError(r);
                            }
                            await traerMios();
                            setOcupado(null);
                            setPerdidos((l) => (l ?? []).filter((x) => x.ref !== p.ref));
                          }}
                          className="tap-scale-sm shrink-0 cursor-pointer rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {es ? 'Agregar' : 'Add'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
            {fotoProducto ? (es ? 'Siguiente: fondo y ajustes' : 'Next: background') : es ? 'Seguir sin foto' : 'Continue without photo'}
          </button>
        </div>
      </div>
    );
  else if (paso === 3)
    cuerpo = (
      <div className="space-y-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-3.5">
          <p className="text-sm font-bold text-primary">{es ? '¿Dónde se graba el video?' : 'Where is the video filmed?'}</p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                ['auto', Sparkles, es ? 'Automático' : 'Automatic', es ? 'La IA elige' : 'AI picks'],
                ['escenario', MapPin, es ? 'Escenario' : 'Setting', es ? 'Cocina, baño, tienda…' : 'Kitchen, store…'],
                ['foto', Camera, es ? 'Mi lugar' : 'My place', es ? 'Con una foto tuya' : 'From your photo'],
                ['replicar', Copy, es ? 'Igual al viral' : 'Like the viral', es ? 'Fondo, luz y cámara' : 'Set, light, camera'],
              ] as Array<[ModoFondo, typeof Sparkles, string, string]>
            ).map(([m, Icono, t, d]) => (
              <button
                key={m}
                type="button"
                aria-pressed={modoFondo === m}
                onClick={() => setModoFondo(m)}
                className={`tap-scale-sm rounded-2xl border-2 p-2.5 text-left ${modoFondo === m ? 'border-accent bg-orange-50' : 'border-gray-100 bg-white'}`}
              >
                <Icono size={16} className="text-accent" />
                <span className="mt-1 block text-xs font-black text-primary">{t}</span>
                <span className="block text-[10.5px] leading-snug text-muted-foreground">{d}</span>
              </button>
            ))}
          </div>

          {modoFondo === 'auto' && (
            <p className="mt-2.5 text-xs text-muted-foreground">
              {es ? 'Con un avatar listo se usa su escenario (Sofía en su cocina, Valentina en el gimnasio…); con tu avatar, un ambiente casero con luz natural.' : 'Uses the avatar’s own setting.'}
            </p>
          )}

          {modoFondo === 'escenario' && (
            <div className="mt-2.5">
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {(ops?.escenarios ?? []).map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-pressed={escenario === e.id}
                    onClick={() => setEscenario(e.id)}
                    className={`tap-scale-sm flex flex-col items-center gap-0.5 rounded-xl border-2 px-1.5 py-2 text-[11px] font-bold ${escenario === e.id ? 'border-accent bg-orange-50 text-accent' : 'border-gray-100 bg-white text-primary'}`}
                  >
                    <span className="text-xl">{e.emoji}</span>
                    {es ? e.es : e.en}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{es ? 'Usa siempre el mismo escenario y todos los videos de tu marca se verán de la misma familia.' : 'Use the same setting for a consistent brand look.'}</p>
            </div>
          )}

          {modoFondo === 'foto' && (
            <div className="mt-2.5 space-y-2">
              <p className="text-xs text-muted-foreground">
                {es ? 'Sube una foto de tu tienda, bodega, estudio o casa, horizontal o vertical, con buena luz y sin personas. El video se graba en ese lugar.' : 'Upload a photo of your store, studio or home, well lit and without people.'}
              </p>
              {fotoLugar ? (
                <div className="flex items-center gap-3 rounded-xl bg-secondary/40 p-2.5">
                  <img src={fotoLugar.vista} alt="" className="h-20 w-28 rounded-lg object-cover" />
                  <button type="button" onClick={() => setFotoLugar(null)} className="text-sm font-bold text-accent">
                    {es ? 'Cambiar foto' : 'Change photo'}
                  </button>
                </div>
              ) : (
                <SubirFotos multiple={false} es={es} onArchivos={(f) => void subirLugar(f[0])}>
                  {es ? 'Elegir foto del lugar' : 'Choose place photo'}
                </SubirFotos>
              )}
            </div>
          )}

          {modoFondo === 'replicar' && (
            <div className="mt-2.5 space-y-2">
              {ops?.analisisEstilo === false ? (
                <p className="rounded-xl bg-secondary/60 p-3 text-xs text-primary">{es ? 'El análisis de videos todavía no está disponible.' : 'Video analysis is not available yet.'}</p>
              ) : (
                <>
                  <ol className="list-decimal space-y-0.5 pl-5 text-xs text-muted-foreground">
                    <li>
                      {es ? 'Abre el video viral, páusalo en una toma donde se vea bien el fondo y la luz, y toma una captura de pantalla.' : 'Open the viral video, pause on a shot that shows the background and light, and take a screenshot.'}
                      {videoOriginal && (
                        <button type="button" onClick={() => void openExternal(videoOriginal)} className="ml-1 inline-flex items-center gap-0.5 font-bold text-accent hover:underline">
                          {es ? 'Abrir el video' : 'Open the video'} <ExternalLink size={11} />
                        </button>
                      )}
                    </li>
                    <li>{es ? 'Súbela aquí: analizamos el escenario, la iluminación, el encuadre, la cámara y los colores (1 consulta).' : 'Upload it: we analyze setting, lighting, framing, camera and colors (1 lookup).'}</li>
                    <li>{es ? 'Tu video se graba con ese mismo estilo, con tu avatar y tu producto. No usamos las imágenes ni la cara del otro creador.' : 'Your video is filmed in that same style, with your avatar and product. We never use the other creator’s footage or face.'}</li>
                  </ol>
                  {estilo ? (
                    <div className="rounded-xl bg-secondary/40 p-2.5">
                      <div className="flex gap-3">
                        <img src={estilo.vista} alt="" className="h-28 w-16 flex-none rounded-lg object-cover" />
                        <div className="min-w-0 text-xs">
                          <p className="flex items-center gap-1 font-black text-primary">
                            <Wand2 size={13} className="text-accent" /> {es ? 'Así se va a ver tu video' : 'How your video will look'}
                          </p>
                          <p className="mt-0.5 text-muted-foreground">{estilo.resumen}</p>
                          <ul className="mt-1.5 space-y-0.5 text-[11px] text-primary">
                            <li><b>{es ? 'Escenario' : 'Setting'}:</b> {estilo.detalle.escenario}</li>
                            <li><b>{es ? 'Luz' : 'Light'}:</b> {estilo.detalle.iluminacion}</li>
                            <li><b>{es ? 'Encuadre' : 'Framing'}:</b> {estilo.detalle.encuadre}</li>
                            <li><b>{es ? 'Cámara' : 'Camera'}:</b> {estilo.detalle.camara}</li>
                            <li><b>{es ? 'Colores' : 'Colors'}:</b> {estilo.detalle.colores}</li>
                          </ul>
                        </div>
                      </div>
                      <button type="button" onClick={() => setEstilo(null)} className="mt-2 text-xs font-bold text-accent">
                        {es ? 'Analizar otra captura' : 'Analyze another screenshot'}
                      </button>
                    </div>
                  ) : (
                    <SubirFotos multiple={false} es={es} onArchivos={(f) => void analizar(f[0])}>
                      {es ? 'Subir captura del video viral' : 'Upload viral video screenshot'}
                    </SubirFotos>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {ops?.voz && (
          <SeccionVoz es={es} token={token} voces={voces} voz={voz} onElegir={setVoz} onCreada={vozCreada} tokensVoz={ops.tokensVoz ?? 3} ocupado={Boolean(ocupado)} onError={setError} />
        )}

        {voz ? (
          <p className="rounded-xl bg-secondary/50 px-3 py-2 text-xs text-primary">
            {es ? 'Con tu voz, el video dura lo que tardas en decir el guion (máximo 30 s). Lo verás en el costo.' : 'With your voice, the video lasts as long as the script takes to say (max 30 s).'}
          </p>
        ) : (
        <label className="block">
          <span className="flex items-baseline justify-between text-sm font-bold text-primary">
            {es ? 'Duración' : 'Length'} <span className="text-accent">{duracion} s</span>
          </span>
          <input type="range" min={5} max={30} value={duracion} onChange={(e) => setDuracion(Number(e.target.value))} className="mt-2 w-full accent-[#FF5A36]" />
          <span className="mt-1 block text-xs text-muted-foreground">{es ? 'Entre más largo, más cuesta. Los virales de TikTok Shop suelen durar 15 a 30 s.' : 'Longer costs more.'}</span>
        </label>
        )}
        {!voz && idioma === 'es' && (
          <div>
            <span className="mb-1 block text-sm font-bold text-primary">{es ? 'Acento de la voz' : 'Voice accent'}</span>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['colombia', es ? 'Colombiano' : 'Colombian'],
                ['mexico', es ? 'Mexicano' : 'Mexican'],
                ['neutro', es ? 'Latino neutro' : 'Neutral Latin'],
              ] as const).map(([id, nombre]) => (
                <button key={id} type="button" aria-pressed={acento === id} onClick={() => setAcento(id)} className={`tap-scale-sm rounded-full px-4 py-2 text-xs font-bold ${acento === id ? 'bg-primary text-white' : 'border border-gray-200 bg-white text-primary'}`}>
                  {nombre}
                </button>
              ))}
            </div>
            <span className="mt-1 block text-xs text-muted-foreground">
              {es ? 'Para que el acento salga exacto siempre, usa "Mi voz": el video habla con tu propia voz.' : 'For an exact accent every time, use "My voice".'}
            </span>
          </div>
        )}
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
          <button type="button" disabled={Boolean(ocupado) || !fondoListo} onClick={() => void calcular()} className="tap-scale inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-bold text-white disabled:opacity-50">
            {fondoListo ? (es ? 'Ver el costo' : 'See the price') : es ? 'Completa el fondo' : 'Finish the background'}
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
            {duracion} s · 9:16 · {resolucion} · {voz ? (es ? 'con tu voz' : 'with your voice') : es ? 'con voz' : 'with voice'}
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
          {v.etapa === 'retrato'
            ? es ? 'Creando la imagen de tu avatar…' : 'Creating your avatar image…'
            : v.etapa === 'labios'
              ? es ? 'Sincronizando los labios con tu voz…' : 'Syncing the lips to your voice…'
              : es ? 'Grabando tu video con IA…' : 'Rendering your AI video…'}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {es ? 'Tarda entre 2 y 8 minutos. Puedes cerrar esto: el video queda en "Mis videos IA" y sigue avanzando.' : 'Takes 2-8 minutes. You can close this; it stays in "My AI videos".'}
        </p>
      </div>
    );
  return (
    <div className="space-y-3">
      {v.motivo && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{v.motivo}</p>}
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
      {v.audio && (
        <a href={v.audio} target="_blank" rel="noopener noreferrer" download="voz-easycomex.wav" className="tap-scale-sm flex w-full items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-bold text-primary">
          <Mic size={15} /> {es ? 'Descargar el audio con tu voz' : 'Download the audio with your voice'}
        </a>
      )}
      <p className="text-center text-xs text-muted-foreground">
        {es ? 'Descárgalo pronto: el servicio guarda el archivo 7 días.' : 'Download it soon: the file is kept for 7 days.'}
      </p>
    </div>
  );
}
