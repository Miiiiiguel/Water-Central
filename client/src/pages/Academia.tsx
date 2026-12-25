import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowLeft, ArrowRight, Award, BadgeCheck, Camera, Check, ChevronDown, Clock, Expand, Flame, GraduationCap, Lightbulb, Lock, Loader2, Play, PlayCircle, RotateCcw, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { escenarioPara, urlFoto, visualesDe, type IdEscenario } from '@/components/academia/escenarios';
import { cargarAcademia, enviarExamen, marcarLeccion, ErrorGuardado, guardarPendiente, leerPendientes, quitarPendiente, subirPendientes, unirHechas, type Pendiente, type Resumen, verificarCertificado, type Academia as Datos, type Bloque, type Certificado, type Leccion, type Modulo, type ResultadoExamen, avanceVideo, enviarRepaso, esActividad, logrosDe, ultimoVideo, type Escena, type Logro } from '@/lib/academia';
import { checkoutMessage, fetchCatalog, startCheckout } from '@/lib/checkout';
import { trackInitiateCheckout } from '@/lib/analytics';
import { isNative, openExternal } from '@/lib/native';
import CheckoutSheet, { type CheckoutItem } from '@/components/CheckoutSheet';
import { AccionesCertificado, TarjetaCertificado } from '@/components/academia/Certificado';
import Reproductor, { desbloquearAudio } from '@/components/academia/Reproductor';

// La Academia Easycomex: TikTok Shop desde cero (gratis), «Qué vender» y Amazon.
// Cada módulo termina en una evaluación y un certificado de Easycomex. Todo
// se estudia aquí; lo único que sale es, ya aprobado el módulo de TikTok,
// el botón a la certificación oficial de TikTok (que solo entrega TikTok).

function Encabezado({ es }: { es: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl print:hidden">
      <div className="container flex h-16 items-center justify-between gap-3 md:h-20">
        <Link href="/" className="tap-scale-sm flex items-center gap-2 py-2 font-logo text-xl tracking-tight md:text-2xl">
          <ArrowLeft size={18} className="text-muted-foreground" />
          <span>
            <span className="text-accent">easy</span>
            <span className="text-primary">comex</span>
          </span>
        </Link>
        <Link href="/academia" className="rounded-full border border-gray-200 bg-secondary/60 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
          {es ? 'Academia' : 'Academy'}
        </Link>
      </div>
    </header>
  );
}

type BloqueCaptura = Extract<Bloque, { t: 'captura' }>;

/** Una captura real con su fuente. Si es larga, se ve el comienzo y se abre completa al tocarla. */
function Captura({ b }: { b: BloqueCaptura }) {
  const [abierta, setAbierta] = useState(false);
  const [larga, setLarga] = useState(false);
  useEffect(() => {
    if (!abierta) return;
    const cerrar = (ev: KeyboardEvent) => ev.key === 'Escape' && setAbierta(false);
    window.addEventListener('keydown', cerrar);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', cerrar);
      document.body.style.overflow = '';
    };
  }, [abierta]);
  return (
    <figure className="mx-auto max-w-sm">
      <button
        type="button"
        onClick={() => setAbierta(true)}
        className="relative block w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
        aria-label={`Ver captura completa: ${b.pie}`}
      >
        <img
          src={b.src}
          alt={b.pie}
          loading="lazy"
          className="block max-h-[440px] w-full object-cover object-top"
          onLoad={(ev) => {
            const im = ev.currentTarget;
            setLarga(im.naturalHeight / im.naturalWidth > 440 / Math.max(1, im.clientWidth));
          }}
        />
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold text-white">
          <Camera size={12} /> Captura real
        </span>
        {larga && (
          <span className="absolute inset-x-0 bottom-0 flex items-end justify-center bg-gradient-to-t from-white via-white/90 to-transparent pb-2.5 pt-12 text-xs font-bold text-primary">
            <Expand size={13} className="mr-1" /> Toca para verla completa
          </span>
        )}
      </button>
      <figcaption className="mt-2 text-sm leading-snug text-foreground/90">
        {b.pie}
        <span className="mt-1 block text-xs text-muted-foreground">
          Fuente: {b.fuente} · captura del {b.fecha}
        </span>
      </figcaption>
      {abierta && (
        <div role="dialog" aria-modal="true" aria-label={b.pie} className="fixed inset-0 z-[60] overflow-y-auto bg-black/90 px-3 pb-10 pt-[max(56px,env(safe-area-inset-top))]" onClick={() => setAbierta(false)}>
          <button type="button" aria-label="Cerrar" className="fixed right-3 top-[max(12px,env(safe-area-inset-top))] rounded-full bg-white p-2 text-primary shadow-lg">
            <X size={20} />
          </button>
          <img src={b.src} alt={b.pie} className="mx-auto block w-full max-w-md rounded-xl bg-white" />
          <p className="mx-auto mt-3 max-w-md text-sm text-white/90">
            {b.pie}
            <span className="mt-1 block text-xs text-white/60">
              Fuente: {b.fuente} · captura del {b.fecha}
            </span>
          </p>
        </div>
      )}
    </figure>
  );
}

