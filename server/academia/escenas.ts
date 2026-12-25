import { maquetaPara, type Maqueta } from './maquetas';
import { createHash } from 'node:crypto';
import { actividadesDe, type Actividad } from './actividades';
import { MODULOS, type Leccion } from './contenido';

// Cada lección como un «video» interactivo: escenas animadas con voz en off
// y subtítulos, cortadas por actividades. Se arma a partir del texto de la
// lección, así que lo que se lee y lo que se ve dicen lo mismo.

export type EscenaVoz =
  | { tipo: 'portada'; titulo: string; subtitulo: string }
  | { tipo: 'idea'; texto: string; maqueta?: Maqueta }
  | { tipo: 'lista'; titulo: string | null; items: string[]; maquetas?: (Maqueta | null)[] }
  | { tipo: 'tip'; texto: string }
  | { tipo: 'captura'; src: string; pie: string; fuente: string; fecha: string }
  | { tipo: 'cierre'; puntos: string[]; accion: { texto: string; href: string } | null };

/** `voz`: lo que se narra; `audio`: su clave para pedir el audio. */
export type Escena = (EscenaVoz & { voz: string; audio: string }) | (Actividad & { voz?: string; audio?: string });

export const TIPOS_VOZ = new Set(['portada', 'idea', 'lista', 'tip', 'captura', 'cierre']);
export const esReto = (e: Escena) => !TIPOS_VOZ.has(e.tipo);

/** La voz también lee la consigna de cada reto (no las respuestas). */
function retoNarrado(a: Actividad): Escena {
  if (a.tipo === 'simulador') {
    // La voz guía cada paso: el primero va junto con la consigna.
    const pasos = a.pasos.map((p, k) => {
      if (k === 0) return { ...p };
      const vp = paraVoz(p.instruccion);
      return { ...p, voz: vp, audio: claveAudio(vp) };
    });
    const v = paraVoz(`Reto. ${a.consigna.replace(/^Simulador:\s*/, 'En el simulador: ')} ${a.pasos[0].instruccion}`);
    return { ...a, pasos, voz: v, audio: claveAudio(v) };
  }
  const texto = a.tipo === 'pregunta' ? a.pregunta : a.consigna;
  const v = paraVoz(`Reto. ${texto}`);
  return { ...a, voz: v, audio: claveAudio(v) };
}

export const claveAudio = (texto: string) => createHash('sha1').update(texto).digest('hex').slice(0, 20);

