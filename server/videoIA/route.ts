import express from 'express';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { z } from 'zod';
import { requireUser } from '../auth';
import { logSecurityEvent } from '../log';
import { esCuentaMaestra } from '../maestros';
import { CREDIT_PACK, getQuota } from '../research';
import { JSON_BODY_LIMIT, makeLimiter } from '../security';
import { cobrarTokens, devolverTodo } from './cobro';
import { analizarEstilo, hayAnalisis } from './estilo';
import { cobrarConsulta, devolverConsulta } from '../research';
import { firmar, leerFicha } from './fichas';
import { agregar, duenosPermitidos, refsConocidas, sincronizar as sincronizarMios } from './mios';
import { ErrorHiggsfield, TIPOS_IMAGEN, crearReferencia, enviar, estado, estadoReferencia, estimar, enPausa, hfConfigurado, leerReferencia, listarReferencias, subirAudio, subirImagen, type Referencia } from './higgsfield';
import { ErrorVoz, TIPOS_AUDIO, clonarVoz, hablar, hayVoz, textoDelGuion } from './voz';
import { estadoLabios, hayLabios, sincronizar, usdLabios } from './labios';
import {
  AVATARES, ESCENARIOS, IMAGEN_DE_MUESTRA, MODELO_RETRATO, duracionConVoz, tokensVoz, type FondoResuelto, MODELO_VIDEO, aTokens, duracionDe, entradaRetrato, entradaVideo, promptRetrato, promptVideo, tokensAvatar,
} from './plan';

// Video con IA a partir de un guion: el cliente elige un avatar listo o
// entrena el suyo con fotos, sube la foto del producto, ve cuánto cuesta en
// tokens y lo genera. Todo pasa por aquí: las llaves de Higgsfield nunca
// llegan al navegador. Lo que el navegador guarda (avatares, videos en
// curso) son fichas firmadas (./fichas).

export const videoIARouter = express.Router();
const lim = makeLimiter('video_ia', 40);
const limSubida = makeLimiter('video_ia_subida', 60);

// ---- ¿Está conectada la cuenta de Higgsfield? --------------------------
// Dos cotizaciones (no generan nada ni cobran): un retrato y un video de
// 15 s. Si la llave no sirve, Higgsfield contesta 401. El resultado se
// guarda 10 minutos y se deja en el registro al arrancar.
let conexion: { hasta: number; conectado: boolean; detalle: string } | null = null;
export async function revisarConexion(forzar = false): Promise<{ conectado: boolean; detalle: string }> {
  if (!hfConfigurado()) return { conectado: false, detalle: enPausa() ? 'en pausa (VIDEO_IA_PAUSADO=1)' : 'sin llave (HIGGSFIELD_API_KEY)' };
  if (!forzar && conexion && conexion.hasta > Date.now()) return conexion;
  try {
    const retrato = await estimar(MODELO_RETRATO, entradaRetrato(promptRetrato(AVATARES[0].prompt)));
    const video = await estimar(MODELO_VIDEO, entradaVideo({ prompt: 'A person talks to the camera holding a product.', imagenes: [IMAGEN_DE_MUESTRA()], duracion: 15, resolucion: '720p' }));
    conexion = { hasta: Date.now() + 600_000, conectado: true, detalle: `retrato US$ ${retrato.toFixed(3)} · video 15 s 720p US$ ${video.toFixed(3)} (${aTokens(retrato + video)} tokens)` };
  } catch (err) {
    const e = err as ErrorHiggsfield;
    conexion = { hasta: Date.now() + 60_000, conectado: false, detalle: e.status === 401 || e.status === 403 ? `la llave fue rechazada (${e.status})` : e.message.slice(0, 240) };
  }
  return conexion;
}

// Público y mínimo: sólo si está conectado o no (nada de la cuenta).
videoIARouter.get('/video-ia/estado', makeLimiter('video_ia_estado', 20), async (_req, res) => {
  const r = await revisarConexion();
  res.json({ conectado: r.conectado });
});

interface FichaAvatar extends Record<string, unknown> {
  t: 'avatar';
  u: string;
  ref: string;
  nombre: string;
  billed: string[];
}

interface FichaTrabajo extends Record<string, unknown> {
  t: 'trabajo';
  u: string;
  /** retrato → video → (con voz propia y Sync configurado) labios. */
  etapa: 'retrato' | 'video' | 'labios';
  /** En la etapa de labios: el video sin sincronizar, por si Sync falla. */
  base?: string | null;
  req: string;
  billed: string[];
  /** Lo necesario para lanzar el video cuando el retrato termine. */
  sig?: { prompt: string; producto: string | null; lugar?: string | null; audio?: string | null; duracion: number; resolucion: '480p' | '720p' | '1080p' };
  /** El audio con la voz propia, para descargarlo aparte. */
  audio?: string | null;
}

