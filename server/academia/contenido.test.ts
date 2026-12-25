import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APROBAR_CON, EXAMEN, EXAMEN_AMAZON, EXAMEN_TIKTOK, MODULOS, corregir, examenDe } from './contenido';
import { codigoValido, nuevoCodigo } from './almacen';
import { vistaModulos } from './route';

describe('academia', () => {
  it('cada pregunta tiene su respuesta entre las opciones y los ids no se repiten', () => {
    for (const m of MODULOS) expect(examenDe(m.id).length).toBe(m.certifica ? 10 : 0);
    for (const ex of [EXAMEN, EXAMEN_TIKTOK, EXAMEN_AMAZON]) {
      for (const p of ex) expect(p.opciones[p.correcta]).toBeDefined();
      expect(new Set(ex.map((p) => p.id)).size).toBe(ex.length);
      expect(ex.length).toBeGreaterThanOrEqual(APROBAR_CON);
    }
    const lecciones = MODULOS.flatMap((m) => m.lecciones.map((l) => l.id));
    expect(new Set(lecciones).size).toBe(lecciones.length);
  });

  it('todo se queda dentro de Easycomex: ningún botón lleva a otro sitio', () => {
    const acciones = MODULOS.flatMap((m) => m.lecciones.flatMap((l) => l.bloques)).filter((b) => b.t === 'accion');
    expect(acciones.length).toBeGreaterThan(0);
    for (const a of acciones) expect(a.t === 'accion' && /^\/(?!\/)/.test(a.href)).toBe(true);
    // Lo único que sale es el paso siguiente: la certificación oficial de TikTok.
    expect(JSON.stringify(MODULOS.map((m) => m.lecciones))).not.toMatch(/https?:\/\//);
    expect(MODULOS.find((m) => m.id === 'ruta-tiktok')!.siguiente!.href).toMatch(/^https:\/\/www\.tiktokacademy\.com\//);
  });

  it('cada caso de éxito trae una captura real con su fuente, y la imagen existe', () => {
    const casos = MODULOS.find((m) => m.id === 'casos')!;
    for (const l of casos.lecciones.filter((x) => x.id !== 'cs-patrones')) {
      expect(l.bloques.some((b) => b.t === 'captura'), l.id).toBe(true);
    }
    const capturas = MODULOS.flatMap((m) => m.lecciones.flatMap((l) => l.bloques)).flatMap((b) => (b.t === 'captura' ? [b] : []));
    for (const c of capturas) {
      expect(c.src).toMatch(/^\/casos\/[a-z0-9-]+\.webp$/);
      expect(existsSync(join(process.cwd(), 'client/public', c.src)), c.src).toBe(true);
      expect(c.fuente.length).toBeGreaterThan(3);
      expect(c.fecha).toMatch(/\d{4}/);
      expect(c.pie.length).toBeGreaterThan(20);
    }
  });

  it('corrige: aprueba con el mínimo y no con uno menos', () => {
    const todas = Object.fromEntries(EXAMEN.map((p) => [p.id, p.correcta]));
    expect(corregir(EXAMEN, todas)).toEqual({ aciertos: EXAMEN.length, total: EXAMEN.length, aprobado: true });
    const justo = { ...todas };
    EXAMEN.slice(0, EXAMEN.length - APROBAR_CON).forEach((p) => (justo[p.id] = (p.correcta + 1) % p.opciones.length));
    expect(corregir(EXAMEN, justo).aprobado).toBe(true);
    const corto = { ...justo, [EXAMEN[EXAMEN.length - 1].id]: (EXAMEN[EXAMEN.length - 1].correcta + 1) % 4 };
    expect(corregir(EXAMEN, corto).aprobado).toBe(false);
    expect(corregir(EXAMEN, {}).aciertos).toBe(0);
  });

  it('sin desbloquear, el módulo de pago no manda su contenido', () => {
    const cerrado = vistaModulos(false);
    const pago = cerrado.find((m) => !m.gratis)!;
    expect(pago.bloqueado).toBe(true);
    expect(pago.lecciones.every((l) => !('bloques' in l))).toBe(true);
    expect(cerrado.find((m) => m.gratis)!.lecciones.every((l) => 'bloques' in l)).toBe(true);
    expect(vistaModulos(true).every((m) => !m.bloqueado && m.lecciones.every((l) => 'bloques' in l))).toBe(true);
    // Las respuestas de la evaluación nunca viajan (las de los retos de práctica sí).
    expect(JSON.stringify(vistaModulos(true).map((m) => m.examen))).not.toContain('correcta');
    expect(vistaModulos(false).find((m) => !m.gratis)!.lecciones.every((l) => !('escenas' in l))).toBe(true);
    expect(pago.examen).toBeNull();
    expect(cerrado.find((m) => m.gratis)!.examen!.length).toBe(EXAMEN_TIKTOK.length);
  });

  it('los códigos de certificado tienen el formato que se verifica', () => {
    for (let i = 0; i < 50; i++) expect(codigoValido(nuevoCodigo())).toBe(true);
    expect(codigoValido('EC-1234')).toBe(false);
    expect(codigoValido('../x')).toBe(false);
  });
});
