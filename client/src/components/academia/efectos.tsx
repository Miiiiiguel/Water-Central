import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  BarChart3,
  Bot,
  CalendarClock,
  Clapperboard,
  Coins,
  Globe2,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Target,
  TrendingUp,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';

// Lo que le da vida a los videos de la academia: ilustración por idea,
// la cifra clave en grande, sonidos cortos, confeti y el indicador de voz.

// ── Ilustración según de qué habla la escena ──

const ICONOS: [RegExp, LucideIcon, string][] = [
  [/rese[ñn]a|estrella|calificaci/i, Star, 'from-yellow-300 to-amber-500'],
  [/tienda|shop|vend|compra|carrito/i, ShoppingBag, 'from-orange-400 to-red-500'],
  [/anuncio|publicidad|campa[ñn]a|pauta|puja|ACoS/i, Megaphone, 'from-pink-400 to-rose-600'],
  [/video|creador|grabar|contenido|gancho|guion/i, Clapperboard, 'from-fuchsia-400 to-purple-600'],
  [/env[ií]o|flete|despach|bodega|log[ií]stic|FBA/i, Truck, 'from-sky-400 to-blue-600'],
  [/inventario|unidad|empaque|caja|lote/i, Package, 'from-amber-400 to-orange-600'],
  [/precio|margen|costo|comisi|d[óo]lar|US\$|arancel|plata|dinero|ganancia/i, Coins, 'from-emerald-400 to-green-600'],
  [/busca|b[úu]squeda|palabra clave/i, Search, 'from-cyan-400 to-sky-600'],
  [/dato|m[ée]trica|medir|ventas del|ranking|an[áa]lisis/i, BarChart3, 'from-indigo-400 to-violet-600'],
  [/crec|tendencia|escala/i, TrendingUp, 'from-lime-400 to-green-600'],
  [/cliente|audiencia|persona|comprador|seguidor/i, Users, 'from-orange-300 to-orange-600'],
  [/marca|registr/i, BadgeCheck, 'from-blue-400 to-indigo-600'],
  [/semana|mes|d[ií]a|fecha|temporada|tiempo|black friday|prime day/i, CalendarClock, 'from-teal-400 to-emerald-600'],
  [/\bIA\b|inteligencia artificial|autom[áa]tic|smart/i, Bot, 'from-violet-400 to-purple-700'],
  [/pol[ií]tica|segur|prohibid|regla|FDA/i, ShieldCheck, 'from-slate-300 to-slate-500'],
  [/objetivo|meta\b/i, Target, 'from-red-400 to-rose-600'],
  [/mensaje|comentario|chat/i, MessageCircle, 'from-green-400 to-emerald-600'],
  [/EE\. ?UU\.|Estados Unidos|export|import|latin/i, Globe2, 'from-sky-300 to-indigo-500'],
];

export function iconoPara(texto: string): { Icono: LucideIcon; color: string } {
  for (const [re, Icono, color] of ICONOS) if (re.test(texto)) return { Icono, color };
  return { Icono: Lightbulb, color: 'from-orange-400 to-orange-600' };
}

