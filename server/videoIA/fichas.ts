import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';

// Fichas firmadas: lo que el navegador guarda de un avatar propio o de un
// video en curso (el id en Higgsfield, de quién es, lo que se cobró). Van
// firmadas con HMAC para que nadie pueda inventarse una ni usar la de otro
// cliente, sin necesitar una tabla en la base.

function clave(): Buffer {
  const base = process.env.INTEGRATIONS_ENC_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base) throw new Error('Falta SUPABASE_SERVICE_ROLE_KEY para firmar las fichas de video');
  return Buffer.from(hkdfSync('sha256', base, 'easycomex', 'video-ia-fichas-v1', 32));
}

export function firmar(datos: Record<string, unknown>): string {
  const cuerpo = Buffer.from(JSON.stringify(datos)).toString('base64url');
  const firma = createHmac('sha256', clave()).update(cuerpo).digest('base64url');
  return `${cuerpo}.${firma}`;
}

export function leerFicha<T extends Record<string, unknown>>(ficha: string): T | null {
  const [cuerpo, firma, resto] = String(ficha ?? '').split('.');
  if (!cuerpo || !firma || resto !== undefined) return null;
  const esperada = Buffer.from(createHmac('sha256', clave()).update(cuerpo).digest('base64url'));
  const dada = Buffer.from(firma);
  if (esperada.length !== dada.length || !timingSafeEqual(esperada, dada)) return null;
  try {
    return JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}
