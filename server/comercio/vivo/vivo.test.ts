import { randomBytes } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { claveConexion, completarConexion, estaConectada, leerState, olvidarConexion, tokenVigente, urlParaConectar, type Entorno } from './conexion';
import { olvidarSesion } from './mcp';
import { cubreLaBase, ejecutar, monto, nombrePropio, olvidarVivo, type Plan } from './consulta';

process.env.INTEGRATIONS_ENC_KEY = randomBytes(32).toString('base64');

// Una tabla de Supabase en memoria: lo justo que usan conexion.ts y consulta.ts.
function dbFalsa() {
  const tablas = new Map<string, Map<string, Record<string, unknown>>>();
  const tabla = (n: string) => tablas.get(n) ?? (tablas.set(n, new Map()), tablas.get(n)!);
  const pk = (n: string) => (n === 'comercio_conexion' ? 'servicio' : 'clave');
  const db = {
    from(n: string) {
      return {
        select: () => ({ eq: (_c: string, v: string) => ({ maybeSingle: async () => ({ data: tabla(n).get(v) ?? null, error: null }) }) }),
        upsert: async (fila: Record<string, unknown>) => {
          tabla(n).set(String(fila[pk(n)]), fila);
          return { error: null };
        },
        delete: () => ({ eq: async (_c: string, v: string) => (tabla(n).delete(v), { error: null }) }),
      };
    },
  };
  return { db: db as unknown as SupabaseClient, tablas };
}

const AS = 'https://auth.ejemplo.test/auth/v1';
const MCP = 'https://api.ejemplo.test/mcp';
process.env.ADUANAS_MCP_URL = MCP;

interface Fuente {
  llamadas: Array<{ url: string; body: string; headers: Record<string, string> }>;
  herramientas: Record<string, (args: Record<string, unknown>) => unknown>;
  refrescos: number;
  accessVigente: string;
}