/** Una voz clonada (ElevenLabs): sólo la puede usar quien la creó. */
interface FichaVoz extends Record<string, unknown> {
  t: 'voz';
  u: string;
  id: string;
  nombre: string;
  billed: string[];
}

/** El estilo sacado de la captura de un video: sólo lo puede usar quien lo pidió. */
interface FichaEstilo extends Record<string, unknown> {
  t: 'estilo';
  u: string;
  d: string;
}

const devueltos = new Set<string>();
async function devolverUnaVez(clave: string, userId: string, billed: string[]) {
  if (devueltos.has(clave)) return;
  devueltos.add(clave);
  await devolverTodo(userId, billed);
}

const sinConfigurar = (res: express.Response) =>
  res.status(503).json({
    error: 'video_ia_no_disponible',
    message: enPausa() ? 'En este momento no hay créditos para crear videos ni avatares con IA. Vuelve a intentarlo más tarde.' : 'Los videos con IA todavía no están activos. Escríbenos y los activamos.',
  });

function fallo(res: express.Response, err: unknown, maestra: boolean, mensaje: string) {
  console.error('[video ia]', (err as Error).message);
  const sinSaldoHf = err instanceof ErrorHiggsfield && err.status === 403;
  const detalle = maestra ? ` Detalle para el equipo: ${(err as Error).message.slice(0, 220)}` : '';
  res.status(502).json({
    error: 'video_ia_fallo',
    message: `${sinSaldoHf ? 'El servicio de video no tiene saldo en este momento.' : mensaje} No te descontamos tokens.${detalle}`,
  });
}

async function sinTokens(res: express.Response, userId: string, maestra: boolean, n: number) {
  res.status(402).json({
    error: 'quota_exhausted',
    quota: await getQuota(userId, maestra),
    creditPack: CREDIT_PACK,
    message: `Este video necesita ${n} tokens y no te alcanzan. Los videos con IA se pagan con tokens (no con las consultas gratis del día).`,
  });
}

// ---------------------------------------------------------------------------
// Qué hay disponible
// ---------------------------------------------------------------------------

videoIARouter.get('/video-ia/opciones', lim, requireUser(), (_req, res) => {
  res.json({
    equipo: esCuentaMaestra(res.locals.auth!.user),
    disponible: hfConfigurado(),
    sinCreditos: enPausa(),
    avatares: AVATARES.map(({ id, nombre, emoji, descripcion }) => ({ id, nombre, emoji, descripcion })),
    escenarios: ESCENARIOS.map(({ id, es, en, emoji }) => ({ id, es, en, emoji })),
    voz: hayVoz(),
    tokensVoz: tokensVoz(),
    analisisEstilo: hayAnalisis(),
    tokensAvatar: tokensAvatar(),
  });
});

// ---------------------------------------------------------------------------
// Subir una foto (del cliente o del producto)
// ---------------------------------------------------------------------------

videoIARouter.post(
  '/video-ia/subir',
  limSubida,
  requireUser(),
  express.raw({ type: [...TIPOS_IMAGEN], limit: '12mb' }),
  async (req, res) => {
    if (!hfConfigurado()) return sinConfigurar(res);
    const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
    if (!(TIPOS_IMAGEN as readonly string[]).includes(tipo) || !Buffer.isBuffer(req.body) || req.body.length < 1000) {
      return res.status(400).json({ error: 'imagen_invalida', message: 'Sube una foto JPG, PNG o WEBP de hasta 12 MB.' });
    }
    try {
      res.json({ url: await subirImagen(req.body, tipo) });
    } catch (err) {
      fallo(res, err, esCuentaMaestra(res.locals.auth?.user), 'No se pudo subir la foto.');
    }
  },
);

// ---------------------------------------------------------------------------
// Replicar el estilo de un video: se analiza una captura y se guarda la
// descripción en una ficha firmada. Cuesta una consulta (la gratis del día
// o un token), como un guion; si falla, se devuelve.
// ---------------------------------------------------------------------------

