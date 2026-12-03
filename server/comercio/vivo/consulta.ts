import Anthropic from '@anthropic-ai/sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { normalizar } from '../../hts/glosario';
import type { ResearchResult, ResearchRow } from '../../connectors';
import { estaConectada, type Entorno } from './conexion';
import { llamar } from './mcp';
import { interpretarSinIA } from './sinIA';

// Búsqueda en vivo en las aduanas: para lo que no está en la base guardada
// (otro país, otro producto, una empresa puntual).
//
// 1. Claude lee la pregunta tal como la escribió el cliente y la vuelve un
//    plan: de qué aduana (país y si es importación o exportación), qué
//    partidas, qué se quiere ver (empresas del país, sus contrapartes
//    extranjeras, países o productos) y si nombra un país socio o una empresa.
// 2. El plan se ejecuta contra la fuente: catálogo del país → filtros del
//    esquema (por su rol: tariff, company, partner…) → valores de los
//    filtros nombrados → ranking de 12 meses.
// 3. La respuesta se guarda 30 días (memoria + Supabase) para no repetir
//    la consulta.

export interface Plan {
  entendida: boolean;
  pais: string;
  flujo: 'IMPO' | 'EXPO';
  hs: string[];
  producto: string;
  ver: 'empresas' | 'extranjeras' | 'paises' | 'partidas';
  pais_socio: string | null;
  pais_socio_en: string | null;
  empresa: string | null;
  empresa_es: 'local' | 'extranjera' | null;
}

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['entendida', 'pais', 'flujo', 'hs', 'producto', 'ver', 'pais_socio', 'pais_socio_en', 'empresa', 'empresa_es'],
  properties: {
    entendida: { type: 'boolean', description: 'false si la pregunta no es sobre importaciones/exportaciones de un país' },
    pais: { type: 'string', description: 'ISO-3166 alfa-2 del país cuya aduana tiene el dato (el que importa o el que exporta)' },
    flujo: { type: 'string', enum: ['IMPO', 'EXPO'] },
    hs: { type: 'array', items: { type: 'string' }, description: 'Prefijos del Sistema Armonizado (2 a 6 dígitos, sin puntos). Vacío si no hay producto.' },
    producto: { type: 'string', description: 'Nombre corto del producto en español, en minúscula; vacío si no hay' },
    ver: { type: 'string', enum: ['empresas', 'extranjeras', 'paises', 'partidas'] },
    pais_socio: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'País de origen (IMPO) o destino (EXPO) nombrado, en español' },
    pais_socio_en: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'El mismo país socio en inglés, en mayúsculas' },
    empresa: { anyOf: [{ type: 'string' }, { type: 'null' }], description: 'Empresa nombrada para filtrar, como la escribió el cliente (corrigiendo la ortografía si es una marca conocida)' },
    empresa_es: { anyOf: [{ type: 'string', enum: ['local', 'extranjera'] }, { type: 'null' }] },
  },
} as const;

const INSTRUCCIONES = `Conviertes preguntas de comercio exterior (escritas por clientes latinoamericanos, a veces con errores de ortografía) en un plan de consulta a las bases de aduanas. Cada país tiene su aduana: sus importaciones (IMPO) y sus exportaciones (EXPO).

Reglas:
- "pais" es el país cuya aduana registra la operación: quien importa en IMPO, quien exporta en EXPO. "Quién importa café en Chile" → CL IMPO. "Quién exporta aguacate de Perú" → PE EXPO. "Quién le compra flores a Colombia en Japón" → CO EXPO con pais_socio Japón (o JP IMPO; prefiere la aduana del país latinoamericano).
- Si no se nombra ningún país, usa el país del cliente si viene indicado; si tampoco, CO.
- "ver": "empresas" = las empresas del propio país (importadores en IMPO, exportadores en EXPO). "extranjeras" = sus contrapartes del exterior (proveedores en IMPO, compradores en EXPO): "a quién le compra", "proveedores de", "quién le vende a". "paises" = de dónde viene / a dónde va. "partidas" = qué productos (cuando se pregunta qué importa/exporta una empresa o un país).
- "hs": los prefijos más precisos que cubran el producto (café → 0901; aguacate → 080440; camarón → 0306; calzado → 64; vino → 2204). Varios si el producto abarca varias partidas. Vacío si la pregunta no nombra producto.
- "empresa": sólo si la pregunta nombra una empresa concreta. "empresa_es" = local si es del país de la aduana, extranjera si es la contraparte.
- No inventes datos: sólo describes la consulta.`;