export function Ilustracion({ texto, size = 'lg' }: { texto: string; size?: 'lg' | 'sm' }) {
  const { Icono, color } = iconoPara(texto);
  const grande = size === 'lg';
  return (
    <motion.div
      initial={{ scale: 0.4, rotate: -20, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 180, damping: 13 }}
      className={`relative flex shrink-0 items-center justify-center bg-gradient-to-br ${color} text-white shadow-[0_10px_40px_rgba(0,0,0,0.35)] ${
        grande ? 'h-20 w-20 rounded-[26px]' : 'h-10 w-10 rounded-xl'
      }`}
    >
      <motion.span animate={{ y: [0, -4, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
        <Icono size={grande ? 38 : 20} strokeWidth={2.2} />
      </motion.span>
      {grande && (
        <motion.span
          className="absolute inset-0 rounded-[26px] border-2 border-white/60"
          animate={{ scale: [1, 1.3], opacity: [0.7, 0] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        />
      )}
    </motion.div>
  );
}

// ── La cifra clave de una frase («15 %», «US$40», «8 semanas») ──

const CIFRA = /(US\$\s?\d[\d.,]*|\d[\d.,]*\s?%|\d[\d.,]*\s?(?:a\s\d+\s)?(?:semanas|d[ií]as|meses|horas|segundos|veces|estrellas|unidades)|\d+\s?(?:mil|millones))/i;

export function cifraDe(texto: string): string | null {
  const m = texto.match(CIFRA);
  return m ? m[1].replace(/\s+/g, ' ').trim() : null;
}

export function CifraGrande({ cifra }: { cifra: string }) {
  // Cuenta desde 0 hasta el número (respetando el resto del texto).
  const m = cifra.match(/\d[\d.,]*/);
  const objetivo = m ? Number(m[0].replace(/\./g, '').replace(',', '.')) : NaN;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!Number.isFinite(objetivo)) return;
    const t0 = performance.now();
    let raf = 0;
    const paso = (t: number) => {
      const k = Math.min(1, (t - t0) / 900);
      setN(Math.round(objetivo * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [objetivo]);
  const texto = m && Number.isFinite(objetivo) ? cifra.replace(m[0], n.toLocaleString('es-CO')) : cifra;
  return (
    <motion.p
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 14 }}
      className="bg-gradient-to-br from-orange-200 via-orange-400 to-orange-600 bg-clip-text text-[64px] font-black leading-none tracking-tight text-transparent drop-shadow"
    >
      {texto}
    </motion.p>
  );
}

// ── Sonidos cortos (se generan, no se descargan) ──

let ctx: AudioContext | null = null;
/** Se llama en el mismo toque que abre la lección (iPhone lo exige). */
export function prepararSonidos() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

let mudo = false;
export const silenciarSonidos = (s: boolean) => {
  mudo = s;
};

function nota(f: number, inicio: number, dur: number, tipo: OscillatorType = 'sine', vol = 0.12) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = tipo;
  o.frequency.value = f;
  const t = ctx.currentTime + inicio;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function sonido(s: 'bien' | 'mal' | 'fin' | 'tap' | 'combo') {
  if (!ctx || mudo) return;
  if (ctx.state === 'suspended') void ctx.resume();
  if (s === 'tap') nota(660, 0, 0.06, 'triangle', 0.05);
  if (s === 'bien') {
    nota(784, 0, 0.14, 'triangle');
    nota(1175, 0.09, 0.22, 'triangle');
  }
  if (s === 'combo') {
    nota(784, 0, 0.1, 'triangle');
    nota(988, 0.07, 0.1, 'triangle');
    nota(1319, 0.14, 0.26, 'triangle');
  }
  if (s === 'mal') {
    nota(220, 0, 0.18, 'sawtooth', 0.05);
    nota(185, 0.12, 0.25, 'sawtooth', 0.05);
  }
  if (s === 'fin') [523, 659, 784, 1047].forEach((f, k) => nota(f, k * 0.11, 0.35, 'triangle', 0.1));
}

// ── Confeti ──

const COLORES = ['#f97316', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#ffffff'];

export function Confeti({ cantidad = 36 }: { cantidad?: number }) {
  const [piezas] = useState(() =>
    Array.from({ length: cantidad }, (_, k) => ({
      x: (Math.random() - 0.5) * 340,
      y: -(120 + Math.random() * 260),
      r: Math.random() * 720 - 360,
      c: COLORES[k % COLORES.length],
      d: 0.9 + Math.random() * 0.7,
      w: 6 + Math.random() * 6,
    }))
  );
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden [overflow:clip]">
      {piezas.map((p, k) => (
        <motion.span
          key={k}
          className="absolute rounded-sm"
          style={{ width: p.w, height: p.w * 0.45, background: p.c, top: '55%' }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 420], rotate: p.r, opacity: [1, 1, 0] }}
          transition={{ duration: p.d + 0.8, ease: 'easeOut', times: [0, 0.4, 1] }}
        />
      ))}
    </div>
  );
}

// ── «Está hablando»: el presentador y las barras de la voz ──

export function Presentador({ hablando }: { hablando: boolean }) {
  return (
    <div className="pointer-events-none flex items-center gap-2 rounded-full bg-black/30 py-1 pl-1 pr-3 backdrop-blur">
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 font-logo text-[13px] font-black text-white">
        e
        {hablando && (
          <motion.span className="absolute inset-0 rounded-full border-2 border-orange-300" animate={{ scale: [1, 1.5], opacity: [0.8, 0] }} transition={{ duration: 1, repeat: Infinity }} />
        )}
      </span>
      <span className="flex h-4 items-end gap-[3px]">
        {[0, 1, 2, 3, 4].map((k) => (
          <motion.span
            key={k}
            className="w-[3px] rounded-full bg-white"
            animate={hablando ? { height: [4, 14, 6, 12, 4] } : { height: 4 }}
            transition={hablando ? { duration: 0.8 + k * 0.08, repeat: Infinity, delay: k * 0.1 } : { duration: 0.2 }}
          />
        ))}
      </span>
    </div>
  );
}

// ── Música de fondo (se genera aquí: acordes suaves y un arpegio) ──
// Baja sola cuando habla la voz. Sin archivos ni licencias de por medio.

const ACORDES = [
  [261.63, 329.63, 392.0, 493.88], // Do maj7
  [220.0, 261.63, 329.63, 392.0], // La m7
  [174.61, 220.0, 261.63, 329.63], // Fa maj7
  [196.0, 246.94, 293.66, 392.0], // Sol
];
const COMPAS = 4; // segundos por acorde
let musica: { salida: GainNode; reloj: ReturnType<typeof setInterval>; siguiente: number; paso: number } | null = null;

function programarAcorde(c: AudioContext, salida: GainNode, inicio: number, acorde: number[], paso: number) {
  // Colchón: cada nota con dos osciladores apenas desafinados.
  for (const f of acorde) {
    for (const desafino of [-4, 4]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = desafino;
      g.gain.setValueAtTime(0, inicio);
      g.gain.linearRampToValueAtTime(0.018, inicio + 1.2);
      g.gain.setValueAtTime(0.018, inicio + COMPAS - 0.6);
      g.gain.linearRampToValueAtTime(0, inicio + COMPAS + 0.4);
      o.connect(g).connect(salida);
      o.start(inicio);
      o.stop(inicio + COMPAS + 0.5);
    }
  }
  // Bajo.
  const b = c.createOscillator();
  const gb = c.createGain();
  b.type = 'sine';
  b.frequency.value = acorde[0] / 2;
  gb.gain.setValueAtTime(0, inicio);
  gb.gain.linearRampToValueAtTime(0.05, inicio + 0.3);
  gb.gain.exponentialRampToValueAtTime(0.004, inicio + COMPAS);
  b.connect(gb).connect(salida);
  b.start(inicio);
  b.stop(inicio + COMPAS + 0.1);
  // Arpegio liviano, un compás sí y uno no.
  if (paso % 2 === 1) {
    const orden = [0, 2, 1, 3, 2, 1, 3, 2];
    orden.forEach((n, k) => {
      const t = inicio + k * (COMPAS / 8);
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = acorde[n] * 2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.022, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.45);
      o.connect(g).connect(salida);
      o.start(t);
      o.stop(t + 0.5);
    });
  }
}

export function iniciarMusica() {
  const c = ctx;
  if (!c || musica) return;
  if (c.state === 'suspended') void c.resume();
  const filtro = c.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 1400;
  const salida = c.createGain();
  salida.gain.setValueAtTime(0, c.currentTime);
  salida.gain.linearRampToValueAtTime(1, c.currentTime + 2);
  salida.connect(filtro).connect(c.destination);
  const m = { salida, reloj: setInterval(() => {}, 1000), siguiente: c.currentTime + 0.1, paso: 0 };
  const programar = () => {
    // Deja programado lo que viene en los próximos segundos.
    while (m.siguiente < c.currentTime + COMPAS * 1.5) {
      programarAcorde(c, salida, m.siguiente, ACORDES[m.paso % ACORDES.length], m.paso);
      m.siguiente += COMPAS;
      m.paso++;
    }
  };
  clearInterval(m.reloj);
  m.reloj = setInterval(programar, 1000);
  programar();
  musica = m;
}

export function detenerMusica() {
  const c = ctx;
  if (!c || !musica) return;
  const m = musica;
  musica = null;
  clearInterval(m.reloj);
  m.salida.gain.cancelScheduledValues(c.currentTime);
  m.salida.gain.setTargetAtTime(0, c.currentTime, 0.25);
  setTimeout(() => m.salida.disconnect(), 1500);
}

/** Con voz, la música baja; sin voz, vuelve. */
export function bajarMusica(hablando: boolean) {
  const c = ctx;
  if (!c || !musica) return;
  musica.salida.gain.setTargetAtTime(hablando ? 0.35 : 1, c.currentTime, 0.3);
}
