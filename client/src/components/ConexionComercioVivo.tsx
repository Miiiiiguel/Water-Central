import { useCallback, useEffect, useState } from 'react';
import { Globe2, Loader2, Unplug } from 'lucide-react';

// Conectar la consulta en vivo de comercio exterior (sólo cuentas
// maestras; el servidor lo exige). Con la conexión hecha, el buscador
// consulta directo en las aduanas lo que no está en la base guardada.

interface Estado {
  listo: boolean;
  conectada: boolean;
  desde: string | null;
  ia: boolean;
  faltaTabla?: boolean;
}

const AVISOS: Record<string, string> = {
  ok: 'Listo: la consulta en vivo quedó conectada.',
  cancelada: 'La conexión se canceló antes de terminar.',
  vencida: 'El enlace de conexión venció. Vuelve a intentarlo.',
  error: 'No se pudo completar la conexión. Vuelve a intentarlo.',
};

export default function ConexionComercioVivo({ token }: { token: string | null }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(() => {
    const v = new URLSearchParams(window.location.search).get('vivo');
    return v ? (AVISOS[v] ?? null) : null;
  });

  const cargar = useCallback(async () => {
    if (!token) return;
    const r = await fetch('/api/comercio/vivo', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (r?.ok) setEstado((await r.json()) as Estado);
  }, [token]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (!estado) return null;

  const conectar = async () => {
    setOcupado(true);
    try {
      const r = await fetch('/api/comercio/vivo/conectar', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      const d = (await r.json().catch(() => ({}))) as { url?: string; message?: string };
      if (r.ok && d.url) {
        window.location.assign(d.url);
        return;
      }
      setMensaje(d.message ?? 'No se pudo empezar la conexión.');
    } finally {
      setOcupado(false);
    }
  };

  const desconectar = async () => {
    if (!window.confirm('¿Desconectar la consulta en vivo? El buscador volverá a usar sólo la base guardada.')) return;
    setOcupado(true);
    await fetch('/api/comercio/vivo', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    setOcupado(false);
    setMensaje(null);
    void cargar();
  };

  return (
    <section className="mb-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-50 text-accent">
            <Globe2 size={18} />
          </span>
          <div>
            <h2 className="text-base font-black text-primary">Comercio exterior en vivo</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {estado.conectada
                ? `Conectada${estado.desde ? ` desde el ${new Date(estado.desde).toLocaleDateString('es-CO')}` : ''}. Lo que no está en la base guardada se consulta directo en las aduanas.`
                : 'Conecta tu cuenta de la fuente de aduanas para que el buscador consulte en vivo lo que no está en la base guardada.'}
            </p>
          </div>
        </div>
        {estado.conectada ? (
          <button type="button" disabled={ocupado} onClick={() => void desconectar()} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60">
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Unplug size={15} />}
            Desconectar
          </button>
        ) : (
          <button type="button" disabled={ocupado || !estado.listo} onClick={() => void conectar()} className="tap-scale-sm inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {ocupado ? <Loader2 size={15} className="animate-spin" /> : <Globe2 size={15} />}
            Conectar
          </button>
        )}
      </div>
      {!estado.listo && <p className="mt-3 text-xs text-red-600">Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.</p>}
      {estado.listo && !estado.ia && <p className="mt-3 text-xs text-amber-700">Sin ANTHROPIC_API_KEY las preguntas se leen con reglas simples (país, importa/exporta, producto); con Claude se entienden mejor.</p>}
      {estado.faltaTabla && (
        <p className="mt-3 text-xs text-amber-700">
          Falta crear la tabla comercio_conexion (corre el final de supabase/schema.sql en Supabase). Mientras tanto la conexión se pierde cada vez que el servidor se reinicia.
        </p>
      )}
      {mensaje && <p className="mt-3 text-sm font-semibold text-primary">{mensaje}</p>}
    </section>
  );
}
