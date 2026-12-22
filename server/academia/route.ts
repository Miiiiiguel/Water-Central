import express from 'express';
import { z } from 'zod';
import type { User } from '@supabase/supabase-js';
import { esCuentaMaestra } from '../maestros';
import { getSupabaseAdmin, getUserFromRequest } from '../supabaseAdmin';
import { requireUser } from '../auth';
import { APROBAR_CON, EXAMEN, MODULOS, NOMBRE_CERTIFICADO, corregir, leccionDe, moduloDe, type Modulo } from './contenido';
import { guardarCertificado, guardarProgreso, leerCertificado, leerProgreso, nuevoCodigo, type Progreso } from './almacen';

// La Academia Easycomex. El módulo gratis se lee sin cuenta; el avance se
// guarda con cuenta. El módulo «Qué vender» y su certificado se
// desbloquean con la compra `academia` (o siendo del equipo).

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
      bloqueado: !visible,
      lecciones: m.lecciones.map((l) => ({ id: l.id, titulo: l.titulo, minutos: l.minutos, ...(visible ? { bloques: l.bloques } : {}) })),
    };
  });
}

const leccionesDe = (m: Modulo) => m.lecciones.map((l) => l.id);
const completo = (m: Modulo, p: Progreso) => leccionesDe(m).every((id) => p.hechas.includes(id));
const hoy = () => new Date().toISOString().slice(0, 10);

export const academiaRouter = express.Router();

academiaRouter.get('/academia', async (req, res) => {
  const user = await getUserFromRequest(req);
  const abierto = await desbloqueada(user);
  const admin = getSupabaseAdmin();
  const progreso = user && admin ? await leerProgreso(admin, user.id).catch(() => null) : null;
  const certificado = progreso?.certificado && admin ? await leerCertificado(admin, progreso.certificado).catch(() => null) : null;
  res.json({
    modulos: vistaModulos(abierto),
    desbloqueada: abierto,
    progreso: progreso ? { hechas: progreso.hechas, intentosHoy: progreso.intentos.filter((i) => i.fecha.startsWith(hoy())).length } : null,
    examen: abierto ? EXAMEN.map((p) => ({ id: p.id, texto: p.texto, opciones: p.opciones })) : null,
    aprobarCon: APROBAR_CON,
    totalPreguntas: EXAMEN.length,
    maxIntentosDia: MAX_INTENTOS_DIA,
    nombreCertificado: NOMBRE_CERTIFICADO,
    certificado,
  });
});

const leccionSchema = z.object({ modulo: z.string().max(40), leccion: z.string().max(40), hecha: z.boolean() });

academiaRouter.post('/academia/leccion', requireUser(), async (req, res) => {
  const parsed = leccionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'datos_invalidos' });
  const m = moduloDe(parsed.data.modulo);
  if (!m || !leccionDe(m, parsed.data.leccion)) return res.status(404).json({ error: 'no_existe' });
  const user = res.locals.auth!.user;
  if (!m.gratis && !(await desbloqueada(user))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  try {
    const p = await leerProgreso(admin, user.id);
    const sin = p.hechas.filter((id) => id !== parsed.data.leccion);
    p.hechas = parsed.data.hecha ? [...sin, parsed.data.leccion] : sin;
    await guardarProgreso(admin, user.id, p);
    res.json({ hechas: p.hechas });
  } catch (err) {
    console.error('[academia] no se pudo guardar el avance:', (err as Error).message);
    res.status(503).json({ error: 'no_guardado' });
  }
});

const examenSchema = z.object({
  respuestas: z.record(z.string().max(10), z.number().int().min(0).max(10)),
  nombre: z.string().trim().min(3).max(80),
});

academiaRouter.post('/academia/examen', requireUser(), async (req, res) => {
  const parsed = examenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'datos_invalidos', message: 'Escribe tu nombre completo como quieres que salga en el certificado.' });
  const user = res.locals.auth!.user;
  if (!(await desbloqueada(user))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const modulo = MODULOS.find((m) => m.certifica)!;
  try {
    const p = await leerProgreso(admin, user.id);
    if (!completo(modulo, p)) return res.status(409).json({ error: 'faltan_lecciones', message: 'Termina todas las lecciones del módulo antes de la evaluación.' });
    if (p.intentos.filter((i) => i.fecha.startsWith(hoy())).length >= MAX_INTENTOS_DIA) {
      return res.status(429).json({ error: 'muchos_intentos', message: `Ya usaste los ${MAX_INTENTOS_DIA} intentos de hoy. Repasa las lecciones y vuelve mañana.` });
    }
    const r = corregir(parsed.data.respuestas);
    p.intentos.push({ fecha: new Date().toISOString(), aciertos: r.aciertos });
    // Solo se dice cuáles fallaron, no cuál era la correcta.
    const falladas = EXAMEN.filter((q) => parsed.data.respuestas[q.id] !== q.correcta).map((q) => q.id);

    let certificado = p.certificado ? await leerCertificado(admin, p.certificado) : null;
    if (r.aprobado && !certificado) {
      certificado = { codigo: nuevoCodigo(), nombre: parsed.data.nombre, curso: NOMBRE_CERTIFICADO, fecha: new Date().toISOString(), aciertos: r.aciertos, total: r.total };
      await guardarCertificado(admin, certificado);
      p.certificado = certificado.codigo;
    }
    await guardarProgreso(admin, user.id, p);
    res.json({ ...r, falladas, certificado: r.aprobado ? certificado : null });
  } catch (err) {
    console.error('[academia] no se pudo corregir la evaluación:', (err as Error).message);
    res.status(503).json({ error: 'no_guardado' });
  }
});

/** Verificación pública: cualquiera con el código ve a quién se le entregó. */
academiaRouter.get('/academia/certificado/:codigo', async (req, res) => {
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const c = await leerCertificado(admin, String(req.params.codigo).toUpperCase()).catch(() => null);
  if (!c) return res.status(404).json({ error: 'no_existe' });
  res.json(c);
});
