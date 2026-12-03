import { createHash, hkdfSync, randomBytes } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cifrar as cifrarCon, claveDeCifrado, descifrar as descifrarCon } from '../../inventario/crypto';

// La conexión en vivo con la fuente de comercio exterior.
//
// La fuente publica un servidor MCP (JSON-RPC sobre HTTP) protegido con
// OAuth 2.1: registro dinámico del cliente, código de autorización con
// PKCE y token de refresco. No hay llave de API que pegar: un dueño de la
// cuenta (cuenta maestra) entra una vez con su usuario de la fuente desde
// la app, y el servidor guarda el token de refresco cifrado
// (INTEGRATIONS_ENC_KEY) en Supabase, en una tabla que sólo lee el
// service_role (comercio_conexion, ver supabase/schema.sql).
//
// Los tokens de refresco se usan una sola vez: cada renovación trae uno
// nuevo y hay que guardarlo antes de soltar el candado.

/**
 * La clave AES-256 de esta conexión: INTEGRATIONS_ENC_KEY si está; si no,
 * una derivada (HKDF) de SUPABASE_SERVICE_ROLE_KEY, que el servidor ya
 * tiene y que también es secreta. Si esa llave cambia, basta con volver a
 * conectar.
 */
export function claveConexion(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  const propia = claveDeCifrado(env);
  if (propia) return propia;
  const base = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base) return null;
  return Buffer.from(hkdfSync('sha256', base, 'easycomex', 'comercio-vivo-v1', 32));
}

export const cifradoDisponible = () => claveConexion() !== null;
const cifrar = (texto: string) => cifrarCon(texto, claveConexion());
const descifrar = (valor: string) => descifrarCon(valor, claveConexion());

export const URL_MCP = () => process.env.ADUANAS_MCP_URL?.trim() || 'https://api.sicex.com/mcp';
const SERVICIO = 'aduanas';
const VIGENCIA_ESTADO_MS = 15 * 60_000;

export interface Metadatos {
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint?: string;
}

export interface Guardado {
  clientId: string;
  redirectUri: string;
  accessToken?: string;
  refreshToken?: string;
  /** ms epoch en que vence el access token. */
  expira?: number;
  conectadoEn?: string;
}

export interface Entorno {
  fetchFn: typeof fetch;
  db: () => SupabaseClient | null;
}

let metadatos: Promise<Metadatos> | null = null;

/** Sólo para las pruebas. */
export function olvidarConexion(): void {
  metadatos = null;
  sinTabla = false;
  enMemoria = null;
  renovando = null;
}

async function json(f: typeof fetch, url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const res = await f(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const texto = await res.text();
  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = texto ? (JSON.parse(texto) as Record<string, unknown>) : {};
  } catch {
    /* respuesta no JSON */
  }
  if (!res.ok) {
    const motivo = String(cuerpo.error_description ?? cuerpo.error ?? cuerpo.msg ?? texto.slice(0, 160));
    throw new Error(`${new URL(url).pathname} respondió ${res.status}: ${motivo}`);
  }
  return cuerpo;
}

/** Dónde se autoriza y dónde se piden los tokens (RFC 9728 + RFC 8414). */
export function descubrir(f: typeof fetch): Promise<Metadatos> {
  metadatos ??= (async () => {
    const mcp = new URL(URL_MCP());
    const recurso = await json(f, `${mcp.origin}/.well-known/oauth-protected-resource${mcp.pathname}`).catch(() =>
      json(f, `${mcp.origin}/.well-known/oauth-protected-resource`),
    );
    const servidor = (recurso.authorization_servers as string[] | undefined)?.[0];
    if (!servidor) throw new Error('La fuente no publica su servidor de autorización');
    const as = new URL(servidor);
    const camino = as.pathname.replace(/\/$/, '');
    const md = (await json(f, `${as.origin}/.well-known/oauth-authorization-server${camino}`).catch(() =>
      json(f, `${servidor.replace(/\/$/, '')}/.well-known/oauth-authorization-server`),
    )) as unknown as Metadatos;
    if (!md.authorization_endpoint || !md.token_endpoint) throw new Error('Metadatos de autorización incompletos');
    return md;
  })().catch((err) => {
    metadatos = null;
    throw err;
  });
  return metadatos;
}