videoIARouter.post(
  '/video-ia/estilo',
  lim,
  requireUser(),
  express.raw({ type: [...TIPOS_IMAGEN], limit: '12mb' }),
  async (req, res) => {
    const auth = res.locals.auth!;
    if (!hayAnalisis()) return res.status(503).json({ error: 'sin_analisis', message: 'El análisis de videos todavía no está disponible.' });
    const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim() as 'image/jpeg' | 'image/png' | 'image/webp';
    if (!(TIPOS_IMAGEN as readonly string[]).includes(tipo) || !Buffer.isBuffer(req.body) || req.body.length < 1000) {
      return res.status(400).json({ error: 'imagen_invalida', message: 'Sube una captura JPG, PNG o WEBP de hasta 12 MB.' });
    }
    const maestra = esCuentaMaestra(auth.user);
    const cobro = await cobrarConsulta(auth.user.id, 'estilo', 'estilo de video', { maestra });
    if (!cobro.ok) {
      if (cobro.motivo === 'sin_saldo') {
        return res.status(402).json({
          error: 'quota_exhausted',
          quota: await getQuota(auth.user.id, maestra),
          creditPack: CREDIT_PACK,
          message: 'Se te acabaron las consultas gratis de hoy. Analizar el video usa una consulta (un token).',
        });
      }
      return res.status(cobro.motivo === 'sin_base' ? 503 : 500).json({ error: 'quota_check_failed' });
    }
    try {
      const e = await analizarEstilo(req.body, tipo);
      const ficha = firmar({ t: 'estilo', u: auth.user.id, d: e.prompt } satisfies FichaEstilo);
      res.json({ ficha, resumen: e.resumen, detalle: { escenario: e.escenario, iluminacion: e.iluminacion, encuadre: e.encuadre, camara: e.camara, colores: e.colores, ambiente: e.ambiente }, quota: await getQuota(auth.user.id, maestra) });
    } catch (err) {
      await devolverConsulta(auth.user.id, cobro.billed);
      console.error('[video ia] estilo:', (err as Error).message);
      const detalle = maestra ? ` Detalle para el equipo: ${(err as Error).message.slice(0, 200)}` : '';
      res.status(502).json({ error: 'estilo_fallo', message: `No se pudo analizar la captura. No te descontamos la consulta.${detalle}` });
    }
  },
);

// ---------------------------------------------------------------------------
// Mi voz: clonar la voz de la persona con una muestra de 1 a 2 minutos.
// Exige confirmar que la voz es suya (o que tiene permiso de su dueño).
// ---------------------------------------------------------------------------

videoIARouter.post(
  '/video-ia/voz',
  limSubida,
  requireUser(),
  express.raw({ type: [...TIPOS_AUDIO], limit: '15mb' }),
  async (req, res) => {
    const auth = res.locals.auth!;
    if (!hayVoz()) return res.status(503).json({ error: 'sin_voz', message: 'La voz propia todavía no está disponible.' });
    const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
    const nombre = String(req.query.nombre ?? '').trim().slice(0, 60);
    if (req.query.consentimiento !== '1') return res.status(400).json({ error: 'sin_consentimiento', message: 'Confirma que la voz es tuya o que tienes permiso de su dueño.' });
    if (nombre.length < 2) return res.status(400).json({ error: 'nombre_invalido', message: 'Ponle un nombre a tu voz.' });
    if (!(TIPOS_AUDIO as readonly string[]).includes(tipo) || !Buffer.isBuffer(req.body) || req.body.length < 20_000) {
      return res.status(400).json({ error: 'audio_invalido', message: 'Sube un audio (MP3, M4A, WAV o WEBM) de al menos 30 segundos y hasta 15 MB.' });
    }
    const maestra = esCuentaMaestra(auth.user);
    const n = tokensVoz();
    const cobro = await cobrarTokens(auth.user.id, n, `voz ia: ${nombre}`, maestra);
    if (!cobro.ok) {
      if (cobro.motivo === 'sin_saldo') return sinTokens(res, auth.user.id, maestra, n);
      return res.status(500).json({ error: 'quota_check_failed' });
    }
    try {
      const id = await clonarVoz(nombre, req.body, tipo);
      const ficha = firmar({ t: 'voz', u: auth.user.id, id, nombre, billed: cobro.billed } satisfies FichaVoz);
      await agregar(auth.user.id, 'voces', { ficha, nombre, creado: new Date().toISOString() }).catch((e) => console.error('[video ia] guardar voz:', (e as Error).message));
      res.json({ ficha, nombre, tokens: n, quota: await getQuota(auth.user.id, maestra) });
    } catch (err) {
      await devolverTodo(auth.user.id, cobro.billed);
      console.error('[video ia] voz:', (err as Error).message);
      const e = err as ErrorVoz;
      const lleno = e.status === 400 && /voice_limit|limit/i.test(e.message);
      const detalle = maestra ? ` Detalle para el equipo: ${e.message.slice(0, 200)}` : '';
      res.status(502).json({
        error: 'voz_fallo',
        message: `${lleno ? 'Llegamos al máximo de voces guardadas en este momento.' : 'No se pudo crear tu voz.'} No te descontamos tokens.${detalle}`,
      });
    }
  },
);

// ---------------------------------------------------------------------------
// Avatar propio (Soul ID)
// ---------------------------------------------------------------------------

const urlHf = z.string().url().max(2083).refine((u) => u.startsWith('https://'), 'https');

