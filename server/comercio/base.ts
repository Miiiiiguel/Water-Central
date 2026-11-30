import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizar } from '../hts/glosario';
import type { ResearchResult, ResearchRow } from '../connectors';

// Lo que exporta cada país latino a EE. UU. en los últimos 12 meses con
// datos: las partidas que más pesan, quién exporta y, donde la aduana lo
// publica, quién compra en EE. UU. Lo arma scripts/comercio/armar_datos.py
// y se guarda con la app, como el arancel: buscar acá no cuesta nada.
//
// Un archivo por país (datos-comercio/<ISO>.json). En desarrollo, junto a
// este archivo; compilado, en dist/datos-comercio (scripts/copy-hts.mjs).

/** [nombre, valor USD, declaraciones] */
type Empresa = [string, number, number];
/** [código, descripción, valor USD, declaraciones, nombre de la partida de 4 dígitos] */
type Partida = [string, string, number, number, string?];

export interface DatosPais {
  pais: string;
  iso: string;
  destino: 'US';
  desde: string;
  hasta: string;
  totalFob: number;
  declaraciones: number;
  meses: Array<[string, number]>;
  partidas: Partida[];
  exportadores: Empresa[];
  compradores: Empresa[];
  compradoresSinIdentificarPct?: number;
  exportadoresSinIdentificarPct?: number;
  /** La aduana de ese país no publica quién compra. */
  sinCompradores?: boolean;
  /** 'CIF' cuando la fuente no trae valor FOB (Costa Rica). */
  metrica?: string;
  /** Algo que el cliente tiene que saber de esos datos (meses que faltan, petróleo que no está). */
  nota?: string;
}

const carpeta = () => join(dirname(fileURLToPath(import.meta.url)), 'datos-comercio');

let cache: DatosPais[] | null | undefined;

export function cargarComercio(): DatosPais[] | null {
  if (cache !== undefined) return cache;
  const dir = carpeta();
  if (!existsSync(dir)) return (cache = null);
  const paises: DatosPais[] = [];
  for (const archivo of readdirSync(dir).filter((f) => /^[A-Z]{2}\.json$/.test(f))) {
    try {
      paises.push(JSON.parse(readFileSync(join(dir, archivo), 'utf8')) as DatosPais);
    } catch {
      // Un archivo roto no tumba a los demás.
    }
  }
  return (cache = paises.length ? paises : null);
}

/** Sólo para las pruebas. */
export function usarComercio(datos: DatosPais[] | null): void {
  cache = datos;
}

export function hayComercio(): boolean {
  return !!cargarComercio()?.length;
}

// Cómo puede aparecer cada país en lo que escribe el cliente.
const NOMBRES: Record<string, string[]> = {
  CO: ['colombia', 'colombiano', 'colombiana', 'colombianos', 'colombianas'],
  EC: ['ecuador', 'ecuatoriano', 'ecuatoriana', 'ecuatorianos', 'ecuatorianas'],
  PE: ['peru', 'peruano', 'peruana', 'peruanos', 'peruanas'],
  CL: ['chile', 'chileno', 'chilena', 'chilenos', 'chilenas'],
  MX: ['mexico', 'mexicano', 'mexicana', 'mexicanos', 'mexicanas'],
  AR: ['argentina', 'argentino', 'argentinos', 'argentinas'],
  UY: ['uruguay', 'uruguayo', 'uruguaya', 'uruguayos', 'uruguayas'],
  PY: ['paraguay', 'paraguayo', 'paraguaya', 'paraguayos', 'paraguayas'],
  PA: ['panama', 'panameno', 'panamena', 'panamenos', 'panamenas'],
  CR: ['costa rica', 'costarricense', 'costarricenses', 'tico', 'tica'],
  VE: ['venezuela', 'venezolano', 'venezolana', 'venezolanos', 'venezolanas'],
};

