import express from 'express';
import { z } from 'zod';
import type { User } from '@supabase/supabase-js';
import { esCuentaMaestra } from '../maestros';
import { getSupabaseAdmin, getUserFromRequest } from '../supabaseAdmin';
import { requireUser } from '../auth';
import { JSON_BODY_LIMIT } from '../security';
import { captureException } from '../monitoring';
import { APROBAR_CON, MODULOS, corregir, examenDe, leccionDe, moduloDe, type Modulo } from './contenido';
import { guardarAudio, guardarCertificado, guardarProgreso, enCola, leerAudio, leerCertificado, leerProgreso, nuevoCodigo, type Certificado, type Progreso } from './almacen';
import { escenasDe, narraciones } from './escenas';

// La Academia Easycomex. El módulo gratis se lee sin cuenta; el avance se
// guarda con cuenta. Cada módulo termina en una evaluación y un
// certificado de Easycomex. El módulo «Qué vender» se desbloquea con la
// compra `academia` (o siendo del equipo).

export const PLAN_ACADEMIA = 'academia';
const MAX_INTENTOS_DIA = 5;

async function desbloqueada(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (esCuentaMaestra(user)) return true;
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  const { data } = await admin.from('payments').select('id').eq('user_id', user.id).eq('status', 'paid').eq('plan', PLAN_ACADEMIA).limit(1);
  return (data ?? []).length > 0;
}

/** Lo que ve el navegador: sin el contenido de lo bloqueado ni las respuestas. */
export function vistaModulos(abierto: boolean) {
  return MODULOS.map((m) => {
    const visible = m.gratis || abierto;
    return {
      id: m.id,
      titulo: m.titulo,
      descripcion: m.descripcion,
      gratis: m.gratis,
      certifica: m.certifica,
      certificado: m.certificado,
      bloqueado: !visible,
      lecciones: m.lecciones.map((l) => ({ id: l.id, titulo: l.titulo, minutos: l.minutos, ...(visible ? { bloques: l.bloques, escenas: escenasDe(l) } : {}) })),
      examen: visible && m.certifica ? examenDe(m.id).map((p) => ({ id: p.id, texto: p.texto, opciones: p.opciones })) : null,
      ...(m.siguiente ? { siguiente: m.siguiente } : {}),
    };
  });
}