videoIARouter.post('/video-ia/avatar', lim, requireUser(), express.json({ limit: JSON_BODY_LIMIT }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = z.object({ nombre: z.string().trim().min(2).max(60), fotos: z.array(urlHf).min(3).max(20) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'datos_invalidos', message: 'Sube entre 3 y 20 fotos y ponle un nombre a tu avatar.' });
  if (!hfConfigurado()) return sinConfigurar(res);
  const maestra = esCuentaMaestra(auth.user);
  const n = tokensAvatar();
  const cobro = await cobrarTokens(auth.user.id, n, `avatar: ${p.data.nombre}`, maestra);
  if (!cobro.ok) {
    if (cobro.motivo === 'sin_saldo') return sinTokens(res, auth.user.id, maestra, n);
    return res.status(500).json({ error: 'quota_check_failed' });
  }
  try {
    const r = await crearReferencia(p.data.nombre, p.data.fotos);
    const ficha = firmar({ t: 'avatar', u: auth.user.id, ref: r.id, nombre: p.data.nombre, billed: cobro.billed } satisfies FichaAvatar);
    const est = estadoReferencia(r as Referencia & Record<string, unknown>);
    await agregar(auth.user.id, 'avatares', { ficha, nombre: p.data.nombre, creado: new Date().toISOString(), estado: est }).catch((e) => console.error('[video ia] guardar avatar:', (e as Error).message));
    res.json({ ficha, nombre: p.data.nombre, estado: est, tokens: n, quota: await getQuota(auth.user.id, maestra) });
  } catch (err) {
    await devolverTodo(auth.user.id, cobro.billed);
    fallo(res, err, maestra, 'No se pudo crear tu avatar.');
  }
});

// Lo que responde la API del entrenamiento, una vez por cada estado nuevo
// (sin la miniatura ni las fotos): sirve para ver un avatar que no termina.
const estadosVistos = new Map<string, string>();
function avisarEstadoAvatar(ref: string, r: Referencia) {
  const crudo = JSON.stringify({ status: r.status, fail_reason: r.fail_reason ?? null, miniatura: Boolean(r.thumbnail_url), campos: Object.keys(r).slice(0, 20) });
  if (estadosVistos.get(ref) === crudo) return;
  estadosVistos.set(ref, crudo);
  if (estadosVistos.size > 500) estadosVistos.delete(estadosVistos.keys().next().value!);
  console.log(`[video ia] avatar ${ref.slice(0, 8)}: ${crudo}`);
}

videoIARouter.get('/video-ia/avatar', lim, requireUser(), async (req, res) => {
  const auth = res.locals.auth!;
  const f = leerFicha<FichaAvatar>(String(req.query.ficha ?? ''));
  if (!f || f.t !== 'avatar' || !(await duenosPermitidos(auth.user)).has(f.u)) {
    logSecurityEvent('forbidden', req, { need: 'ficha_avatar' });
    return res.status(403).json({ error: 'ficha_invalida' });
  }
  if (!hfConfigurado()) return sinConfigurar(res);
  try {
    const r = await leerReferencia(f.ref);
    const est = estadoReferencia(r as Referencia & Record<string, unknown>);
    avisarEstadoAvatar(f.ref, r);
    if (est === 'failed' && f.u === auth.user.id) await devolverUnaVez(`avatar:${f.ref}`, auth.user.id, f.billed);
    res.json({
      estado: est,
      miniatura: r.thumbnail_url ?? null,
      motivo: est === 'failed' ? 'No se pudo entrenar con esas fotos. Te devolvimos los tokens; prueba con fotos más claras de la cara.' : null,
    });
  } catch (err) {
    fallo(res, err, esCuentaMaestra(auth.user), 'No se pudo revisar tu avatar.');
  }
});

// Los avatares y voces de la cuenta, en cualquier dispositivo: el navegador
// manda lo que tiene guardado (y lo que quiere quitar) y recibe la lista
// completa de la cuenta.
const guardadoSchema = z.object({
  ficha: z.string().max(4000),
  nombre: z.string().max(80),
  creado: z.string().max(40).optional(),
  estado: z.string().max(20).optional(),
  miniatura: z.string().max(2083).nullable().optional(),
});
videoIARouter.post('/video-ia/mios', lim, requireUser(), express.json({ limit: JSON_BODY_LIMIT }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = z.object({ avatares: z.array(guardadoSchema).max(60).default([]), voces: z.array(guardadoSchema).max(60).default([]), quitar: z.array(z.string().max(4000)).max(20).default([]) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'datos_invalidos' });
  try {
    res.json(await sincronizarMios(auth.user, { avatares: p.data.avatares, voces: p.data.voces }, p.data.quitar));
  } catch (err) {
    console.error('[video ia] mis avatares:', (err as Error).message);
    res.status(503).json({ error: 'sin_sincronizar', message: 'No se pudo traer tus avatares guardados.' });
  }
});

