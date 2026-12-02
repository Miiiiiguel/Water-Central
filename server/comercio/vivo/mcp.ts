import { URL_MCP, tokenVigente, type Entorno } from './conexion';

// Cliente MCP mínimo (transporte "streamable HTTP"): initialize una vez por
// sesión y luego tools/call. La respuesta puede llegar como JSON o como
// eventos SSE; las dos se leen igual. Si el token vence a mitad de camino
// (401) se renueva y se repite una vez; si la sesión caducó (404) se abre
// otra.

const VERSION = '2025-06-18';

let sesion: { id: string | null; token: string } | null = null;
let siguiente = 1;

/** Sólo para las pruebas. */
export function olvidarSesion(): void {
  sesion = null;
}

export class ErrorFuente extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

async function leerRespuesta(res: Response, id: number): Promise<Record<string, unknown> | null> {
  const tipo = res.headers.get('content-type') ?? '';
  const texto = await res.text();
  if (!texto.trim()) return null;
  if (tipo.includes('text/event-stream')) {
    for (const bloque of texto.split(/\r?\n\r?\n/)) {
      const datos = bloque
        .split(/\r?\n/)
        .filter((l) => l.startsWith('data:'))
        .map((l) => l.slice(5).trimStart())
        .join('\n');
      if (!datos) continue;
      try {
        const m = JSON.parse(datos) as Record<string, unknown>;
        if (m.id === id) return m;
      } catch {
        /* evento que no es JSON */
      }
    }
    return null;
  }
  return JSON.parse(texto) as Record<string, unknown>;
}

async function enviar(e: Entorno, token: string, sesionId: string | null, cuerpo: Record<string, unknown>, timeoutMs: number) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${token}`,
    'MCP-Protocol-Version': VERSION,
  };
  if (sesionId) headers['Mcp-Session-Id'] = sesionId;
  return e.fetchFn(URL_MCP(), { method: 'POST', headers, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(timeoutMs) });
}

async function abrirSesion(e: Entorno, token: string): Promise<{ id: string | null; token: string }> {
  const id = siguiente++;
  const res = await enviar(e, token, null, {
    jsonrpc: '2.0',
    id,
    method: 'initialize',
    params: { protocolVersion: VERSION, capabilities: {}, clientInfo: { name: 'easycomex', version: '1.0' } },
  }, 20_000);
  if (!res.ok) throw new ErrorFuente(`initialize respondió ${res.status}`, res.status);
  const sesionId = res.headers.get('mcp-session-id');
  await leerRespuesta(res, id);
  await enviar(e, token, sesionId, { jsonrpc: '2.0', method: 'notifications/initialized' }, 10_000).then((r) => r.text()).catch(() => undefined);
  return { id: sesionId, token };
}

/** Llama una herramienta y devuelve su resultado ya leído como JSON. */
export async function llamar<T = Record<string, unknown>>(e: Entorno, herramienta: string, args: Record<string, unknown>, timeoutMs = 45_000): Promise<T> {
  for (let intento = 0; intento < 3; intento++) {
    const token = await tokenVigente(e);
    if (!sesion || sesion.token !== token) {
      try {
        sesion = await abrirSesion(e, token);
      } catch (err) {
        // Token vencido o revocado al abrir la sesión: renovar y repetir.
        if (err instanceof ErrorFuente && err.status === 401) {
          sesion = null;
          await tokenVigente(e, true);
          continue;
        }
        throw err;
      }
    }
    const id = siguiente++;
    const res = await enviar(e, token, sesion.id, { jsonrpc: '2.0', id, method: 'tools/call', params: { name: herramienta, arguments: args } }, timeoutMs);
    if (res.status === 401) {
      // Token vencido o revocado: renovar y repetir.
      sesion = null;
      await tokenVigente(e, true);
      continue;
    }
    if (res.status === 404) {
      // La sesión ya no existe: abrir otra.
      if (sesion.id) {
        sesion = null;
        continue;
      }
    }
    if (!res.ok) throw new ErrorFuente(`${herramienta} respondió ${res.status}`, res.status);
    const m = await leerRespuesta(res, id);
    if (!m) throw new ErrorFuente(`${herramienta} no devolvió respuesta`);
    if (m.error) throw new ErrorFuente(`${herramienta}: ${(m.error as { message?: string }).message ?? 'error'}`);
    const r = m.result as { content?: Array<{ type: string; text?: string }>; isError?: boolean; structuredContent?: unknown };
    const texto = r?.content?.find((c) => c.type === 'text')?.text ?? '';
    if (r?.isError) throw new ErrorFuente(`${herramienta}: ${texto.slice(0, 200)}`);
    if (r?.structuredContent && typeof r.structuredContent === 'object') return r.structuredContent as T;
    try {
      return JSON.parse(texto) as T;
    } catch {
      throw new ErrorFuente(`${herramienta} devolvió algo que no es JSON: ${texto.slice(0, 120)}`);
    }
  }
  throw new ErrorFuente(`${herramienta}: no se pudo autenticar`);
}
