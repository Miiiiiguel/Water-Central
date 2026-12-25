import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, ChevronLeft, ChevronRight, GraduationCap, Lightbulb, Music, Pause, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { avanceVideo, esActividad, guardarAvanceVideo, obtenerTiempos, obtenerVoz, type Actividad, type Escena, type EscenaVoz, type ProductoMini } from '@/lib/academia';
import { CifraGrande, Confeti, Ilustracion, Presentador, bajarMusica, cifraDe, detenerMusica, iniciarMusica, prepararSonidos, silenciarSonidos, sonido } from './efectos';
import SimuladorTikTok, { Demostracion, EVENTO_ZOOM } from './Simulador';
import { Escenario, Foto, urlFoto, visualesDe, type Visual } from './escenarios';

// El «video» interactivo de una lección: escenas animadas con voz en off,
// texto que se ilumina mientras se narra y retos que detienen la
// reproducción hasta que la persona responde. Pantalla vertical, como un
// video corto, con barras de avance arriba y toques a los lados para saltar.

// iPhone solo deja sonar un audio que arrancó con un toque. El botón que
// abre la lección llama a desbloquearAudio() en ese mismo toque, y después
// se reutiliza el mismo elemento.
let audio: HTMLAudioElement | null = null;
const SILENCIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function elAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = 'auto';
  }
  return audio;
}
export function desbloquearAudio() {
  prepararSonidos();
  const a = elAudio();
  a.src = SILENCIO;
  void a.play().catch(() => {});
}

const FONDOS = [
  'from-[#1e1b4b] via-[#312e81] to-[#0f0a2e]',
  'from-[#7c2d12] via-[#c2410c] to-[#431407]',
  'from-[#064e3b] via-[#047857] to-[#022c22]',
  'from-[#1e3a8a] via-[#2563eb] to-[#0b1a45]',
  'from-[#581c87] via-[#9333ea] to-[#2e1065]',
];

const palabras = (t: string) => t.split(/\s+/).filter(Boolean);
/** Cuánto dura una escena sin audio (lectura cómoda). */
const duracionSinAudio = (voz: string) => Math.max(3500, palabras(voz).length * 380);

function Puntos({ n }: { n: number }) {
  return (
    <motion.span
      key={n}
      initial={{ scale: 1.4 }}
      animate={{ scale: 1 }}
      className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs font-black text-white backdrop-blur"
    >
      <Sparkles size={12} className="text-orange-300" /> {n} pts
    </motion.span>
  );
}

function Mas({ n }: { n: number }) {
  return (
    <motion.span
      initial={{ opacity: 0, y: 10, scale: 0.8 }}
      animate={{ opacity: 1, y: -6, scale: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none absolute right-4 top-2 rounded-full bg-green-500 px-3 py-1 text-sm font-black text-white shadow-lg"
    >
      +{n}
    </motion.span>
  );
}

// ── Escenas narradas ──

/** Una captura real: la pantalla baja despacio mientras la voz lee el pie. */
function VistaCaptura({ e, avance }: { e: Extract<EscenaVoz, { tipo: 'captura' }>; avance: number }) {
  const marco = useRef<HTMLDivElement>(null);
  const [sobra, setSobra] = useState(0);
  const medir = useCallback((im: HTMLImageElement) => {
    const alto = marco.current?.clientHeight ?? 0;
    setSobra(Math.max(0, im.clientHeight - alto));
  }, []);
  const recorrido = Math.min(1, Math.max(0, (avance - 0.08) / 0.8));
  const ps = palabras(e.pie);
  const vistas = Math.ceil(Math.min(1, avance * 1.08) * ps.length);
  return (
    <div className="flex min-h-full flex-col justify-center gap-3 px-6 pb-16 pt-3">
      <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">
        📸 Captura real
        <span className="mt-1 block text-[10px] font-semibold normal-case tracking-normal text-white/60">
          {e.fuente} · {e.fecha}
        </span>
      </motion.p>
      <motion.div
        ref={marco}
        initial={{ opacity: 0, scale: 0.94, rotate: -2 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 18 }}
        className="relative mx-auto h-[42vh] max-h-[380px] w-full max-w-[290px] overflow-hidden rounded-[22px] bg-white shadow-2xl ring-4 ring-white/20"
      >
        <img
          src={e.src}
          alt={e.pie}
          className="block w-full"
          style={{ transform: `translateY(-${Math.round(sobra * recorrido)}px)`, transition: 'transform 0.4s linear' }}
          onLoad={(ev) => medir(ev.currentTarget)}
        />
      </motion.div>
      <p className="text-[17px] font-black leading-snug tracking-tight">
        {ps.map((p, i) => (
          <span key={i} className={`transition-colors duration-200 ${i < vistas ? (/\d|%/.test(p) ? 'text-orange-300' : 'text-white') : 'text-white/25'}`}>
            {p}{' '}
          </span>
        ))}
      </p>
    </div>
  );
}

function VistaVoz({ e, avance, numero, visual, pausado = false }: { e: EscenaVoz; avance: number; numero: number; visual: Visual; pausado?: boolean }) {
  if (e.tipo === 'captura') return <VistaCaptura e={e} avance={avance} />;
  const imagen = visual.foto !== null ? <Foto n={visual.foto} id={visual.id} avance={avance} /> : <Escenario id={visual.id} avance={avance} />;
  if (e.tipo === 'portada') {
    return (
      <div className="flex min-h-full flex-col py-3 items-center justify-center px-7 text-center text-white">
        <div className="relative mb-7 w-full">
          {imagen}
          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: -8 }}
            transition={{ delay: 0.5, type: 'spring', stiffness: 200, damping: 12 }}
            className="absolute -left-1 -top-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 shadow-[0_0_30px_rgba(249,115,22,0.6)]"
          >
            <GraduationCap size={24} />
          </motion.div>
        </div>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">
          Lección {numero}
        </motion.p>
        <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-2 text-[28px] font-black leading-[1.08]">
          {e.titulo}
        </motion.h2>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-4 text-sm font-semibold text-white/70">
          {e.subtitulo}
        </motion.p>
        <p className="mt-6 font-logo text-base tracking-tight text-white/80">
          <span className="text-orange-400">easy</span>comex
        </p>
      </div>
    );
  }
  if (e.tipo === 'idea') {
    const ps = palabras(e.texto);
    const vistas = Math.ceil(Math.min(1, avance * 1.08) * ps.length);
    const cifra = cifraDe(e.texto);
    const larga = e.texto.length > 150;
    return (
      <div className="flex min-h-full flex-col justify-center gap-5 px-6 py-3">
        <div className="relative">
          {e.maqueta ? <Demostracion maqueta={e.maqueta} pausado={pausado} /> : imagen}
          {cifra && (
            <div className="absolute -bottom-5 -right-1 rotate-[-6deg] rounded-2xl bg-[#1c1438]/90 px-3 py-1 shadow-xl ring-2 ring-orange-400/70">
              <CifraGrande cifra={cifra} />
            </div>
          )}
        </div>
        <p className={`${larga ? 'text-[21px]' : 'text-[24px]'} font-black leading-[1.22] tracking-tight`}>
          {ps.map((p, i) => {
            const numero = /\d|US\$|%/.test(p);
            return (
              <span
                key={i}
                className={`transition-colors duration-200 ${i < vistas ? (numero ? 'text-orange-300' : 'text-white') : 'text-white/20'}`}
              >
                {p}{' '}
              </span>
            );
          })}
        </p>
      </div>
    );
  }
  if (e.tipo === 'lista' && e.maquetas) {
    // Se explica algo de la app: el celular muestra el punto que se está diciendo.
    const n = e.items.length;
    const activo = Math.max(0, Math.min(n - 1, Math.floor(avance * (n + 0.4))));
    let cual = activo;
    while (cual > 0 && !e.maquetas[cual]) cual--;
    const maqueta = e.maquetas[cual] ?? e.maquetas.find(Boolean)!;
    return (
      <div className="flex min-h-full flex-col justify-center gap-3 px-5 py-3">
        {e.titulo && <p className="text-lg font-black leading-tight text-white">{e.titulo}</p>}
        <div className="pb-2">
          <Demostracion key={cual} maqueta={maqueta} chico={n > 1} pausado={pausado} />
        </div>
        {e.items.map((it, i) => {
          const [cabeza, ...resto] = it.split(': ');
          const es = i === activo;
          return (
            <motion.div
              key={i}
              initial={false}
              animate={{ opacity: i <= activo ? 1 : 0.35, scale: es ? 1 : 0.97 }}
              className={`rounded-2xl p-3 text-white ${es ? 'bg-white/15 ring-2 ring-orange-400/80' : 'bg-white/5'}`}
            >
              <p className="text-[14px] leading-snug">
                {resto.length ? (
                  <>
                    <b className="font-black">{cabeza}:</b> {resto.join(': ')}
                  </>
                ) : (
                  it
                )}
              </p>
            </motion.div>
          );
        })}
      </div>
    );
  }
  if (e.tipo === 'lista') {
    const n = e.items.length;
    return (
      <div className="flex min-h-full flex-col py-3 justify-center gap-3 px-6">
        {visual.foto !== null && (
          <div className="mb-1">
            <Foto n={visual.foto} id={visual.id} avance={avance} bajita />
          </div>
        )}
        {e.titulo && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-1 text-xl font-black leading-tight text-white">
            {e.titulo}
          </motion.p>
        )}
        {e.items.map((it, i) => {
          const visible = avance >= i / (n + 0.4);
          const [cabeza, ...resto] = it.split(': ');
          return (
            <motion.div
              key={i}
              initial={false}
              animate={visible ? { opacity: 1, x: 0 } : { opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 200, damping: 22 }}
              className="flex gap-3 rounded-2xl bg-white/10 p-4 text-white backdrop-blur"
            >
              <Ilustracion texto={it} size="sm" />
              <p className="self-center text-[15px] leading-snug">
                {resto.length ? (
                  <>
                    <b className="font-black">{cabeza}:</b> {resto.join(': ')}
                  </>
                ) : (
                  it
                )}
              </p>
            </motion.div>
          );
        })}
      </div>
    );
  }
  if (e.tipo === 'tip') {
    return (
      <div className="flex min-h-full flex-col py-3 items-center justify-center px-7 text-center">
        {visual.foto !== null ? (
          <div className="relative mb-2 w-full">
            <Foto n={visual.foto} id={visual.id} avance={avance} bajita />
            <motion.div
              className="absolute -right-2 -top-4 rounded-full bg-yellow-300 p-2.5 shadow-[0_0_24px_rgba(253,224,71,0.7)]"
              animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.4 }}
            >
              <Lightbulb size={26} className="text-[#3b2a00]" />
            </motion.div>
          </div>
        ) : (
          <motion.div animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 1.4 }}>
            <Lightbulb size={64} className="text-yellow-300 drop-shadow-[0_0_24px_rgba(253,224,71,0.7)]" />
          </motion.div>
        )}
        <p className="mt-5 text-xs font-black uppercase tracking-[0.3em] text-yellow-200">Consejo</p>
        <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-[22px] font-black leading-snug text-white">
          {e.texto}
        </motion.p>
      </div>
    );
  }
  return null;
}

