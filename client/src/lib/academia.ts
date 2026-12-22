// La Academia Easycomex, del lado del navegador. El contenido viene del
// servidor (ver server/academia): así el módulo de pago y las respuestas
// de la evaluación no viajan a quien no los tiene.

export type Bloque =
  | { t: 'p'; texto: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tip'; texto: string }
  | { t: 'accion'; texto: string; href: string; externo?: boolean };

export interface Leccion {
  id: string;
  titulo: string;
  minutos: number;
  /** Falta cuando el módulo está bloqueado. */
  bloques?: Bloque[];
}

export interface Modulo {
  id: string;
  titulo: string;
  descripcion: string;
  gratis: boolean;
  certifica: boolean;
  bloqueado: boolean;
  lecciones: Leccion[];
}

export interface Certificado {
  codigo: string;
  nombre: string;
  curso: string;
  fecha: string;
  aciertos: number;
  total: number;
}

export interface Academia {
  modulos: Modulo[];
  desbloqueada: boolean;
  progreso: { hechas: string[]; intentosHoy: number } | null;
  examen: { id: string; texto: string; opciones: string[] }[] | null;
  aprobarCon: number;
  totalPreguntas: number;
  maxIntentosDia: number;
  nombreCertificado: string;
  certificado: Certificado | null;
}

export interface ResultadoExamen {
  aciertos: number;
  total: number;
  aprobado: boolean;
  falladas: string[];
  certificado: Certificado | null;
}

const auth = (token: string | null): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

export async function cargarAcademia(token: string | null): Promise<Academia> {
  const r = await fetch('/api/academia', { headers: auth(token) });
  if (!r.ok) throw new Error('No se pudo cargar la academia.');
  return r.json();
}

export async function marcarLeccion(token: string, modulo: string, leccion: string, hecha: boolean): Promise<string[]> {
  const r = await fetch('/api/academia/leccion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ modulo, leccion, hecha }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? 'No se pudo guardar tu avance. Intenta de nuevo.');
  return j.hechas;
}

export async function enviarExamen(token: string, respuestas: Record<string, number>, nombre: string): Promise<ResultadoExamen> {
  const r = await fetch('/api/academia/examen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth(token) },
    body: JSON.stringify({ respuestas, nombre }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message ?? 'No se pudo enviar la evaluación. Intenta de nuevo.');
  return j;
}

export async function verificarCertificado(codigo: string): Promise<Certificado | null> {
  const r = await fetch(`/api/academia/certificado/${encodeURIComponent(codigo)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('No se pudo verificar el certificado.');
  return r.json();
}

export const urlCertificado = (codigo: string) => `${window.location.origin}/academia/certificado/${codigo}`;

/** Botón «Agregar a LinkedIn»: abre el formulario de licencias y certificaciones ya lleno. */
export function linkedinUrl(c: Certificado): string {
  const f = new Date(c.fecha);
  const q = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: c.curso,
    organizationName: 'Easycomex',
    issueYear: String(f.getFullYear()),
    issueMonth: String(f.getMonth() + 1),
    certUrl: urlCertificado(c.codigo),
    certId: c.codigo,
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}
