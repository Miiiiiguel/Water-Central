import express from 'express';
import { z } from 'zod';
import { requireUser } from '../auth';
import { logSecurityEvent } from '../log';
import { esCuentaMaestra } from '../maestros';
import { CREDIT_PACK, cobrarConsulta, devolverConsulta, getQuota } from '../research';
import { JSON_BODY_LIMIT, makeLimiter } from '../security';
import { escribirGuion, hayGuiones } from './guion';
import { buscarVirales } from './videos';
import { vitrina } from './vitrina';

// Videos virales por área y guiones para el producto del cliente. Cada
// búsqueda y cada guion cuentan como una consulta de Marco Polo (la gratis
// del día, un token del plan o uno de paquete). Si la fuente o Claude
// fallan, la consulta se devuelve.

const buscarSchema = z.object({
  area: z.string().trim().min(2).max(60),
  pais: z.string().trim().regex(/^[A-Za-z]{2}$/).optional(),
  idioma: z.enum(['es', 'en']).optional(),
});

const guionSchema = z.object({
  area: z.string().trim().min(2).max(60),
  producto: z.string().trim().min(3).max(400),
  idioma: z.enum(['es', 'en']).default('es'),
  tono: z.enum(['natural', 'divertido', 'profesional', 'emocional']).default('natural'),
  video: z.object({
    titulo: z.string().max(300).default(''),
    creador: z.string().max(80).nullable().default(null),
    vistas: z.number().finite().nullable().default(null),
    ventas: z.number().finite().nullable().default(null),
    factor: z.number().finite().nullable().default(null),
    producto: z.string().max(300).nullable().default(null),
    duracion: z.number().finite().nullable().default(null),
  }),
});

async function sinSaldo(res: express.Response, userId: string, maestra: boolean, dailyLimit: number) {
  const quota = await getQuota(userId, maestra);
  res.status(402).json({
    error: 'quota_exhausted',
    quota,
    creditPack: CREDIT_PACK,
    message: `Se te acabaron las ${dailyLimit} consultas gratis de hoy. Cada consulta extra usa un token: los venden en paquetes desde 10 tokens, o puedes esperar a mañana.`,
  });
}

// Repetir la misma búsqueda (mismo cliente, área y mercado) dentro de 24 h no
// se cobra otra vez: el resultado ya lo tiene, sólo volvió a mirarlo.
const yaPagadas = new Map<string, number>();
const claveDe = (userId: string, area: string, pais?: string) => `${userId}|${(pais ?? 'US').toUpperCase()}|${area.trim().toLowerCase()}`;
export function yaPagada(userId: string, area: string, pais?: string, ahora = Date.now()): boolean {
  return (yaPagadas.get(claveDe(userId, area, pais)) ?? 0) > ahora;
}
function marcarPagada(userId: string, area: string, pais?: string) {
  if (yaPagadas.size > 5000) yaPagadas.delete(yaPagadas.keys().next().value as string);
  yaPagadas.set(claveDe(userId, area, pais), Date.now() + 24 * 3_600_000);
}

export const viralesRouter = express.Router();
const lim = makeLimiter('virales', 30);

viralesRouter.post('/virales/buscar', lim, requireUser(), express.json({ limit: JSON_BODY_LIMIT }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = buscarSchema.safeParse(req.body);
  if (!p.success) {
    logSecurityEvent('invalid_input', req, { form: 'virales' });
    return res.status(400).json({ error: 'invalid_query' });
  }
  if (!process.env.KALODATA_API_KEY) return res.status(503).json({ error: 'source_not_connected', message: 'Los videos de TikTok todavía no están disponibles.' });
  const maestra = esCuentaMaestra(auth.user);
  const repetida = yaPagada(auth.user.id, p.data.area, p.data.pais);
  const cobro = repetida ? ({ ok: true, billed: 'repetida' } as const) : await cobrarConsulta(auth.user.id, 'kalodata', `virales: ${p.data.area}`, { maestra });
  if (!cobro.ok) {
    if (cobro.motivo === 'sin_saldo') return sinSaldo(res, auth.user.id, maestra, cobro.dailyLimit);
    return res.status(cobro.motivo === 'sin_base' ? 503 : 500).json({ error: 'quota_check_failed' });
  }
  const devolver = () => (repetida ? Promise.resolve() : devolverConsulta(auth.user.id, cobro.billed));
  try {
    const r = await buscarVirales(p.data.area, p.data.pais, p.data.idioma);
    // Una búsqueda sin videos no se cobra.
    if (!r.videos.length) await devolver();
    else if (!repetida) marcarPagada(auth.user.id, p.data.area, p.data.pais);
    res.json({ ...r, billed: r.videos.length && !repetida ? cobro.billed : null, quota: await getQuota(auth.user.id, maestra), guiones: hayGuiones() });
  } catch (err) {
    await devolver();
    console.error('[virales] la búsqueda falló:', (err as Error).message);
    const detalle = maestra ? ` Detalle para el equipo: ${(err as Error).message.slice(0, 200)}` : '';
    res.status(502).json({ error: 'source_failed', message: `La fuente de videos no respondió. No te descontamos la consulta.${detalle}` });
  }
});

viralesRouter.post('/virales/guion', lim, requireUser(), express.json({ limit: JSON_BODY_LIMIT }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = guionSchema.safeParse(req.body);
  if (!p.success) {
    logSecurityEvent('invalid_input', req, { form: 'virales_guion' });
    return res.status(400).json({ error: 'invalid_query' });
  }
  if (!hayGuiones()) return res.status(503).json({ error: 'guiones_no_disponibles', message: 'Los guiones todavía no están disponibles.' });
  const maestra = esCuentaMaestra(auth.user);
  const cobro = await cobrarConsulta(auth.user.id, 'guion', `guion: ${p.data.producto}`, { maestra });
  if (!cobro.ok) {
    if (cobro.motivo === 'sin_saldo') return sinSaldo(res, auth.user.id, maestra, cobro.dailyLimit);
    return res.status(cobro.motivo === 'sin_base' ? 503 : 500).json({ error: 'quota_check_failed' });
  }
  try {
    const guion = await escribirGuion(p.data);
    res.json({ guion, billed: cobro.billed, quota: await getQuota(auth.user.id, maestra) });
  } catch (err) {
    await devolverConsulta(auth.user.id, cobro.billed);
    console.error('[virales] el guion falló:', (err as Error).message);
    const detalle = maestra ? ` Detalle para el equipo: ${(err as Error).message.slice(0, 200)}` : '';
    res.status(502).json({ error: 'guion_failed', message: `No se pudo escribir el guion. No te descontamos la consulta.${detalle}` });
  }
});

// La vitrina de la portada: pública, sin cobro (ver vitrina.ts).
const limVitrina = makeLimiter('virales_vitrina', 60);
viralesRouter.get('/virales/vitrina', limVitrina, async (_req, res) => {
  if (!process.env.KALODATA_API_KEY) return res.json({ moneda: 'USD', lados: [] });
  try {
    const v = await vitrina();
    res.set('Cache-Control', 'public, max-age=600');
    res.json(v);
  } catch (err) {
    console.error('[vitrina]', (err as Error).message);
    res.json({ moneda: 'USD', lados: [] });
  }
});
