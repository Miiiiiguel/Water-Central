import { motion } from 'framer-motion';
import { Heart, MessageCircle, Search, Share2, ShoppingCart, Star, Truck } from 'lucide-react';

// Las ilustraciones animadas de los videos: pequeñas «pantallas» que
// muestran de qué se habla (un celular con videos, una tienda, un
// buscador, un panel de anuncios, un envío, el desglose del precio…).
// Son genéricas: no copian la interfaz de ninguna plataforma.

export type IdEscenario =
  | 'feed'
  | 'tienda'
  | 'busqueda'
  | 'anuncios'
  | 'envio'
  | 'dinero'
  | 'datos'
  | 'resenas'
  | 'calendario'
  | 'mundo'
  | 'marca'
  | 'ia'
  | 'idea';

const REGLAS: [RegExp, IdEscenario][] = [
  [/registr\w* (tu|la|de) marca|Brand Registry|proteg|copia|falsific|propiedad intelectual/i, 'marca'],
  [/\bIA\b|inteligencia artificial|autom[áa]tic|smart\+|GMV Max|algoritmo/i, 'ia'],
  [/rese[ñn]a|estrella|calificaci|opini|prueba social|Vine/i, 'resenas'],
  [/anuncio|publicidad|campa[ñn]a|pauta|puja|presupuesto|ACoS|segmentaci|p[íi]xel|conversi[oó]n|grupo de anuncios/i, 'anuncios'],
  [/busca|b[úu]squeda|palabra clave|t[íi]tulo|SEO/i, 'busqueda'],
  [/env[ií]o|flete|bodega|log[ií]stic|FBA|FBM|import|aduana|despach|inventario|reposici|agente de carga/i, 'envio'],
  [/precio|margen|costo|comisi|arancel|utilidad|ganancia|tarifa|IVA|d[óo]lar|plata|dinero/i, 'dinero'],
  [/pa[íi]s|mundo|mercado|regi[óo]n|export|internacional|idioma|Europa|Asia|Am[ée]rica|M[ée]xico|Brasil|Jap[óo]n/i, 'mundo'],
  [/fecha|temporada|Black Friday|Prime Day|Navidad|Buen Fin|calendario|planea|11\.11/i, 'calendario'],
  [/marca|registr|proteg|seguridad|pol[íi]tica|prohibid|regla|norma|FDA|sanitari/i, 'marca'],
  [/dato|m[ée]trica|medir|ventas del|ranking|an[áa]lisis|demanda|crec|tendencia|resultado|BSR/i, 'datos'],
  [/video|creador|contenido|gancho|guion|grab|en vivo|transmisi|org[áa]nic|seguidor|comunidad|afiliad/i, 'feed'],
  [/tienda|shop|cat[áa]logo|producto|compra|vend|carrito|listing|vitrina/i, 'tienda'],
];

export function escenarioPara(texto: string): IdEscenario {
  for (const [re, id] of REGLAS) if (re.test(texto)) return id;
  return 'idea';
}

const RELEVO: IdEscenario[] = ['idea', 'datos', 'tienda', 'feed', 'dinero', 'mundo'];

/** Un escenario por escena, sin repetir el mismo dos veces seguidas. */
export function escenariosDe(textos: (string | null)[]): (IdEscenario | null)[] {
  let anterior: IdEscenario | null = null;
  return textos.map((t, k) => {
    if (t === null) return null;
    const candidatos = Array.from(new Set([...REGLAS.filter(([re]) => re.test(t)).map(([, id]) => id), ...RELEVO]));
    const id = candidatos.find((c) => c !== anterior) ?? candidatos[k % candidatos.length];
    anterior = id;
    return id;
  });
}

// ── Fotos propias (generadas para Easycomex, sin derechos de terceros) ──

