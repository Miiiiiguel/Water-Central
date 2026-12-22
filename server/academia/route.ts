import express from 'express';
import { z } from 'zod';
import type { User } from '@supabase/supabase-js';
import { esCuentaMaestra } from '../maestros';
import { getSupabaseAdmin, getUserFromRequest } from '../supabaseAdmin';
import { requireUser } from '../auth';
import { APROBAR_CON, MODULOS, corregir, examenDe, leccionDe, moduloDe, type Modulo } from './contenido';
import { guardarCertificado, guardarProgreso, leerCertificado, leerProgreso, nuevoCodigo, type Certificado, type Progreso } from './almacen';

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
      lecciones: m.lecciones.map((l) => ({ id: l.id, titulo: l.titulo, minutos: l.minutos, ...(visible ? { bloques: l.bloques } : {}) })),
      examen: visible && m.certifica ? examenDe(m.id).map((p) => ({ id: p.id, texto: p.texto, opciones: p.opciones })) : null,
      ...(m.siguiente ? { siguiente: m.siguiente } : {}),
    };
  });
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
      ? { hechas: progreso.hechas, intentosHoy: Object.fromEntries(MODULOS.map((m) => [m.id, intentosHoy(progreso, m.id)])) }
      : null,
    aprobarCon: APROBAR_CON,
    maxIntentosDia: MAX_INTENTOS_DIA,
    certificados,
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
  modulo: z.string().max(40).default('que-vender'),
  respuestas: z.record(z.string().max(10), z.number().int().min(0).max(10)),
  nombre: z.string().trim().min(3).max(80),
});

academiaRouter.post('/academia/examen', requireUser(), async (req, res) => {
  const parsed = examenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'datos_invalidos', message: 'Escribe tu nombre completo como quieres que salga en el certificado.' });
  const modulo = moduloDe(parsed.data.modulo);
  if (!modulo || !modulo.certifica) return res.status(404).json({ error: 'no_existe' });
  const user = res.locals.auth!.user;
  if (!modulo.gratis && !(await desbloqueada(user))) return res.status(402).json({ error: 'bloqueado' });
  const admin = getSupabaseAdmin();
  if (!admin) return res.status(503).json({ error: 'sin_almacen' });
  const examen = examenDe(modulo.id);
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