// ---------------------------------------------------------------------------
// Lo guardado: en memoria y, cifrado, en Supabase.
// ---------------------------------------------------------------------------

let enMemoria: Guardado | null = null;
let sinTabla = false;

// Si todavía no se corrió el bloque de supabase/schema.sql que crea la
// tabla, la conexión funciona igual pero sólo en memoria: se pierde al
// reiniciar el servidor. El panel lo avisa.
const faltaTabla = (error: { code?: string; message?: string }) =>
  error.code === '42P01' || error.code === 'PGRST205' || /does not exist|schema cache|no existe/i.test(error.message ?? '');

/** true si la conexión no se pudo guardar en la base (falta la tabla). */
export function soloEnMemoria(): boolean {
  return sinTabla;
}

export async function leerGuardado(e: Entorno): Promise<Guardado | null> {
  if (enMemoria) return enMemoria;
  const db = e.db();
  if (!db || !cifradoDisponible()) return null;
  const { data, error } = await db.from('comercio_conexion').select('datos_cifrados').eq('servicio', SERVICIO).maybeSingle();
  if (error && faltaTabla(error)) {
    sinTabla = true;
    return null;
  }
  if (error) throw new Error(`No se pudo leer la conexión: ${error.message}`);
  if (!data) return null;
  enMemoria = JSON.parse(descifrar(data.datos_cifrados as string)) as Guardado;
  return enMemoria;
}

async function escribir(e: Entorno, g: Guardado | null): Promise<void> {
  const db = e.db();
  if (!db) throw new Error('Falta Supabase (service role) para guardar la conexión');
  if (!g) {
    enMemoria = null;
    const { error } = await db.from('comercio_conexion').delete().eq('servicio', SERVICIO);
    if (error && !faltaTabla(error)) throw new Error(error.message);
    return;
  }
  enMemoria = g;
  const { error } = await db
    .from('comercio_conexion')
    .upsert({ servicio: SERVICIO, datos_cifrados: cifrar(JSON.stringify(g)), actualizado: new Date().toISOString() });
  if (error && faltaTabla(error)) {
    sinTabla = true;
    console.error('[aduanas en vivo] falta la tabla comercio_conexion: la conexión queda sólo en memoria (corre supabase/schema.sql)');
    return;
  }
  if (error) throw new Error(`No se pudo guardar la conexión: ${error.message}`);
  sinTabla = false;
}

export async function estaConectada(e: Entorno): Promise<boolean> {
  try {
    return Boolean((await leerGuardado(e))?.refreshToken);
  } catch {
    return false;
  }
}

export async function desconectar(e: Entorno): Promise<void> {
  await escribir(e, null);
}

// ---------------------------------------------------------------------------
// Autorizar (lo hace una cuenta maestra desde la app, una vez).
// ---------------------------------------------------------------------------

const b64url = (b: Buffer) => b.toString('base64url');

/** El cliente OAuth de la app: se registra solo la primera vez (o si cambió la URL de vuelta). */
async function cliente(e: Entorno, redirectUri: string): Promise<Guardado> {
  const previo = await leerGuardado(e).catch(() => null);
  if (previo?.clientId && previo.redirectUri === redirectUri) return previo;
  const md = await descubrir(e.fetchFn);
  if (!md.registration_endpoint) throw new Error('La fuente no permite registrar la app (sin registration_endpoint)');
  const r = await json(e.fetchFn, md.registration_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Easycomex',
      redirect_uris: [redirectUri],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    }),
  });
  if (typeof r.client_id !== 'string') throw new Error('El registro no devolvió client_id');
  const nuevo: Guardado = { clientId: r.client_id, redirectUri };
  await escribir(e, nuevo);
  return nuevo;
}

