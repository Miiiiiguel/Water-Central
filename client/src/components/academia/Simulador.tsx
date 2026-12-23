import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ElementoSim, Maqueta, PantallaSim, PasoSim } from '@/lib/academia';
import { sonido } from './efectos';

// Un celular dibujado por Easycomex, con una interfaz parecida a TikTok
// (no es una captura ni una copia): en cada paso hay que tocar el botón
// correcto. Si la persona duda o se equivoca, una mano le muestra dónde.

const FONDO: Record<PantallaSim['fondo'], string> = {
  video: 'bg-gradient-to-b from-[#3a2a5c] via-[#5b3d6e] to-[#1d1430] text-white',
  negro: 'bg-[#111] text-white',
  blanco: 'bg-white text-[#161823]',
};

function Elemento({
  el,
  oscuro,
  onToque,
  marcado,
  escribiendo = false,
  tema = 'tiktok',
}: {
  el: ElementoSim;
  oscuro: boolean;
  onToque: () => void;
  marcado: 'bien' | 'mal' | null;
  escribiendo?: boolean;
  tema?: PantallaSim['tema'];
}) {
  const caja = { left: `${el.x}%`, top: `${el.y}%`, width: `${el.w}%`, height: `${el.h}%` };
  const tinta = oscuro ? 'text-white' : 'text-[#161823]';
  const anillo = marcado === 'bien' ? 'ring-2 ring-green-400' : marcado === 'mal' ? 'ring-2 ring-red-500' : '';
  const toque = (ev: React.MouseEvent) => {
    ev.stopPropagation();
    onToque();
  };

  if (el.tipo === 'panel') return <div style={caja} className="absolute rounded-t-2xl bg-white" />;
  if (el.tipo === 'texto')
    return (
      <div style={caja} className={`absolute flex items-center whitespace-pre-wrap text-[9px] font-semibold leading-tight ${oscuro ? 'text-white/90' : 'text-gray-500'}`}>
        {el.texto}
      </div>
    );
  if (el.tipo === 'grafica')
    return (
      <div style={caja} className="absolute flex flex-col rounded-xl bg-gray-50 p-2">
        {el.texto && <span className="mb-1 text-[8px] font-bold text-gray-500">{el.texto}</span>}
        <div className="flex flex-1 items-end gap-1">
          {(el.valores ?? [30, 45, 38, 60, 72, 66, 88]).map((h, k) => (
            <div key={k} className={`flex-1 rounded-t ${tema === 'amazon' ? 'bg-[#ff9900]/80' : tema === 'easycomex' ? 'bg-orange-500/80' : 'bg-[#fe2c55]/70'}`} style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    );
  if (el.tipo === 'rotulo')
    return (
      <div style={caja} className="absolute flex items-center justify-center text-center">
        <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-black leading-tight text-black shadow-lg">{el.texto}</span>
      </div>
    );

  const base = `absolute flex items-center ${anillo} transition-transform active:scale-95`;
  let cuerpo: React.ReactNode;
  let clase = '';
  switch (el.tipo) {
    case 'boton':
      clase = `justify-center rounded-md text-[9px] font-bold ${el.activo ? (tema === 'amazon' ? 'rounded-full bg-[#ffd814] text-[#0f1111]' : tema === 'easycomex' ? 'bg-orange-500 text-white' : 'bg-[#fe2c55] text-white') : oscuro ? 'bg-white/20 text-white' : 'bg-gray-100 text-[#161823]'}`;
      cuerpo = el.texto;
      break;
    case 'icono':
    case 'nav':
      clase = `flex-col justify-center gap-0.5 rounded-lg ${tinta}`;
      cuerpo = (
        <>
          <span className={el.tipo === 'nav' ? 'text-[13px] leading-none' : 'text-[15px] leading-none drop-shadow'}>{el.emoji}</span>
          {el.texto && <span className="text-[7px] font-semibold leading-none">{el.texto}</span>}
        </>
      );
      break;
    case 'mas':
      clase = 'justify-center';
      cuerpo = (
        <span className="relative flex h-[80%] w-[70%] items-center justify-center">
          <span className="absolute inset-0 -translate-x-[3px] rounded-md bg-[#25f4ee]" />
          <span className="absolute inset-0 translate-x-[3px] rounded-md bg-[#fe2c55]" />
          <span className={`relative flex h-full w-full items-center justify-center rounded-md text-[15px] font-black ${oscuro ? 'bg-white text-black' : 'bg-black text-white'}`}>+</span>
        </span>
      );
      break;
    case 'campo':
      clase = `items-start rounded-md px-2 py-1.5 text-left text-[9px] ${oscuro ? 'bg-black/30 text-white/70' : escribiendo ? 'bg-gray-100 text-[#161823]' : 'bg-gray-100 text-gray-400'}`;
      cuerpo = (
        <span>
          {el.texto}
          {escribiendo && <span className="ml-px inline-block h-2.5 w-px animate-pulse bg-[#fe2c55] align-middle" />}
        </span>
      );
      break;
    case 'fila':
      clase = `gap-2 border-b px-1 text-[10px] font-semibold ${oscuro ? 'border-white/10 text-white' : 'border-gray-100 text-[#161823]'}`;
      cuerpo = (
        <>
          <span className="text-[12px]">{el.emoji}</span>
          <span className="flex-1 truncate text-left">{el.texto}</span>
          <span className="text-gray-400">›</span>
        </>
      );
      break;
    case 'interruptor':
      clase = 'justify-between gap-2 px-1 text-[10px] font-semibold text-[#161823]';
      cuerpo = (
        <>
          <span className="text-left leading-tight">{el.texto}</span>
          <span className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${el.activo ? 'bg-[#20d5ec]' : 'bg-gray-300'}`}>
            <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${el.activo ? 'left-3.5' : 'left-0.5'}`} />
          </span>
        </>
      );
      break;
    case 'check':
      clase = 'gap-2 px-1 text-[9.5px] font-semibold text-[#161823]';
      cuerpo = (
        <>
          <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${el.activo ? 'border-[#fe2c55] bg-[#fe2c55] text-[8px] text-white' : 'border-gray-300'}`}>
            {el.activo ? '✓' : ''}
          </span>
          <span className="text-left leading-tight">{el.texto}</span>
        </>
      );
      break;
    case 'tarjeta': {
      const [titulo, detalle] = el.texto.split('\n');
      clase = `gap-1.5 rounded-lg p-1.5 text-left ${oscuro ? 'bg-black/30 text-white' : 'bg-gray-50 text-[#161823]'} ${el.emoji && !detalle && el.h > 12 ? 'flex-col justify-center text-center' : ''}`;
      cuerpo = (
        <>
          {el.emoji && <span className={el.h > 12 && !detalle ? 'text-[22px]' : 'text-[16px]'}>{el.emoji}</span>}
          <span className="min-w-0 leading-tight">
            <span className="block text-[9px] font-bold">{titulo}</span>
            {detalle && <span className="block text-[8px] opacity-70">{detalle}</span>}
          </span>
        </>
      );
      break;
    }
    case 'grabar':
      clase = 'justify-center';
      cuerpo = (
        <span className="flex aspect-square h-full items-center justify-center rounded-full border-4 border-white/80">
          <span className="h-[70%] w-[70%] rounded-full bg-[#fe2c55]" />
        </span>
      );
      break;
  }
  return (
    <button type="button" onClick={toque} style={caja} className={`${base} ${clase}`}>
      {cuerpo}
    </button>
  );
}

function BarraEstado({ oscuro }: { oscuro: boolean }) {
  return (
    <div className={`absolute inset-x-0 top-0 z-10 flex h-[4%] items-center justify-between px-4 text-[8px] font-bold ${oscuro ? 'text-white' : 'text-black'}`}>
      <span>9:41</span>
      <span className="flex items-center gap-1">
        <span className="tracking-tighter">▂▄▆</span>
        <span className={`inline-block h-[7px] w-[13px] rounded-[2px] border ${oscuro ? 'border-white' : 'border-black'} p-[1px]`}>
          <span className={`block h-full w-3/4 rounded-[1px] ${oscuro ? 'bg-white' : 'bg-black'}`} />
        </span>
      </span>
    </div>
  );
}

function Celular({
  paso,
  k,
  onToque,
  marcas,
  pista,
  escrito,
}: {
  paso: PasoSim;
  k: number;
  onToque: (id: string) => void;
  marcas: Record<string, 'bien' | 'mal'>;
  pista: boolean;
  escrito: string | null;
}) {
  const p = paso.pantalla;
  const oscuro = p.fondo !== 'blanco';
  const objetivo = p.elementos.find((x) => x.id === paso.objetivo);
  // Cerca del borde de abajo la mano va encima del botón, apuntando hacia abajo.
  const abajo = objetivo ? objetivo.y + objetivo.h / 2 > 70 : false;
  const [ondas, setOndas] = useState<{ id: number; x: number; y: number }[]>([]);
  const pantallaRef = useRef<HTMLDivElement>(null);
  const onda = (ev: React.PointerEvent) => {
    const r = pantallaRef.current?.getBoundingClientRect();
    if (!r) return;
    const o = { id: Date.now() + Math.random(), x: ev.clientX - r.left, y: ev.clientY - r.top };
    setOndas((v) => [...v.slice(-3), o]);
    setTimeout(() => setOndas((v) => v.filter((x) => x.id !== o.id)), 600);
  };
  return (
    <div className="relative mx-auto h-[360px] w-[176px] shrink-0 rounded-[30px] border-[5px] border-black bg-black shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
      <div ref={pantallaRef} onPointerDown={onda} className="relative h-full w-full overflow-hidden rounded-[25px] bg-black">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={k}
            className={`absolute inset-0 ${FONDO[p.fondo]}`}
            initial={{ x: '35%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '-25%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            {p.fondo !== 'blanco' && p.emoji && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center text-[70px] opacity-80"
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 4, repeat: Infinity }}
              >
                {p.emoji}
              </motion.div>
            )}
            <BarraEstado oscuro={oscuro} />
            {p.titulo && <p className="absolute left-0 right-0 top-[5.6%] text-center text-[10.5px] font-black">{p.titulo}</p>}
            {p.elementos.map((el) => (
              <Elemento
                key={el.id}
                el={el.id === paso.objetivo && escrito !== null ? { ...el, texto: escrito || ' ' } : el}
                oscuro={oscuro && !(p.elementos.some((x) => x.tipo === 'panel' && x.id !== el.id && el.y >= x.y))}
                onToque={() => onToque(el.id)}
                marcado={marcas[el.id] ?? null}
                tema={p.tema}
                escribiendo={el.id === paso.objetivo && escrito !== null}
              />
            ))}
          </motion.div>
        </AnimatePresence>
        <div className="absolute left-1/2 top-1 z-30 h-3 w-14 -translate-x-1/2 rounded-full bg-black" />
        {ondas.map((o) => (
          <motion.span
            key={o.id}
            className="pointer-events-none absolute z-30 h-8 w-8 rounded-full bg-white/50"
            style={{ left: o.x - 16, top: o.y - 16 }}
            initial={{ scale: 0.2, opacity: 0.9 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.5 }}
          />
        ))}
        <AnimatePresence>
          {pista && objetivo && (
            <motion.div
              key={`${k}-${paso.objetivo}`}
              className="pointer-events-none absolute z-20"
              style={{ left: `${objetivo.x + objetivo.w / 2}%`, top: `${objetivo.y + objetivo.h / 2}%` }}
              initial={{ opacity: 0, x: 30, y: abajo ? -40 : 40 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            >
              <motion.span
                className="absolute -left-5 -top-5 h-10 w-10 rounded-full border-2 border-orange-400"
                animate={{ scale: [0.6, 1.3], opacity: [1, 0] }}
                transition={{ duration: 1, repeat: Infinity }}
              />
              <motion.span
                className={`absolute text-[26px] drop-shadow-lg ${abajo ? '-left-3 -top-11' : '-left-1 top-0'}`}
                animate={{ y: abajo ? [-6, 0, -6] : [6, 0, 6] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                {abajo ? '👇' : '👆'}
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const estrellasDe = (errores: number) => (errores === 0 ? 3 : errores <= 2 ? 2 : 1);

export default function Simulador({
  consigna,
  pasos,
  alTerminar,
  hablar,
}: {
  consigna: string;
  pasos: PasoSim[];
  alTerminar: (puntos: number) => void;
  /** Lee en voz alta la narración de un paso. */
  hablar?: (clave: string) => void;
}) {
  const [k, setK] = useState(0);
  const [errores, setErrores] = useState(0);
  const [marcas, setMarcas] = useState<Record<string, 'bien' | 'mal'>>({});
  const [pista, setPista] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [fin, setFin] = useState(false);
  const [escrito, setEscrito] = useState<string | null>(null);
  const [sinAyuda, setSinAyuda] = useState(false);
  const [ronda, setRonda] = useState(0);
  const [inicio, setInicio] = useState(() => Date.now());
  const [segundos, setSegundos] = useState(0);
  const [mejor, setMejor] = useState<{ estrellas: number; segundos: number } | null>(null);
  const yaPuntuo = useRef(false);
  const ocupado = useRef(false);
  const paso = pasos[Math.min(k, pasos.length - 1)];

  // La voz lee cada paso (el primero ya lo dijo la consigna).
  useEffect(() => {
    if (fin || k === 0) return;
    const clave = pasos[k]?.audio;
    if (clave && hablar) hablar(clave);
  }, [k, fin, pasos, hablar]);

  // Si duda, a los 6 segundos aparece la mano (sin ayuda, solo si se equivoca).
  useEffect(() => {
    if (fin) return;
    setPista(false);
    if (sinAyuda) return;
    const t = setTimeout(() => setPista(true), 6000);
    return () => clearTimeout(t);
  }, [k, fin, sinAyuda, ronda]);

  const avanzar = () => {
    setMarcas({});
    setEscrito(null);
    ocupado.current = false;
    if (k + 1 >= pasos.length) {
      const s = Math.max(1, Math.round((Date.now() - inicio) / 1000));
      setSegundos(s);
      setFin(true);
      sonido('fin');
      const est = estrellasDe(errores);
      setMejor((m) => (!m || est > m.estrellas || (est === m.estrellas && s < m.segundos) ? { estrellas: est, segundos: s } : m));
      if (!yaPuntuo.current) {
        yaPuntuo.current = true;
        alTerminar(Math.max(5, 20 - errores * 3));
      }
    } else {
      setK(k + 1);
      setMensaje(null);
    }
  };

  const tocar = (id: string) => {
    if (fin || ocupado.current) return;
    if (id === paso.objetivo) {
      ocupado.current = true;
      sonido('tap');
      setMarcas({ [id]: 'bien' });
      setPista(false);
      if (paso.escribir) {
        // Se escribe solo, letra por letra.
        const texto = paso.escribir;
        let n = 0;
        setEscrito('');
        const t = setInterval(() => {
          n += 2;
          setEscrito(texto.slice(0, n));
          if (n >= texto.length) {
            clearInterval(t);
            setMensaje({ ok: true, texto: paso.bien });
            setTimeout(avanzar, 1100);
          }
        }, 45);
      } else {
        setMensaje({ ok: true, texto: paso.bien });
        setTimeout(avanzar, 1100);
      }
    } else {
      sonido('mal');
      setErrores((n) => n + 1);
      setMarcas({ [id]: 'mal' });
      setPista(true);
      setMensaje({ ok: false, texto: 'Ese no es. Mira dónde señala la mano.' });
      setTimeout(() => setMarcas((m) => (m[id] === 'mal' ? {} : m)), 700);
    }
  };

  const repetir = (ayuda: boolean) => {
    setK(0);
    setErrores(0);
    setMarcas({});
    setMensaje(null);
    setFin(false);
    setEscrito(null);
    setSinAyuda(!ayuda);
    setRonda((r) => r + 1);
    setInicio(Date.now());
    ocupado.current = false;
  };

  const estrellas = estrellasDe(errores);
  return (
    <div className="relative flex min-h-full flex-col items-center justify-center gap-3 px-4 py-2 text-white">
      <div className="w-full">
        <p className="flex items-center justify-between text-xs font-black uppercase tracking-[0.25em] text-orange-300">
          <span>
            Simulador · paso {Math.min(k + 1, pasos.length)} de {pasos.length}
          </span>
          {sinAyuda && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] tracking-wider text-white">Sin ayuda</span>}
        </p>
        <div className="mt-1.5 flex gap-1">
          {pasos.map((_, j) => (
            <span key={j} className={`h-1 flex-1 rounded-full ${j < k || fin ? 'bg-green-400' : j === k ? 'bg-orange-400' : 'bg-white/20'}`} />
          ))}
        </div>
        <p className="mt-1.5 text-[13px] font-semibold text-white/70">{consigna.replace(/^Simulador:\s*/, '')}</p>
        <AnimatePresence mode="wait">
          <motion.p
            key={fin ? 'fin' : `${ronda}-${k}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-1 text-[19px] font-black leading-tight"
          >
            {fin ? '¡Lo lograste!' : paso.instruccion}
          </motion.p>
        </AnimatePresence>
      </div>
      {fin ? (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex w-full flex-col items-center rounded-3xl bg-white/10 p-5 text-center">
          <div className="flex gap-1 text-4xl">
            {[1, 2, 3].map((n) => (
              <motion.span
                key={n}
                initial={{ scale: 0, rotate: -40 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.2 * n, type: 'spring', stiffness: 260, damping: 12 }}
                className={n <= estrellas ? '' : 'opacity-25 grayscale'}
              >
                ⭐
              </motion.span>
            ))}
          </div>
          <p className="mt-2 text-sm font-bold">
            {pasos.length} pasos en {segundos} s · {errores === 0 ? 'sin errores' : `${errores} ${errores === 1 ? 'error' : 'errores'}`}
          </p>
          {mejor && ronda > 0 && (
            <p className="mt-0.5 text-xs text-white/60">
              Tu mejor marca: {'⭐'.repeat(mejor.estrellas)} en {mejor.segundos} s
            </p>
          )}
          <div className="mt-4 flex w-full flex-col gap-2">
            <button type="button" onClick={() => repetir(false)} className="rounded-2xl bg-white px-4 py-2.5 text-sm font-black text-primary">
              🏁 Repetir sin ayuda
            </button>
            <button type="button" onClick={() => repetir(true)} className="rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-bold">
              Repetir con ayuda
            </button>
          </div>
          <p className="mt-3 text-[10px] text-white/50">Simulador de Easycomex: en la app los botones pueden cambiar de lugar o de nombre.</p>
        </motion.div>
      ) : (
        <Celular paso={paso} k={ronda * 100 + k} onToque={tocar} marcas={marcas} pista={pista} escrito={escrito} />
      )}
      {!fin && (
        <div className="min-h-[38px] w-full text-center">
          <AnimatePresence mode="wait">
            {mensaje && (
              <motion.p
                key={mensaje.texto}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`text-[13px] font-bold ${mensaje.ok ? 'text-green-300' : 'text-red-300'}`}
              >
                {mensaje.ok ? '✓ ' : ''}
                {mensaje.texto}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

/**
 * Celular de demostración dentro de la lección: pasa solo por las pantallas
 * y una mano toca el botón de cada una, para que se vea cómo es en la app.
 * Se detiene cuando el video está en pausa y al tocarlo se ve en grande.
 */
export const EVENTO_ZOOM = 'easycomex-ver-celular';

export function Demostracion({ maqueta, chico = false, pausado = false }: { maqueta: Maqueta; chico?: boolean; pausado?: boolean }) {
  const [k, setK] = useState(0);
  const [fase, setFase] = useState<'mira' | 'toca'>('mira');
  const [grande, setGrande] = useState(false);
  const n = maqueta.pantallas.length;
  // El reproductor tiene el botón «Ver en grande» (encima de las zonas de toque).
  useEffect(() => {
    const abrir = () => setGrande(true);
    window.addEventListener(EVENTO_ZOOM, abrir);
    return () => window.removeEventListener(EVENTO_ZOOM, abrir);
  }, []);
  useEffect(() => {
    setK(0);
    setFase('mira');
  }, [maqueta]);
  useEffect(() => {
    if (pausado) return;
    const toque = maqueta.toques[k];
    if (n === 1 && !toque) return;
    // Mira la pantalla, la mano va al botón, toca y pasa a la siguiente.
    const t1 = toque ? setTimeout(() => setFase('toca'), fase === 'toca' ? 0 : 1500) : null;
    const t2 = setTimeout(
      () => {
        setFase('mira');
        setK((x) => (x + 1) % n);
      },
      toque ? (fase === 'toca' ? 900 : 2500) : 3000
    );
    return () => {
      if (t1) clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [k, n, maqueta, pausado, fase]);
  const p = maqueta.pantallas[k];
  const objetivo = p.elementos.find((x) => x.id === maqueta.toques[k]);
  const nota = maqueta.notas?.[k] ?? (objetivo ? `Toca «${(objetivo.texto.split('\n')[0] || objetivo.emoji || '').trim()}»` : null);

  const telefono = (escala: number) => {
    const oscuro = p.fondo !== 'blanco';
    return (
      <div className="relative mx-auto shrink-0" style={{ width: 176 * escala, height: 360 * escala }}>
        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `scale(${escala})` }}>
          <div className="relative h-[360px] w-[176px] rounded-[30px] border-[5px] border-black bg-black shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
            <div className="pointer-events-none relative h-full w-full overflow-hidden rounded-[25px] bg-black">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  key={k}
                  className={`absolute inset-0 ${FONDO[p.fondo]}`}
                  initial={{ x: '35%', opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: '-25%', opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                >
                  {p.fondo !== 'blanco' && p.emoji && (
                    <motion.div
                      className="absolute inset-0 flex items-center justify-center text-[70px] opacity-80"
                      animate={pausado ? {} : { scale: [1, 1.08, 1] }}
                      transition={{ duration: 3, repeat: Infinity }}
                    >
                      {p.emoji}
                    </motion.div>
                  )}
                  <BarraEstado oscuro={oscuro} />
                  {p.titulo && <p className={`absolute left-0 right-0 top-[5.6%] text-center text-[10.5px] font-black ${oscuro ? 'text-white' : 'text-black'}`}>{p.titulo}</p>}
                  {p.elementos.map((el) => (
                    <Elemento
                      key={el.id}
                      el={el}
                      oscuro={oscuro && !p.elementos.some((x) => x.tipo === 'panel' && x.id !== el.id && el.y >= x.y)}
                      onToque={() => {}}
                      marcado={fase === 'toca' && el.id === objetivo?.id ? 'bien' : null}
                      tema={p.tema}
                    />
                  ))}
                </motion.div>
              </AnimatePresence>
              <div className="absolute left-1/2 top-1 z-30 h-3 w-14 -translate-x-1/2 rounded-full bg-black" />
              {objetivo && (
                <motion.div
                  key={`mano-${k}`}
                  className="absolute z-20"
                  initial={{ left: '85%', top: '105%', opacity: 0 }}
                  animate={{ left: `${objetivo.x + objetivo.w / 2}%`, top: `${objetivo.y + objetivo.h / 2}%`, opacity: 1 }}
                  transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }}
                >
                  {fase === 'toca' && (
                    <motion.span
                      className="absolute -left-5 -top-5 h-10 w-10 rounded-full bg-white/60"
                      initial={{ scale: 0.2, opacity: 0.9 }}
                      animate={{ scale: 1.5, opacity: 0 }}
                      transition={{ duration: 0.5 }}
                    />
                  )}
                  <motion.span
                    className="absolute -left-2 -top-0.5 text-[26px] drop-shadow-lg"
                    animate={fase === 'toca' ? { scale: [1, 0.8, 1] } : { scale: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    👆
                  </motion.span>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="relative mx-auto block">
        {telefono(chico ? 0.78 : 0.9)}
        <div className="mt-2 flex min-h-[20px] flex-col items-center gap-1">
          {n > 1 && (
            <div className="flex justify-center gap-1">
              {maqueta.pantallas.map((_, j) => (
                <span key={j} className={`h-1 w-4 rounded-full ${j === k ? 'bg-orange-400' : 'bg-white/25'}`} />
              ))}
            </div>
          )}
          <AnimatePresence mode="wait">
            {nota && (
              <motion.span
                key={`${k}-${nota}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] font-bold text-white"
              >
                {objetivo && !maqueta.notas?.[k] ? '👆 ' : ''}
                {nota}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>
      {createPortal(
      <AnimatePresence>
        {grande && (
          <motion.div
            className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-black/85 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGrande(false)}
          >
            <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }}>
              {telefono(1.55)}
            </motion.div>
            {nota && <p className="text-sm font-bold text-white">{nota}</p>}
            <p className="text-xs text-white/60">Toca para cerrar</p>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
      )}
    </>
  );
}