// Palabras que no dicen qué producto: se ignoran al buscar.
const VACIAS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'a', 'al', 'y', 'o', 'para', 'por', 'con', 'que', 'un', 'una',
  'exportar', 'exporta', 'exportan', 'exportacion', 'exportaciones', 'exportadores', 'exportador', 'importar',
  'importadores', 'importador', 'compradores', 'comprador', 'proveedores', 'proveedor', 'quien', 'quienes',
  'eeuu', 'ee', 'uu', 'usa', 'estados', 'unidos', 'us', 'datos', 'aduana', 'aduanas', 'comercio', 'exterior',
  'productos', 'producto', 'mas', 'top', 'principales',
]);

/** Separa la consulta en países nombrados y palabras de producto. */
export function leerConsulta(consulta: string): { paises: string[]; palabras: string[] } {
  let resto = ` ${normalizar(consulta)} `;
  const paises: string[] = [];
  for (const [iso, nombres] of Object.entries(NOMBRES)) {
    for (const n of nombres) {
      if (resto.includes(` ${n} `)) {
        if (!paises.includes(iso)) paises.push(iso);
        resto = resto.split(` ${n} `).join(' ');
      }
    }
  }
  const palabras = resto.split(' ').filter((w) => w.length > 1 && !VACIAS.has(w));
  return { paises, palabras };
}

/** "cafes" encuentra "café"; "camaron" encuentra "camarones"; "banano" encuentra "bananas". */
function raiz(palabra: string): string {
  if (/^\d+$/.test(palabra)) return palabra;
  if (palabra.length <= 4) return palabra;
  return palabra.replace(/(es|s)$/, '').slice(0, Math.max(4, palabra.length - 2));
}

function coincide(texto: string, palabras: string[]): number {
  // "Bombones sin cacao" no es cacao.
  const limpio = texto.replace(/\bsin \w+/g, ' ');
  return palabras.reduce((n, w) => n + (new RegExp(`\\b${raiz(w)}`).test(limpio) ? 1 : 0), 0);
}

export interface Hallazgo {
  pais: DatosPais;
  partida: Partida;
}

/** Las partidas que tienen que ver con lo que se busca, las de más valor primero. */
export function buscarPartidas(palabras: string[], paises: DatosPais[]): Hallazgo[] {
  const codigo = palabras.find((w) => /^\d{4,10}$/.test(w));
  const resto = palabras.filter((w) => !/^\d+$/.test(w));
  const hallazgos: Array<Hallazgo & { puntos: number }> = [];
  for (const pais of paises) {
    for (const partida of pais.partidas) {
      if (codigo && !partida[0].startsWith(codigo)) continue;
      // Lo que dice la línea pesa el doble que el nombre de la partida: "aguacate" es la línea de
      // aguacates, no las piñas que comparten la partida 08.04.
      const puntos = resto.length ? 2 * coincide(` ${normalizar(partida[1])} `, resto) + coincide(` ${normalizar(partida[4] ?? '')} `, resto) : 1;
      if (puntos > 0) hallazgos.push({ pais, partida, puntos });
    }
  }
  const mejor = Math.max(0, ...hallazgos.map((h) => h.puntos));
  return hallazgos
    .filter((h) => h.puntos === mejor)
    .sort((a, b) => b.partida[2] - a.partida[2])
    .map(({ pais, partida }) => ({ pais, partida }));
}

// ---- Cómo se escribe cada número para el cliente ----