/**
 * La URL a la que se manda al dueño para que entre con su usuario de la
 * fuente. El verificador PKCE viaja cifrado dentro de `state` (AES-GCM):
 * nadie más lo lee y nadie lo puede fabricar.
 */
export async function urlParaConectar(e: Entorno, redirectUri: string, userId: string, ahora = Date.now()): Promise<string> {
  const md = await descubrir(e.fetchFn);
  const { clientId } = await cliente(e, redirectUri);
  const verificador = b64url(randomBytes(32));
  const reto = b64url(createHash('sha256').update(verificador).digest());
  const state = Buffer.from(cifrar(JSON.stringify({ u: userId, v: verificador, x: ahora + VIGENCIA_ESTADO_MS }))).toString('base64url');
  const url = new URL(md.authorization_endpoint);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'openid offline_access');
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', reto);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('resource', URL_MCP());
  return url.toString();
}

export function leerState(state: string, ahora = Date.now()): { userId: string; verificador: string } | null {
  try {
    const d = JSON.parse(descifrar(Buffer.from(state, 'base64url').toString('utf8'))) as { u?: unknown; v?: unknown; x?: unknown };
    if (typeof d.u !== 'string' || typeof d.v !== 'string' || typeof d.x !== 'number' || d.x < ahora) return null;
    return { userId: d.u, verificador: d.v };
  } catch {
    return null;
  }
}

function conTokens(g: Guardado, r: Record<string, unknown>): Guardado {
  if (typeof r.access_token !== 'string') throw new Error('La fuente no devolvió access_token');
  return {
    ...g,
    accessToken: r.access_token,
    // Si no manda uno nuevo, el de antes sigue sirviendo.
    refreshToken: typeof r.refresh_token === 'string' ? r.refresh_token : g.refreshToken,
    expira: Date.now() + (Number(r.expires_in) || 3600) * 1000,
  };
}

/** Cambia el código de la vuelta por los tokens y los guarda. */
export async function completarConexion(e: Entorno, code: string, verificador: string): Promise<void> {
  const g = await leerGuardado(e);
  if (!g?.clientId) throw new Error('No hay un cliente registrado: vuelve a empezar la conexión');
  const md = await descubrir(e.fetchFn);
  const r = await json(e.fetchFn, md.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: g.redirectUri,
      client_id: g.clientId,
      code_verifier: verificador,
      resource: URL_MCP(),
    }).toString(),
  });
  if (typeof r.refresh_token !== 'string') throw new Error('La fuente no dio token de refresco: no se podría consultar sin volver a entrar');
  await escribir(e, { ...conTokens(g, r), conectadoEn: new Date().toISOString() });
}

// ---------------------------------------------------------------------------
// El token para cada consulta.
// ---------------------------------------------------------------------------

let renovando: Promise<string> | null = null;

/** Un access token vigente; lo renueva si vence en menos de un minuto (o si `forzar`). */
export async function tokenVigente(e: Entorno, forzar = false): Promise<string> {
  const g = await leerGuardado(e);
  if (!g?.refreshToken) throw new Error('La consulta en vivo no está conectada');
  if (!forzar && g.accessToken && (g.expira ?? 0) > Date.now() + 60_000) return g.accessToken;
  // Un solo refresco a la vez: el token de refresco sirve una vez.
  renovando ??= (async () => {
    const md = await descubrir(e.fetchFn);
    const r = await json(e.fetchFn, md.token_endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: g.refreshToken!, client_id: g.clientId, resource: URL_MCP() }).toString(),
    });
    const nuevo = conTokens(g, r);
    await escribir(e, nuevo);
    return nuevo.accessToken!;
  })().finally(() => {
    renovando = null;
  });
  return renovando;
}