/** Días seguidos (hasta hoy o ayer) en los que la persona completó algo. */
export function racha(dias: string[], hoyIso = new Date().toISOString().slice(0, 10)): number {
  const set = new Set(dias);
  const d = new Date(`${hoyIso}T00:00:00Z`);
  if (!set.has(hoyIso)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

const completo = (m: Modulo, p: Progreso) => m.lecciones.every((l) => p.hechas.includes(l.id));
const hoy = () => new Date().toISOString().slice(0, 10);
const intentosHoy = (p: Progreso, modulo: string) => p.intentos.filter((i) => i.fecha.startsWith(hoy()) && (i.modulo ?? 'que-vender') === modulo).length;

export const academiaRouter = express.Router();

academiaRouter.get('/academia', async (req, res) => {
  const user = await getUserFromRequest(req);
  const abierto = await desbloqueada(user);
  const admin = getSupabaseAdmin();
  const progreso = user && admin ? await leerProgreso(admin, user.id).catch(() => null) : null;
  const certificados: Record<string, Certificado> = {};
  if (progreso && admin) {
    for (const [modulo, codigo] of Object.entries(progreso.certificados)) {
      const c = await leerCertificado(admin, codigo).catch(() => null);
      if (c) certificados[modulo] = c;
    }
  }
  res.json({
    modulos: vistaModulos(abierto),
    desbloqueada: abierto,
    progreso: progreso
      ? {
          hechas: progreso.hechas,
          intentosHoy: Object.fromEntries(MODULOS.map((m) => [m.id, intentosHoy(progreso, m.id)])),
          puntos: Object.values(progreso.puntos).reduce((s, n) => s + n, 0),
          racha: racha(progreso.dias),
          hoy: progreso.dias.includes(hoy()),
        }
      : null,
    aprobarCon: APROBAR_CON,
    maxIntentosDia: MAX_INTENTOS_DIA,
    certificados,
  });
});

// Sin esto el cuerpo llegaba vacío y ningún avance se guardaba
// (marcar, terminar el video, el repaso ni la evaluación).
const leerCuerpo = express.json({ limit: JSON_BODY_LIMIT });

const leccionSchema = z.object({ modulo: z.string().max(40), leccion: z.string().max(40), hecha: z.boolean(), puntos: z.number().int().min(0).max(200).optional() });

academiaRouter.post('/academia/leccion', requireUser(), leerCuerpo, async (req, res) => {
  const parsed = leccionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'datos_invalidos' });
  const m = moduloDe(parsed.data.modulo);
  if (!m || !leccionDe(m, parsed.data.leccion)) return res.status(404).json({ error: 'no_existe' });
  const user = res.locals.auth!.user;
  if (!m.gratis && !(await desbloqueada(user))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  await enCola(user.id, async () => {
  try {
    const p = await leerProgreso(admin, user.id);
    const sin = p.hechas.filter((id) => id !== parsed.data.leccion);
    p.hechas = parsed.data.hecha ? [...sin, parsed.data.leccion] : sin;
    if (parsed.data.hecha) {
      // Los puntos de una lección se cuentan una vez: el mejor intento.
      if (parsed.data.puntos !== undefined) p.puntos[parsed.data.leccion] = Math.max(p.puntos[parsed.data.leccion] ?? 0, parsed.data.puntos);
      if (!p.dias.includes(hoy())) p.dias = [...p.dias, hoy()].slice(-120);
    }
    await guardarProgreso(admin, user.id, p);
    res.json(resumen(p));
  } catch (err) {
    console.error('[academia] no se pudo guardar el avance:', (err as Error).message);
    captureException(err, { area: 'academia', accion: 'avance' });
    res.status(503).json({ error: 'no_guardado' });
  }  });
});

const resumen = (p: Progreso) => ({
  hechas: p.hechas,
  puntos: Object.values(p.puntos).reduce((s, n) => s + n, 0),
  racha: racha(p.dias),
  hoy: p.dias.includes(hoy()),
});

// Repaso rápido: preguntas de las lecciones ya vistas. Suma hasta 50
// puntos al día y cuenta para la racha.
const repasoSchema = z.object({ aciertos: z.number().int().min(0).max(20), total: z.number().int().min(1).max(20) });
academiaRouter.post('/academia/repaso', requireUser(), leerCuerpo, async (req, res) => {
  const parsed = repasoSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.aciertos > parsed.data.total) return res.status(400).json({ error: 'datos_invalidos' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const user = res.locals.auth!.user;
  await enCola(user.id, async () => {
  try {
    const p = await leerProgreso(admin, user.id);
    const clave = `repaso-${hoy()}`;
    p.puntos[clave] = Math.min(50, Math.max(p.puntos[clave] ?? 0, parsed.data.aciertos * 10));
    if (parsed.data.aciertos > 0 && !p.dias.includes(hoy())) p.dias = [...p.dias, hoy()].slice(-120);
    await guardarProgreso(admin, user.id, p);
    res.json(resumen(p));
  } catch (err) {
    console.error('[academia] no se pudo guardar el repaso:', (err as Error).message);
    captureException(err, { area: 'academia', accion: 'repaso' });
    res.status(503).json({ error: 'no_guardado' });
  }  });
});

const examenSchema = z.object({
  modulo: z.string().max(40).default('que-vender'),
  respuestas: z.record(z.string().max(10), z.number().int().min(0).max(10)),
  nombre: z.string().trim().min(3).max(80),
});

academiaRouter.post('/academia/examen', requireUser(), leerCuerpo, async (req, res) => {
  const parsed = examenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'datos_invalidos', message: 'Escribe tu nombre completo como quieres que salga en el certificado.' });
  const modulo = moduloDe(parsed.data.modulo);
  if (!modulo || !modulo.certifica) return res.status(404).json({ error: 'no_existe' });
  const user = res.locals.auth!.user;
  if (!modulo.gratis && !(await desbloqueada(user))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const examen = examenDe(modulo.id);
  await enCola(user.id, async () => {
  try {
    const p = await leerProgreso(admin, user.id);
    if (!completo(modulo, p)) return res.status(409).json({ error: 'faltan_lecciones', message: 'Termina todas las lecciones del módulo antes de la evaluación.' });
    if (intentosHoy(p, modulo.id) >= MAX_INTENTOS_DIA) {
      return res.status(429).json({ error: 'muchos_intentos', message: `Ya usaste los ${MAX_INTENTOS_DIA} intentos de hoy. Repasa las lecciones y vuelve mañana.` });
    }
    const r = corregir(examen, parsed.data.respuestas);
    p.intentos.push({ fecha: new Date().toISOString(), aciertos: r.aciertos, modulo: modulo.id });
    // Solo se dice cuáles fallaron, no cuál era la correcta.
    const falladas = examen.filter((q) => parsed.data.respuestas[q.id] !== q.correcta).map((q) => q.id);

    const previo = p.certificados[modulo.id];
    let certificado = previo ? await leerCertificado(admin, previo) : null;
    if (r.aprobado && !certificado) {
      certificado = { codigo: nuevoCodigo(), modulo: modulo.id, nombre: parsed.data.nombre, curso: modulo.certificado, fecha: new Date().toISOString(), aciertos: r.aciertos, total: r.total };
      await guardarCertificado(admin, certificado);
      p.certificados[modulo.id] = certificado.codigo;
    }
    await guardarProgreso(admin, user.id, p);
    res.json({ ...r, falladas, certificado: r.aprobado ? certificado : null });
  } catch (err) {
    console.error('[academia] no se pudo corregir la evaluación:', (err as Error).message);
    captureException(err, { area: 'academia', accion: 'evaluacion' });
    res.status(503).json({ error: 'no_guardado' });
  }  });
});

/** Verificación pública: cualquiera con el código ve a quién se le entregó. */
academiaRouter.get('/academia/certificado/:codigo', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  let c: Certificado | null;
  try {
    c = await leerCertificado(admin, String(req.params.codigo).toUpperCase());
  } catch (err) {
    // Una falla del almacenamiento no es «certificado falso»: se pide reintentar.
    console.error('[academia] no se pudo verificar:', (err as Error).message);
    captureException(err, { area: 'academia', accion: 'verificar' });
    return res.status(503).json({ error: 'no_disponible' });
  }
  if (!c) return res.status(404).json({ error: 'no_existe' });
  res.json(c);
});