let cliente: Anthropic | null = null;
const anthropic = () => (cliente ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY }));
export const MODELO = () => process.env.ADUANAS_MODELO?.trim() || 'claude-opus-5-5';

async function pedirPlan(modelo: string, conEsfuerzo: boolean, contenido: string): Promise<Anthropic.Message> {
  return anthropic().messages.create({
    model: modelo,
    max_tokens: 4000,
    output_config: {
      ...(conEsfuerzo ? { effort: 'low' as const } : {}),
      format: { type: 'json_schema', schema: ESQUEMA as unknown as Record<string, unknown> },
    },
    system: INSTRUCCIONES,
    messages: [{ role: 'user', content: contenido }],
  });
}

export async function interpretar(consulta: string, paisCliente?: string): Promise<Plan> {
  const contenido = paisCliente ? `País del cliente: ${paisCliente}\nPregunta: ${consulta}` : `Pregunta: ${consulta}`;
  let r: Anthropic.Message;
  try {
    r = await pedirPlan(MODELO(), true, contenido);
    if (r.stop_reason === 'refusal') throw new Error('refusal');
  } catch (err) {
    // Si la cuenta no tiene ese modelo (o lo rechazó), se usa el del chat de la app.
    const otro = process.env.ANTHROPIC_MODEL?.trim();
    const reintentable = err instanceof Anthropic.NotFoundError || err instanceof Anthropic.BadRequestError || (err as Error).message === 'refusal';
    if (!otro || otro === MODELO() || !reintentable) throw err;
    r = await pedirPlan(otro, false, contenido);
  }
  if (r.stop_reason === 'refusal') throw new Error('No se pudo interpretar la consulta');
  const texto = r.content.find((b): b is Anthropic.TextBlock => b.type === 'text')?.text ?? '';
  const plan = JSON.parse(texto) as Plan;
  plan.pais = String(plan.pais ?? '').toUpperCase();
  plan.hs = (plan.hs ?? []).map((h) => h.replace(/\D/g, '')).filter((h) => h.length >= 2).slice(0, 12);
  return plan;
}

// ---------------------------------------------------------------------------
// El esquema de cada aduana (24 h en memoria).
// ---------------------------------------------------------------------------

interface Filtro {
  id: string;
  label: string;
  role: string;
  groupable?: boolean;
}

interface Aduana {
  dataSourceId: string;
  pais: string;
  desde: string;
  hasta: string;
  filtros: Filtro[];
  metrica: string | null;
  unidad: string | null;
}

const esquemas = new Map<string, { a: Aduana | null; hasta: number }>();

async function aduana(e: Entorno, iso: string, flujo: 'IMPO' | 'EXPO'): Promise<Aduana | null> {
  const clave = `${iso}-${flujo}`;
  const c = esquemas.get(clave);
  if (c && c.hasta > Date.now()) return c.a;
  type Meta = { data?: { agentMetadata?: { availableDataSources?: Array<{ dataSourceId: string; countryName: string; productId: string; availableTo: string }> } } };
  const meta = await llamar<Meta>(e, 'AgentMetadata', { compact: true, countryIsoCode: iso, exchange: flujo });
  const filas = meta.data?.agentMetadata?.availableDataSources ?? [];
  const ds = filas.find((f) => f.productId === '2') ?? filas[0];
  let a: Aduana | null = null;
  if (ds) {
    type Ctx = { data?: { dataSource?: { country?: { id?: number | string } } } };
    const ctx = await llamar<Ctx>(e, 'ResolveDataSourceContext', { dataSourceId: ds.dataSourceId });
    const countryId = ctx.data?.dataSource?.country?.id;
    type Ssr = {
      data?: {
        ssrQueryCompact?: {
          success?: boolean;
          error?: string | null;
          dataSourceId?: string;
          coverage?: { from: string; to: string };
          metrics?: Array<{ id: string; unit: string | null; isDefault: boolean }>;
          filters?: Filtro[];
          groupBy?: Array<{ id: string }>;
        };
      };
    };
    const ssr = await llamar<Ssr>(e, flujo === 'IMPO' ? 'SsrQueryImports' : 'SsrQueryExports', { countryId: String(countryId) });
    const q = ssr.data?.ssrQueryCompact;
    if (q?.success && q.coverage) {
      const agrupables = new Set((q.groupBy ?? []).map((g) => g.id));
      const metrica = q.metrics?.find((m) => m.isDefault) ?? q.metrics?.[0];
      a = {
        dataSourceId: q.dataSourceId ?? ds.dataSourceId,
        pais: ds.countryName,
        desde: q.coverage.from,
        hasta: q.coverage.to,
        filtros: (q.filters ?? []).map((f) => ({ ...f, groupable: agrupables.has(f.id) })),
        metrica: metrica?.id ?? null,
        unidad: metrica?.unit ?? null,
      };
    }
  }
  esquemas.set(clave, { a, hasta: Date.now() + 86_400_000 });
  return a;
}

