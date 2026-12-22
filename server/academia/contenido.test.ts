import { describe, expect, it } from 'vitest';
import { APROBAR_CON, EXAMEN, MODULOS, corregir } from './contenido';
import { codigoValido, nuevoCodigo } from './almacen';
import { vistaModulos } from './route';

describe('academia', () => {
  it('cada pregunta tiene su respuesta entre las opciones y los ids no se repiten', () => {
    for (const p of EXAMEN) expect(p.opciones[p.correcta]).toBeDefined();
    expect(new Set(EXAMEN.map((p) => p.id)).size).toBe(EXAMEN.length);
    const lecciones = MODULOS.flatMap((m) => m.lecciones.map((l) => l.id));
    expect(new Set(lecciones).size).toBe(lecciones.length);
  });

  it('corrige: aprueba con el mínimo y no con uno menos', () => {
    const todas = Object.fromEntries(EXAMEN.map((p) => [p.id, p.correcta]));
    expect(corregir(todas)).toEqual({ aciertos: EXAMEN.length, total: EXAMEN.length, aprobado: true });
    const justo = { ...todas };
    EXAMEN.slice(0, EXAMEN.length - APROBAR_CON).forEach((p) => (justo[p.id] = (p.correcta + 1) % p.opciones.length));
    expect(corregir(justo).aprobado).toBe(true);
    const corto = { ...justo, [EXAMEN[EXAMEN.length - 1].id]: (EXAMEN[EXAMEN.length - 1].correcta + 1) % 4 };
    expect(corregir(corto).aprobado).toBe(false);
    expect(corregir({}).aciertos).toBe(0);
  });

  it('sin desbloquear, el módulo de pago no manda su contenido', () => {
    const cerrado = vistaModulos(false);
    const pago = cerrado.find((m) => !m.gratis)!;
    expect(pago.bloqueado).toBe(true);
    expect(pago.lecciones.every((l) => !('bloques' in l))).toBe(true);
    expect(cerrado.find((m) => m.gratis)!.lecciones.every((l) => 'bloques' in l)).toBe(true);
    expect(vistaModulos(true).every((m) => !m.bloqueado && m.lecciones.every((l) => 'bloques' in l))).toBe(true);
    expect(JSON.stringify(vistaModulos(true))).not.toContain('correcta');
  });

  it('los códigos de certificado tienen el formato que se verifica', () => {
    for (let i = 0; i < 50; i++) expect(codigoValido(nuevoCodigo())).toBe(true);
    expect(codigoValido('EC-1234')).toBe(false);
    expect(codigoValido('../x')).toBe(false);
  });
});