const FOTOS: { n: number; re: RegExp; id: IdEscenario }[] = [
  { n: 5, re: /en vivo|transmisi|live/i, id: 'feed' },
  { n: 21, re: /comentario|comunidad|respond/i, id: 'feed' },
  { n: 20, re: /\bmarcas\b|brief|colabor|afiliad|creadores/i, id: 'feed' },
  { n: 19, re: /grab|luz|plano|edit|c[áa]mara|tr[íi]pode/i, id: 'feed' },
  { n: 0, re: /creador|creadora|gancho|guion|contenido|habla/i, id: 'feed' },
  { n: 1, re: /demostr|tutorial|mostrar el producto|en uso/i, id: 'feed' },
  { n: 2, re: /video|vistas|retenci|org[áa]nic|seguidor|para ti/i, id: 'feed' },
  { n: 4, re: /abrir|paquete|unboxing|lleg[óa]|cliente/i, id: 'resenas' },
  { n: 11, re: /rese[ñn]a|estrella|calificaci|opini/i, id: 'resenas' },
  { n: 18, re: /anuncio|publicidad|campa[ñn]a|puja|presupuesto|ACoS|pauta/i, id: 'anuncios' },
  { n: 17, re: /busca|b[úu]squeda|palabra clave|t[íi]tulo|listing/i, id: 'busqueda' },
  { n: 15, re: /\bIA\b|inteligencia artificial|autom[áa]tic|algoritmo/i, id: 'ia' },
  { n: 14, re: /marca|empaque|registr|proteg|dise[ñn]/i, id: 'marca' },
  { n: 7, re: /bodega|FBA|inventario|almac|reposici/i, id: 'envio' },
  { n: 23, re: /pedido|despach|empac|env[íi]o/i, id: 'envio' },
  { n: 8, re: /flete|import|aduana|arancel|contenedor|carga/i, id: 'envio' },
  { n: 9, re: /precio|margen|costo|comisi|utilidad|ganancia|tarifa|IVA|n[úu]meros/i, id: 'dinero' },
  { n: 12, re: /fecha|temporada|Black Friday|Prime Day|Navidad|Buen Fin|11\.11/i, id: 'calendario' },
  { n: 13, re: /pa[íi]s|mundo|regi[óo]n|export|internacional|Europa|M[ée]xico|Brasil|Jap[óo]n/i, id: 'mundo' },
  { n: 10, re: /an[áa]lisis|demanda|competencia|mercado|equipo/i, id: 'datos' },
  { n: 6, re: /dato|m[ée]trica|medir|ventas|ranking|resultado|crec/i, id: 'datos' },
  { n: 22, re: /caf[ée]|alimento|origen|finca/i, id: 'tienda' },
  { n: 3, re: /producto|cat[áa]logo|tienda|vitrina/i, id: 'tienda' },
  { n: 16, re: /idea|plan|estrategia|objetivo|paso/i, id: 'idea' },
];

export const urlFoto = (n: number) => `/academia/fotos/${String(n).padStart(2, '0')}.webp`;

export interface Visual {
  id: IdEscenario;
  /** Si la escena va con foto en vez de animación. */
  foto: number | null;
}

/**
 * Lo que se ve en cada escena: fotos y animaciones alternadas (la portada
 * siempre con foto), sin repetir foto en la misma lección ni la misma
 * animación dos veces seguidas.
 */
export function visualesDe(textos: (string | null)[]): (Visual | null)[] {
  const ids = escenariosDe(textos);
  const usadas = new Set<number>();
  let orden = 0;
  return textos.map((t, k) => {
    const id = ids[k];
    if (t === null || id === null) return null;
    const conFoto = k === 0 || orden % 2 === 1;
    orden++;
    if (!conFoto) return { id, foto: null };
    const f = FOTOS.find((x) => !usadas.has(x.n) && x.re.test(t)) ?? FOTOS.find((x) => !usadas.has(x.n) && x.id === id);
    if (!f) return { id, foto: null };
    usadas.add(f.n);
    return { id: f.id, foto: f.n };
  });
}

