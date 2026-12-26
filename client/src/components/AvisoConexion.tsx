import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { descartarRecarga, escucharConexion, type EstadoConexion } from '@/lib/conexion';

/** Segundos que se muestra «¡Volvió!» antes de recargar (para poder decir que no). */
const CUENTA = 3;

/**
 * Aviso arriba de todo cuando Easycomex no responde. Cuando el servidor
 * vuelve, cuenta tres segundos y recarga la página sola.
 */
export default function AvisoConexion() {
  const { language } = useLanguage();
  const es = language !== 'en';
  const [estado, setEstado] = useState<EstadoConexion>('ok');
  const [quedan, setQuedan] = useState(CUENTA);

  useEffect(() => escucharConexion(setEstado), []);

  useEffect(() => {
    if (estado !== 'volvio') return;
    setQuedan(CUENTA);
    const t = setInterval(() => setQuedan((q) => q - 1), 1000);
    return () => clearInterval(t);
  }, [estado]);

  useEffect(() => {
    if (estado === 'volvio' && quedan <= 0) window.location.reload();
  }, [estado, quedan]);

  if (estado === 'ok') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex justify-center px-3"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}
    >
      {estado === 'caido' ? (
        <div className="flex max-w-md items-center gap-2.5 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-2xl">
          <Loader2 size={16} className="flex-none animate-spin text-orange-300" />
          <span>
            {es ? 'Easycomex no responde en este momento. Reconectando… la página se recarga sola cuando vuelva.' : 'Easycomex is not responding. Reconnecting… the page will reload by itself.'}
          </span>
        </div>
      ) : (
        <div className="flex max-w-md items-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xl">
          <RefreshCw size={16} className="flex-none" />
          <span>{es ? `¡Volvió! Recargando en ${Math.max(quedan, 0)}…` : `Back online! Reloading in ${Math.max(quedan, 0)}…`}</span>
          <button type="button" onClick={descartarRecarga} className="ml-1 cursor-pointer whitespace-nowrap rounded-full bg-white/20 px-2.5 py-1 text-xs font-bold hover:bg-white/30">
            {es ? 'No recargar' : 'Stay'}
          </button>
        </div>
      )}
    </div>
  );
}