// ── Voz en off de las lecciones interactivas ──
// Solo se narran los textos de las lecciones (nada que mande el navegador).
// Cada audio se genera una vez y queda guardado.

const VOZ_ID = () => process.env.ACADEMIA_VOZ_ID || process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
const enCurso = new Map<string, Promise<Buffer>>();

/** Segundo en que empieza cada palabra, a partir de los tiempos por letra. */
export function iniciosDePalabra(letras: string[], inicios: number[]): number[] {
  const out: number[] = [];
  let enPalabra = false;
  letras.forEach((c, k) => {
    const espacio = /\s/.test(c);
    if (!espacio && !enPalabra) out.push(Math.round(inicios[k] * 1000) / 1000);
    enPalabra = !espacio;
  });
  return out;
}

/** La voz y, si se puede, cuándo empieza cada palabra (para subtítulos exactos). */
async function generarVozConTiempos(texto: string): Promise<{ mp3: Buffer; palabras: number[] | null }> {
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOZ_ID())}/with-timestamps?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: texto,
        model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
        voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25 },
      }),
      signal: AbortSignal.timeout(40000),
    });
    if (r.ok) {
      const j = (await r.json()) as { audio_base64?: string; alignment?: { characters?: string[]; character_start_times_seconds?: number[] } };
      if (j.audio_base64) {
        const a = j.alignment;
        const palabras = a?.characters && a.character_start_times_seconds ? iniciosDePalabra(a.characters, a.character_start_times_seconds) : null;
        return { mp3: Buffer.from(j.audio_base64, 'base64'), palabras };
      }
    }
  } catch {
    // Si falla con tiempos, se pide la voz sola.
  }
  return { mp3: await generarVoz(texto), palabras: null };
}

async function generarVoz(texto: string): Promise<Buffer> {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(VOZ_ID())}?output_format=mp3_44100_64`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: texto,
      model_id: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25 },
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`ElevenLabs respondió ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
  return Buffer.from(await r.arrayBuffer());
}

academiaRouter.get('/academia/voz/:clave', async (req, res) => {
  const clave = String(req.params.clave);
  const n = narraciones().get(clave);
  if (!n) return res.status(404).json({ error: 'no_existe' });
  if (!n.gratis && !(await desbloqueada(await getUserFromRequest(req)))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin || !process.env.ELEVENLABS_API_KEY) return res.status(503).json({ error: 'sin_voz' });
  const ruta = `voz/${VOZ_ID()}/${clave}.mp3`;
  try {
    let mp3 = await leerAudio(admin, ruta);
    if (!mp3) {
      let p = enCurso.get(ruta);
      if (!p) {
        p = generarVozConTiempos(n.texto).then(async ({ mp3: b, palabras }) => {
          await guardarAudio(admin, ruta, b).catch((e) => console.error('[academia] no se guardó el audio:', (e as Error).message));
          if (palabras) {
            await guardarAudio(admin, ruta.replace(/\.mp3$/, '.json'), Buffer.from(JSON.stringify(palabras)), 'application/json').catch(() => {});
          }
          return b;
        });
        enCurso.set(ruta, p);
        p.finally(() => enCurso.delete(ruta)).catch(() => {});
      }
      mp3 = await p;
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.send(mp3);
  } catch (err) {
    console.error('[academia] no se pudo generar la voz:', (err as Error).message);
    res.status(502).json({ error: 'sin_voz' });
  }
});

// Cuándo empieza cada palabra de una narración (si se generó con tiempos).
academiaRouter.get('/academia/voz/:clave/tiempos', async (req, res) => {
  const clave = String(req.params.clave);
  const n = narraciones().get(clave);
  if (!n) return res.status(404).json({ error: 'no_existe' });
  if (!n.gratis && !(await desbloqueada(await getUserFromRequest(req)))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const j = await leerAudio(admin, `voz/${VOZ_ID()}/${clave}.json`);
  if (!j) return res.status(404).json({ error: 'sin_tiempos' });
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  res.type('application/json').send(j);
});