const EMOJI: Record<IdEscenario, string> = {
  feed: '🎬', tienda: '🛍️', busqueda: '🔎', anuncios: '📈', envio: '📦', dinero: '💰', datos: '📊',
  resenas: '⭐', calendario: '📅', mundo: '🌎', marca: '🛡️', ia: '✨', idea: '💡',
};

/** Una foto con movimiento lento de cámara y un detalle animado encima. */
export function Foto({ n, id, avance, bajita = false }: { n: number; id: IdEscenario; avance: number; bajita?: boolean }) {
  const deIzquierda = n % 2 === 0;
  return (
    <div className={`relative mx-auto w-full max-w-[340px] overflow-hidden rounded-[28px] border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.4)] ${bajita ? 'h-[150px]' : 'h-[220px]'}`}>
      <motion.img
        src={urlFoto(n)}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        initial={{ scale: 1.18, x: deIzquierda ? -14 : 14, opacity: 0 }}
        animate={{ scale: 1.04, x: 0, opacity: 1 }}
        transition={{ duration: 9, ease: 'easeOut', opacity: { duration: 0.6 } }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
      <motion.span
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.5, type: 'spring', stiffness: 220, damping: 12 }}
        className="absolute bottom-3 left-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/90 text-xl shadow-lg"
      >
        {EMOJI[id]}
      </motion.span>
      <div className="absolute bottom-4 left-16 right-4 h-1.5 overflow-hidden rounded-full bg-white/30">
        <div className="h-full rounded-full bg-orange-400 transition-[width] duration-300" style={{ width: `${Math.round(avance * 100)}%` }} />
      </div>
    </div>
  );
}