/** Cómo se lee en voz alta: sin abreviaturas que la voz deletrearía. */
export const paraVoz = (t: string) =>
  t
    .replace(/EE\. ?UU\./g, 'Estados Unidos')
    .replace(/\bUSD\s?/g, 'dólares ')
    .replace(/\(([^)]*)\)/g, ', $1,')
    .replace(/«|»/g, '')
    .replace(/\s+,/g, ',')
    .replace(/,\s*([.:;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/,$/, '');

const conVoz = (e: EscenaVoz, voz: string): Escena => {
  const v = paraVoz(voz);
  return { ...e, voz: v, audio: claveAudio(v) };
};

/** Corta un párrafo largo en frases de hasta ~200 caracteres, sin partir oraciones. */
// Abreviaturas con punto que no terminan la frase.
const ABREVIATURAS: [RegExp, string, string][] = [
  [/EE\. ?UU\./g, 'EE§ UU§', 'EE. UU.'],
  [/p\. ?ej\./g, 'p§ ej§', 'p. ej.'],
  [/etc\.(?=\s+[a-záéíóúñ])/g, 'etc§', 'etc.'],
];

export function trozos(texto: string, max = 200): string[] {
  let t = texto;
  for (const [re, tapado] of ABREVIATURAS) t = t.replace(re, tapado);
  const destapar = (s: string) => ABREVIATURAS.reduce((x, [, tapado, real]) => x.split(tapado).join(real), s);
  const frases = (t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g)?.map((f) => f.trim()).filter(Boolean) ?? [t]).map(destapar);
  const out: string[] = [];
  let actual = '';
  for (const f of frases) {
    if (actual && (actual + ' ' + f).length > max) {
      out.push(actual);
      actual = f;
    } else actual = actual ? `${actual} ${f}` : f;
  }
  if (actual) out.push(actual);
  return out;
}

const sinNumero = (titulo: string) => titulo.replace(/^\d+\.\s*/, '');

export function escenasDe(l: Leccion): Escena[] {
  const contenido: Escena[] = [];
  let accion: { texto: string; href: string } | null = null;
  let ultimaFrase: string | null = null;

  for (const b of l.bloques) {
    if (b.t === 'p') {
      for (const t of trozos(b.texto)) {
        // «Hay tres lugares donde se vende:» va como título de la lista que sigue.
        if (t.endsWith(':')) {
          ultimaFrase = t;
          continue;
        }
        const maqueta = maquetaPara(t);
        contenido.push(conVoz(maqueta ? { tipo: 'idea', texto: t, maqueta } : { tipo: 'idea', texto: t }, t));
      }
    } else if (b.t === 'lista') {
      const titulo = ultimaFrase;
      ultimaFrase = null;
      // En pantalla vertical caben 3 puntos cortos o 2 largos por escena.
      const largo = b.items.reduce((s, x) => s + x.length, 0) / b.items.length;
      // Si se explica algo de la app, va con su celular de demostración y
      // caben menos puntos por escena.
      const conCelular = b.items.some((x) => maquetaPara(x));
      const porEscena = conCelular ? 2 : largo > 110 ? 2 : 3;
      for (let i = 0; i < b.items.length; i += porEscena) {
        const items = b.items.slice(i, i + porEscena);
        const voz = [i === 0 && titulo ? titulo : null, ...items].filter(Boolean).join(' ');
        const maquetas = items.map((x) => maquetaPara(x));
        const escena: EscenaVoz = maquetas.some(Boolean)
          ? { tipo: 'lista', titulo: i === 0 ? titulo : null, items, maquetas }
          : { tipo: 'lista', titulo: i === 0 ? titulo : null, items };
        contenido.push(conVoz(escena, voz));
      }
    } else if (b.t === 'tip') {
      contenido.push(conVoz({ tipo: 'tip', texto: b.texto }, `Un consejo: ${b.texto}`));
    } else if (b.t === 'accion') {
      accion = { texto: b.texto, href: b.href };
    } else if (b.t === 'captura') {
      // La captura real se muestra mientras la voz lee su pie.
      contenido.push(conVoz({ tipo: 'captura', src: b.src, pie: b.pie, fuente: b.fuente, fecha: b.fecha }, b.pie));
    }
  }
  if (ultimaFrase) contenido.push(conVoz({ tipo: 'idea', texto: ultimaFrase }, ultimaFrase));

  // Las actividades van repartidas: la primera a mitad de la lección y el
  // resto justo antes del cierre.
  const acts = actividadesDe(l.id).map(retoNarrado);
  const mitad = Math.max(1, Math.ceil(contenido.length / 2));
  const cuerpo = acts.length > 1 ? [...contenido.slice(0, mitad), acts[0], ...contenido.slice(mitad), ...acts.slice(1)] : [...contenido, ...acts];

  const titulo = sinNumero(l.titulo);
  const portada = conVoz(
    { tipo: 'portada', titulo, subtitulo: `${l.minutos} min${acts.length ? ` · ${acts.length} ${acts.length === 1 ? 'reto' : 'retos'}` : ''}` },
    `${titulo}.`
  );
  // El resumen sale de las listas de lo que sí hay que hacer (no de las de
  // «lo que no se puede decir»).
  const resumen = l.bloques
    .flatMap((b, k) => {
      if (b.t !== 'lista') return [];
      const antes = l.bloques[k - 1];
      return antes?.t === 'p' && (/\bNO\b/.test(antes.texto) || /no se puede|prohibid|errores comunes/i.test(antes.texto)) ? [] : b.items;
    })
    .slice(0, 3)
    .map((s) => s.split(':')[0]);
  const cierre = conVoz(
    { tipo: 'cierre', puntos: resumen, accion },
    accion ? `Listo, terminaste esta lección. Ahora ponlo en práctica: ${accion.texto}.` : 'Listo, terminaste esta lección.'
  );
  return [portada, ...cuerpo, cierre];
}

/** Todas las narraciones que se pueden pedir, con si son del módulo gratis. */
let indice: Map<string, { texto: string; gratis: boolean }> | null = null;
export function narraciones(): Map<string, { texto: string; gratis: boolean }> {
  if (indice) return indice;
  indice = new Map();
  for (const m of MODULOS) {
    for (const l of m.lecciones) {
      for (const e of escenasDe(l)) {
        const voces: { audio?: string; voz?: string }[] = [e, ...(e.tipo === 'simulador' ? e.pasos : [])];
        for (const x of voces) {
          if (!x.audio || !x.voz) continue;
          const previo = indice.get(x.audio);
          indice.set(x.audio, { texto: x.voz, gratis: m.gratis || Boolean(previo?.gratis) });
        }
      }
    }
  }
  return indice;
}