function fuenteFalsa(): { fetchFn: typeof fetch; f: Fuente } {
  const f: Fuente = { llamadas: [], herramientas: {}, refrescos: 0, accessVigente: 'acc-1' };
  const json = (o: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' }, ...init });
  const fetchFn = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const body = typeof init?.body === 'string' ? init.body : '';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    f.llamadas.push({ url, body, headers });
    if (url === 'https://api.ejemplo.test/.well-known/oauth-protected-resource/mcp') return json({ resource: MCP, authorization_servers: [AS] });
    if (url === 'https://auth.ejemplo.test/.well-known/oauth-authorization-server/auth/v1')
      return json({ authorization_endpoint: `${AS}/oauth/authorize`, token_endpoint: `${AS}/oauth/token`, registration_endpoint: `${AS}/oauth/clients/register` });
    if (url === `${AS}/oauth/clients/register`) return json({ client_id: 'cliente-123' });
    if (url === `${AS}/oauth/token`) {
      const p = new URLSearchParams(body);
      if (p.get('grant_type') === 'authorization_code') return json({ access_token: 'acc-1', refresh_token: 'ref-1', expires_in: 3600 });
      f.refrescos++;
      f.accessVigente = `acc-${f.refrescos + 1}`;
      return json({ access_token: f.accessVigente, refresh_token: `ref-${f.refrescos + 1}`, expires_in: 3600 });
    }
    if (url === MCP) {
      if (headers.Authorization !== `Bearer ${f.accessVigente}`) return new Response('', { status: 401 });
      const m = JSON.parse(body) as { id?: number; method: string; params?: { name: string; arguments: Record<string, unknown> } };
      if (m.method === 'initialize') return json({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18' } }, { headers: { 'content-type': 'application/json', 'mcp-session-id': 'ses-1' } });
      if (m.method === 'notifications/initialized') return new Response('', { status: 202 });
      const h = f.herramientas[m.params!.name];
      const datos = h ? h(m.params!.arguments) : {};
      // Como SSE, igual que el servidor real cuando responde en streaming.
      const sse = `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(datos) }] } })}\n\n`;
      return new Response(sse, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }
    return new Response('no', { status: 404 });
  }) as typeof fetch;
  return { fetchFn, f };
}

let entorno: Entorno;
let fuente: Fuente;
let tablas: Map<string, Map<string, Record<string, unknown>>>;

async function conectar() {
  const url = new URL(await urlParaConectar(entorno, 'https://app.test/api/comercio/vivo/vuelta', 'user-1'));
  const s = leerState(url.searchParams.get('state')!);
  await completarConexion(entorno, 'codigo', s!.verificador);
  return url;
}

beforeEach(() => {
  olvidarConexion();
  olvidarSesion();
  olvidarVivo();
  const { fetchFn, f } = fuenteFalsa();
  const d = dbFalsa();
  fuente = f;
  tablas = d.tablas;
  entorno = { fetchFn, db: () => d.db };
});

describe('conexión OAuth', () => {
  it('registra la app, pide PKCE S256 y guarda los tokens cifrados', async () => {
    expect(await estaConectada(entorno)).toBe(false);
    const url = await conectar();
    expect(url.origin + url.pathname).toBe(`${AS}/oauth/authorize`);
    expect(url.searchParams.get('client_id')).toBe('cliente-123');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('resource')).toBe(MCP);
    expect(url.searchParams.get('scope')).toContain('offline_access');
    // El verificador no viaja en claro.
    const s = leerState(url.searchParams.get('state')!);
    expect(url.toString()).not.toContain(s!.verificador);
    const canje = new URLSearchParams(fuente.llamadas.find((l) => l.body.startsWith('grant_type=authorization_code'))!.body);
    expect(canje.get('code_verifier')).toBe(s!.verificador);
    expect(await estaConectada(entorno)).toBe(true);
    const guardado = String(tablas.get('comercio_conexion')!.get('aduanas')!.datos_cifrados);
    expect(guardado).not.toContain('ref-1');
    expect(guardado).not.toContain('acc-1');
  });

  it('rechaza un state alterado o vencido', async () => {
    const url = await conectar();
    const state = url.searchParams.get('state')!;
    expect(leerState(`${state.slice(0, -4)}AAAA`)).toBeNull();
    expect(leerState(state, Date.now() + 60 * 60_000)).toBeNull();
  });

  it('renueva una sola vez aunque lleguen consultas a la vez, y guarda el refresco nuevo', async () => {
    await conectar();
    const [a, b] = await Promise.all([tokenVigente(entorno, true), tokenVigente(entorno, true)]);
    expect(a).toBe('acc-2');
    expect(b).toBe('acc-2');
    expect(fuente.refrescos).toBe(1);
    olvidarConexion(); // como si el servidor se reiniciara: se lee de la base
    expect(await tokenVigente(entorno, true)).toBe('acc-3');
  });
});

const CHILE_IMPO = {
  dataSourceId: 'ds-cl',
  coverage: { from: '2020-01-01', to: '2026-10-31' },
  metrics: [{ id: 'm-fob', unit: 'USD', isDefault: true }],
  filters: [
    { id: 'f-tar', label: 'Partida', role: 'tariff' },
    { id: 'f-emp', label: 'Empresa', role: 'company' },
    { id: 'f-pais', label: 'País de origen', role: 'partner' },
  ],
  groupBy: [{ id: 'f-tar' }, { id: 'f-emp' }, { id: 'f-pais' }],
  success: true,
};

function herramientasChile() {
  const overview: Array<Record<string, unknown>> = [];
  fuente.herramientas = {
    AgentMetadata: () => ({ data: { agentMetadata: { availableDataSources: [{ dataSourceId: 'ds-cl', countryName: 'Chile', productId: '2', availableTo: '2026-10-31' }] } } }),
    ResolveDataSourceContext: () => ({ data: { dataSource: { country: { id: 4 } } } }),
    SsrQueryImports: (a) => (a.countryId === '4' ? { data: { ssrQueryCompact: CHILE_IMPO } } : { data: { ssrQueryCompact: { success: false } } }),
    FilterValues: () => ({ data: { filterSuggestions: { nodes: [{ id: '215', description: 'BRASIL' }] } } }),
    OverviewData: (a) => {
      overview.push(a);
      return {
        data: {
          overviewData: {
            success: true,
            groupResults: [
              { aggregationId: 'total_metric', key: 'total_metric', description: '', totalValue: 142465825, participation: 100 },
              { aggregationId: 'f-emp', key: '1', description: 'NESTLE CHILE S A', totalValue: 38674972, participation: 27.15 },
              { aggregationId: 'f-emp', key: '2', description: 'DESCONOCIDO', totalValue: 31670565, participation: 22.23 },
              { aggregationId: 'f-emp', key: '3', description: 'TRESMONTES S A', totalValue: 14394087, participation: 10.1 },
              { aggregationId: 'histogram', key: '2026-01', description: '', totalValue: 5, participation: 1 },
              { aggregationId: 'f-emp', key: '', description: 'others', totalValue: 42514934, participation: 29.84 },
            ],
          },
        },
      };
    },
  };
  return overview;
}

const plan = (p: Partial<Plan> = {}): Plan => ({
  entendida: true, pais: 'CL', flujo: 'IMPO', hs: ['0901'], producto: 'café', ver: 'empresas',
  pais_socio: null, pais_socio_en: null, empresa: null, empresa_es: null, ...p,
});

describe('consulta en vivo', () => {
  it('arma la consulta desde el esquema y deja sólo empresas reales', async () => {
    await conectar();
    const overview = herramientasChile();
    const r = await ejecutar(entorno, plan());
    expect(overview[0]).toMatchObject({
      dataSourceId: 'ds-cl', aggregationFields: ['f-emp'], dateFrom: '2025-11-01', dateTo: '2026-10-31', metricDataFieldId: 'm-fob',
      filters: [{ filterId: 'f-tar', comparison: { in: ['0901'] } }],
    });
    expect(r.rows.map((x) => x.label)).toEqual(['Nestle Chile S A', 'Tresmontes S A']);
    expect(r.rows[0]).toMatchObject({ value: 'US$ 38,7 M · 27,15 %'.replace('27,15', '27,2'), tipo: 'importador' });
    expect(r.summary).toContain('Importaciones de café de Chile');
    expect(r.summary).toContain('nov 2025 – oct 2026');
    expect(r.summary).toContain('US$ 142,5 M');
    // Las sesiones MCP se reutilizan: un solo initialize.
    expect(fuente.llamadas.filter((l) => l.body.includes('"initialize"'))).toHaveLength(1);
  });

  it('nunca nombra al proveedor de datos', async () => {
    await conectar();
    herramientasChile();
    const r = await ejecutar(entorno, plan({ pais_socio: 'Brasil', pais_socio_en: 'BRAZIL' }));
    const texto = [r.summary, ...r.rows.map((x) => `${x.label} ${x.value}`)].join(' ');
    for (const p of [/sicex/i, /sisduan/i, /kalodata/i, /keepa/i]) expect(texto).not.toMatch(p);
    expect(r.summary).toContain('desde Brasil');
  });

  it('si el token venció a mitad de camino, lo renueva y repite', async () => {
    await conectar();
    herramientasChile();
    fuente.accessVigente = 'otro'; // la fuente ya no acepta acc-1
    fuente.refrescos = 0;
    // El refresco hace que la fuente acepte el nuevo (acc-2).
    const r = await ejecutar(entorno, plan());
    expect(r.rows.length).toBe(2);
    expect(fuente.refrescos).toBeGreaterThanOrEqual(1);
  });

  it('dice que no hay acceso cuando el país no está en el plan de datos', async () => {
    await conectar();
    fuente.herramientas = { AgentMetadata: () => ({ data: { agentMetadata: { availableDataSources: [] } } }) };
    const r = await ejecutar(entorno, plan({ pais: 'JP' }));
    expect(r.rows).toEqual([]);
    expect(r.summary).toContain('No tenemos acceso');
  });
});

describe('cuándo basta la base guardada', () => {
  const c = { expo: new Set(['CO', 'CL']), impo: new Set(['CL']), pares: new Set(['CO']) };
  it('usa la base si tiene ese país para esa clase de dato', () => {
    expect(cubreLaBase(plan(), c)).toBe(true);
    expect(cubreLaBase(plan({ pais: 'BR' }), c)).toBe(false);
    expect(cubreLaBase(plan({ ver: 'extranjeras' }), c)).toBe(false);
    expect(cubreLaBase(plan({ pais: 'CO', empresa: 'Starbucks' }), c)).toBe(true);
  });
});

describe('clave de cifrado', () => {
  it('sin INTEGRATIONS_ENC_KEY se deriva de la llave de servicio de Supabase', () => {
    const a = claveConexion({ SUPABASE_SERVICE_ROLE_KEY: 'llave-secreta' } as NodeJS.ProcessEnv);
    const b = claveConexion({ SUPABASE_SERVICE_ROLE_KEY: 'otra' } as NodeJS.ProcessEnv);
    expect(a?.length).toBe(32);
    expect(a?.equals(b!)).toBe(false);
    expect(claveConexion({} as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe('formato', () => {
  it('montos y nombres', () => {
    expect(monto(142465825, 'USD')).toBe('US$ 142,5 M');
    expect(monto(2_500_000_000, 'USD')).toBe('US$ 2,5 mil M');
    expect(monto(45_000, 'USD')).toBe('US$ 45 mil');
    expect(nombrePropio('COMERCIAL DICALLA S A')).toBe('Comercial Dicalla S A');
    expect(nombrePropio('ALPINA PRODUCTOS ALIMENTICIOS SAS')).toBe('Alpina Productos Alimenticios SAS');
  });
});