/** Un marco de «pantalla» donde vive la ilustración. */
function Marco({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative mx-auto h-[210px] w-full max-w-[330px] overflow-hidden rounded-[28px] border border-white/15 bg-white/[0.07] shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur ${className}`}>
      {children}
    </div>
  );
}

const repetir = { repeat: Infinity, ease: 'easeInOut' as const };

// ── Un celular con un video vertical, corazones y el botón de comprar ──
function Feed({ avance }: { avance: number }) {
  return (
    <Marco className="flex items-center justify-center">
      <motion.div
        initial={{ y: 30, rotate: -4, opacity: 0 }}
        animate={{ y: 0, rotate: -4, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 14 }}
        className="relative h-[190px] w-[110px] overflow-hidden rounded-[22px] border-[3px] border-white/80 bg-gradient-to-b from-fuchsia-500 via-purple-600 to-indigo-800"
      >
        <motion.div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.35),transparent_55%)]" animate={{ x: [-20, 20, -20] }} transition={{ duration: 6, ...repetir }} />
        <div className="absolute bottom-3 left-2 right-8 space-y-1">
          <div className="h-1.5 w-14 rounded-full bg-white/80" />
          <div className="h-1.5 w-10 rounded-full bg-white/50" />
          <motion.div
            className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-orange-500 px-1.5 py-0.5 text-[8px] font-black text-white"
            animate={{ scale: [1, 1.12, 1] }}
            transition={{ duration: 1.2, ...repetir }}
          >
            <ShoppingCart size={8} /> Comprar
          </motion.div>
        </div>
        <div className="absolute bottom-4 right-1.5 flex flex-col items-center gap-2 text-white">
          <Heart size={13} fill="currentColor" />
          <MessageCircle size={13} />
          <Share2 size={13} />
        </div>
        <div className="absolute inset-x-0 top-0 h-0.5 bg-white/30">
          <div className="h-full bg-white" style={{ width: `${Math.round(avance * 100)}%` }} />
        </div>
      </motion.div>
      {[0, 1, 2, 3].map((k) => (
        <motion.span
          key={k}
          className="absolute text-xl"
          style={{ left: `${58 + k * 6}%`, bottom: 30 }}
          animate={{ y: [0, -150], opacity: [0, 1, 0], x: [0, k % 2 ? 14 : -14] }}
          transition={{ duration: 2.4, delay: k * 0.6, repeat: Infinity }}
        >
          ❤️
        </motion.span>
      ))}
      <motion.div
        className="absolute left-4 top-6 rounded-2xl bg-white px-2.5 py-1.5 text-[10px] font-bold text-gray-700 shadow-lg"
        animate={{ y: [6, 0, 6], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 3.2, repeat: Infinity }}
      >
        «¿Dónde lo compro?» 😍
      </motion.div>
    </Marco>
  );
}

// ── Tarjeta de producto, botón y carrito que se llena ──
function Tienda({ avance }: { avance: number }) {
  const n = 1 + Math.floor(avance * 8);
  return (
    <Marco className="flex items-center justify-center gap-4 px-5">
      <motion.div initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="w-[150px] rounded-2xl bg-white p-3 text-gray-800 shadow-xl">
        <motion.div
          className="flex h-20 items-center justify-center rounded-xl bg-gradient-to-br from-orange-100 to-amber-50 text-4xl"
          animate={{ rotate: [0, -4, 4, 0] }}
          transition={{ duration: 3, ...repetir }}
        >
          📦
        </motion.div>
        <div className="mt-2 h-2 w-24 rounded-full bg-gray-200" />
        <div className="mt-1.5 flex items-center gap-0.5 text-amber-400">
          {[0, 1, 2, 3, 4].map((k) => (
            <Star key={k} size={9} fill="currentColor" />
          ))}
        </div>
        <p className="mt-1 text-sm font-black">US$24.90</p>
        <motion.div
          className="mt-1.5 rounded-lg bg-orange-500 py-1 text-center text-[10px] font-black text-white"
          animate={{ scale: [1, 0.92, 1] }}
          transition={{ duration: 1.6, ...repetir }}
        >
          Agregar al carrito
        </motion.div>
      </motion.div>
      <div className="relative">
        <motion.div animate={{ x: [0, 4, 0] }} transition={{ duration: 1.6, ...repetir }} className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-white">
          <ShoppingCart size={30} />
        </motion.div>
        <motion.span
          key={n}
          initial={{ scale: 1.8 }}
          animate={{ scale: 1 }}
          className="absolute -right-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-green-500 px-1 text-xs font-black text-white"
        >
          {n}
        </motion.span>
        <motion.span
          className="absolute -left-10 top-4 text-lg"
          animate={{ x: [0, 40], opacity: [0, 1, 0], scale: [1, 0.6] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        >
          📦
        </motion.span>
      </div>
    </Marco>
  );
}

// ── Un buscador que escribe solo y resultados que suben ──
function Busqueda({ avance }: { avance: number }) {
  const consulta = 'café colombiano orgánico';
  const letras = Math.min(consulta.length, Math.floor(Math.min(1, avance * 2.2) * consulta.length) + 2);
  return (
    <Marco className="px-5 pt-5">
      <div className="flex items-center gap-2 rounded-full bg-white px-3 py-2 text-gray-700 shadow-lg">
        <Search size={14} className="text-gray-400" />
        <span className="text-[12px] font-semibold">
          {consulta.slice(0, letras)}
          <motion.span animate={{ opacity: [1, 0] }} transition={{ duration: 0.6, repeat: Infinity }} className="ml-0.5 inline-block h-3 w-px bg-gray-700 align-middle" />
        </span>
      </div>
      <div className="mt-3 space-y-2">
        {[0, 1, 2].map((k) => (
          <motion.div
            key={k}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 + k * 0.25 }}
            className={`flex items-center gap-2 rounded-xl p-2 ${k === 0 ? 'bg-white text-gray-800 ring-2 ring-orange-400' : 'bg-white/15 text-white'}`}
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-lg text-base ${k === 0 ? 'bg-orange-100' : 'bg-white/20'}`}>{['☕', '🫘', '🥤'][k]}</span>
            <span className="flex-1 space-y-1">
              <span className={`block h-1.5 rounded-full ${k === 0 ? 'w-28 bg-gray-300' : 'w-24 bg-white/40'}`} />
              <span className={`block h-1.5 rounded-full ${k === 0 ? 'w-16 bg-gray-200' : 'w-14 bg-white/25'}`} />
            </span>
            {k === 0 && <span className="rounded-full bg-orange-500 px-1.5 py-0.5 text-[9px] font-black text-white">#1</span>}
          </motion.div>
        ))}
      </div>
    </Marco>
  );
}

