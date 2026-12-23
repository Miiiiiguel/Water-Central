import { describe, expect, it } from 'vitest';
import { MODULOS } from './contenido';
import { ACTIVIDADES, actividadesDe, type Actividad } from './actividades';
import { escenasDe, esReto, narraciones, paraVoz, trozos } from './escenas';
import { iniciosDePalabra, racha } from './route';

describe('lecciones interactivas', () => {
  it('toda lección empieza en portada, termina en cierre y trae al menos un reto', () => {
    for (const m of MODULOS) {
      for (const l of m.lecciones) {
        const e = escenasDe(l);
        expect(e[0].tipo).toBe('portada');
        expect(e[e.length - 1].tipo).toBe('cierre');
        expect(e.some(esReto)).toBe(true);
      }
    }
  });

  it('los retos están bien armados y cada uno es de una lección que existe', () => {
    const ids = new Set(MODULOS.flatMap((m) => m.lecciones.map((l) => l.id)));
    for (const [id, acts] of Object.entries(ACTIVIDADES)) {
      expect(ids.has(id)).toBe(true);
      for (const a of acts) {
        if (a.tipo === 'pregunta') expect(a.opciones[a.correcta]).toBeDefined();
        if (a.tipo === 'ordenar') expect(a.items.length).toBeGreaterThanOrEqual(3);
        if (a.tipo === 'vf') expect(a.tarjetas.length).toBeGreaterThan(0);
        if (a.tipo === 'margen') {
          // La meta se puede alcanzar con los deslizadores (precio hasta 60, costo desde 1).
          const p = 60;
          const u = p - 1 - p * ((a.comisionPlataforma + a.comisionCreador) / 100) - a.envio - a.pauta;
          expect((u / p) * 100).toBeGreaterThanOrEqual(a.meta);
          const u0 = a.precio - a.costo - a.precio * ((a.comisionPlataforma + a.comisionCreador) / 100) - a.envio - a.pauta;
          expect((u0 / a.precio) * 100).toBeLessThan(a.meta);
        }
      }
    }
  });

  it('los retos del módulo de Amazon se pueden ganar y los de datos reales vienen completos', () => {
    const margen = (a: Extract<Actividad, { tipo: 'margen' }>, precio: number, costo: number) =>
      ((precio - costo - precio * ((a.comisionPlataforma + a.comisionCreador) / 100) - a.envio - a.pauta) / precio) * 100;
    const todos = MODULOS.find((m) => m.id === 'amazon')!.lecciones.flatMap((l) => actividadesDe(l.id));
    const tipos = new Set(todos.map((a) => a.tipo));
    for (const t of ['duelo', 'mercado', 'acos', 'reposicion', 'tarjetas', 'margen']) expect(tipos.has(t as Actividad['tipo'])).toBe(true);
    for (const a of todos) {
      if (a.tipo === 'duelo') {
        expect(a.rondas.length).toBeGreaterThanOrEqual(2);
        for (const r of a.rondas) expect(r.a.ventasMes).not.toBe(r.b.ventasMes);
      }
      if (a.tipo === 'mercado') for (const c of a.categorias) expect(c.top.length).toBe(5);
      if (a.tipo === 'acos') {
        expect((a.cpc / ((a.conversion / 100) * a.precio)) * 100).toBeGreaterThan(a.margenAntes);
        expect((0.2 / (0.2 * a.precio)) * 100).toBeLessThan(a.margenAntes);
      }
      if (a.tipo === 'reposicion') expect((a.ventasSemana * a.semanasReposicion) % (a.ventasSemana / 2)).toBe(0);
      if (a.tipo === 'margen' && a.producto) {
        expect(margen(a, a.precio, a.costo)).toBeLessThan(a.meta);
        expect(margen(a, a.precio, 1)).toBeGreaterThanOrEqual(a.meta);
      }
    }
  });

  it('las narraciones se leen bien y no salen de las lecciones', () => {
    expect(paraVoz('Vender en EE. UU. (rápido)')).toBe('Vender en Estados Unidos, rápido');
    expect(trozos('Uno. Dos. Tres.', 8)).toEqual(['Uno.', 'Dos.', 'Tres.']);
    const n = narraciones();
    expect(n.size).toBeGreaterThan(50);
    for (const v of n.values()) {
      expect(v.texto.length).toBeLessThan(700);
      expect(v.texto).not.toMatch(/EE\. ?UU\./);
    }
  });

  it('el resumen final nunca repite lo que no se puede decir', () => {
    for (const l of MODULOS.flatMap((m) => m.lecciones)) {
      const cierre = escenasDe(l).at(-1) as { puntos: string[] };
      expect(cierre.puntos.length).toBeGreaterThan(0);
      expect(cierre.puntos.join(' ')).not.toMatch(/«Cura|garantizado|WhatsApp|vapeador/);
    }
  });

  it('el módulo de creadores trae políticas, ganchos, retención y en vivo', () => {
    const m = MODULOS.find((x) => x.id === 'creadores')!;
    expect(m.lecciones.map((l) => l.id)).toEqual(expect.arrayContaining(['cr-politicas', 'cr-promesas', 'cr-gancho', 'cr-retencion', 'cr-live']));
    for (const l of m.lecciones) expect(actividadesDe(l.id).length).toBeGreaterThan(0);
  });

  it('los simuladores de TikTok tienen un botón tocable para cada paso', () => {
    const sims = Object.values(ACTIVIDADES).flat().filter((a): a is Extract<Actividad, { tipo: 'simulador' }> => a.tipo === 'simulador');
    expect(sims.length).toBeGreaterThanOrEqual(6);
    for (const s of sims) {
      for (const p of s.pasos) {
        const obj = p.pantalla.elementos.find((x) => x.id === p.objetivo);
        expect(obj, `${s.consigna} → ${p.objetivo}`).toBeDefined();
        expect(['texto', 'panel', 'grafica']).not.toContain(obj!.tipo);
        for (const x of p.pantalla.elementos) {
          expect(x.x + x.w).toBeLessThanOrEqual(100.5);
          expect(x.y + x.h).toBeLessThanOrEqual(100.5);
        }
        expect(new Set(p.pantalla.elementos.map((x) => x.id)).size).toBe(p.pantalla.elementos.length);
      }
    }
    expect(JSON.stringify(sims)).not.toMatch(/Sicex|Kalodata|Keepa|Higgsfield/i);
    expect(sims.length).toBeGreaterThanOrEqual(9);
  });

  it('cada paso del simulador tiene su voz y la voz se puede pedir', () => {
    const indice = narraciones();
    const m = MODULOS.find((x) => x.id === 'creadores')!;
    const sims = m.lecciones.flatMap((l) => escenasDe(l)).filter((e) => e.tipo === 'simulador') as Extract<Actividad, { tipo: 'simulador' }>[];
    expect(sims.length).toBeGreaterThan(0);
    for (const s of sims) {
      s.pasos.slice(1).forEach((p) => {
        expect(p.audio).toBeTruthy();
        expect(indice.has(p.audio!)).toBe(true);
      });
    }
  });

  it('no corta frases en abreviaturas como EE. UU.', () => {
    const t = trozos('Hay tiendas en Norteamérica (EE. UU., Canadá y México) y en Europa. ' + 'x'.repeat(190) + '.');
    expect(t[0]).toContain('EE. UU., Canadá');
    expect(t.every((x) => !x.startsWith(','))).toBe(true);
  });

  it('saca cuándo empieza cada palabra de los tiempos por letra', () => {
    const letras = [...'Hola  mundo ya'];
    const inicios = letras.map((_, k) => k * 0.1);
    expect(iniciosDePalabra(letras, inicios)).toEqual([0, 0.6, 1.2]);
  });

  it('la racha cuenta días seguidos hasta hoy o ayer', () => {
    expect(racha(['2026-12-21', '2026-12-22', '2026-12-23'], '2026-12-23')).toBe(3);
    expect(racha(['2026-12-21', '2026-12-22'], '2026-12-23')).toBe(2);
    expect(racha(['2026-12-20'], '2026-12-23')).toBe(0);
    expect(racha([], '2026-12-23')).toBe(0);
  });

  it('los celulares de demostración tocan botones que existen y salen en las lecciones de TikTok', () => {
    let total = 0;
    for (const m of MODULOS) {
      for (const l of m.lecciones) {
        for (const e of escenasDe(l)) {
          const ms = e.tipo === 'idea' && e.maqueta ? [e.maqueta] : e.tipo === 'lista' && e.maquetas ? e.maquetas.filter(Boolean) : [];
          for (const mq of ms) {
            total++;
            expect(mq!.pantallas.length).toBe(mq!.toques.length);
            mq!.pantallas.forEach((p, k) => {
              const t = mq!.toques[k];
              if (t) expect(p.elementos.some((x) => x.id === t)).toBe(true);
              for (const x of p.elementos) {
                expect(x.x + x.w).toBeLessThanOrEqual(100.5);
                expect(x.y + x.h).toBeLessThanOrEqual(100.5);
              }
            });
            expect(JSON.stringify(mq)).not.toMatch(/Sicex|Kalodata|Keepa|Higgsfield/i);
          }
        }
      }
    }
    expect(total).toBeGreaterThanOrEqual(20);
    const leads = MODULOS[0].lecciones.find((l) => l.id === 'tt-leads')!;
    expect(escenasDe(leads).some((e) => e.tipo === 'lista' && e.maquetas?.[0])).toBe(true);
  });
});