// El proveedor no deja listar los personajes (405): si falla, se usan los
// ids anotados en AVATARES_RECUPERAR (separados por coma, sacados de los
// registros del servidor) y se lee cada uno.
async function refsParaRecuperar(): Promise<Array<Referencia & { created_at?: string }>> {
  try {
    return await listarReferencias();
  } catch (err) {
    const ids = (process.env.AVATARES_RECUPERAR || '').split(',').map((x) => x.trim()).filter((x) => /^[\w-]{8,80}$/.test(x)).slice(0, 30);
    if (!ids.length) throw err;
    const leidas = await Promise.all(ids.map((id) => leerReferencia(id).catch(() => null)));
    return leidas.filter((r): r is Referencia & { created_at?: string } => r !== null);
  }
}

// Recuperar un avatar que se perdió del celular (sólo el equipo): la
// lista de personajes entrenados en el proveedor que todavía no están en
// ninguna lista del equipo, y agregar el elegido a la cuenta.
videoIARouter.get('/video-ia/recuperar', lim, requireUser(), async (_req, res) => {
  const auth = res.locals.auth!;
  if (!esCuentaMaestra(auth.user)) return res.status(403).json({ error: 'solo_equipo' });
  if (!hfConfigurado()) return sinConfigurar(res);
  try {
    const [refs, conocidas] = await Promise.all([refsParaRecuperar(), refsConocidas(auth.user)]);
    res.json({
      avatares: refs
        .filter((r) => !conocidas.has(r.id))
        .map((r) => ({ ref: r.id, nombre: r.name, estado: estadoReferencia(r as Referencia & Record<string, unknown>), miniatura: r.thumbnail_url ?? null, creado: r.created_at ?? null })),
    });
  } catch (err) {
    fallo(res, err, true, 'No se pudo traer la lista de avatares.');
  }
});

videoIARouter.post('/video-ia/recuperar', lim, requireUser(), express.json({ limit: '8kb' }), async (req, res) => {
  const auth = res.locals.auth!;
  if (!esCuentaMaestra(auth.user)) return res.status(403).json({ error: 'solo_equipo' });
  const p = z.object({ ref: z.string().regex(/^[\w-]{8,80}$/) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'datos_invalidos' });
  if (!hfConfigurado()) return sinConfigurar(res);
  try {
    const r = await leerReferencia(p.data.ref);
    const nombre = (r.name || 'Avatar').slice(0, 60);
    const ficha = firmar({ t: 'avatar', u: auth.user.id, ref: r.id, nombre, billed: [] } satisfies FichaAvatar);
    const est = estadoReferencia(r as Referencia & Record<string, unknown>);
    await agregar(auth.user.id, 'avatares', { ficha, nombre, creado: new Date().toISOString(), estado: est, ...(r.thumbnail_url ? { miniatura: r.thumbnail_url } : {}) });
    res.json({ ok: true });
  } catch (err) {
    fallo(res, err, true, 'No se pudo recuperar ese avatar.');
  }
});

// ---------------------------------------------------------------------------
// Cotizar y generar el video
// ---------------------------------------------------------------------------

const pedidoSchema = z.object({
  guion: z.object({
    gancho: z.string().max(500),
    formato: z.string().max(200),
    escenas: z.array(z.object({ segundos: z.string().max(20), visual: z.string().max(600), voz: z.string().max(600), texto_pantalla: z.string().max(300) })).min(1).max(12),
    llamado_a_la_accion: z.string().max(400),
    duracion_segundos: z.number().finite().min(1).max(600),
  }),
  producto: z.string().trim().min(2).max(400),
  idioma: z.enum(['es', 'en']).default('es'),
  acento: z.enum(['colombia', 'mexico', 'neutro', 'eeuu']).default('colombia'),
  avatar: z.discriminatedUnion('tipo', [z.object({ tipo: z.literal('listo'), id: z.string().max(40) }), z.object({ tipo: z.literal('propio'), ficha: z.string().max(4000) })]),
  fotoProducto: urlHf.nullable().default(null),
  fondo: z
    .discriminatedUnion('tipo', [
      z.object({ tipo: z.literal('auto') }),
      z.object({ tipo: z.literal('escenario'), id: z.string().max(40) }),
      z.object({ tipo: z.literal('foto'), url: urlHf }),
      z.object({ tipo: z.literal('replicar'), ficha: z.string().max(4000) }),
    ])
    .default({ tipo: 'auto' }),
  /** Ficha de la voz propia; null = la voz que pone la IA. */
  voz: z.string().max(4000).nullable().default(null),
  duracion: z.number().int().min(5).max(30).optional(),
  resolucion: z.enum(['480p', '720p', '1080p']).default('720p'),
});
type Pedido = z.infer<typeof pedidoSchema>;

interface Armado {
  /** Video directo (avatar listo) o retrato primero (avatar propio). */
  primero: { endpoint: string; entrada: Record<string, unknown> };
  video: { endpoint: string; entrada: Record<string, unknown> };
  sig?: FichaTrabajo['sig'];
}