// ── Panel de anuncios: métricas que suben y una curva que se dibuja ──
function Anuncios({ avance }: { avance: number }) {
  const k = Math.min(1, avance * 1.3);
  const metricas = [
    { t: 'Impresiones', v: Math.round(48000 * k).toLocaleString('es-CO') },
    { t: 'Clics', v: Math.round(1900 * k).toLocaleString('es-CO') },
    { t: 'Ventas', v: Math.round(142 * k).toLocaleString('es-CO') },
  ];
  return (
    <Marco className="p-4">
      <div className="grid grid-cols-3 gap-2">
        {metricas.map((m) => (
          <div key={m.t} className="rounded-xl bg-white/12 bg-white/10 p-2 text-white">
            <p className="text-[9px] font-bold uppercase text-white/60">{m.t}</p>
            <p className="text-sm font-black tabular-nums">{m.v}</p>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 300 100" className="mt-3 h-[100px] w-full">
        <defs>
          <linearGradient id="curva" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d="M0,90 C40,85 60,70 90,72 S150,40 180,45 S240,15 300,8 L300,100 L0,100 Z"
          fill="url(#curva)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
        />
        <motion.path
          d="M0,90 C40,85 60,70 90,72 S150,40 180,45 S240,15 300,8"
          fill="none"
          stroke="#fb923c"
          strokeWidth={3}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.8, ease: 'easeOut' }}
        />
      </svg>
      <motion.div
        className="absolute right-4 top-[74px] rounded-full bg-green-500 px-2 py-0.5 text-[10px] font-black text-white"
        animate={{ y: [0, -4, 0] }}
        transition={{ duration: 1.8, ...repetir }}
      >
        ▲ ROAS 3.2
      </motion.div>
    </Marco>
  );
}

// ── Un mapa: la carga viaja del origen al destino ──
function Envio() {
  const ruta = 'M40,150 C110,40 210,40 285,110';
  return (
    <Marco>
      <svg viewBox="0 0 330 210" className="absolute inset-0 h-full w-full">
        {Array.from({ length: 60 }, (_, k) => (
          <circle key={k} cx={(k * 53) % 330} cy={(k * 37) % 210} r={1.2} fill="rgba(255,255,255,0.18)" />
        ))}
        <path d={ruta} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={2} strokeDasharray="6 6" />
        <motion.path d={ruta} fill="none" stroke="#fb923c" strokeWidth={3} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2.2, ease: 'easeInOut' }} />
        <circle cx={40} cy={150} r={7} fill="#fb923c" />
        <circle cx={285} cy={110} r={7} fill="#4ade80" />
      </svg>
      <motion.div
        className="absolute text-2xl"
        style={{ offsetPath: `path('${ruta}')`, offsetRotate: '0deg' } as React.CSSProperties}
        initial={{ offsetDistance: '0%' } as never}
        animate={{ offsetDistance: '100%' } as never}
        transition={{ duration: 2.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 1 }}
      >
        <span className="-ml-3 -mt-4 block">✈️</span>
      </motion.div>
      <span className="absolute bottom-[38px] left-4 rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-gray-700">Tu país</span>
      <span className="absolute right-3 top-[124px] rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-gray-700">Destino</span>
      <div className="absolute bottom-3 right-4 flex items-end gap-1">
        {[0, 1, 2].map((k) => (
          <motion.span key={k} initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.6 + k * 0.25, type: 'spring' }} className="text-xl">
            📦
          </motion.span>
        ))}
        <Truck size={22} className="ml-1 text-white" />
      </div>
    </Marco>
  );
}