async function valores(e: Entorno, filtro: Filtro, textos: Array<string | null | undefined>): Promise<Array<{ id: string; description: string }>> {
  for (const t of textos) {
    if (!t?.trim()) continue;
    type Fv = { data?: { filterSuggestions?: { nodes?: Array<{ id: string; description: string }> } } } & Record<string, unknown>;
    const r = await llamar<Fv>(e, 'FilterValues', { filter: { id: { eq: filtro.id }, queryString: { like: t.trim() } } });
    const nodos = buscarNodos(r);
    if (nodos.length) return nodos;
  }
  return [];
}

/** Los nodos de FilterValues, estén donde estén en la respuesta. */
function buscarNodos(r: unknown): Array<{ id: string; description: string }> {
  if (!r || typeof r !== 'object') return [];
  const o = r as Record<string, unknown>;
  if (Array.isArray(o.nodes)) return (o.nodes as Array<{ id: unknown; description: unknown }>).map((n) => ({ id: String(n.id), description: String(n.description ?? '') }));
  for (const v of Object.values(o)) {
    const n = buscarNodos(v);
    if (n.length) return n;
  }
  return [];
}

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const mes = (iso: string) => `${MESES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

export function monto(v: number, unidad: string | null): string {
  const pre = unidad === 'USD' || unidad === null ? 'US$ ' : '';
  const suf = unidad && unidad !== 'USD' ? ` ${unidad}` : '';
  const f = (n: number, d: number) => n.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d });
  if (v >= 1e9) return `${pre}${f(v / 1e9, 1)} mil M${suf}`;
  if (v >= 1e6) return `${pre}${f(v / 1e6, 1)} M${suf}`;
  if (v >= 1e3) return `${pre}${f(v / 1e3, 0)} mil${suf}`;
  return `${pre}${f(v, 0)}${suf}`;
}

const SIGLAS = /^(S\.?A\.?S?|SAS|SA|S\.?A\.?C|SAC|LTDA|LTD|LLC|INC|CORP|CO|CV|DE|RL|SRL|SPA|GMBH|AG|BV|NV|PLC|EIRL|CIA|S\.?R\.?L|[A-Z]{1,3}\.?)$/;
/** "NESTLE CHILE S A" → "Nestle Chile S A". */
export function nombrePropio(n: string): string {
  return n
    .trim()
    .split(/\s+/)
    .map((w) => (SIGLAS.test(w) && w.length <= 4 ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');
}

const SIN_NOMBRE = /^(DESCONOCID|SIN (NOMBRE|INFORMACI|DATO|IDENTIFICA)|NO (DISPONIBLE|DETERMINAD|IDENTIFICAD|APLICA)|UNKNOWN|N\/?A$|OTROS?$|-+$|0+$)/i;

const ROL: Record<Plan['ver'], string> = { empresas: 'company', extranjeras: 'foreign_company', paises: 'partner', partidas: 'tariff' };

function tipoDe(ver: Plan['ver'], flujo: Plan['flujo']): ResearchRow['tipo'] {
  if (ver === 'empresas') return flujo === 'IMPO' ? 'importador' : 'exportador';
  if (ver === 'extranjeras') return flujo === 'IMPO' ? 'proveedor' : 'comprador';
  return undefined;
}

function unAnoAntes(hasta: string): string {
  const d = new Date(`${hasta}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Ejecutar
// ---------------------------------------------------------------------------