/** US$ 2.218 M · US$ 15.516 M · US$ 840 mil */
export function usd(valor: number): string {
  const fmt = (n: number, dec = 0) => n.toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  if (valor >= 1e6) return `US$ ${fmt(valor / 1e6, valor >= 1e8 ? 0 : 1)} M`;
  if (valor >= 1e3) return `US$ ${fmt(valor / 1e3)} mil`;
  return `US$ ${fmt(valor)}`;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function periodo(p: DatosPais): string {
  const mes = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;
  return `${mes(p.desde)} – ${mes(p.hasta)}`;
}

const envios = (n: number) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'envío' : 'envíos'}`;

/** "0901.11.90.00" */
export function codigoLegible(c: string): string {
  return [c.slice(0, 4), c.slice(4, 6), c.slice(6, 8), c.slice(8)].filter(Boolean).join('.');
}

/** Nombres de empresa de la aduana ("C I ENERGIA SOLAR S A E S") a algo legible. */
export function nombreEmpresa(n: string): string {
  const siglas = /^(S\.?A\.?S?|SAS|SA|S|A|C|I|CA|LLC|INC|CO|LTD|LTDA|SRL|SAC|SAA|SPA|CORP|DE|RL|CV|E|P|U|EP|DCL|ARS|EQR|YPF|PMI|SE|USA|II|III)\.?$/i;
  return n
    .replace(/\s+-\s+\d+$/, '')
    .split(/\s+/)
    .map((w, i) => {
      if (siglas.test(w) && !(i === 0 && w.length > 3)) {
        const bajo = w.toLowerCase();
        return ['de', 'del', 'y'].includes(bajo) && i > 0 ? bajo : w.toUpperCase();
      }
      if (/^[A-Z0-9&.'-]+$/.test(w) && w.length > 1) return w[0] + w.slice(1).toLowerCase();
      return w;
    })
    .join(' ');
}

// ---- La respuesta ----

const fila = (label: string, value: string): ResearchRow => ({ label, value });
const resumen = (label: string, value: string): ResearchRow => ({ label, value, tipo: 'resumen' });

function respuestaPais(p: DatosPais): ResearchResult {
  const valor = p.metrica === 'CIF' ? 'valor CIF' : 'valor FOB';
  const rows: ResearchRow[] = [
    resumen('Exportó a EE. UU.', usd(p.totalFob)),
    resumen('Envíos', p.declaraciones.toLocaleString('es-CO')),
    resumen('Período', periodo(p)),
  ];
  for (const [c, d, v, n] of p.partidas.slice(0, 6)) rows.push(fila(d, `Producto · ${usd(v)} · ${envios(n)} · HS ${codigoLegible(c)}`));
  for (const [n, v, k] of p.exportadores.slice(0, 6)) rows.push(fila(nombreEmpresa(n), `Exportador en ${p.pais} · ${usd(v)} · ${envios(k)}`));
  for (const [n, v, k] of p.compradores.slice(0, 5)) rows.push(fila(nombreEmpresa(n), `Comprador en EE. UU. · ${usd(v)} · ${envios(k)}`));
  const avisos = [
    p.sinCompradores ? `La aduana de ${p.pais} no publica quién compra en EE. UU.` : null,
    p.compradoresSinIdentificarPct && p.compradoresSinIdentificarPct >= 20
      ? `En el ${Math.round(p.compradoresSinIdentificarPct)}% del valor el comprador no está identificado.`
      : null,
    p.nota ?? null,
  ].filter(Boolean);
  return {
    summary: `Lo que ${p.pais} exportó a EE. UU. (${periodo(p)}, ${valor}): sus productos principales, quién exporta y quién compra.${avisos.length ? ` ${avisos.join(' ')}` : ''}`,
    rows,
    total: p.partidas.length,
  };
}

/**
 * Busca en las exportaciones guardadas. "café colombia" → las líneas de
 * café que Colombia vende a EE. UU.; "colombia" → el resumen del país con
 * sus exportadores y compradores; "camarón" → quién lo exporta, país por
 * país. Sin coincidencias, lo dice.
 */
export function buscarComercio(consulta: string, pais?: string): ResearchResult {
  const todos = cargarComercio() ?? [];
  const { paises: nombrados, palabras } = leerConsulta(consulta);
  const filtro = new Set(nombrados);
  const iso = (pais || '').toUpperCase();
  if (!filtro.size && iso && iso !== 'US' && todos.some((p) => p.iso === iso)) filtro.add(iso);
  const enJuego = filtro.size ? todos.filter((p) => filtro.has(p.iso)) : todos;
  const cubiertos = todos.map((p) => p.pais).sort((a, b) => a.localeCompare(b, 'es'));

  if (!enJuego.length) {
    return { summary: `Por ahora hay datos de exportaciones a EE. UU. desde ${cubiertos.join(', ')}.`, rows: [] };
  }
  // Sólo el país: su resumen.
  if (!palabras.length && enJuego.length === 1) return respuestaPais(enJuego[0]);
  if (!palabras.length) {
    return {
      summary: 'Escribe un producto ("café", "camarón", "flores") o un país ("Colombia", "Perú") para ver qué se exporta a EE. UU. y quién lo exporta.',
      rows: [],
    };
  }

  const hallazgos = buscarPartidas(palabras, enJuego);
  if (!hallazgos.length) {
    const donde = filtro.size ? `en las exportaciones de ${enJuego.map((p) => p.pais).join(' y ')}` : 'entre los productos que más exportan a EE. UU. los países que cubrimos';
    return {
      summary: `"${consulta}" no aparece ${donde}. Prueba con el nombre genérico del producto ("café", "flores", "camarón", "aguacate") o con el código HS.`,
      rows: [],
    };
  }

  // Lo que suma cada país en ese producto.
  const porPais = new Map<string, { pais: DatosPais; valor: number; envios: number }>();
  for (const { pais: p, partida } of hallazgos) {
    const acc = porPais.get(p.iso) ?? { pais: p, valor: 0, envios: 0 };
    acc.valor += partida[2];
    acc.envios += partida[3];
    porPais.set(p.iso, acc);
  }
  const ranking = Array.from(porPais.values()).sort((a, b) => b.valor - a.valor);
  const total = ranking.reduce((s, r) => s + r.valor, 0);

  const rows: ResearchRow[] = [];
  if (ranking.length > 1) {
    rows.push(resumen('Exportado a EE. UU.', usd(total)));
    rows.push(resumen('Países', String(ranking.length)));
    rows.push(resumen('Lidera', ranking[0].pais.pais));
  } else {
    const p = ranking[0].pais;
    rows.push(resumen(`${p.pais} → EE. UU.`, usd(total)));
    rows.push(resumen('Envíos', ranking[0].envios.toLocaleString('es-CO')));
    rows.push(resumen('Período', periodo(p)));
  }
  for (const { pais: p, partida } of hallazgos.slice(0, 8)) {
    const [c, d, v, n] = partida;
    const pct = p.totalFob ? (v / p.totalFob) * 100 : 0;
    const parte = pct >= 0.1 ? ` · ${pct.toLocaleString('es-CO', { maximumFractionDigits: 1 })}% del país` : '';
    rows.push(fila(d, `${p.pais} · ${usd(v)} · ${envios(n)} · HS ${codigoLegible(c)}${parte}`));
  }

  // Quién exporta: en un solo país, sus exportadores y compradores principales.
  if (ranking.length === 1) {
    const p = ranking[0].pais;
    for (const [n, v, k] of p.exportadores.slice(0, 5)) rows.push(fila(nombreEmpresa(n), `Exportador en ${p.pais} (todos sus productos) · ${usd(v)} · ${envios(k)}`));
    for (const [n, v, k] of p.compradores.slice(0, 4)) rows.push(fila(nombreEmpresa(n), `Comprador en EE. UU. (todos los productos de ${p.pais}) · ${usd(v)} · ${envios(k)}`));
  }

  const paisesTxt = ranking.map((r) => r.pais.pais);
  const producto = palabras.join(' ');
  const summary =
    ranking.length > 1
      ? `"${producto}" se exporta a EE. UU. desde ${paisesTxt.slice(0, -1).join(', ')} y ${paisesTxt[paisesTxt.length - 1]}: ${usd(total)} en los últimos 12 meses con datos. Agrega el país ("${producto} ${paisesTxt[0]}") para ver quién exporta y quién compra.`
      : `Lo que ${paisesTxt[0]} exportó a EE. UU. en "${producto}" (${periodo(ranking[0].pais)}).${ranking[0].pais.sinCompradores ? ` La aduana de ${paisesTxt[0]} no publica quién compra en EE. UU.` : ''}${ranking[0].pais.nota ? ` ${ranking[0].pais.nota}` : ''}`;
  return { summary, rows, total: hallazgos.length };
}