/** El fondo elegido, ya en texto para el modelo (o la foto del lugar). */
function resolverFondo(p: Pedido, userId: string): FondoResuelto | { error: string } {
  const f = p.fondo;
  if (f.tipo === 'escenario') {
    const e = ESCENARIOS.find((x) => x.id === f.id);
    return e ? { texto: e.prompt, lugar: null, estilo: false } : { error: 'Ese escenario no existe.' };
  }
  if (f.tipo === 'foto') return { texto: null, lugar: f.url, estilo: false };
  if (f.tipo === 'replicar') {
    const e = leerFicha<FichaEstilo>(f.ficha);
    if (!e || e.t !== 'estilo' || e.u !== userId) return { error: 'Vuelve a analizar la captura del video.' };
    return { texto: e.d, lugar: null, estilo: true };
  }
  return { texto: null, lugar: null, estilo: false };
}

function armar(p: Pedido, userId: string, duenos: Set<string>, voz: { url: string; segundos: number } | null = null): Armado | { error: string } {
  const duracion = voz ? duracionConVoz(voz.segundos) : duracionDe(p.duracion, p.guion);
  const audios = voz ? [voz.url] : [];
  const imagenesProducto = p.fotoProducto ? [p.fotoProducto] : [];
  const fondo = resolverFondo(p, userId);
  if ('error' in fondo) return fondo;
  const lugar = fondo.lugar ? [fondo.lugar] : [];
  // Siempre primero un retrato de la persona (SOUL V2) y después el video
  // con ese retrato como referencia: el modelo de video exige al menos una
  // imagen, y así la cara es la misma de principio a fin. Si hay escenario
  // o estilo elegido, el retrato ya sale en ese lugar y con esa luz.
  let retrato: { prompt: string; ref: string | null };
  if (p.avatar.tipo === 'listo') {
    const avatar = p.avatar;
    const a = AVATARES.find((x) => x.id === avatar.id);
    if (!a) return { error: 'Ese avatar no existe.' };
    retrato = { prompt: promptRetrato(a.prompt, fondo), ref: null };
  } else {
    const f = leerFicha<FichaAvatar>(p.avatar.ficha);
    if (!f || f.t !== 'avatar' || !duenos.has(f.u)) return { error: 'Ese avatar no es tuyo.' };
    retrato = { prompt: promptRetrato(p.guion.formato, fondo), ref: f.ref };
  }
  const prompt = promptVideo({ guion: p.guion, presentador: '', conRetrato: true, conProducto: imagenesProducto.length > 0, producto: p.producto, idioma: p.idioma, acento: p.acento, fondo, conVoz: Boolean(voz) });
  return {
    primero: { endpoint: MODELO_RETRATO, entrada: entradaRetrato(retrato.prompt, retrato.ref) },
    // Para cotizar, el video lleva una imagen de muestra en lugar del retrato que todavía no existe.
    video: { endpoint: MODELO_VIDEO, entrada: entradaVideo({ prompt, imagenes: [IMAGEN_DE_MUESTRA(), ...imagenesProducto, ...lugar], duracion, resolucion: p.resolucion, audios }) },
    sig: { prompt, producto: p.fotoProducto, lugar: fondo.lugar, audio: voz?.url ?? null, duracion, resolucion: p.resolucion },
  };
}

// El guion leído con la voz propia se guarda 30 minutos: cotizar y generar
// usan el mismo audio (y ElevenLabs no lo cobra dos veces).
const audios = new Map<string, { url: string; segundos: number; hasta: number }>();

/** Arma el pedido; con voz propia, primero lee el guion con esa voz y sube el audio. */
async function preparar(p: Pedido, userId: string, duenos: Set<string>): Promise<Armado | { error: string }> {
  if (!p.voz) return armar(p, userId, duenos);
  const v = leerFicha<FichaVoz>(p.voz);
  if (!v || v.t !== 'voz' || !duenos.has(v.u)) return { error: 'Esa voz no es tuya.' };
  if (!hayVoz()) return { error: 'La voz propia no está disponible en este momento.' };
  const texto = textoDelGuion(p.guion);
  if (texto.length < 5) return { error: 'El guion no tiene frases para decir.' };
  const clave = `${v.id}|${p.idioma}|${texto}`;
  let a = audios.get(clave);
  if (!a || a.hasta < Date.now()) {
    const { wav, segundos } = await hablar(v.id, texto, p.idioma);
    if (segundos > 30) return { error: `Con tu voz el guion dura ${Math.round(segundos)} s y el máximo son 30 s. Pide un guion más corto.` };
    a = { url: await subirAudio(wav), segundos, hasta: Date.now() + 30 * 60_000 };
    if (audios.size > 200) audios.delete(audios.keys().next().value as string);
    audios.set(clave, a);
  }
  return armar(p, userId, duenos, a);
}