export async function ejecutar(e: Entorno, plan: Plan): Promise<ResearchResult> {
  const a = await aduana(e, plan.pais, plan.flujo);
  const accion = plan.flujo === 'IMPO' ? 'importaciones' : 'exportaciones';
  if (!a) return { summary: `No tenemos acceso a las ${accion} de ese país (${plan.pais}) en la fuente de aduanas.`, rows: [] };

  const porRol = (rol: string) => a.filtros.find((f) => f.role === rol);
  let ver = plan.ver;
  if (!porRol(ROL[ver])?.groupable) ver = porRol('company')?.groupable ? 'empresas' : 'partidas';
  const dimension = porRol(ROL[ver]);
  if (!dimension) return { summary: `La aduana de ${a.pais} no permite ese desglose.`, rows: [] };

  const filtros: Array<{ filterId: string; comparison: { in: string[] } }> = [];
  const notas: string[] = [];
  const tarifa = porRol('tariff');
  if (plan.hs.length && tarifa) filtros.push({ filterId: tarifa.id, comparison: { in: plan.hs } });

  const socio = porRol('partner');
  if ((plan.pais_socio || plan.pais_socio_en) && socio) {
    const n = await valores(e, socio, [plan.pais_socio_en, plan.pais_socio]);
    if (n.length) filtros.push({ filterId: socio.id, comparison: { in: [n[0].id] } });
    else notas.push(`no encontramos ${plan.pais_socio ?? plan.pais_socio_en} entre los países de esa aduana`);
  }
  let empresaNombre: string | null = null;
  if (plan.empresa) {
    const preferido = plan.empresa_es === 'extranjera' ? 'foreign_company' : 'company';
    const otro = preferido === 'company' ? 'foreign_company' : 'company';
    for (const rol of [preferido, otro]) {
      const f = porRol(rol);
      if (!f || f.id === dimension.id) continue;
      const n = await valores(e, f, [plan.empresa]);
      if (n.length) {
        filtros.push({ filterId: f.id, comparison: { in: n.slice(0, 5).map((x) => x.id) } });
        empresaNombre = nombrePropio(n[0].description || plan.empresa);
        break;
      }
    }
    if (!empresaNombre) notas.push(`no encontramos la empresa "${plan.empresa}" en esa aduana`);
  }

  const desde = unAnoAntes(a.hasta) < a.desde ? a.desde : unAnoAntes(a.hasta);
  type Ov = { data?: { overviewData?: { success?: boolean; error?: string | null; groupResults?: Array<{ aggregationId: string; key: string; description: string; totalValue: number; participation: number }> } } };
  const ov = await llamar<Ov>(e, 'OverviewData', {
    dataSourceId: a.dataSourceId,
    aggregationFields: [dimension.id],
    filters: filtros,
    dateFrom: desde,
    dateTo: a.hasta,
    size: 15,
    language: 'ES',
    ...(a.metrica ? { metricDataFieldId: a.metrica } : {}),
  });
  const o = ov.data?.overviewData;
  if (!o?.success) throw new Error(`La consulta en vivo falló: ${o?.error ?? 'sin detalle'}`);
  const grupos = o.groupResults ?? [];
  const total = grupos.find((g) => g.aggregationId === 'total_metric')?.totalValue ?? 0;

  const rows: ResearchRow[] = grupos
    .filter((g) => g.aggregationId === dimension.id && g.description !== 'others' && g.description && !SIN_NOMBRE.test(g.description.trim()))
    .sort((x, y) => y.totalValue - x.totalValue)
    .slice(0, 10)
    .map((g) => ({
      label: ver === 'partidas' ? `${g.key} · ${g.description.charAt(0)}${g.description.slice(1).toLowerCase()}` : ver === 'paises' ? nombrePropio(g.description) : nombrePropio(g.description),
      value: `${monto(g.totalValue, a.unidad)} · ${g.participation.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`,
      tipo: tipoDe(ver, plan.flujo),
    }));

  const que = plan.producto ? ` de ${plan.producto}` : '';
  const conEmpresa = empresaNombre ? (ver === 'partidas' ? ` de ${empresaNombre}` : ` con ${empresaNombre}`) : '';
  const socioTxt = filtros.some((f) => f.filterId === socio?.id) && plan.pais_socio ? (plan.flujo === 'IMPO' ? ` desde ${plan.pais_socio}` : ` a ${plan.pais_socio}`) : '';
  const lista =
    ver === 'empresas' ? (plan.flujo === 'IMPO' ? 'Principales importadores' : 'Principales exportadores')
    : ver === 'extranjeras' ? (plan.flujo === 'IMPO' ? 'Principales proveedores del exterior' : 'Principales compradores en el exterior')
    : ver === 'paises' ? (plan.flujo === 'IMPO' ? 'Países de origen' : 'Países de destino')
    : 'Productos';
  const titulo = `${accion.charAt(0).toUpperCase()}${accion.slice(1)}${que} ${plan.flujo === 'IMPO' ? 'de' : 'desde'} ${a.pais}${socioTxt}${conEmpresa}`;
  if (!rows.length) {
    return { summary: `${titulo} (${mes(desde)} – ${mes(a.hasta)}): no hay registros${notas.length ? `; ${notas.join('; ')}` : ''}.`, rows: [] };
  }
  return {
    summary: `${titulo}, ${mes(desde)} – ${mes(a.hasta)}: ${monto(total, a.unidad)} en total. ${lista}, consultado en vivo en la aduana${notas.length ? ` (${notas.join('; ')})` : ''}.`,
    rows,
    total: rows.length,
  };
}