// ── El precio partido en pedazos: lo que se va y lo que queda ──
function Dinero() {
  const partes = [
    { t: 'Costo', p: 32, c: 'bg-sky-400' },
    { t: 'Comisión', p: 15, c: 'bg-pink-400' },
    { t: 'Envío', p: 18, c: 'bg-amber-400' },
    { t: 'Publicidad', p: 13, c: 'bg-purple-400' },
    { t: 'Te queda', p: 22, c: 'bg-green-400' },
  ];
  return (
    <Marco className="px-5 pt-6">
      <div className="flex items-baseline justify-between text-white">
        <span className="text-xs font-bold text-white/70">Precio de venta</span>
        <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="text-2xl font-black">
          US$30
        </motion.span>
      </div>
      <div className="mt-3 flex h-9 overflow-hidden rounded-xl">
        {partes.map((x, k) => (
          <motion.div
            key={x.t}
            className={`${x.c} h-full`}
            initial={{ width: 0 }}
            animate={{ width: `${x.p}%` }}
            transition={{ delay: 0.3 + k * 0.35, duration: 0.5 }}
          />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-1.5">
        {partes.map((x, k) => (
          <motion.span key={x.t} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + k * 0.35 }} className="flex items-center gap-1 text-[10px] font-bold text-white">
            <span className={`h-2 w-2 rounded-full ${x.c}`} /> {x.t}
          </motion.span>
        ))}
      </div>
      <motion.span
        className="absolute bottom-4 right-5 text-3xl"
        animate={{ y: [0, -8, 0], rotate: [0, 10, 0] }}
        transition={{ duration: 2, ...repetir }}
      >
        🪙
      </motion.span>
    </Marco>
  );
}

// ── Barras que crecen y una flecha de tendencia ──
function Datos({ avance }: { avance: number }) {
  const barras = [30, 42, 38, 55, 63, 72, 88];
  return (
    <Marco className="px-5 pb-4 pt-5">
      <div className="flex items-center justify-between text-white">
        <span className="text-xs font-bold text-white/70">Ventas por mes</span>
        <span className="rounded-full bg-green-500 px-2 py-0.5 text-[10px] font-black">+{Math.round(20 + avance * 60)} %</span>
      </div>
      <div className="mt-3 flex h-[130px] items-end gap-2">
        {barras.map((h, k) => (
          <motion.div
            key={k}
            className={`flex-1 rounded-t-lg ${k === barras.length - 1 ? 'bg-orange-400' : 'bg-white/40'}`}
            initial={{ height: 0 }}
            animate={{ height: `${h}%` }}
            transition={{ delay: 0.15 * k, type: 'spring', stiffness: 90, damping: 14 }}
          />
        ))}
      </div>
    </Marco>
  );
}

// ── Estrellas que se llenan y reseñas que aparecen ──
function Resenas() {
  return (
    <Marco className="px-5 pt-5">
      <div className="flex items-center gap-1">
        {[0, 1, 2, 3, 4].map((k) => (
          <motion.span key={k} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.15 * k, type: 'spring' }}>
            <Star size={26} className="text-amber-400" fill="currentColor" />
          </motion.span>
        ))}
        <span className="ml-2 text-xl font-black text-white">4.8</span>
      </div>
      <div className="mt-3 space-y-2">
        {['«Llegó rapidísimo y es tal cual la foto»', '«La mejor compra del mes, lo recomiendo»'].map((t, k) => (
          <motion.div
            key={t}
            initial={{ opacity: 0, x: k % 2 ? 30 : -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.9 + k * 0.5 }}
            className={`max-w-[85%] rounded-2xl bg-white px-3 py-2 text-[11px] font-semibold text-gray-700 shadow ${k % 2 ? 'ml-auto' : ''}`}
          >
            {t}
          </motion.div>
        ))}
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="absolute bottom-3 left-5 text-[11px] font-bold text-white/80">
        2.341 reseñas
      </motion.p>
    </Marco>
  );
}

