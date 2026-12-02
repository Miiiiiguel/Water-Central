import express from 'express';
import { requireUser } from '../../auth';
import { appUrl } from '../../email';
import { cifradoDisponible } from '../../inventario/crypto';
import { logSecurityEvent } from '../../log';
import { esCuentaMaestra } from '../../maestros';
import { makeLimiter } from '../../security';
import { getSupabaseAdmin } from '../../supabaseAdmin';
import { completarConexion, desconectar, leerGuardado, leerState, soloEnMemoria, urlParaConectar, type Entorno } from './conexion';

// Conectar la consulta en vivo de aduanas (sólo cuentas maestras). Un
// dueño toca "Conectar", entra con su usuario de la fuente y vuelve; desde
// ese momento el buscador consulta en vivo lo que no está en la base.

export const entornoReal: Entorno = { fetchFn: (...a) => fetch(...a), db: getSupabaseAdmin };

const VOLVER_A = '/admin/revendedores';

export function crearVivoRouter(e: Entorno = entornoReal) {
  const router = express.Router();
  const lim = makeLimiter('comercio_vivo', 30);

  const soloMaestras: express.RequestHandler = (req, res, next) => {
    if (!esCuentaMaestra(res.locals.auth?.user)) {
      logSecurityEvent('forbidden', req, { need: 'cuenta_maestra' });
      return res.status(403).json({ error: 'solo_maestras' });
    }
    next();
  };

  const urlVuelta = (req: express.Request) => `${appUrl(req.get('host') ?? undefined)}/api/comercio/vivo/vuelta`;

  router.get('/comercio/vivo', lim, requireUser(), soloMaestras, async (_req, res) => {
    const listo = cifradoDisponible() && Boolean(e.db());
    let g = null;
    try {
      g = listo ? await leerGuardado(e) : null;
    } catch {
      /* tabla sin crear */
    }
    res.json({
      listo,
      conectada: Boolean(g?.refreshToken),
      desde: g?.conectadoEn ?? null,
      ia: Boolean(process.env.ANTHROPIC_API_KEY),
      // Falta correr el bloque de supabase/schema.sql: se perdería al reiniciar.
      faltaTabla: soloEnMemoria(),
    });
  });

  router.post('/comercio/vivo/conectar', lim, requireUser(), soloMaestras, async (req, res) => {
    if (!cifradoDisponible() || !e.db()) return res.status(503).json({ error: 'sin_configurar', message: 'Faltan INTEGRATIONS_ENC_KEY o la base de datos en el servidor.' });
    try {
      res.json({ url: await urlParaConectar(e, urlVuelta(req), res.locals.auth!.user.id) });
    } catch (err) {
      console.error('[aduanas en vivo] no se pudo empezar la conexión:', (err as Error).message);
      res.status(502).json({ error: 'fuente', message: (err as Error).message.slice(0, 240) });
    }
  });

  router.delete('/comercio/vivo', lim, requireUser(), soloMaestras, async (_req, res) => {
    try {
      await desconectar(e);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message.slice(0, 200) });
    }
  });

  // La vuelta desde la fuente: sin sesión de la app (es una redirección del
  // navegador). Lo que la autoriza es el `state` cifrado que armamos al salir.
  router.get('/comercio/vivo/vuelta', lim, async (req, res) => {
    const base = appUrl(req.get('host') ?? undefined);
    const volver = (estado: string) => res.redirect(302, `${base}${VOLVER_A}?vivo=${estado}`);
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    if (req.query.error) return volver('cancelada');
    const s = leerState(state);
    if (!code || !s) {
      logSecurityEvent('forbidden', req, { need: 'state_comercio_vivo' });
      return volver('vencida');
    }
    try {
      await completarConexion(e, code, s.verificador);
      console.log(`[aduanas en vivo] conectada por ${s.userId}`);
      volver('ok');
    } catch (err) {
      console.error('[aduanas en vivo] no se pudo completar la conexión:', (err as Error).message);
      volver('error');
    }
  });

  return router;
}

export const vivoRouter = crearVivoRouter();