async function cotizar(a: Armado): Promise<number> {
  const video = await estimar(a.video.endpoint, a.video.entrada);
  const retrato = a.primero.endpoint === a.video.endpoint ? 0 : await estimar(a.primero.endpoint, a.primero.entrada);
  // Con voz propia, la sincronización de labios se paga aparte (por segundo).
  const labios = a.sig?.audio && hayLabios() ? usdLabios(Number(a.video.entrada.duration) || 0) : 0;
  return video + retrato + labios;
}

videoIARouter.post('/video-ia/cotizar', lim, requireUser(), express.json({ limit: '64kb' }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = pedidoSchema.safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'datos_invalidos' });
  if (!hfConfigurado()) return sinConfigurar(res);
  try {
    const a = await preparar(p.data, auth.user.id, await duenosPermitidos(auth.user));
    if ('error' in a) return res.status(400).json({ error: 'datos_invalidos', message: a.error });
    const usd = await cotizar(a);
    const maestra = esCuentaMaestra(auth.user);
    res.json({ tokens: aTokens(usd), duracion: Number(a.video.entrada.duration), ...(maestra ? { usd } : {}) });
  } catch (err) {
    fallo(res, err, esCuentaMaestra(auth.user), 'No se pudo calcular el costo.');
  }
});

videoIARouter.post('/video-ia/generar', lim, requireUser(), express.json({ limit: '64kb' }), async (req, res) => {
  const auth = res.locals.auth!;
  const p = pedidoSchema.extend({ tokens: z.number().int().min(1).max(500) }).safeParse(req.body);
  if (!p.success) return res.status(400).json({ error: 'datos_invalidos' });
  if (!hfConfigurado()) return sinConfigurar(res);
  const maestra = esCuentaMaestra(auth.user);
  let a: Armado;
  let n: number;
  try {
    const armado = await preparar(p.data, auth.user.id, await duenosPermitidos(auth.user));
    if ('error' in armado) return res.status(400).json({ error: 'datos_invalidos', message: armado.error });
    a = armado;
    n = aTokens(await cotizar(a));
  } catch (err) {
    return fallo(res, err, maestra, 'No se pudo calcular el costo.');
  }
  // Si el precio subió desde que el cliente lo vio, se le vuelve a mostrar.
  if (n > p.data.tokens) return res.status(409).json({ error: 'precio_cambio', tokens: n, message: `El costo cambió a ${n} tokens. Confírmalo de nuevo.` });
  const cobro = await cobrarTokens(auth.user.id, n, `video ia: ${p.data.producto}`, maestra);
  if (!cobro.ok) {
    if (cobro.motivo === 'sin_saldo') return sinTokens(res, auth.user.id, maestra, n);
    return res.status(500).json({ error: 'quota_check_failed' });
  }
  try {
    const envio = await enviar(a.primero.endpoint, a.primero.entrada, randomUUID());
    const etapa: FichaTrabajo['etapa'] = a.primero.endpoint === MODELO_VIDEO ? 'video' : 'retrato';
    const ficha = firmar({ t: 'trabajo', u: auth.user.id, etapa, req: envio.request_id, billed: cobro.billed, ...(a.sig ? { sig: a.sig } : {}) } satisfies FichaTrabajo);
    res.json({ ficha, etapa, tokens: n, quota: await getQuota(auth.user.id, maestra) });
  } catch (err) {
    await devolverTodo(auth.user.id, cobro.billed);
    fallo(res, err, maestra, 'No se pudo empezar el video.');
  }
});