// ── Un calendario con las fechas fuertes marcadas ──
function Calendario() {
  const marcadas: Record<number, string> = { 11: '11.11', 24: 'Black Friday', 27: 'Cyber' };
  return (
    <Marco className="px-5 pt-4">
      <p className="text-xs font-black uppercase tracking-wider text-white/80">Noviembre</p>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {Array.from({ length: 30 }, (_, k) => k + 1).map((d) => (
          <motion.div
            key={d}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: marcadas[d] ? [1, 1.15, 1] : 1 }}
            transition={{ delay: d * 0.02, ...(marcadas[d] ? { scale: { duration: 1.2, repeat: Infinity, delay: 1 } } : {}) }}
            className={`flex h-[22px] items-center justify-center rounded-md text-[10px] font-bold ${marcadas[d] ? 'bg-orange-500 text-white' : 'bg-white/10 text-white/70'}`}
          >
            {d}
          </motion.div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="absolute bottom-3 left-5 right-5 flex gap-1.5">
        {Object.values(marcadas).map((t) => (
          <span key={t} className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black text-orange-600">
            {t}
          </span>
        ))}
      </motion.div>
    </Marco>
  );
}

// ── Un globo con países conectados ──
function Mundo() {
  const pines = [
    { x: 95, y: 70, f: '🇺🇸' },
    { x: 110, y: 120, f: '🇲🇽' },
    { x: 150, y: 150, f: '🇨🇴' },
    { x: 190, y: 60, f: '🇪🇸' },
    { x: 230, y: 55, f: '🇩🇪' },
    { x: 270, y: 85, f: '🇯🇵' },
  ];
  return (
    <Marco>
      <svg viewBox="0 0 330 210" className="absolute inset-0 h-full w-full">
        <circle cx={165} cy={105} r={92} fill="rgba(56,189,248,0.18)" stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
        {[-60, -30, 0, 30, 60].map((d) => (
          <ellipse key={d} cx={165} cy={105} rx={92 * Math.cos((d * Math.PI) / 180)} ry={92} fill="none" stroke="rgba(255,255,255,0.12)" />
        ))}
        {[-50, -15, 20, 55].map((d) => (
          <line key={d} x1={165 - 92 * Math.cos(Math.asin(d / 92))} x2={165 + 92 * Math.cos(Math.asin(d / 92))} y1={105 + d} y2={105 + d} stroke="rgba(255,255,255,0.12)" />
        ))}
        {pines.slice(1).map((p, k) => (
          <motion.path
            key={k}
            d={`M150,150 Q${(150 + p.x) / 2},${Math.min(150, p.y) - 50} ${p.x},${p.y}`}
            fill="none"
            stroke="#fb923c"
            strokeWidth={2}
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ delay: 0.4 + k * 0.35, duration: 0.8 }}
          />
        ))}
      </svg>
      {pines.map((p, k) => (
        <motion.span
          key={p.f}
          className="absolute -ml-3 -mt-3 text-xl"
          style={{ left: `${(p.x / 330) * 100}%`, top: `${(p.y / 210) * 100}%` }}
          initial={{ scale: 0 }}
          animate={{ scale: 1, y: [0, -3, 0] }}
          transition={{ delay: 0.3 + k * 0.3, y: { duration: 2, repeat: Infinity, delay: k * 0.2 } }}
        >
          {p.f}
        </motion.span>
      ))}
    </Marco>
  );
}

