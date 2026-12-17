// Sincronizar los labios con la voz propia (Sync, sync.so).
//
// El modelo de video genera su propia voz y su boca va con esa voz. Cuando
// el cliente usa "Mi voz", al terminar el video se le pide a Sync que rehaga
// el movimiento de la boca con el audio de su voz: entra el video y el WAV,
// sale el mismo video con los labios sincronizados y ese audio como sonido.
//
//   SYNC_API_KEY          la llave (sync.so → Settings → API keys)
//   SYNC_MODELO           opcional, por defecto lipsync-2
//   SYNC_USD_POR_SEGUNDO  opcional, para cotizar (lipsync-2: 0,05 US$/s)

const BASE = 'https://api.sync.so';

export const hayLabios = () => Boolean(process.env.SYNC_API_KEY?.trim());
const modelo = () => process.env.SYNC_MODELO?.trim() || 'lipsync-2';

/** Lo que cuesta sincronizar `segundos` de video, en dólares. */
export function usdLabios(segundos: number, env: NodeJS.ProcessEnv = process.env): number {
  const porSegundo = Number(env.SYNC_USD_POR_SEGUNDO) > 0 ? Number(env.SYNC_USD_POR_SEGUNDO) : 0.05;
  return Math.max(0, segundos) * porSegundo;
}

export class ErrorLabios extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

type Fetch = typeof fetch;

async function pedir<T>(ruta: string, init: RequestInit, f: Fetch): Promise<T> {
  const key = process.env.SYNC_API_KEY?.trim();
  if (!key) throw new ErrorLabios('La sincronización de labios no está configurada (SYNC_API_KEY)');
  const res = await f(`${BASE}${ruta}`, {
    ...init,
    headers: { 'x-api-key': key, 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers as Record<string, string> | undefined) },
    signal: AbortSignal.timeout(30_000),
  });
  const texto = await res.text();
  let datos: unknown = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    /* no JSON */
  }
  if (!res.ok) {
    const d = datos as { message?: string; error?: string } | null;
    throw new ErrorLabios(`Sync ${ruta} respondió ${res.status}: ${d?.message ?? d?.error ?? texto.slice(0, 200)}`, res.status);
  }
  return datos as T;
}

/** Manda a sincronizar: el video generado y el audio con la voz. Devuelve el id del trabajo. */
export async function sincronizar(video: string, audio: string, idempotencia?: string, f: Fetch = fetch): Promise<string> {
  const r = await pedir<{ id?: string }>(
    '/v2/generate',
    {
      method: 'POST',
      headers: idempotencia ? { 'Idempotency-Key': idempotencia } : undefined,
      body: JSON.stringify({
        model: modelo(),
        input: [
          { type: 'video', url: video },
          { type: 'audio', url: audio },
        ],
        // Si el video y la voz no duran lo mismo, se corta al más corto.
        options: { sync_mode: 'cut_off' },
      }),
    },
    f,
  );
  if (!r?.id) throw new ErrorLabios('Sync no devolvió el id del trabajo');
  return r.id;
}

export interface EstadoLabios {
  estado: 'en_proceso' | 'listo' | 'fallo';
  url: string | null;
  motivo: string | null;
}

/** Cómo va: PENDING/PROCESSING sigue; COMPLETED o NO_OP (no encontró cara) termina; FAILED/REJECTED falla. */
export async function estadoLabios(id: string, f: Fetch = fetch): Promise<EstadoLabios> {
  if (!/^[\w-]{6,80}$/.test(id)) throw new ErrorLabios('id de sincronización inválido');
  const r = await pedir<{ status?: string; outputUrl?: string | null; error?: string | null }>(`/v2/generate/${id}`, { method: 'GET' }, f);
  const s = String(r?.status ?? '').toUpperCase();
  if (s === 'COMPLETED' || s === 'NO_OP') return r.outputUrl ? { estado: 'listo', url: r.outputUrl, motivo: null } : { estado: 'fallo', url: null, motivo: 'terminó sin archivo' };
  if (s === 'FAILED' || s === 'REJECTED') return { estado: 'fallo', url: null, motivo: r.error ?? s };
  return { estado: 'en_proceso', url: null, motivo: null };
}