/** Cómo va un video: avanza del retrato al video y devuelve la URL al terminar. */
videoIARouter.get('/video-ia/trabajo', lim, requireUser(), async (req, res) => {
  const auth = res.locals.auth!;
  const f = leerFicha<FichaTrabajo>(String(req.query.ficha ?? ''));
  if (!f || f.t !== 'trabajo' || f.u !== auth.user.id) {
    logSecurityEvent('forbidden', req, { need: 'ficha_trabajo' });
    return res.status(403).json({ error: 'ficha_invalida' });
  }
  if (f.etapa === 'labios') {
    try {
      const l = await estadoLabios(f.req);
      if (l.estado === 'en_proceso') return res.json({ estado: 'en_proceso', etapa: 'labios' });
      if (l.estado === 'listo') return res.json({ estado: 'listo', url: l.url, vence: null, audio: f.audio ?? null });
      // Si Sync no pudo, el video ya existe: se entrega sin sincronizar, con el audio aparte.
      console.error('[video ia] labios:', l.motivo);
      return res.json({
        estado: 'listo',
        url: f.base ?? null,
        vence: null,
        audio: f.audio ?? null,
        motivo: 'No se pudieron sincronizar los labios con tu voz: te dejamos el video y, aparte, el audio con tu voz.',
      });
    } catch (err) {
      return fallo(res, err, esCuentaMaestra(auth.user), 'No se pudo revisar el video.');
    }
  }
  if (!hfConfigurado()) return sinConfigurar(res);
  try {
    const e = await estado(f.req);
    if (e.status === 'failed' || e.status === 'nsfw' || e.status === 'canceled') {
      // Sin esto no se sabe por qué falló: el registro guarda lo que dijo el servicio.
      console.error(`[video ia] ${f.etapa} ${e.status}: ${String(e.error ?? 'sin detalle').slice(0, 300)} (req ${f.req})`);
      await devolverUnaVez(`trabajo:${f.req}`, auth.user.id, f.billed);
      return res.json({
        estado: 'fallo',
        motivo:
          e.status === 'nsfw'
            ? 'El servicio rechazó el contenido del video. Te devolvimos los tokens; ajusta el guion o la foto e intenta otra vez.'
            : /credit|balance|top up|saldo/i.test(String(e.error ?? ''))
              ? `En este momento no hay créditos para crear videos con IA. Te devolvimos los tokens; vuelve a intentarlo más tarde.${esCuentaMaestra(auth.user) ? ' (Cuenta maestra: recarga el saldo de la API de video.)' : ''}`
              : `El video no se pudo generar. Te devolvimos los tokens.${esCuentaMaestra(auth.user) && e.error ? ` (Detalle para la cuenta maestra: ${String(e.error).slice(0, 200)})` : ''}`,
      });
    }
    if (e.status !== 'completed') return res.json({ estado: 'en_proceso', etapa: f.etapa });
    if (f.etapa === 'retrato') {
      const retrato = e.images?.[0]?.url;
      if (!retrato || !f.sig) {
        await devolverUnaVez(`trabajo:${f.req}`, auth.user.id, f.billed);
        return res.json({ estado: 'fallo', motivo: 'No salió el retrato de tu avatar. Te devolvimos los tokens.' });
      }
      const imagenes = [retrato, ...(f.sig.producto ? [f.sig.producto] : []), ...(f.sig.lugar ? [f.sig.lugar] : [])];
      const audiosVideo = f.sig.audio ? [f.sig.audio] : [];
      const envio = await enviar(MODELO_VIDEO, entradaVideo({ prompt: f.sig.prompt, imagenes, duracion: f.sig.duracion, resolucion: f.sig.resolucion, audios: audiosVideo }), `video-${f.req}`);
      const ficha = firmar({ t: 'trabajo', u: f.u, etapa: 'video', req: envio.request_id, billed: f.billed, audio: f.sig.audio ?? null } satisfies FichaTrabajo);
      return res.json({ estado: 'en_proceso', etapa: 'video', ficha, retrato });
    }
    const url = e.video?.url;
    if (!url) {
      await devolverUnaVez(`trabajo:${f.req}`, auth.user.id, f.billed);
      return res.json({ estado: 'fallo', motivo: 'El video terminó sin archivo. Te devolvimos los tokens.' });
    }
    // Con voz propia: falta rehacer la boca con esa voz (Sync).
    if (f.audio && hayLabios()) {
      try {
        const id = await sincronizar(url, f.audio, `labios-${f.req}`);
        const ficha = firmar({ t: 'trabajo', u: f.u, etapa: 'labios', req: id, billed: f.billed, audio: f.audio, base: url } satisfies FichaTrabajo);
        return res.json({ estado: 'en_proceso', etapa: 'labios', ficha });
      } catch (err) {
        console.error('[video ia] no se pudo empezar la sincronización de labios:', (err as Error).message);
      }
    }
    res.json({ estado: 'listo', url, vence: e.expires_at ?? null, audio: f.audio ?? null });
  } catch (err) {
    fallo(res, err, esCuentaMaestra(auth.user), 'No se pudo revisar el video.');
  }
});

/** Descargar el video terminado con nombre de archivo (el enlace directo sólo lo abriría). */
videoIARouter.get('/video-ia/descargar', lim, requireUser(), async (req, res) => {
  const auth = res.locals.auth!;
  const f = leerFicha<FichaTrabajo>(String(req.query.ficha ?? ''));
  if (!f || f.t !== 'trabajo' || f.u !== auth.user.id || f.etapa === 'retrato') return res.status(403).json({ error: 'ficha_invalida' });
  try {
    let url: string | null | undefined;
    if (f.etapa === 'labios') {
      const l = await estadoLabios(f.req);
      if (l.estado === 'en_proceso') return res.status(404).json({ error: 'no_listo' });
      url = l.url ?? f.base;
    } else {
      const e = await estado(f.req);
      if (e.status !== 'completed') return res.status(404).json({ error: 'no_listo' });
      url = e.video?.url;
    }
    if (!url) return res.status(404).json({ error: 'no_listo' });
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!r.ok || !r.body) return res.status(502).json({ error: 'descarga_fallo' });
    res.setHeader('Content-Type', r.headers.get('content-type') ?? 'video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="video-easycomex.mp4"');
    Readable.fromWeb(r.body as never).pipe(res);
  } catch (err) {
    fallo(res, err, esCuentaMaestra(auth.user), 'No se pudo descargar el video.');
  }
});