// ── Un escudo: la marca protegida y las copias tachadas ──
function Marca() {
  return (
    <Marco className="flex items-center justify-center gap-6">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 12 }}
        className="relative flex h-28 w-24 items-center justify-center rounded-b-[48px] rounded-t-2xl bg-gradient-to-b from-blue-400 to-indigo-600 text-4xl shadow-xl"
      >
        ✓
        <motion.span className="absolute inset-0 rounded-b-[48px] rounded-t-2xl border-2 border-white/70" animate={{ scale: [1, 1.18], opacity: [0.8, 0] }} transition={{ duration: 1.6, repeat: Infinity }} />
      </motion.div>
      <div className="space-y-2">
        {[0, 1].map((k) => (
          <motion.div key={k} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 + k * 0.4 }} className="relative rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white/70">
            Copia {k + 1}
            <motion.span className="absolute left-1 right-1 top-1/2 h-0.5 origin-left bg-red-400" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.2 + k * 0.4 }} />
          </motion.div>
        ))}
      </div>
    </Marco>
  );
}

// ── Inteligencia artificial: nodos que se conectan ──
function Ia() {
  const nodos = [
    [70, 60],
    [70, 150],
    [165, 40],
    [165, 105],
    [165, 170],
    [260, 105],
  ];
  const enlaces = [
    [0, 2],
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 5],
    [3, 5],
    [4, 5],
  ];
  return (
    <Marco>
      <svg viewBox="0 0 330 210" className="absolute inset-0 h-full w-full">
        {enlaces.map(([a, b], k) => (
          <motion.line
            key={k}
            x1={nodos[a][0]}
            y1={nodos[a][1]}
            x2={nodos[b][0]}
            y2={nodos[b][1]}
            stroke="rgba(196,181,253,0.7)"
            strokeWidth={2}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: k * 0.15, duration: 0.6 }}
          />
        ))}
        {nodos.map(([x, y], k) => (
          <motion.circle key={k} cx={x} cy={y} r={k === 5 ? 16 : 10} fill={k === 5 ? '#fb923c' : '#a78bfa'} animate={{ r: k === 5 ? [16, 19, 16] : [10, 12, 10] }} transition={{ duration: 1.4, repeat: Infinity, delay: k * 0.2 }} />
        ))}
      </svg>
      <motion.span className="absolute right-[38px] top-[88px] text-lg" animate={{ rotate: [0, 20, 0] }} transition={{ duration: 2, repeat: Infinity }}>
        ✨
      </motion.span>
    </Marco>
  );
}

// ── Una idea: el foco que se enciende ──
function Idea() {
  return (
    <Marco className="flex items-center justify-center">
      <motion.div className="absolute h-36 w-36 rounded-full bg-yellow-300/30 blur-2xl" animate={{ scale: [0.8, 1.2, 0.8] }} transition={{ duration: 2.4, ...repetir }} />
      <motion.span initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 150, damping: 10 }} className="relative text-7xl">
        💡
      </motion.span>
      {Array.from({ length: 8 }, (_, k) => (
        <motion.span
          key={k}
          className="absolute h-1 w-6 rounded-full bg-yellow-200"
          style={{ rotate: `${k * 45}deg`, transformOrigin: '-38px 0', left: '50%', top: '48%', marginLeft: 38 }}
          animate={{ opacity: [0.2, 1, 0.2] }}
          transition={{ duration: 1.6, repeat: Infinity, delay: k * 0.1 }}
        />
      ))}
    </Marco>
  );
}

export function Escenario({ id, avance }: { id: IdEscenario; avance: number }) {
  switch (id) {
    case 'feed':
      return <Feed avance={avance} />;
    case 'tienda':
      return <Tienda avance={avance} />;
    case 'busqueda':
      return <Busqueda avance={avance} />;
    case 'anuncios':
      return <Anuncios avance={avance} />;
    case 'envio':
      return <Envio />;
    case 'dinero':
      return <Dinero />;
    case 'datos':
      return <Datos avance={avance} />;
    case 'resenas':
      return <Resenas />;
    case 'calendario':
      return <Calendario />;
    case 'mundo':
      return <Mundo />;
    case 'marca':
      return <Marca />;
    case 'ia':
      return <Ia />;
    default:
      return <Idea />;
  }
}
