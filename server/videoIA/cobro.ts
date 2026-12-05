import { getSupabaseAdmin } from '../supabaseAdmin';
import { devolverConsulta } from '../research';

// Cobrar N tokens por un video o un avatar con IA. Sólo tokens pagos (de
// un plan activo o comprados): las consultas gratis del día son para
// buscar, no para pagar un video que le cuesta dólares a la app. Se usa
// la misma función atómica de la base que el resto de Marco Polo, una vez
// por token; si a mitad de camino no alcanza, se devuelve lo cobrado.

export type CobroTokens = { ok: true; billed: string[] } | { ok: false; motivo: 'sin_saldo' | 'sin_base' | 'error'; faltan?: number };

export async function cobrarTokens(userId: string, n: number, texto: string, maestra: boolean): Promise<CobroTokens> {
  if (maestra) return { ok: true, billed: ['maestra'] };
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, motivo: 'sin_base' };
  const billed: string[] = [];
  for (let i = 0; i < n; i++) {
    const { data, error } = await admin.rpc('spend_research_quota', { p_user_id: userId, p_daily_limit: 0, p_source: 'video_ia', p_query: texto.slice(0, 160) });
    const b = (data as string | null) ?? 'blocked';
    if (error || b === 'blocked') {
      await devolverTodo(userId, billed);
      return error ? { ok: false, motivo: 'error' } : { ok: false, motivo: 'sin_saldo', faltan: n - i };
    }
    billed.push(b);
  }
  return { ok: true, billed };
}

export async function devolverTodo(userId: string, billed: string[]): Promise<void> {
  for (const b of billed) {
    try {
      await devolverConsulta(userId, b);
    } catch (err) {
      console.error('[video ia] no se pudo devolver un token:', (err as Error).message);
    }
  }
}