// ── Retos ──

type AlTerminar = (puntos: number) => void;

function Pregunta({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'pregunta' }>; alTerminar: AlTerminar }) {
  const [elegida, setElegida] = useState<number | null>(null);
  const ok = elegida === a.correcta;
  return (
    <div className="relative flex min-h-full flex-col py-3 justify-center px-6 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto</p>
      <p className="mt-3 text-[22px] font-black leading-snug">{a.pregunta}</p>
      <div className="mt-6 grid gap-2.5">
        {a.opciones.map((o, i) => {
          const estado = elegida === null ? 'border-white/20 bg-white/10' : i === a.correcta ? 'border-green-300 bg-green-500' : i === elegida ? 'border-red-300 bg-red-500/80' : 'border-white/20 bg-white/10 opacity-50';
          return (
            <motion.button
              key={i}
              type="button"
              disabled={elegida !== null}
              whileTap={{ scale: 0.97 }}
              animate={elegida === i && !ok ? { x: [0, -8, 8, -5, 5, 0] } : {}}
              onClick={() => {
                setElegida(i);
                alTerminar(i === a.correcta ? 10 : 0);
              }}
              className={`rounded-2xl border px-4 py-3.5 text-left text-[15px] font-bold backdrop-blur ${estado}`}
            >
              {o}
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>{elegida !== null && ok && <Mas n={10} />}</AnimatePresence>
      {elegida !== null && (
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-black/30 p-3.5 text-sm leading-snug">
          <b>{ok ? '¡Bien! ' : 'Casi. '}</b>
          {a.explicacion}
        </motion.p>
      )}
    </div>
  );
}

function barajar<T>(xs: T[], semilla: number): T[] {
  const a = [...xs];
  let s = semilla;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  // Nunca empezar ya ordenado.
  return a.every((x, i) => x === xs[i]) ? [...a.slice(1), a[0]] : a;
}

function Ordenar({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'ordenar' }>; alTerminar: AlTerminar }) {
  const mezcla = useMemo(() => barajar(a.items, a.items.join('').length), [a]);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<'bien' | 'mal' | 'visto' | null>(null);
  const completo = elegidos.length === a.items.length;

  const revisar = () => {
    const bien = elegidos.every((x, i) => x === a.items[i]);
    if (bien) {
      setResultado('bien');
      alTerminar(intento === 0 ? 10 : 5);
    } else if (intento >= 1) {
      setResultado('visto');
      setElegidos(a.items);
      alTerminar(0);
    } else {
      setResultado('mal');
      setIntento(1);
    }
  };

  return (
    <div className="relative flex min-h-full flex-col py-3 justify-center px-6 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto · ordena</p>
      <p className="mt-3 text-xl font-black leading-snug">{a.consigna}</p>
      <div className="mt-5 grid gap-2">
        {a.items.map((_, i) => {
          const x = elegidos[i];
          const mal = resultado === 'mal' && x && x !== a.items[i];
          return (
            <div
              key={i}
              className={`flex min-h-[46px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-[15px] font-bold ${
                x ? (mal ? 'border-red-400 bg-red-500/30' : resultado === 'bien' || resultado === 'visto' ? 'border-green-400 bg-green-500/30' : 'border-white/30 bg-white/15') : 'border-dashed border-white/25'
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-black">{i + 1}</span>
              {x ?? <span className="text-white/40">Toca abajo en orden…</span>}
            </div>
          );
        })}
      </div>
      {!resultado || resultado === 'mal' ? (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {mezcla
              .filter((x) => !elegidos.includes(x))
              .map((x) => (
                <motion.button
                  key={x}
                  layout
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setResultado(null);
                    setElegidos((e) => [...e, x]);
                  }}
                  className="rounded-full bg-orange-500 px-3.5 py-2 text-sm font-bold"
                >
                  {x}
                </motion.button>
              ))}
          </div>
          <div className="mt-4 flex gap-2">
            {elegidos.length > 0 && (
              <button type="button" onClick={() => { setElegidos([]); setResultado(null); }} className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-4 py-2 text-sm font-bold">
                <RotateCcw size={14} /> Borrar
              </button>
            )}
            {completo && (
              <button type="button" onClick={revisar} className="rounded-full bg-white px-5 py-2 text-sm font-black text-primary">
                Revisar
              </button>
            )}
          </div>
          {resultado === 'mal' && <p className="mt-3 text-sm font-bold text-red-200">Hay pasos fuera de lugar. Borra e inténtalo otra vez.</p>}
        </>
      ) : (
        <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-2xl bg-black/30 p-3.5 text-sm leading-snug">
          <b>{resultado === 'bien' ? '¡Perfecto! ' : 'Este es el orden. '}</b>
          {a.explicacion}
        </motion.p>
      )}
      <AnimatePresence>{resultado === 'bien' && <Mas n={intento === 0 ? 10 : 5} />}</AnimatePresence>
    </div>
  );
}

function VerdaderoFalso({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'vf' }>; alTerminar: AlTerminar }) {
  const [i, setI] = useState(0);
  const [resp, setResp] = useState<boolean | null>(null);
  const [aciertos, setAciertos] = useState(0);
  const t = a.tarjetas[i];
  const terminado = i >= a.tarjetas.length;

  const responder = (v: boolean) => {
    setResp(v);
    if (v === t.verdadero) setAciertos((n) => n + 1);
  };
  const siguiente = () => {
    const n = i + 1;
    setI(n);
    setResp(null);
    if (n >= a.tarjetas.length) alTerminar(aciertos * 5);
  };

  return (
    <div className="relative flex min-h-full flex-col py-3 justify-center px-6 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">
        Reto · {terminado ? 'listo' : `${i + 1} de ${a.tarjetas.length}`}
      </p>
      <p className="mt-2 text-lg font-black">{a.consigna}</p>
      <AnimatePresence mode="wait">
        {!terminado ? (
          <motion.div
            key={i}
            initial={{ opacity: 0, rotate: 4, y: 30 }}
            animate={{ opacity: 1, rotate: 0, y: 0 }}
            exit={{ opacity: 0, x: resp === null ? 0 : resp ? 260 : -260, rotate: resp ? 14 : -14 }}
            className="mt-5 rounded-3xl bg-white p-6 text-primary shadow-2xl"
          >
            <p className="text-xl font-black leading-snug">{t.texto}</p>
            {resp !== null && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`mt-4 text-sm font-semibold ${resp === t.verdadero ? 'text-green-700' : 'text-red-600'}`}>
                {resp === t.verdadero ? '¡Correcto! ' : `Es ${t.verdadero ? 'verdadero' : 'falso'}. `}
                {t.porque}
              </motion.p>
            )}
          </motion.div>
        ) : (
          <motion.div key="fin" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-6 rounded-3xl bg-black/30 p-6 text-center">
            <p className="text-4xl font-black">
              {aciertos}/{a.tarjetas.length}
            </p>
            <p className="mt-1 text-sm text-white/80">respuestas correctas</p>
          </motion.div>
        )}
      </AnimatePresence>
      {!terminado &&
        (resp === null ? (
          <div className="mt-5 grid grid-cols-2 gap-3">
            <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={() => responder(false)} className="rounded-2xl bg-red-500 py-4 text-base font-black">
              ✗ Falso
            </motion.button>
            <motion.button whileTap={{ scale: 0.95 }} type="button" onClick={() => responder(true)} className="rounded-2xl bg-green-500 py-4 text-base font-black">
              ✓ Verdadero
            </motion.button>
          </div>
        ) : (
          <button type="button" onClick={siguiente} className="mt-5 rounded-2xl bg-white py-3.5 text-base font-black text-primary">
            {i + 1 < a.tarjetas.length ? 'Siguiente tarjeta' : 'Ver resultado'}
          </button>
        ))}
      <AnimatePresence>{terminado && aciertos > 0 && <Mas n={aciertos * 5} />}</AnimatePresence>
    </div>
  );
}

const usd = (n: number) => `${n < 0 ? '-' : ''}US$${Math.abs(n).toFixed(2)}`;

function Margen({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'margen' }>; alTerminar: AlTerminar }) {
  const [precio, setPrecio] = useState(a.precio);
  const [costo, setCosto] = useState(a.costo);
  const [logrado, setLogrado] = useState(false);
  const comisiones = precio * ((a.comisionPlataforma + a.comisionCreador) / 100);
  const utilidad = precio - costo - comisiones - a.envio - a.pauta;
  const margen = precio > 0 ? (utilidad / precio) * 100 : 0;
  const cumple = margen >= a.meta;

  useEffect(() => {
    if (cumple && !logrado) {
      setLogrado(true);
      alTerminar(10);
    }
  }, [cumple, logrado, alTerminar]);

  const filas: [string, number][] = [
    ['Costo del producto puesto en el país de venta', -costo],
    [a.comisionCreador ? `Comisiones (plataforma ${a.comisionPlataforma} % + creador ${a.comisionCreador} %)` : `Comisión por venta (${a.comisionPlataforma} %)`, -comisiones],
    [a.etiquetaEnvio ?? 'Envío al cliente', -a.envio],
    ['Publicidad por unidad', -a.pauta],
  ];

  return (
    <div className="relative flex min-h-full flex-col py-3 justify-center px-6 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto · simulador</p>
      <p className="mt-2 text-[17px] font-black leading-snug">{a.consigna}</p>
      {a.producto && <TarjetaProducto p={a.producto} compacta />}
      <div className="mt-4 space-y-3 rounded-3xl bg-white/10 p-4 backdrop-blur">
        {a.producto ? (
          <p className="text-sm font-bold">
            Precio de venta en Amazon: <span className="text-orange-300">{usd(precio)}</span>
          </p>
        ) : (
          <label className="block text-sm font-bold">
            Precio de venta: <span className="text-orange-300">{usd(precio)}</span>
            <input type="range" min={5} max={60} step={0.5} value={precio} onChange={(e) => setPrecio(Number(e.target.value))} className="mt-1 w-full accent-orange-500" />
          </label>
        )}
        <label className="block text-sm font-bold">
          Costo por unidad: <span className="text-orange-300">{usd(costo)}</span>
          <input type="range" min={1} max={30} step={0.5} value={costo} onChange={(e) => setCosto(Number(e.target.value))} className="mt-1 w-full accent-orange-500" />
        </label>
        <div className="space-y-1 border-t border-white/15 pt-3 text-xs text-white/80">
          {filas.map(([k, v]) => (
            <p key={k} className="flex justify-between gap-3">
              <span>{k}</span>
              <span className="font-bold">{usd(v)}</span>
            </p>
          ))}
        </div>
        <div className={`flex items-center justify-between rounded-2xl px-3.5 py-3 ${cumple ? 'bg-green-500' : utilidad < 0 ? 'bg-red-500/80' : 'bg-orange-500/80'}`}>
          <span className="text-sm font-black">Te queda por unidad</span>
          <span className="text-lg font-black">
            {usd(utilidad)} · {margen.toFixed(0)} %
          </span>
        </div>
      </div>
      <p className="mt-3 text-sm font-semibold text-white/80">
        {cumple ? '¡Lo lograste! Así se ve un producto que deja plata.' : `Meta: al menos ${a.meta} % de margen.`}
      </p>
      <AnimatePresence>{logrado && <Mas n={10} />}</AnimatePresence>
    </div>
  );
}

// ── Retos con productos reales de Amazon ──

const ventasTexto = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('es-CO')} mil+` : `${n}+`);

function Estrellas({ n }: { n: number | null }) {
  if (n === null) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-500">
      {'★'.repeat(Math.round(n))}
      <span className="text-gray-300">{'★'.repeat(5 - Math.round(n))}</span>
      <span className="ml-1 text-gray-600">{n.toFixed(1)}</span>
    </span>
  );
}

function TarjetaProducto({ p, compacta, revelar, ganador }: { p: ProductoMini; compacta?: boolean; revelar?: boolean; ganador?: boolean }) {
  const [sinFoto, setSinFoto] = useState(false);
  return (
    <div className={`relative flex gap-3 rounded-2xl bg-white p-3 text-left text-primary ${compacta ? 'mt-3' : ''} ${ganador ? 'ring-4 ring-green-400' : ''}`}>
      <div className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 ${compacta ? 'h-14 w-14' : 'h-20 w-20'}`}>
        {p.imagen && !sinFoto ? (
          <img src={p.imagen} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setSinFoto(true)} className="h-full w-full object-contain" />
        ) : (
          <span className="text-2xl">📦</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={`line-clamp-2 font-bold leading-snug ${compacta ? 'text-xs' : 'text-[13px]'}`}>{p.titulo}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm font-black">{usd(p.precio)}</span>
          <Estrellas n={p.calificacion} />
          {p.resenas !== null && <span className="text-[11px] text-gray-500">({p.resenas.toLocaleString('es-CO')})</span>}
        </div>
        {revelar && (
          <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`mt-1 text-xs font-black ${ganador ? 'text-green-600' : 'text-gray-500'}`}>
            {ventasTexto(p.ventasMes)} compras al mes
          </motion.p>
        )}
      </div>
    </div>
  );
}

function Duelo({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'duelo' }>; alTerminar: AlTerminar }) {
  const [k, setK] = useState(0);
  const [elegido, setElegido] = useState<'a' | 'b' | null>(null);
  const [aciertos, setAciertos] = useState(0);
  const r = a.rondas[k];
  const fin = k >= a.rondas.length;
  const gana = r ? (r.a.ventasMes >= r.b.ventasMes ? 'a' : 'b') : 'a';

  const elegir = (x: 'a' | 'b') => {
    if (elegido) return;
    setElegido(x);
    if (x === gana) setAciertos((n) => n + 1);
  };
  const seguir = () => {
    const n = k + 1;
    setK(n);
    setElegido(null);
    if (n >= a.rondas.length) alTerminar(aciertos * 5);
  };

  return (
    <div className="relative flex min-h-full flex-col justify-center px-5 py-3 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">
        Reto · datos reales {fin ? '' : `· ${k + 1} de ${a.rondas.length}`}
      </p>
      <p className="mt-2 text-lg font-black leading-snug">{a.consigna}</p>
      {!fin ? (
        <>
          <div className="mt-4 grid gap-2.5">
            {(['a', 'b'] as const).map((x) => (
              <motion.button
                key={`${k}-${x}`}
                type="button"
                whileTap={{ scale: 0.97 }}
                animate={elegido === x && x !== gana ? { x: [0, -8, 8, -5, 5, 0] } : {}}
                onClick={() => elegir(x)}
                className={`rounded-2xl text-left ${elegido && x !== gana ? 'opacity-60' : ''}`}
              >
                <TarjetaProducto p={r[x]} revelar={Boolean(elegido)} ganador={Boolean(elegido) && x === gana} />
              </motion.button>
            ))}
          </div>
          {elegido && (
            <>
              <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-2xl bg-black/30 p-3 text-sm leading-snug">
                <b>{elegido === gana ? '¡Bien visto! ' : 'Era el otro. '}</b>
                {r.explicacion}
              </motion.p>
              <button type="button" onClick={seguir} className="mt-3 rounded-2xl bg-white py-3 text-base font-black text-primary">
                {k + 1 < a.rondas.length ? 'Siguiente ronda' : 'Ver resultado'}
              </button>
            </>
          )}
        </>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="mt-6 rounded-3xl bg-black/30 p-6 text-center">
          <p className="text-4xl font-black">
            {aciertos}/{a.rondas.length}
          </p>
          <p className="mt-1 text-sm text-white/80">Las reseñas y la calificación son la primera pista de qué vende en Amazon.</p>
        </motion.div>
      )}
      <AnimatePresence>{fin && aciertos > 0 && <Mas n={aciertos * 5} />}</AnimatePresence>
    </div>
  );
}

function Mercado({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'mercado' }>; alTerminar: AlTerminar }) {
  const [id, setId] = useState<string | null>(null);
  const [resp, setResp] = useState<boolean | null>(null);
  const c = a.categorias.find((x) => x.id === id);
  const hayEspacio = c ? c.liderPct < 50 : false;

  return (
    <div className="relative flex min-h-full flex-col justify-center px-5 py-3 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto · mercado real</p>
      <p className="mt-2 text-lg font-black leading-snug">{a.consigna}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {a.categorias.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => {
              setId(x.id);
              setResp(null);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${x.id === id ? 'bg-orange-500 text-white' : 'bg-white/15 text-white'}`}
          >
            {x.nombre}
          </button>
        ))}
      </div>
      {c && (
        <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mt-3 space-y-1.5">
            {c.top.map((p, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl bg-white p-2 text-primary">
                <span className="w-4 text-center text-xs font-black text-gray-400">{i + 1}</span>
                {p.imagen && <img src={p.imagen} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-9 w-9 shrink-0 rounded-lg object-contain" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold">{p.marca ?? p.titulo}</p>
                  <p className="text-[11px] text-gray-500">
                    {usd(p.precio)} · ★ {p.calificacion?.toFixed(1)} · {ventasTexto(p.ventasMes)}/mes
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl bg-white/10 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>La marca líder ({c.lider}) se lleva</span>
              <span>{c.liderPct} % del top 10</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15">
              <motion.div initial={{ width: 0 }} animate={{ width: `${c.liderPct}%` }} className={`h-full rounded-full ${c.liderPct >= 50 ? 'bg-red-400' : 'bg-green-400'}`} />
            </div>
            <p className="mt-1.5 text-[11px] text-white/70">{c.marcas} marcas distintas en el top 10</p>
          </div>
          {resp === null ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => {
                    setResp(v);
                    alTerminar(v === hayEspacio ? 10 : 0);
                  }}
                  className={`rounded-2xl py-3 text-sm font-black ${v ? 'bg-green-500' : 'bg-red-500'}`}
                >
                  {v ? 'Hay espacio' : 'Muy difícil'}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-3 rounded-2xl bg-black/30 p-3 text-sm leading-snug">
              <b>{resp === hayEspacio ? '¡Bien! ' : 'Mira de nuevo. '}</b>
              {hayEspacio
                ? 'Las ventas están repartidas entre varias marcas: una marca nueva con buen producto y reseñas puede entrar.'
                : 'Una sola marca se lleva la mitad o más: entrar exige un producto claramente distinto y más inversión.'}{' '}
              Prueba otra categoría si quieres.
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}

// ── Simuladores ──

function Acos({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'acos' }>; alTerminar: AlTerminar }) {
  const [cpc, setCpc] = useState(a.cpc);
  const [conv, setConv] = useState(a.conversion);
  const [logrado, setLogrado] = useState(false);
  const ventasPorClic = (conv / 100) * a.precio;
  const acos = (cpc / ventasPorClic) * 100;
  const cumple = acos < a.margenAntes;
  useEffect(() => {
    if (cumple && !logrado) {
      setLogrado(true);
      alTerminar(10);
    }
  }, [cumple, logrado, alTerminar]);
  const ancho = Math.min(100, (acos / 100) * 100);

  return (
    <div className="relative flex min-h-full flex-col justify-center px-6 py-3 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto · ACoS</p>
      <p className="mt-2 text-[16px] font-black leading-snug">{a.consigna}</p>
      <div className="mt-4 space-y-3 rounded-3xl bg-white/10 p-4 backdrop-blur">
        <label className="block text-sm font-bold">
          Puja por clic: <span className="text-orange-300">{usd(cpc)}</span>
          <input type="range" min={0.2} max={3} step={0.05} value={cpc} onChange={(e) => setCpc(Number(e.target.value))} className="mt-1 w-full accent-orange-500" />
        </label>
        <label className="block text-sm font-bold">
          Conversión del listing: <span className="text-orange-300">{conv} %</span>
          <span className="block text-[11px] font-normal text-white/60">de cada 100 clics, cuántos compran (mejores fotos y reseñas la suben)</span>
          <input type="range" min={3} max={20} step={1} value={conv} onChange={(e) => setConv(Number(e.target.value))} className="mt-1 w-full accent-orange-500" />
        </label>
        <div>
          <div className="relative h-4 overflow-hidden rounded-full bg-white/15">
            <motion.div animate={{ width: `${ancho}%` }} className={`h-full rounded-full ${cumple ? 'bg-green-400' : 'bg-red-400'}`} />
            <div className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${a.margenAntes}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-white/70">
            <span>0 %</span>
            <span style={{ marginLeft: `${a.margenAntes - 10}%` }}>equilibrio {a.margenAntes} %</span>
            <span>100 %+</span>
          </div>
        </div>
        <div className={`flex items-center justify-between rounded-2xl px-3.5 py-3 ${cumple ? 'bg-green-500' : 'bg-red-500/80'}`}>
          <span className="text-sm font-black">ACoS</span>
          <span className="text-lg font-black">{acos.toFixed(0)} %</span>
        </div>
        <p className="text-xs text-white/80">
          Por cada US$100 en anuncios vendes {usd((100 / acos) * 100)} y {cumple ? 'ganas' : 'pierdes'} {usd(Math.abs(((100 / acos) * 100 * a.margenAntes) / 100 - 100))}.
        </p>
      </div>
      <AnimatePresence>{logrado && <Mas n={10} />}</AnimatePresence>
    </div>
  );
}

function Reposicion({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'reposicion' }>; alTerminar: AlTerminar }) {
  const [punto, setPunto] = useState(a.ventasSemana * 2);
  const [listo, setListo] = useState(false);
  const semanas = 20;
  // Simula semana a semana: al cruzar el punto se pide y llega después del tiempo de reposición.
  const serie: number[] = [];
  let stock = a.stock;
  let llegaEn = -1;
  let pedidoEn = -1;
  let quiebre = 0;
  for (let w = 0; w <= semanas; w++) {
    if (w === llegaEn) stock += a.pedido;
    serie.push(Math.max(0, stock));
    if (stock <= 0) quiebre++;
    if (pedidoEn < 0 && stock <= punto) {
      pedidoEn = w;
      llegaEn = w + a.semanasReposicion;
    }
    stock -= a.ventasSemana;
  }
  const minimo = a.ventasSemana * a.semanasReposicion;
  const maximo = a.ventasSemana * (a.semanasReposicion + 3);
  const estado = punto < minimo ? 'quiebre' : punto > maximo ? 'exceso' : 'bien';
  useEffect(() => {
    if (estado === 'bien' && !listo) {
      setListo(true);
      alTerminar(10);
    }
  }, [estado, listo, alTerminar]);

  const maxY = Math.max(...serie, a.stock) * 1.05;
  const W = 300;
  const H = 120;
  const x = (w: number) => (w / semanas) * W;
  const y = (v: number) => H - (v / maxY) * H;
  const linea = serie.map((v, w) => `${w ? 'L' : 'M'}${x(w).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  return (
    <div className="relative flex min-h-full flex-col justify-center px-6 py-3 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">Reto · inventario</p>
      <p className="mt-2 text-[16px] font-black leading-snug">{a.consigna}</p>
      <div className="mt-4 rounded-3xl bg-white/10 p-4 backdrop-blur">
        <svg viewBox={`0 0 ${W} ${H + 14}`} className="w-full">
          <line x1={0} x2={W} y1={y(punto)} y2={y(punto)} stroke="#fb923c" strokeDasharray="4 3" strokeWidth={1.5} />
          {quiebre > 0 &&
            serie.map((v, w) => (v <= 0 && w < semanas ? <rect key={w} x={x(w)} y={0} width={x(1)} height={H} fill="rgba(248,113,113,0.35)" /> : null))}
          <motion.path d={linea} fill="none" stroke="white" strokeWidth={2.5} strokeLinejoin="round" initial={false} animate={{ d: linea }} />
          {pedidoEn >= 0 && <circle cx={x(pedidoEn)} cy={y(serie[pedidoEn])} r={4} fill="#fb923c" />}
          {llegaEn >= 0 && llegaEn <= semanas && <circle cx={x(llegaEn)} cy={y(serie[llegaEn])} r={4} fill="#4ade80" />}
          <text x={0} y={H + 12} fill="rgba(255,255,255,0.6)" fontSize={9}>semana 0</text>
          <text x={W} y={H + 12} fill="rgba(255,255,255,0.6)" fontSize={9} textAnchor="end">semana {semanas}</text>
        </svg>
        <div className="mt-1 flex gap-3 text-[11px] text-white/70">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-400" /> pides</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-green-400" /> llega</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-red-400/60" /> sin inventario</span>
        </div>
        <label className="mt-3 block text-sm font-bold">
          Pedir cuando queden: <span className="text-orange-300">{punto.toLocaleString('es-CO')} unidades</span>
          <span className="text-white/60"> ({(punto / a.ventasSemana).toFixed(1)} semanas de venta)</span>
          <input type="range" min={0} max={a.stock} step={a.ventasSemana / 2} value={punto} onChange={(e) => setPunto(Number(e.target.value))} className="mt-1 w-full accent-orange-500" />
        </label>
        <p className={`mt-2 rounded-2xl px-3.5 py-2.5 text-sm font-black ${estado === 'bien' ? 'bg-green-500' : estado === 'quiebre' ? 'bg-red-500/80' : 'bg-amber-500/80'}`}>
          {estado === 'bien'
            ? '¡Justo a tiempo! El lote llega antes de quedarte sin nada.'
            : estado === 'quiebre'
              ? `Te quedas sin inventario ${quiebre} ${quiebre === 1 ? 'semana' : 'semanas'}: Amazon te baja en las búsquedas.`
              : 'Pides demasiado pronto: pagas almacenamiento de más por inventario quieto.'}
        </p>
      </div>
      <AnimatePresence>{listo && <Mas n={10} />}</AnimatePresence>
    </div>
  );
}

function Tarjetas({ a, alTerminar }: { a: Extract<Actividad, { tipo: 'tarjetas' }>; alTerminar: AlTerminar }) {
  const [vistas, setVistas] = useState<Set<number>>(new Set());
  const [volteada, setVolteada] = useState<number | null>(null);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    if (!listo && vistas.size === a.tarjetas.length) {
      setListo(true);
      alTerminar(5);
    }
  }, [vistas, listo, a.tarjetas.length, alTerminar]);

  return (
    <div className="relative flex min-h-full flex-col justify-center px-5 py-3 text-white">
      <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-300">
        Glosario · {vistas.size}/{a.tarjetas.length}
      </p>
      <p className="mt-2 text-lg font-black">{a.consigna}</p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {a.tarjetas.map((t, i) => {
          const abierta = volteada === i;
          return (
            <motion.button
              key={i}
              type="button"
              onClick={() => {
                setVolteada(abierta ? null : i);
                setVistas((v) => new Set(v).add(i));
              }}
              animate={{ rotateY: abierta ? 180 : 0 }}
              transition={{ duration: 0.4 }}
              style={{ transformStyle: 'preserve-3d' }}
              className={`relative min-h-[92px] rounded-2xl ${abierta ? 'col-span-2' : ''}`}
            >
              <span
                style={{ backfaceVisibility: 'hidden' }}
                className={`absolute inset-0 flex items-center justify-center rounded-2xl text-xl font-black ${vistas.has(i) ? 'bg-white/20' : 'bg-orange-500'}`}
              >
                {t.frente}
              </span>
              <span
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                className="absolute inset-0 flex flex-col justify-center rounded-2xl bg-white p-3 text-left text-primary"
              >
                <b className="text-sm">{t.frente}</b>
                <span className="text-[13px] leading-snug">{t.reverso}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>{listo && <Mas n={5} />}</AnimatePresence>
    </div>
  );
}

function VistaActividad({ a, alTerminar, hablar }: { a: Actividad; alTerminar: AlTerminar; hablar?: (clave: string) => void }) {
  if (a.tipo === 'pregunta') return <Pregunta a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'ordenar') return <Ordenar a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'vf') return <VerdaderoFalso a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'duelo') return <Duelo a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'mercado') return <Mercado a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'acos') return <Acos a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'reposicion') return <Reposicion a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'tarjetas') return <Tarjetas a={a} alTerminar={alTerminar} />;
  if (a.tipo === 'simulador') return <SimuladorTikTok consigna={a.consigna} pasos={a.pasos} alTerminar={alTerminar} hablar={hablar} />;
  return <Margen a={a} alTerminar={alTerminar} />;
}

// ── El reproductor ──

export default function Reproductor({
  leccionId,
  titulo,
  numero,
  escenas,
  token,
  conSesion,
  notaGuardado = 'Lección marcada como hecha.',
  hayOtra,
  onTerminar,
  onSiguiente,
  onCerrar,
  bonoFinal = 20,
}: {
  bonoFinal?: number;
  leccionId: string;
  titulo: string;
  numero: number;
  escenas: Escena[];
  token: string | null;
  conSesion: boolean;
  /** Lo que se dice al guardar (sin cuenta: que quedó en el dispositivo). */
  notaGuardado?: string;
  hayOtra: boolean;
  onTerminar: (puntos: number) => Promise<void> | void;
  onSiguiente: () => void;
  onCerrar: () => void;
}) {
  // Si la dejó a medias en este dispositivo, sigue donde quedó.
  const [retomada] = useState(() => {
    const v = avanceVideo(leccionId);
    return v && v.total === escenas.length && v.escena > 0 && v.escena < escenas.length - 1 ? v.escena : 0;
  });
  const [i, setI] = useState(retomada);
  const [avisoRetomar, setAvisoRetomar] = useState(retomada > 0);
  const [dir, setDir] = useState(1);
  const [hablando, setHablando] = useState(false);
  const [combo, setCombo] = useState(0);
  const [fiesta, setFiesta] = useState(0);
  const [cuenta, setCuenta] = useState<number | null>(null);
  const [avance, setAvance] = useState(0);
  const escenarios = useMemo(
    () => visualesDe(escenas.map((x) => (x.tipo === 'portada' ? x.titulo : x.tipo === 'idea' || x.tipo === 'tip' ? x.texto : x.tipo === 'lista' ? `${x.titulo ?? ''} ${x.items.join(' ')}` : null))),
    [escenas]
  );
  const [conMusica, setConMusica] = useState(() => {
    try {
      return localStorage.getItem('easycomex-academia-musica') !== 'no';
    } catch {
      return true;
    }
  });
  const [pausado, setPausado] = useState(false);
  const [silencio, setSilencio] = useState(false);
  const [velocidad, setVelocidad] = useState(1);
  const [puntos, setPuntos] = useState(0);
  const [hechas, setHechas] = useState<Set<number>>(new Set());
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const e = escenas[i];
  const actividad = esActividad(e);
  const hecha = hechas.has(i);
  const fondo = FONDOS[i % FONDOS.length];
  const terminarEnviado = useRef(false);
  const pausadoRef = useRef(pausado);
  // Para que un reto (el simulador) lea en voz alta cada paso.
  const hablar = useCallback(
    (clave: string) => {
      const a = elAudio();
      a.pause();
      void obtenerVoz(token, clave).then((url) => {
        if (!url || pausadoRef.current) return;
        a.src = url;
        a.playbackRate = velRef.current;
        a.muted = silencioRef.current;
        void a.play().catch(() => {});
      });
    },
    [token]
  );
  const velRef = useRef(velocidad);
  const silencioRef = useRef(silencio);

  const ir = useCallback(
    (n: number) => {
      const k = Math.max(0, Math.min(escenas.length - 1, n));
      elAudio().pause();
      setI((actual) => {
        setDir(k >= actual ? 1 : -1);
        return k;
      });
      setAvance(0);
      setAvisoRetomar(false);
    },
    [escenas.length]
  );

  useEffect(() => {
    if (!leccionId.startsWith('repaso')) guardarAvanceVideo(leccionId, i, escenas.length);
  }, [leccionId, i, escenas.length]);
  useEffect(() => {
    if (!avisoRetomar) return;
    const t = setTimeout(() => setAvisoRetomar(false), 4500);
    return () => clearTimeout(t);
  }, [avisoRetomar]);

  // El indicador de voz sigue al audio de verdad.
  useEffect(() => {
    const a = elAudio();
    const on = () => setHablando(a.src !== SILENCIO);
    const off = () => setHablando(false);
    a.addEventListener('playing', on);
    a.addEventListener('pause', off);
    a.addEventListener('ended', off);
    return () => {
      a.removeEventListener('playing', on);
      a.removeEventListener('pause', off);
      a.removeEventListener('ended', off);
    };
  }, []);

  // Audio o reloj de la escena narrada.
  useEffect(() => {
    if (actividad) {
      // En los retos la voz lee la consigna una vez, sin avanzar sola.
      const a = elAudio();
      a.pause();
      const clave = (e as { audio?: string }).audio;
      let vivo = true;
      if (clave && !hechas.has(i)) {
        void obtenerVoz(token, clave).then((url) => {
          if (!vivo || !url || pausadoRef.current) return;
          a.src = url;
          a.playbackRate = velRef.current;
          a.muted = silencioRef.current;
          void a.play().catch(() => {});
        });
      }
      return () => {
        vivo = false;
      };
    }
    const ev = e as EscenaVoz;
    let vivo = true;
    let reloj: ReturnType<typeof setInterval> | null = null;
    const a = elAudio();
    const terminar = () => {
      if (!vivo) return;
      setAvance(1);
      if (ev.tipo !== 'cierre') setTimeout(() => vivo && ir(i + 1), 450);
    };
    const sinAudio = () => {
      const total = duracionSinAudio(ev.voz);
      let t = 0;
      reloj = setInterval(() => {
        if (pausadoRef.current) return;
        t += 100 * velRef.current;
        setAvance(Math.min(1, t / total));
        if (t >= total) {
          if (reloj) clearInterval(reloj);
          terminar();
        }
      }, 100);
    };
    // Con los tiempos de cada palabra, el texto se ilumina justo cuando se dice.
    let marcas: number[] | null = null;
    const alTiempo = () => {
      if (!a.duration) return;
      if (marcas && marcas.length) {
        let k = 0;
        while (k < marcas.length && marcas[k] <= a.currentTime + 0.05) k++;
        setAvance(Math.min(0.999, k / marcas.length));
      } else setAvance(Math.min(1, a.currentTime / a.duration));
    };
    a.addEventListener('timeupdate', alTiempo);
    a.addEventListener('ended', terminar);
    if (!ev.audio) {
      sinAudio();
      return () => {
        vivo = false;
        if (reloj) clearInterval(reloj);
        a.removeEventListener('timeupdate', alTiempo);
        a.removeEventListener('ended', terminar);
      };
    }
    void obtenerTiempos(token, ev.audio).then((t) => {
      marcas = t;
    });
    void obtenerVoz(token, ev.audio).then((url) => {
      if (!vivo) return;
      if (!url) return sinAudio();
      a.src = url;
      a.playbackRate = velRef.current;
      a.muted = silencioRef.current;
      if (pausadoRef.current) return;
      a.play().catch(() => vivo && sinAudio());
    });
    // Mientras tanto, deja lista la voz de la próxima escena narrada.
    // Las voces de cada paso de los simuladores que vienen.
    for (const x of escenas.slice(i, i + 3)) if (x.tipo === 'simulador') for (const p of x.pasos) if (p.audio) void obtenerVoz(token, p.audio);
    // Deja listas las fotos de las dos escenas que siguen.
    for (const v of escenarios.slice(i + 1, i + 3)) if (v?.foto != null) new Image().src = urlFoto(v.foto);
    // Deja listas las dos próximas narraciones (voz y tiempos).
    for (const prox of escenas.slice(i + 1).filter((x) => 'audio' in x && x.audio).slice(0, 2) as { audio: string }[]) {
      void obtenerVoz(token, prox.audio);
      void obtenerTiempos(token, prox.audio);
    }
    return () => {
      vivo = false;
      if (reloj) clearInterval(reloj);
      a.removeEventListener('timeupdate', alTiempo);
      a.removeEventListener('ended', terminar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  useEffect(() => {
    pausadoRef.current = pausado;
    const a = elAudio();
    if (actividad || !a.src || a.src === SILENCIO) return;
    if (pausado) a.pause();
    else if (avance < 1) void a.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pausado]);
  useEffect(() => {
    velRef.current = velocidad;
    elAudio().playbackRate = velocidad;
  }, [velocidad]);
  useEffect(() => {
    silencioRef.current = silencio;
    elAudio().muted = silencio;
    silenciarSonidos(silencio);
  }, [silencio]);

  // Al cerrar, que no siga sonando.
  useEffect(
    () => () => {
      elAudio().pause();
      detenerMusica();
    },
    []
  );

  // Música de fondo: suena salvo que esté en pausa, en silencio o apagada.
  useEffect(() => {
    try {
      localStorage.setItem('easycomex-academia-musica', conMusica ? 'si' : 'no');
    } catch {
      // sin almacenamiento
    }
    if (conMusica && !silencio && !pausado) iniciarMusica();
    else detenerMusica();
  }, [conMusica, silencio, pausado]);
  useEffect(() => bajarMusica(hablando), [hablando]);

  // Teclado en computador.
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight' && (!actividad || hecha)) ir(i + 1);
      if (ev.key === 'ArrowLeft') ir(i - 1);
      if (ev.key === ' ') {
        ev.preventDefault();
        setPausado((p) => !p);
      }
      if (ev.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [i, actividad, hecha, ir, onCerrar]);

  // Retos seguidos bien hechos: combo, con puntos extra desde el segundo.
  const alTerminarReto = useCallback(
    (n: number) => {
      if (hechas.has(i)) return;
      elAudio().pause();
      setHechas(new Set(hechas).add(i));
      if (n > 0) {
        const c = combo + 1;
        setCombo(c);
        setPuntos((p) => p + n + (c >= 2 ? 5 : 0));
        sonido(c >= 2 ? 'combo' : 'bien');
        setFiesta((f) => f + 1);
      } else {
        setCombo(0);
        sonido('mal');
      }
      setAvance(1);
    },
    [i, hechas, combo]
  );

  const terminar = async () => {
    if (terminarEnviado.current) return;
    terminarEnviado.current = true;
    setGuardando(true);
    try {
      await onTerminar(puntos + bonoFinal);
      setGuardado(true);
    } finally {
      setGuardando(false);
    }
  };

  const cierre = e.tipo === 'cierre' ? (e as Extract<EscenaVoz, { tipo: 'cierre' }>) : null;
  useEffect(() => {
    if (!cierre) return;
    sonido('fin');
    setFiesta((f) => f + 1);
    if (conSesion) void terminar();
    if (hayOtra) setCuenta(8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cierre]);

  // Como en una plataforma de video: la siguiente lección arranca sola.
  useEffect(() => {
    if (cuenta === null) return;
    if (cuenta <= 0) {
      onSiguiente();
      return;
    }
    const t = setTimeout(() => setCuenta((c) => (c === null ? null : c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cuenta, onSiguiente]);

  // Deslizar con el dedo entre escenas.
  const toque = useRef<{ x: number; y: number } | null>(null);
  const alTocar = (ev: React.TouchEvent) => {
    const t = ev.target as HTMLElement;
    if (t.closest('input,textarea')) return (toque.current = null);
    toque.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
  };
  const alSoltar = (ev: React.TouchEvent) => {
    if (!toque.current) return;
    const dx = ev.changedTouches[0].clientX - toque.current.x;
    const dy = ev.changedTouches[0].clientY - toque.current.y;
    toque.current = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && (!actividad || hecha) && i < escenas.length - 1) ir(i + 1);
    if (dx > 0 && i > 0) ir(i - 1);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 print:hidden" onTouchStart={alTocar} onTouchEnd={alSoltar}>
      <div
        // Este marco nunca se desplaza (al tocar un botón el navegador a veces lo corre).
        onScroll={(ev) => {
          ev.currentTarget.scrollTop = 0;
          ev.currentTarget.scrollLeft = 0;
        }}
        className={`relative h-full w-full overflow-clip bg-gradient-to-br ${actividad ? 'from-[#0f172a] via-[#1e1b4b] to-[#0f172a]' : fondo} transition-colors duration-700 sm:h-[min(860px,94vh)] sm:w-[min(480px,94vw)] sm:rounded-[32px] sm:shadow-2xl`}>
        {/* Brillos de fondo */}
        <motion.div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl"
          animate={{ x: [0, 40, 0], y: [0, 30, 0] }}
          transition={{ duration: 9, repeat: Infinity }}
        />
        <motion.div
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-orange-500/20 blur-3xl"
          animate={{ x: [0, -30, 0], y: [0, -40, 0] }}
          transition={{ duration: 11, repeat: Infinity }}
        />

        {/* Avance por escenas */}
        <div className="absolute inset-x-0 top-0 z-20 px-3 pt-[max(10px,env(safe-area-inset-top))]">
          <div className="flex gap-1">
            {escenas.map((x, k) => (
              <div key={k} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
                <div
                  className={`h-full rounded-full ${esActividad(x) ? 'bg-orange-400' : 'bg-white'}`}
                  style={{ width: `${k < i ? 100 : k === i ? avance * 100 : 0}%`, transition: k === i ? 'width 120ms linear' : 'none' }}
                />
              </div>
            ))}
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-xs font-bold text-white/80">{titulo}</p>
            <div className="flex shrink-0 items-center gap-1.5">
              <Puntos n={puntos} />
              <button type="button" aria-label="Cerrar" onClick={onCerrar} className="rounded-full bg-white/15 p-1.5 text-white">
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Escena */}
        <div className="absolute inset-0 pb-20 pt-20">
          <AnimatePresence mode="wait">
            <motion.div
              key={i}
              custom={dir}
              initial={{ opacity: 0, x: 60 * dir, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -60 * dir, scale: 0.97 }}
              transition={{ duration: 0.32, ease: 'easeOut' }}
              className="relative h-full overflow-y-auto"
            >
              {actividad ? (
                <VistaActividad a={e as Actividad} alTerminar={alTerminarReto} hablar={hablar} />
              ) : cierre ? (
                <div className="flex min-h-full flex-col py-3 items-center justify-center px-7 text-center text-white">
                  <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 180, damping: 12 }}>
                    <Trophy size={60} className="text-yellow-300 drop-shadow-[0_0_30px_rgba(253,224,71,0.7)]" />
                  </motion.div>
                  <p className="mt-4 text-[28px] font-black">{leccionId.startsWith('repaso') ? '¡Repaso terminado!' : '¡Lección completada!'}</p>
                  <p className="mt-1 text-lg font-black text-orange-300">+{puntos + bonoFinal} puntos</p>
                  {hechas.size > 0 && <p className="mt-0.5 text-xs text-white/70">{hechas.size} {hechas.size === 1 ? 'reto' : 'retos'} en esta lección</p>}
                  {cierre.puntos.length > 0 && (
                    <ul className="mt-5 w-full space-y-2 text-left text-sm">
                      {cierre.puntos.map((p, k) => (
                        <motion.li key={k} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + k * 0.15 }} className="flex gap-2 rounded-xl bg-white/10 p-2.5">
                          <Check size={16} className="mt-0.5 shrink-0 text-green-400" /> <span className="line-clamp-2">{p}</span>
                        </motion.li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-6 grid w-full gap-2.5">
                    {hayOtra && (
                      <button
                        type="button"
                        onClick={onSiguiente}
                        className="relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl bg-orange-500 py-3.5 text-base font-black"
                      >
                        {cuenta !== null && (
                          <motion.span className="absolute inset-y-0 left-0 bg-white/25" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 8, ease: 'linear' }} />
                        )}
                        <span className="relative inline-flex items-center gap-2">
                          {cuenta !== null ? `Siguiente lección en ${cuenta}` : 'Siguiente lección'} <ArrowRight size={18} />
                        </span>
                      </button>
                    )}
                    {cuenta !== null && (
                      <button type="button" onClick={() => setCuenta(null)} className="text-xs font-bold text-white/70 underline">
                        Quedarme aquí
                      </button>
                    )}
                    {cierre.accion && (
                      <Link href={cierre.accion.href} onClick={onCerrar} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-base font-black text-primary">
                        {cierre.accion.texto} <ArrowRight size={18} />
                      </Link>
                    )}
                    {!hayOtra && (
                      <button type="button" onClick={onCerrar} className="rounded-2xl border border-white/30 py-3 text-sm font-bold">
                        Volver a la academia
                      </button>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-white/70">
                    {conSesion
                      ? guardando
                        ? 'Guardando tu avance…'
                        : guardado
                          ? notaGuardado
                          : ''
                      : 'Entra a tu cuenta para guardar tu avance y tus puntos.'}
                  </p>
                </div>
              ) : (
                <motion.div className="h-full" initial={{ scale: 1 }} animate={{ scale: 1.035 }} transition={{ duration: 12, ease: 'linear' }}>
                  <VistaVoz e={e as EscenaVoz} avance={avance} numero={numero} visual={escenarios[i] ?? { id: 'idea', foto: null }} pausado={pausado} />
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {fiesta > 0 && <Confeti key={fiesta} cantidad={cierre ? 60 : 28} />}

        <AnimatePresence>
          {combo >= 2 && actividad && hecha && (
            <motion.div
              key={`combo-${combo}`}
              initial={{ scale: 0, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute left-1/2 top-24 z-30 -translate-x-1/2 rounded-full bg-gradient-to-r from-orange-500 to-red-500 px-4 py-1.5 text-sm font-black text-white shadow-lg"
            >
              🔥 Combo ×{combo} · +5
            </motion.div>
          )}
        </AnimatePresence>

        {!cierre && !actividad && (
          <div className="absolute bottom-[76px] left-4 z-20">
            <Presentador hablando={hablando && !pausado} />
          </div>
        )}

        <AnimatePresence>
          {avisoRetomar && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute inset-x-4 top-[72px] z-30 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2.5 text-primary shadow-xl"
            >
              <span className="text-sm font-bold">Seguimos donde quedaste</span>
              <button type="button" onClick={() => ir(0)} className="text-xs font-black text-accent underline">
                Empezar de nuevo
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toques a los lados para saltar (solo en escenas narradas) */}
        {!actividad && !cierre && (
          <>
            <button type="button" aria-label="Anterior" onClick={() => ir(i - 1)} className="absolute bottom-20 left-0 top-20 z-10 w-1/4" />
            <button type="button" aria-label="Pausa" onClick={() => setPausado((p) => !p)} className="absolute bottom-20 left-1/4 top-20 z-10 w-1/2" />
            <button type="button" aria-label="Siguiente" onClick={() => ir(i + 1)} className="absolute bottom-20 right-0 top-20 z-10 w-1/4" />
            {((e.tipo === 'idea' && e.maqueta) || (e.tipo === 'lista' && e.maquetas)) && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event(EVENTO_ZOOM))}
                className="absolute right-3 top-14 z-20 rounded-full bg-black/50 px-3 py-1.5 text-xs font-bold text-white backdrop-blur"
              >
                🔍 Ver en grande
              </button>
            )}
          </>
        )}

        <AnimatePresence>
          {pausado && !actividad && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="rounded-full bg-black/50 p-5 text-white">
                <Play size={40} />
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Controles */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3">
          <button type="button" aria-label="Anterior" onClick={() => ir(i - 1)} disabled={i === 0} className="rounded-full bg-white/15 p-2.5 text-white disabled:opacity-30">
            <ChevronLeft size={20} />
          </button>
          {!actividad ? (
            <div className="flex items-center gap-2">
              <button type="button" aria-label={pausado ? 'Reproducir' : 'Pausar'} onClick={() => setPausado((p) => !p)} className="rounded-full bg-white p-3 text-primary">
                {pausado ? <Play size={20} /> : <Pause size={20} />}
              </button>
              <button type="button" aria-label="Sonido" onClick={() => setSilencio((s) => !s)} className="rounded-full bg-white/15 p-2.5 text-white">
                {silencio ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button
                type="button"
                aria-label={conMusica ? 'Apagar música' : 'Prender música'}
                onClick={() => {
                  prepararSonidos();
                  setConMusica((m) => !m);
                }}
                className={`relative rounded-full p-2.5 text-white ${conMusica ? 'bg-white/25' : 'bg-white/10 opacity-60'}`}
              >
                <Music size={18} />
                {!conMusica && <span className="absolute left-2 right-2 top-1/2 h-0.5 -rotate-45 bg-white" />}
              </button>
              <button type="button" onClick={() => setVelocidad((v) => (v === 1 ? 1.25 : v === 1.25 ? 1.5 : 1))} className="min-w-[48px] rounded-full bg-white/15 px-2.5 py-2 text-xs font-black text-white">
                {velocidad}×
              </button>
            </div>
          ) : hecha ? (
            <motion.button initial={{ scale: 0.8 }} animate={{ scale: 1 }} type="button" onClick={() => ir(i + 1)} className="flex-1 rounded-2xl bg-orange-500 py-3.5 text-base font-black text-white">
              Continuar
            </motion.button>
          ) : (
            <button type="button" onClick={() => { alTerminarReto(0); ir(i + 1); }} className="text-xs font-bold text-white/60 underline">
              Saltar reto
            </button>
          )}
          <button
            type="button"
            aria-label="Siguiente"
            onClick={() => ir(i + 1)}
            disabled={i === escenas.length - 1 || (actividad && !hecha)}
            className="rounded-full bg-white/15 p-2.5 text-white disabled:opacity-30"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