function Contenido({ bloques }: { bloques: Bloque[] }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
      {bloques.map((b, i) => {
        if (b.t === 'p') return <p key={i}>{b.texto}</p>;
        if (b.t === 'lista')
          return (
            <ul key={i} className="space-y-2">
              {b.items.map((it, j) => (
                <li key={j} className="flex gap-2.5">
                  <Check size={16} className="mt-1 shrink-0 text-green-600" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
          );
        if (b.t === 'tip')
          return (
            <p key={i} className="flex gap-2.5 rounded-xl bg-orange-50 p-3 text-sm text-orange-900">
              <Lightbulb size={16} className="mt-0.5 shrink-0" />
              <span>{b.texto}</span>
            </p>
          );
        if (b.t === 'captura') return <Captura key={i} b={b} />;
        const cls = 'tap-scale-sm inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white';
        return (
          <Link key={i} href={b.href} className={cls}>
            {b.texto} <ArrowRight size={14} />
          </Link>
        );
      })}
    </div>
  );
}

// Miniatura tipo video para cada lección, según el tema.
const PORTADAS: Record<IdEscenario, [string, string]> = {
  feed: ['📱', 'from-fuchsia-500 to-purple-700'],
  tienda: ['🛒', 'from-orange-400 to-rose-600'],
  busqueda: ['🔎', 'from-sky-400 to-indigo-600'],
  anuncios: ['📈', 'from-amber-400 to-orange-600'],
  envio: ['✈️', 'from-cyan-400 to-blue-700'],
  dinero: ['💰', 'from-emerald-400 to-green-700'],
  datos: ['📊', 'from-indigo-400 to-violet-700'],
  resenas: ['⭐', 'from-yellow-400 to-amber-600'],
  calendario: ['📅', 'from-rose-400 to-red-600'],
  mundo: ['🌎', 'from-teal-400 to-sky-700'],
  marca: ['🛡️', 'from-blue-400 to-indigo-700'],
  ia: ['✨', 'from-violet-400 to-purple-800'],
  idea: ['💡', 'from-orange-400 to-pink-600'],
};

function FilaLeccion({
  l,
  n,
  m,
  hecha,
  abierta,
  onAbrir,
  onMarcar,
  onVer,
  guardando,
  puedeMarcar,
  es,
}: {
  l: Leccion;
  n: number;
  m: Modulo;
  hecha: boolean;
  abierta: boolean;
  onAbrir: () => void;
  onMarcar: () => void;
  onVer: () => void;
  guardando: boolean;
  puedeMarcar: boolean;
  es: boolean;
}) {
  const avance = l.escenas ? avanceVideo(l.id) : null;
  return (
    <li className="border-t border-gray-100 first:border-t-0">
      <div className="flex items-center gap-2">
      <button type="button" onClick={onAbrir} disabled={m.bloqueado} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 text-left disabled:cursor-default">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
            hecha ? 'bg-green-600 text-white' : m.bloqueado ? 'bg-gray-100 text-gray-400' : 'bg-secondary text-primary'
          }`}
        >
          {hecha ? <Check size={15} /> : m.bloqueado ? <Lock size={13} /> : n}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-sm font-bold ${m.bloqueado ? 'text-gray-500' : 'text-primary'}`}>{l.titulo}</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <Clock size={11} /> {l.minutos} min
            {!hecha && avance && <span className="ml-1 font-bold text-accent">· vas en {Math.round((avance.escena / avance.total) * 100)} %</span>}
          </span>
          {!hecha && avance && (
            <span className="mt-1.5 block h-1 w-28 overflow-hidden rounded-full bg-gray-100">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${(avance.escena / avance.total) * 100}%` }} />
            </span>
          )}
        </span>
        {!m.bloqueado && <ChevronDown size={18} className={`shrink-0 text-muted-foreground transition-transform ${abierta ? 'rotate-180' : ''}`} />}
      </button>
      {l.escenas && (
        <button
          type="button"
          onClick={onVer}
          aria-label={es ? 'Ver lección interactiva' : 'Watch interactive lesson'}
          className={`tap-scale-sm relative flex h-[58px] w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br text-white shadow-md ${PORTADAS[escenarioPara(l.titulo)][1]}`}
        >
          {(() => {
            // Los casos de éxito usan su captura real como miniatura.
            const real = l.bloques?.find((b): b is BloqueCaptura => b.t === 'captura')?.src;
            if (real) return <img src={real} alt="" loading="lazy" className="absolute inset-0 h-full w-full bg-white object-cover object-top opacity-90" />;
            const f = visualesDe([l.titulo])[0]?.foto;
            return f != null ? <img src={urlFoto(f)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80" /> : null;
          })()}
          <span className="relative flex flex-col items-center gap-0.5">
            <span className="text-[16px] leading-none drop-shadow">{PORTADAS[escenarioPara(l.titulo)][0]}</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-primary">
              <Play size={10} className="ml-0.5" fill="currentColor" />
            </span>
          </span>
          {avance && !hecha && (
            <span className="absolute inset-x-0 bottom-0 h-1 bg-black/30">
              <span className="block h-full bg-white" style={{ width: `${(avance.escena / avance.total) * 100}%` }} />
            </span>
          )}
        </button>
      )}
      </div>
      {abierta && l.bloques && (
        <div className="pb-5 pl-11">
          {l.escenas && (
            <button
              type="button"
              onClick={onVer}
              className="tap-scale-sm mb-5 flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-primary to-indigo-800 p-4 text-left text-white"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-500">
                <Play size={20} className="ml-0.5" fill="currentColor" />
              </span>
              <span>
                <span className="block text-sm font-black">{es ? 'Ver la lección interactiva' : 'Watch the interactive lesson'}</span>
                <span className="block text-xs text-indigo-100">
                  {es
                    ? `Video con voz y ${l.escenas.filter(esActividad).length} retos · gana puntos`
                    : `Narrated video with ${l.escenas.filter(esActividad).length} challenges · earn points`}
                </span>
              </span>
            </button>
          )}
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{es ? 'O léela aquí' : 'Or read it here'}</p>
          <Contenido bloques={l.bloques} />
          <div className="mt-5">
            <button
              type="button"
              onClick={onMarcar}
              disabled={guardando}
              className={`tap-scale-sm inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ${
                hecha ? 'border border-gray-200 bg-white text-muted-foreground' : 'bg-green-600 text-white'
              }`}
            >
              {guardando ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {hecha ? (es ? 'Hecha · desmarcar' : 'Done · undo') : es ? 'Marcar como hecha' : 'Mark as done'}
            </button>
            {!puedeMarcar && (
              <Link href="/login?next=/academia" className="text-xs font-bold text-accent underline">
                {es ? 'Se guarda en este teléfono · entra a tu cuenta para no perderlo' : 'Saved on this device · log in to keep it'}
              </Link>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

function Evaluacion({ datos, modulo, token, onCertificado, es }: { datos: Datos; modulo: Modulo; token: string; onCertificado: (c: Certificado) => void; es: boolean }) {
  const [respuestas, setRespuestas] = useState<Record<string, number>>({});
  const [nombre, setNombre] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoExamen | null>(null);
  const preguntas = modulo.examen ?? [];
  const completas = preguntas.every((p) => respuestas[p.id] !== undefined);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const r = await enviarExamen(token, modulo.id, respuestas, nombre);
      setResultado(r);
      if (r.certificado) onCertificado(r.certificado);
      document.getElementById(`evaluacion-${modulo.id}`)?.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  const intentosQuedan = datos.maxIntentosDia - (datos.progreso?.intentosHoy[modulo.id] ?? 0);

  return (
    <section id={`evaluacion-${modulo.id}`} className="mt-6 rounded-3xl border border-orange-100 bg-orange-50/30 p-5 md:p-7">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500/10 text-accent">
          <Award size={22} />
        </span>
        <div>
          <h3 className="text-xl font-black text-primary">{es ? 'Evaluación final' : 'Final assessment'}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {es
              ? `${preguntas.length} preguntas. Apruebas con ${datos.aprobarCon} correctas y recibes al instante tu certificado «${modulo.certificado}». Tienes ${datos.maxIntentosDia} intentos por día.`
              : `${preguntas.length} questions. Pass with ${datos.aprobarCon} correct answers and get your certificate instantly. ${datos.maxIntentosDia} attempts per day.`}
          </p>
        </div>
      </div>

      {resultado && !resultado.aprobado && (
        <div className="mt-5 flex gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
          <XCircle size={18} className="mt-0.5 shrink-0" />
          <p>
            {es
              ? `Sacaste ${resultado.aciertos} de ${resultado.total}. Necesitas ${datos.aprobarCon}. Revisa las preguntas marcadas en rojo, repasa las lecciones y vuelve a intentarlo.`
              : `You got ${resultado.aciertos} of ${resultado.total}. You need ${datos.aprobarCon}. Check the questions marked in red and try again.`}
          </p>
        </div>
      )}

      <ol className="mt-6 space-y-6">
        {preguntas.map((p, i) => {
          const fallo = resultado && !resultado.aprobado && resultado.falladas.includes(p.id);
          return (
            <li key={p.id} className={`rounded-2xl p-1 ${fallo ? 'ring-2 ring-red-300' : ''}`}>
              <p className="text-sm font-bold text-primary">
                {i + 1}. {p.texto}
              </p>
              <div className="mt-2.5 grid gap-2">
                {p.opciones.map((o, j) => (
                  <label
                    key={j}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${
                      respuestas[p.id] === j ? 'border-accent bg-orange-50 font-semibold text-primary' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name={p.id}
                      checked={respuestas[p.id] === j}
                      onChange={() => setRespuestas((r) => ({ ...r, [p.id]: j }))}
                      className="accent-orange-500"
                    />
                    {o}
                  </label>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 rounded-2xl bg-secondary/50 p-4">
        <label className="block text-sm font-bold text-primary" htmlFor="nombre-certificado">
          {es ? 'Tu nombre completo, como saldrá en el certificado' : 'Your full name, as it will appear on the certificate'}
        </label>
        <input
          id="nombre-certificado"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={80}
          placeholder={es ? 'Ej.: María Fernanda Gómez' : 'E.g. Maria Gomez'}
          className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-base outline-none focus:border-accent"
        />
      </div>

      {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}
      <button
        type="button"
        onClick={() => void enviar()}
        disabled={!completas || nombre.trim().length < 3 || enviando || intentosQuedan <= 0}
        className="tap-scale-sm mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-base font-bold text-white disabled:opacity-50 sm:w-auto"
      >
        {enviando ? <Loader2 size={17} className="animate-spin" /> : <BadgeCheck size={17} />}
        {es ? 'Enviar y obtener mi certificado' : 'Submit and get my certificate'}
      </button>
      {!completas && <p className="mt-2 text-xs text-muted-foreground">{es ? 'Responde todas las preguntas para enviar.' : 'Answer every question to submit.'}</p>}
      {intentosQuedan <= 0 && <p className="mt-2 text-xs text-red-600">{es ? 'Ya usaste los intentos de hoy. Vuelve mañana.' : 'No attempts left today. Come back tomorrow.'}</p>}
    </section>
  );
}

/** /academia/certificado/:codigo — la verificación pública de un certificado. */
function Verificacion({ codigo, es }: { codigo: string; es: boolean }) {
  const [c, setC] = useState<Certificado | null | undefined>(undefined);
  useEffect(() => {
    verificarCertificado(codigo)
      .then(setC)
      .catch(() => setC(null));
  }, [codigo]);

  return (
    <div className="container py-8 md:py-12">
      {c === undefined && (
        <p className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="animate-spin" size={18} /> {es ? 'Verificando…' : 'Verifying…'}
        </p>
      )}
      {c === null && (
        <div className="mx-auto max-w-md rounded-3xl border border-gray-100 p-8 text-center app-shadow">
          <XCircle className="mx-auto text-red-500" size={36} />
          <p className="mt-3 text-lg font-black text-primary">{es ? 'No encontramos este certificado' : 'Certificate not found'}</p>
          <p className="mt-1 text-sm text-muted-foreground">{es ? `Revisa el código: ${codigo}` : `Check the code: ${codigo}`}</p>
        </div>
      )}
      {c && (
        <div className="space-y-6">
          <p className="mx-auto flex w-fit items-center gap-2 rounded-full bg-green-50 px-4 py-2 text-sm font-bold text-green-800 print:hidden">
            <ShieldCheck size={16} /> {es ? `Certificado válido, emitido por Easycomex a ${c.nombre}` : `Valid certificate issued by Easycomex to ${c.nombre}`}
          </p>
          <TarjetaCertificado c={c} />
          <AccionesCertificado c={c} es={es} />
          <p className="text-center print:hidden">
            <Link href="/academia" className="text-sm font-bold text-accent underline">
              {es ? 'Conoce la Academia Easycomex' : 'Discover the Easycomex Academy'}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}

// El número que lleva el título («0. Antes de empezar…»); si no tiene, su posición.
const numeroDe = (m: Modulo, l: Leccion) => {
  const n = /^(\d+)\./.exec(l.titulo);
  return n ? Number(n[1]) : m.lecciones.findIndex((x) => x.id === l.id) + 1;
};

export default function Academia() {
  const { language } = useLanguage();
  const es = language === 'es';
  const { user, loading: cargandoSesion, getAccessToken } = useAuth();
  const [, params] = useRoute('/academia/certificado/:codigo');
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [precio, setPrecio] = useState<string | null>(null);
  const [hoja, setHoja] = useState<CheckoutItem | null>(null);
  const [comprando, setComprando] = useState(false);
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const [viendo, setViendo] = useState<{ m: Modulo; l: Leccion } | null>(null);
  const [logroNuevo, setLogroNuevo] = useState<Logro | null>(null);
  const [pendientes, setPendientes] = useState<Pendiente[]>(() => leerPendientes());
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (!logroNuevo || viendo) return;
    const t = setTimeout(() => setLogroNuevo(null), 5000);
    return () => clearTimeout(t);
  }, [logroNuevo, viendo]);

  const token = getAccessToken();

  const [guardada, setGuardada] = useState(false);
  const cargar = useCallback(() => {
    setError(null);
    cargarAcademia(token)
      .then(({ guardada: g, ...d }) => {
        setDatos(d);
        setGuardada(Boolean(g));
      })
      .catch((e: Error) => setError(e.message));
  }, [token]);

  // Mostrando la versión guardada: se vuelve a intentar sola cada minuto.
  useEffect(() => {
    if (!guardada) return;
    const t = setInterval(cargar, 60_000);
    return () => clearInterval(t);
  }, [guardada, cargar]);

  useEffect(() => {
    if (params?.codigo || cargandoSesion) return;
    cargar();
  }, [cargar, cargandoSesion, params?.codigo]);

  useEffect(() => {
    void fetchCatalog().then((items) => {
      const it = items.find((x) => x.plan === 'academia');
      if (it) setPrecio(it.displayUsd ?? it.displayCop);
    });
  }, [es]);

  const hechas = useMemo(() => unirHechas(datos?.progreso?.hechas ?? [], pendientes), [datos, pendientes]);

  // Lo que quedó guardado en el dispositivo (sin cuenta o sin conexión) se
  // sube solo apenas hay sesión y conexión.
  const sincronizar = useCallback(async () => {
    if (!token || !leerPendientes().length) return;
    const r = await subirPendientes(token).catch(() => null);
    setPendientes(leerPendientes());
    if (r) actualizarRef.current?.(r);
  }, [token]);
  const actualizarRef = useRef<((r: Resumen) => void) | null>(null);
  useEffect(() => {
    if (datos && token) void sincronizar();
  }, [datos?.progreso, token, sincronizar]);
  useEffect(() => {
    const alVolver = () => void sincronizar();
    window.addEventListener('online', alVolver);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('online', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [sincronizar]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  if (params?.codigo) {
    return (
      <div className="min-h-screen bg-white pb-24 md:pb-0">
        <Encabezado es={es} />
        <Verificacion codigo={params.codigo.toUpperCase()} es={es} />
      </div>
    );
  }

  // Guarda una lección; si no hay cuenta o no hay conexión, queda en el
  // dispositivo y se sube después. Nunca se pierde.
  const guardarLeccion = async (m: Modulo, l: Leccion, hecha: boolean, puntos?: number) => {
    const local = () => {
      setPendientes(guardarPendiente({ modulo: m.id, leccion: l.id, hecha, puntos }));
    };
    if (!token) {
      local();
      return;
    }
    try {
      actualizar(await marcarLeccion(token, m.id, l.id, hecha, puntos));
      // Si había algo pendiente de esa lección, ya quedó en el servidor.
      if (pendientes.some((x) => x.leccion === l.id)) setPendientes(quitarPendiente(l.id));
    } catch (e) {
      if (e instanceof ErrorGuardado && e.reintentable) {
        local();
        setAviso(e.message);
      } else {
        setError((e as Error).message);
      }
    }
  };

  const marcar = async (m: Modulo, l: Leccion) => {
    const yaHecha = hechas.has(l.id);
    setGuardando(l.id);
    try {
      await guardarLeccion(m, l, !yaHecha);
      // Al marcarla, pasa sola a la siguiente lección del módulo.
      if (!yaHecha) {
        const i = m.lecciones.findIndex((x) => x.id === l.id);
        const sig = m.lecciones[i + 1];
        setAbierta(sig ? sig.id : null);
      }
    } finally {
      setGuardando(null);
    }
  };

  // El reproductor: termina una lección (la marca hecha con sus puntos).
  // Al subir el avance, avisa los logros nuevos.
  const actualizar = (r: { hechas: string[]; puntos: number; racha: number; hoy: boolean }) =>
    setDatos((d) => {
      if (!d) return d;
      const nuevo = { ...d, progreso: { ...r, intentosHoy: d.progreso?.intentosHoy ?? {} } };
      const antes = new Set(logrosDe(d).filter((x) => x.logrado).map((x) => x.id));
      const ganados = logrosDe(nuevo).filter((x) => x.logrado && !antes.has(x.id));
      if (ganados.length) setLogroNuevo(ganados[0]);
      return nuevo;
    });
  actualizarRef.current = actualizar;
  const terminarVideo = (m: Modulo, l: Leccion, puntos: number) => guardarLeccion(m, l, true, puntos);

  // Repaso rápido: 5 preguntas al azar de las lecciones ya hechas.
  const armarRepaso = (): Escena[] | null => {
    if (!datos) return null;
    const retos = datos.modulos
      .filter((m) => !m.bloqueado)
      .flatMap((m) => m.lecciones.filter((l) => hechas.has(l.id)).flatMap((l) => l.escenas ?? []))
      .filter((e) => e.tipo === 'pregunta' || e.tipo === 'vf');
    if (retos.length < 3) return null;
    const elegidos = [...retos].sort(() => Math.random() - 0.5).slice(0, 5);
    return [
      { tipo: 'portada', titulo: 'Repaso rápido', subtitulo: `${elegidos.length} retos de lo que ya viste · hasta 50 puntos`, voz: '', audio: '' },
      ...elegidos,
      { tipo: 'cierre', puntos: [], accion: null, voz: '', audio: '' },
    ];
  };
  const [repaso, setRepaso] = useState<Escena[] | null>(null);
  const empezarRepaso = () => {
    desbloquearAudio();
    setRepaso(armarRepaso());
  };
  const terminarRepaso = async (puntos: number) => {
    if (!token || !repaso) return;
    const total = repaso.length - 2;
    try {
      actualizar(await enviarRepaso(token, Math.min(total, Math.round(puntos / 10)), total));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const ver = (m: Modulo, l: Leccion) => {
    desbloquearAudio();
    setViendo({ m, l });
  };

  const comprar = () => {
    setErrorPago(null);
    setHoja({
      plan: 'academia',
      title: es ? 'Academia Easycomex: todos los módulos, con certificados' : 'Easycomex Academy: every module, with certificates',
      features: es
        ? [
            'Todos los módulos premium: creadores de contenido, comercio internacional fácil, oportunidades con Easycomex, casos de éxito, qué vender y Amazon',
            'Lecciones en video interactivo, con simuladores y evaluación al final de cada módulo',
            'Un certificado de Easycomex por módulo, con código verificable',
            'De regalo: 29 tokens que no vencen (alcanzan para 5 guiones y un video de 15 s con avatar)',
            'De regalo: el flujo de caja completo del análisis financiero (mes a mes y pronóstico a 2 años)',
            'Acceso para siempre',
          ]
        : [
            'Every premium module: content creators, easy international trade, opportunities with Easycomex, success stories, what to sell and Amazon',
            'Interactive video lessons, with simulators and an assessment at the end of each module',
            'One Easycomex certificate per module, with a verifiable code',
            'Bonus: 29 tokens that never expire (enough for 5 scripts and one 15 s avatar video)',
            'Bonus: the full cash flow in the financial analysis (month by month and 2-year forecast)',
            'Lifetime access',
          ],
      priceLabel: precio ?? 'USD 49',
    });
  };

  const confirmar = async () => {
    if (!hoja) return;
    setComprando(true);
    setErrorPago(null);
    trackInitiateCheckout({ plan: hoja.plan });
    try {
      const r = await startCheckout('academia', getAccessToken());
      if (!r.ok) {
        setErrorPago(checkoutMessage(r.reason, es));
        setComprando(false);
        return;
      }
      if (isNative) {
        setComprando(false);
        setHoja(null);
      }
    } catch {
      setErrorPago(checkoutMessage('red', es));
      setComprando(false);
    }
  };

  const total = datos?.modulos.reduce((s, m) => s + m.lecciones.length, 0) ?? 0;
  // «Seguir viendo»: el último video a medias, o la primera lección sin hacer.
  const continuar = (() => {
    if (!datos || viendo) return null;
    const abiertos = datos.modulos.filter((m) => !m.bloqueado);
    const ultimo = ultimoVideo();
    for (const m of abiertos) {
      const l = m.lecciones.find((x) => x.id === ultimo && x.escenas && !hechas.has(x.id));
      if (l) return { m, l, avance: avanceVideo(l.id) };
    }
    for (const m of abiertos) {
      const l = m.lecciones.find((x) => x.escenas && !hechas.has(x.id));
      if (l) return { m, l, avance: null };
    }
    return null;
  })();
  const hechasTotal = datos?.modulos.reduce((s, m) => s + m.lecciones.filter((l) => hechas.has(l.id)).length, 0) ?? 0;

  return (
    <div className="min-h-screen bg-white pb-24 md:pb-0">
      <Encabezado es={es} />

      <div className="container max-w-4xl">
        <section className="pb-4 pt-8 text-center md:pt-12 print:hidden">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-orange-500/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-accent">
            <GraduationCap size={14} /> {es ? 'Academia Easycomex' : 'Easycomex Academy'}
          </span>
          <h1 className="mx-auto max-w-[22ch] text-3xl font-black leading-[1.08] text-primary sm:text-4xl md:text-5xl">
            {es ? 'Aprende a vender en el mundo y certifícate' : 'Learn to sell worldwide and get certified'}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
            {es
              ? 'El programa completo de TikTok para marcas, gratis y en español: empieza por el comercio social (vender dentro de las redes) y sigue con los mismos temas de la academia oficial de TikTok, para vender en cualquier país. Y seis módulos prácticos: creadores de contenido, comercio internacional fácil (partida, aranceles y acuerdos), detectar oportunidades con Easycomex, qué vender con datos, Amazon en el mundo y casos de éxito (también de Ecuador, Perú, Argentina y Chile). Cada módulo trae su certificado de Easycomex.'
              : 'The complete TikTok for brands program, free: it starts with social commerce (selling inside social networks), then the same topics as TikTok’s official academy, to sell in any country. Plus six hands-on modules: content creators, easy international trade (tariff codes, duties and trade agreements), spotting opportunities with Easycomex, what to sell with data, Amazon worldwide and success stories. Each module comes with an Easycomex certificate.'}
          </p>
          {user && datos?.progreso && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-black ${
                  datos.progreso.hoy ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-muted-foreground'
                }`}
              >
                {datos.progreso.hoy ? <Check size={14} /> : <Clock size={14} />}{' '}
                {datos.progreso.hoy ? (es ? 'Meta de hoy cumplida' : 'Today’s goal done') : es ? 'Meta de hoy: 1 lección' : 'Today’s goal: 1 lesson'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3.5 py-1.5 text-sm font-black text-accent">
                <Sparkles size={14} /> {datos.progreso.puntos} {es ? 'puntos' : 'points'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3.5 py-1.5 text-sm font-black text-red-600">
                <Flame size={14} /> {datos.progreso.racha} {es ? (datos.progreso.racha === 1 ? 'día seguido' : 'días seguidos') : 'day streak'}
              </span>
            </div>
          )}
          {total > 0 && (user || hechasTotal > 0) && (
            <div className="mx-auto mt-4 max-w-sm">
              <div className="flex justify-between text-xs font-bold text-muted-foreground">
                <span>{es ? 'Tu avance' : 'Your progress'}</span>
                <span>
                  {hechasTotal}/{total}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${(hechasTotal / total) * 100}%` }} />
              </div>
            </div>
          )}
          {!user && !cargandoSesion && (
            <p className="mt-5 text-sm text-muted-foreground">
              {es ? 'Puedes estudiar sin cuenta: tu avance queda en este teléfono. ' : 'You can study without an account: your progress stays on this device. '}
              <Link href="/login?next=/academia" className="font-bold text-accent underline">
                {es ? 'Entra para guardarlo en tu cuenta y sacar el certificado' : 'Log in to keep it and get your certificate'}
              </Link>
            </p>
          )}
        </section>


        {aviso && (
          <p role="status" className="my-4 rounded-xl bg-amber-50 p-3 text-center text-sm font-semibold text-amber-800">
            {aviso}
          </p>
        )}
        {token && pendientes.length > 0 && !aviso && (
          <p role="status" className="my-4 flex items-center justify-center gap-2 rounded-xl bg-gray-50 p-3 text-center text-sm text-muted-foreground">
            <Loader2 size={14} className="animate-spin" />
            {es ? `Subiendo ${pendientes.length === 1 ? '1 lección guardada' : `${pendientes.length} lecciones guardadas`} en este teléfono…` : 'Uploading progress saved on this device…'}
          </p>
        )}
        {guardada && !error && (
          <p role="status" className="my-4 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-800">
            {es ? 'Sin conexión con Easycomex: te mostramos la academia guardada en este teléfono. Tu avance se guarda y se sube solo.' : 'No connection: showing the academy saved on this device.'}
            <button type="button" onClick={cargar} className="cursor-pointer font-bold underline">
              {es ? 'Reintentar' : 'Retry'}
            </button>
          </p>
        )}
        {error && (
          <div className="my-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-700">
            <p>{error}</p>
            <button type="button" onClick={cargar} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700">
              <RotateCcw size={13} /> {es ? 'Reintentar' : 'Retry'}
            </button>
          </div>
        )}
        {!datos && !error && (
          <p className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="animate-spin" size={18} /> {es ? 'Cargando…' : 'Loading…'}
          </p>
        )}

        {user && datos?.progreso && (
          <section className="mb-6 rounded-3xl border border-gray-100 bg-white p-4 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-primary">{es ? 'Tus logros' : 'Your badges'}</h2>
              {armarRepaso() && (
                <button type="button" onClick={empezarRepaso} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-black text-white">
                  ⚡ {es ? 'Repaso rápido' : 'Quick review'}
                </button>
              )}
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {logrosDe(datos).map((x) => (
                <div
                  key={x.id}
                  title={x.detalle}
                  className={`flex w-[84px] shrink-0 flex-col items-center rounded-2xl p-2.5 text-center ${x.logrado ? 'bg-orange-50' : 'bg-gray-50 opacity-50 grayscale'}`}
                >
                  <span className="text-2xl">{x.emoji}</span>
                  <span className="mt-1 text-[11px] font-bold leading-tight text-primary">{x.titulo}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {continuar && (
          <button
            type="button"
            onClick={() => ver(continuar.m, continuar.l)}
            className="tap-scale-sm group mb-6 flex w-full items-center gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#c2410c] p-4 text-left text-white shadow-lg md:p-5"
          >
            <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Play size={28} className="ml-1" fill="currentColor" />
              <span className="absolute inset-0 animate-ping rounded-2xl border-2 border-white/30" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-black uppercase tracking-[0.2em] text-orange-300">
                {continuar.avance ? (es ? 'Seguir viendo' : 'Keep watching') : es ? 'Tu próxima lección' : 'Your next lesson'}
              </span>
              <span className="mt-0.5 block truncate text-base font-black">{continuar.l.titulo}</span>
              <span className="block truncate text-xs text-indigo-100">{continuar.m.titulo}</span>
              {continuar.avance && (
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-white/20">
                  <span className="block h-full rounded-full bg-orange-400" style={{ width: `${(continuar.avance.escena / continuar.avance.total) * 100}%` }} />
                </span>
              )}
            </span>
          </button>
        )}

        <div className="space-y-6 pb-12">
          {datos?.modulos.map((m, mi) => {
            const n = m.lecciones.filter((l) => hechas.has(l.id)).length;
            return (
              <section key={m.id} className="rounded-3xl border border-gray-100 bg-white p-5 app-shadow md:p-8">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                    {es ? 'Módulo' : 'Module'} {mi + 1}
                  </span>
                  {m.gratis ? (
                    <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-700">{es ? 'Gratis' : 'Free'}</span>
                  ) : (
                    <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                      {m.bloqueado ? (es ? 'Premium' : 'Premium') : es ? 'Desbloqueado' : 'Unlocked'}
                    </span>
                  )}
                  {m.certifica && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/5 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      <Award size={11} /> {es ? 'Con certificado Easycomex' : 'Easycomex certificate'}
                    </span>
                  )}
                  {m.gratis && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gray-50 px-2.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                      <PlayCircle size={11} /> {es ? 'Comercio social + 18 lecciones del temario oficial de TikTok' : 'Social commerce + 18 lessons of the official TikTok syllabus'}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 text-xl font-black text-primary md:text-2xl">{m.titulo}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{m.descripcion}</p>
                {user && !m.bloqueado && (
                  <p className="mt-2 text-xs font-bold text-green-700">
                    {n}/{m.lecciones.length} {es ? 'lecciones hechas' : 'lessons done'}
                  </p>
                )}

                <ul className="mt-4">
                  {m.lecciones.map((l, i) => (
                    <FilaLeccion
                      key={l.id}
                      l={l}
                      n={i + 1}
                      m={m}
                      hecha={hechas.has(l.id)}
                      abierta={abierta === l.id}
                      onAbrir={() => setAbierta((a) => (a === l.id ? null : l.id))}
                      onMarcar={() => void marcar(m, l)}
                      onVer={() => ver(m, l)}
                      guardando={guardando === l.id}
                      puedeMarcar={Boolean(token)}
                      es={es}
                    />
                  ))}
                </ul>

                {datos && m.certifica && !m.bloqueado && (
                  datos.certificados[m.id] ? (
                    <div className="mt-6 space-y-5 rounded-3xl bg-gradient-to-b from-green-50 to-white p-4 md:p-6">
                      <p className="flex items-center justify-center gap-2 text-center text-lg font-black text-green-800 print:hidden">
                        <BadgeCheck size={20} /> {es ? '¡Aprobaste! Este es tu certificado' : 'You passed! Here is your certificate'}
                      </p>
                      <TarjetaCertificado c={datos.certificados[m.id]} />
                      <AccionesCertificado c={datos.certificados[m.id]} es={es} />
                    </div>
                  ) : m.lecciones.every((l) => hechas.has(l.id)) && token ? (
                    <Evaluacion
                      datos={datos}
                      modulo={m}
                      token={token}
                      onCertificado={(c) => setDatos((d) => (d ? { ...d, certificados: { ...d.certificados, [m.id]: c } } : d))}
                      es={es}
                    />
                  ) : (
                    <p className="mt-5 rounded-2xl bg-secondary/60 p-4 text-center text-sm text-muted-foreground print:hidden">
                      <Award size={16} className="mr-1 inline text-accent" />
                      {es
                        ? `Marca como hechas todas las lecciones y se abre la evaluación para tu certificado «${m.certificado}».`
                        : `Mark every lesson as done to open the assessment for your “${m.certificado}” certificate.`}
                    </p>
                  )
                )}

                {m.siguiente && !m.bloqueado && (
                  <div className={`mt-5 rounded-2xl border p-5 print:hidden ${datos?.certificados[m.id] ? 'border-primary/20 bg-primary/[0.03]' : 'border-dashed border-gray-200'}`}>
                    <p className="flex items-center gap-2 font-black text-primary">
                      <GraduationCap size={17} className="text-accent" /> {m.siguiente.titulo}
                    </p>
                    <p className="mt-1.5 text-sm text-muted-foreground">{m.siguiente.texto}</p>
                    <ul className="mt-3 space-y-1.5 text-sm text-foreground/90">
                      {m.siguiente.puntos.map((x, i) => (
                        <li key={i} className="flex gap-2">
                          <Check size={15} className="mt-0.5 shrink-0 text-green-600" />
                          {x}
                        </li>
                      ))}
                    </ul>
                    {datos?.certificados[m.id] ? (
                      <a
                        href={m.siguiente.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          e.preventDefault();
                          void openExternal(m.siguiente!.href);
                        }}
                        className="tap-scale-sm mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-white"
                      >
                        {m.siguiente.boton} <ArrowRight size={14} />
                      </a>
                    ) : (
                      <p className="mt-3 text-xs font-bold text-muted-foreground">
                        <Lock size={12} className="mr-1 inline" />
                        {es ? 'Se habilita cuando apruebes la evaluación de este módulo.' : 'Unlocks once you pass this module’s assessment.'}
                      </p>
                    )}
                  </div>
                )}

                {m.bloqueado && (
                  <div className="mt-5 rounded-2xl bg-gradient-to-br from-primary to-indigo-950 p-5 text-white">
                    <p className="flex items-center gap-2 font-black">
                      <Sparkles size={17} className="text-orange-300" /> {es ? 'Desbloquea el módulo y tu certificado' : 'Unlock the module and your certificate'}
                    </p>
                    <p className="mt-1.5 text-sm text-indigo-100">
                      {es
                        ? 'Pago único: desbloquea todos los módulos con su evaluación y su certificado verificable. Y de regalo, 29 tokens (5 guiones y un video de 15 s con avatar) y el flujo de caja completo.'
                        : 'One-time payment: unlocks every module with its assessment and verifiable certificate. Plus 29 tokens (5 scripts and one 15 s avatar video) and the full cash flow.'}
                    </p>
                    {user ? (
                      <button type="button" onClick={comprar} className="tap-scale-sm mt-4 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-3 text-sm font-bold text-white">
                        <Lock size={15} /> {es ? 'Desbloquear' : 'Unlock'} {precio ? `· ${precio}` : ''}
                      </button>
                    ) : (
                      <Link href="/login?next=/academia" className="tap-scale-sm mt-4 inline-flex items-center gap-2 rounded-full bg-orange-500 px-5 py-3 text-sm font-bold text-white">
                        {es ? 'Entra para desbloquearlo' : 'Log in to unlock'} <ArrowRight size={15} />
                      </Link>
                    )}
                  </div>
                )}
              </section>
            );
          })}

        </div>
      </div>

      {viendo && viendo.l.escenas && (
        <Reproductor
          key={viendo.l.id}
          leccionId={viendo.l.id}
          titulo={viendo.l.titulo}
          numero={numeroDe(viendo.m, viendo.l)}
          escenas={viendo.l.escenas}
          token={token}
          conSesion
          notaGuardado={token ? undefined : es ? 'Guardada en este teléfono. Entra a tu cuenta para no perderla.' : 'Saved on this device. Log in to keep it.'}
          hayOtra={viendo.m.lecciones.findIndex((x) => x.id === viendo.l.id) < viendo.m.lecciones.length - 1}
          onTerminar={(p) => terminarVideo(viendo.m, viendo.l, p)}
          onSiguiente={() => {
            const k = viendo.m.lecciones.findIndex((x) => x.id === viendo.l.id);
            const sig = viendo.m.lecciones[k + 1];
            if (sig) setViendo({ m: viendo.m, l: sig });
          }}
          onCerrar={() => setViendo(null)}
        />
      )}

      {repaso && (
        <Reproductor
          key="repaso"
          leccionId="repaso"
          titulo={es ? 'Repaso rápido' : 'Quick review'}
          numero={0}
          escenas={repaso}
          token={token}
          conSesion={Boolean(token)}
          hayOtra={false}
          bonoFinal={0}
          onTerminar={terminarRepaso}
          onSiguiente={() => setRepaso(null)}
          onCerrar={() => setRepaso(null)}
        />
      )}

      {logroNuevo && !viendo && !repaso && (
        <div className="fixed inset-x-4 bottom-24 z-[60] mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-primary p-4 text-white shadow-2xl md:bottom-8">
          <span className="text-3xl">{logroNuevo.emoji}</span>
          <span>
            <span className="block text-[11px] font-black uppercase tracking-wider text-orange-300">{es ? '¡Nuevo logro!' : 'New badge!'}</span>
            <span className="block text-sm font-black">{logroNuevo.titulo}</span>
            <span className="block text-xs text-indigo-100">{logroNuevo.detalle}</span>
          </span>
        </div>
      )}

      <CheckoutSheet
        item={hoja}
        open={Boolean(hoja)}
        busy={comprando}
        error={errorPago}
        onConfirm={() => void confirmar()}
        onClose={() => {
          setHoja(null);
          setComprando(false);
        }}
      />
    </div>
  );
}