// ---------------------------------------------------------------------------
// Guardado de respuestas (30 días)
// ---------------------------------------------------------------------------

const VIGENCIA_MS = 30 * 86_400_000;
const memoria = new Map<string, { r: ResearchResult; hasta: number }>();
const planes = new Map<string, Plan>();

/** Sólo para las pruebas. */
export function olvidarVivo(): void {
  memoria.clear();
  planes.clear();
  esquemas.clear();
}

const clavePlan = (p: Plan) =>
  JSON.stringify([p.pais, p.flujo, [...p.hs].sort(), p.ver, p.pais_socio_en ?? p.pais_socio ?? '', normalizar(p.empresa ?? ''), p.empresa_es]);

async function leer(db: SupabaseClient | null, clave: string): Promise<ResearchResult | null> {
  const m = memoria.get(clave);
  if (m && m.hasta > Date.now()) return m.r;
  if (!db) return null;
  try {
    const { data } = await db.from('comercio_busquedas').select('resultado, creado').eq('clave', clave).maybeSingle();
    if (!data || new Date(data.creado as string).getTime() < Date.now() - VIGENCIA_MS) return null;
    const r = data.resultado as ResearchResult;
    memoria.set(clave, { r, hasta: new Date(data.creado as string).getTime() + VIGENCIA_MS });
    return r;
  } catch {
    return null;
  }
}

async function guardar(db: SupabaseClient | null, clave: string, r: ResearchResult): Promise<void> {
  if (memoria.size > 500) memoria.delete(memoria.keys().next().value as string);
  memoria.set(clave, { r, hasta: Date.now() + VIGENCIA_MS });
  if (!db) return;
  try {
    await db.from('comercio_busquedas').upsert({ clave, resultado: r, creado: new Date().toISOString() });
  } catch (err) {
    console.error('[aduanas en vivo] no se pudo guardar:', (err as Error).message);
  }
}

/** ¿Se puede consultar en vivo? (conexión hecha y Claude configurado) */
export async function hayVivo(e: Entorno): Promise<boolean> {
  return estaConectada(e);
}

let iaApagadaHasta = 0;

/** El plan de una consulta (la lectura de Claude, o la de reglas si Claude no está), guardado en memoria. */
export async function planDe(consulta: string, paisCliente?: string): Promise<Plan> {
  const k = `${normalizar(consulta)}|${paisCliente ?? ''}`;
  let plan = planes.get(k);
  if (!plan) {
    // Con Claude si se puede; si no (sin llave, llave inválida, caído), con reglas.
    plan = null as unknown as Plan;
    if (process.env.ANTHROPIC_API_KEY && Date.now() > iaApagadaHasta) {
      try {
        plan = await interpretar(consulta, paisCliente);
      } catch (err) {
        // Con la llave rechazada no tiene caso reintentar en cada consulta: una hora sin Claude.
        if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) iaApagadaHasta = Date.now() + 3_600_000;
        console.error('[aduanas en vivo] Claude no pudo leer la consulta; se usa el lector sin IA:', (err as Error).message.slice(0, 160));
      }
    }
    plan ??= interpretarSinIA(consulta, paisCliente);
    if (planes.size > 1000) planes.delete(planes.keys().next().value as string);
    planes.set(k, plan);
  }
  return plan;
}

/** ¿La base guardada tiene ese país para esa clase de pregunta? */
export function cubreLaBase(plan: Plan, c: { expo: Set<string>; impo: Set<string>; pares: Set<string> }): boolean {
  if (plan.ver === 'extranjeras' || plan.empresa) return c.pares.has(plan.pais);
  return (plan.flujo === 'IMPO' ? c.impo : c.expo).has(plan.pais);
}

export async function buscarEnVivo(e: Entorno, consulta: string, paisCliente?: string, planHecho?: Plan): Promise<ResearchResult | null> {
  const plan = planHecho ?? (await planDe(consulta, paisCliente));
  if (!plan.entendida || !/^[A-Z]{2}$/.test(plan.pais)) return null;
  const db = e.db();
  const clave = clavePlan(plan);
  const guardada = await leer(db, clave);
  if (guardada) return guardada;
  const r = await ejecutar(e, plan);
  if (r.rows.length) await guardar(db, clave, r);
  return r;
}
