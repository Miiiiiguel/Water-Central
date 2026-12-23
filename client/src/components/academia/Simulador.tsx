import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { ElementoSim, PantallaSim, PasoSim } from '@/lib/academia';
import { sonido } from './efectos';

// Un celular dibujado por Easycomex, con una interfaz parecida a TikTok
// (no es una captura ni una copia): en cada paso hay que tocar el botón
// correcto. Si la persona duda o se equivoca, una mano le muestra dónde.

const FONDO: Record<PantallaSim['fondo'], string> = {
  video: 'bg-gradient-to-b from-[#3a2a5c] via-[#5b3d6e] to-[#1d1430] text-white',
  negro: 'bg-[#111] text-white',
  blanco: 'bg-white text-[#161823]',
};

function Elemento({ el, oscuro, onToque, marcado }: { el: ElementoSim; oscuro: boolean; onToque: () => void; marcado: 'bien' | 'mal' | null }) {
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
      <div style={caja} className="absolute flex items-end gap-1 rounded-xl bg-gray-50 p-2">
        {[30, 45, 38, 60, 72, 66, 88].map((h, k) => (
          <div key={k} className="flex-1 rounded-t bg-[#fe2c55]/70" style={{ height: `${h}%` }} />
        ))}
      </div>
    );

  const base = `absolute flex items-center ${anillo} transition-transform active:scale-95`;
  let cuerpo: React.ReactNode;
  let clase = '';
  switch (el.tipo) {
    case 'boton':
      clase = `justify-center rounded-md text-[9px] font-bold ${el.activo ? 'bg-[#fe2c55] text-white' : oscuro ? 'bg-white/20 text-white' : 'bg-gray-100 text-[#161823]'}`;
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
      clase = `rounded-md px-2 text-[9px] ${oscuro ? 'bg-black/30 text-white/70' : 'bg-gray-100 text-gray-400'}`;
      cuerpo = el.texto;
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

function Celular({ paso, onToque, marcas, pista }: { paso: PasoSim; onToque: (id: string) => void; marcas: Record<string, 'bien' | 'mal'>; pista: boolean }) {
  const p = paso.pantalla;
  const oscuro = p.fondo !== 'blanco';
  const objetivo = p.elementos.find((x) => x.id === paso.objetivo);
  // Cerca del borde de abajo la mano va encima del botón, apuntando hacia abajo.
  const abajo = objetivo ? objetivo.y + objetivo.h / 2 > 70 : false;
  return (
    <div className="relative mx-auto h-[360px] w-[176px] shrink-0 rounded-[30px] border-[5px] border-black bg-black shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
      <div className={`relative h-full w-full overflow-hidden rounded-[25px] ${FONDO[p.fondo]}`}>
        <div className="absolute left-1/2 top-1 z-10 h-3 w-14 -translate-x-1/2 rounded-full bg-black" />
        {p.fondo !== 'blanco' && p.emoji && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center text-[70px] opacity-80"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
          >
            {p.emoji}
          </motion.div>
        )}
        {p.titulo && <p className="absolute left-0 right-0 top-[3.5%] text-center text-[11px] font-black">{p.titulo}</p>}
        {p.elementos.map((el) => (
          <Elemento key={el.id} el={el} oscuro={oscuro && !(el.y >= 40 && p.elementos.some((x) => x.tipo === 'panel' && el.y >= x.y))} onToque={() => onToque(el.id)} marcado={marcas[el.id] ?? null} />
        ))}
        <AnimatePresence>
          {pista && objetivo && (
            <motion.div
              key={paso.objetivo}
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

export default function Simulador({ consigna, pasos, alTerminar }: { consigna: string; pasos: PasoSim[]; alTerminar: (puntos: number) => void }) {
  const [k, setK] = useState(0);
  const [errores, setErrores] = useState(0);
  const [marcas, setMarcas] = useState<Record<string, 'bien' | 'mal'>>({});
  const [pista, setPista] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [fin, setFin] = useState(false);
  const paso = pasos[Math.min(k, pasos.length - 1)];

  // Si duda, a los 6 segundos aparece la mano.
  useEffect(() => {
    if (fin) return;
    setPista(false);
    const t = setTimeout(() => setPista(true), 6000);
    return () => clearTimeout(t);
  }, [k, fin]);

  const tocar = (id: string) => {
    if (fin || marcas[id] === 'bien') return;
    if (id === paso.objetivo) {
      sonido('tap');
      setMarcas({ [id]: 'bien' });
      setMensaje({ ok: true, texto: paso.bien });
      setTimeout(() => {
        setMarcas({});
        if (k + 1 >= pasos.length) {
          setFin(true);
          sonido('bien');
          alTerminar(Math.max(5, 20 - errores * 3));
        } else {
          setK(k + 1);
          setMensaje(null);
        }
      }, 1100);
    } else {
      sonido('mal');
      setErrores((n) => n + 1);
      setMarcas({ [id]: 'mal' });
      setPista(true);
      setMensaje({ ok: false, texto: 'Ese no es. Mira dónde señala la mano.' });
      setTimeout(() => setMarcas((m) => (m[id] === 'mal' ? {} : m)), 700);
    }
  };

  return (
    <div className="relative flex min-h-full flex-col items-center justify-center gap-3 px-4 py-2 text-white">
      <div className="w-full">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-orange-300">
          Simulador · paso {Math.min(k + 1, pasos.length)} de {pasos.length}
        </p>
        <p className="mt-1 text-[13px] font-semibold text-white/70">{consigna.replace(/^Simulador:\s*/, '')}</p>
        <AnimatePresence mode="wait">
          <motion.p
            key={fin ? 'fin' : k}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-1.5 text-[19px] font-black leading-tight"
          >
            {fin ? '¡Lo lograste!' : paso.instruccion}
          </motion.p>
        </AnimatePresence>
      </div>
      <Celular paso={paso} onToque={tocar} marcas={marcas} pista={pista && !fin} />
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
        {fin && <p className="mt-1 text-[10px] text-white/50">Simulador de Easycomex: en la app los botones pueden cambiar de lugar o de nombre.</p>}
      </div>
    </div>
  );
}
