import { buildRequest, endpointFor, envelopeError, esNoEncontrado, marketFor, pickRecords, type Market } from '../kalodata';

// Los videos virales de un área (belleza, hogar, mascotas…) en TikTok
// Shop: el ranking de videos de los últimos 30 días para esa palabra, de
// la fuente de TikTok que ya usa Marco Polo. "Viral" aquí es medible:
// cuántas veces más vistas tuvo el video que la mediana de los videos de
// esa misma búsqueda (el "factor").
//
// Cada búsqueda gasta créditos de la fuente, así que se guarda 24 horas
// en memoria por área y mercado.

export interface VideoViral {
  id: string;
  titulo: string;
  creador: string | null;
  vistas: number | null;
  ventas: number | null;
  ingresos: number | null;
  /** Ingresos por cada mil vistas. */
  gpm: number | null;
  /** Veces que supera la mediana de vistas de la búsqueda. */
  factor: number | null;
  url: string | null;
  portada: string | null;
  producto: string | null;
  duracion: number | null;
}

export interface ResultadoVirales {
  area: string;
  mercado: Market;
  moneda: string;
  videos: VideoViral[];
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};
const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

function primero(r: Record<string, unknown>, claves: string[], comoTexto = true): unknown {
  for (const k of claves) {
    const v = r[k];
    if (comoTexto ? texto(v) : num(v) !== null) return v;
  }
  return null;
}

/** Una imagen de portada, venga en el campo que venga. */
function portadaDe(r: Record<string, unknown>): string | null {
  for (const [k, v] of Object.entries(r)) {
    if (/cover|thumbnail|poster|image/i.test(k) && typeof v === 'string' && /^https:\/\//.test(v)) return v;
  }
  return null;
}

const mediana = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Los registros de la fuente, vueltos videos y ordenados por qué tan virales fueron. Pura, para probarla. */
export function aVideos(registros: Record<string, unknown>[]): VideoViral[] {
  const videos: VideoViral[] = registros
    .map((r) => {
      // El id puede venir como texto o como número (los ids de TikTok son
      // de 19 dígitos: si llega como número ya perdió precisión, así que se
      // prefiere el texto cuando hay los dos).
      const id = String(primero(r, ['video_id', 'id', 'aweme_id', 'video_id_str']) ?? primero(r, ['video_id', 'id', 'aweme_id'], false) ?? '').trim();
      const creador = (texto(primero(r, ['belonged_creator_handle', 'creator_handle', 'handle', 'nickname'])) ?? '').replace(/^@/, '') || null;
      const url =
        texto(primero(r, ['video_url', 'share_url', 'url', 'link'])) ??
        (id && creador ? `https://www.tiktok.com/@${creador}/video/${id}` : id ? `https://www.tiktok.com/embed/v2/${id}` : null);
      return {
        id,
        titulo: (texto(primero(r, ['video_title', 'title', 'desc', 'description'])) ?? '').slice(0, 300),
        creador,
        vistas: num(primero(r, ['views', 'play_count', 'video_views'], false)),
        ventas: num(primero(r, ['sales_volumn', 'sales_volume', 'sales', 'sale', 'sold_count', 'units_sold', 'item_sold_count', 'video_sales', 'sales_count'], false)),
        ingresos: num(primero(r, ['revenue', 'gmv'], false)),
        gpm: num(primero(r, ['video_gpm', 'gpm'], false)),
        factor: null,
        url: url && /^https:\/\//.test(url) ? url : null,
        portada: portadaDe(r),
        producto: texto(primero(r, ['product_name', 'product_title'])),
        duracion: num(primero(r, ['duration', 'video_duration'], false)),
      };
    })
    .filter((v) => v.id || v.titulo);
  const med = mediana(videos.map((v) => v.vistas ?? 0).filter((x) => x > 0));
  for (const v of videos) v.factor = med > 0 && v.vistas ? Math.round((v.vistas / med) * 10) / 10 : null;
  // Primero los que más se salen de lo normal; a igualdad, los que más venden.
  return videos.sort((a, b) => (b.factor ?? 0) - (a.factor ?? 0) || (b.ingresos ?? 0) - (a.ingresos ?? 0));
}

const guardados = new Map<string, { r: ResultadoVirales; hasta: number }>();
let camposVistos = false;
const VIGENCIA_MS = 24 * 3_600_000;

/** Sólo para las pruebas. */
export function olvidarVirales(): void {
  guardados.clear();
}

export async function buscarVirales(area: string, pais?: string, idioma?: string, fetchFn: typeof fetch = fetch): Promise<ResultadoVirales> {
  const key = process.env.KALODATA_API_KEY;
  if (!key) throw new Error('La fuente de TikTok no está configurada (KALODATA_API_KEY)');
  const mercado = marketFor(pais);
  const clave = `${mercado}|${area.trim().toLowerCase()}`;
  const g = guardados.get(clave);
  if (g && g.hasta > Date.now()) return g.r;

  const body = buildRequest({ query: area, country: mercado, language: idioma, pageSize: 50 });
  const res = await fetchFn(endpointFor('video', 'rank'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', [process.env.KALODATA_AUTH_NAME || 'secret-key']: key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`video/rank respondió ${res.status}`);
  const payload = await res.json();
  const falla = envelopeError(payload);
  if (falla && !esNoEncontrado(payload)) throw new Error(`video/rank: ${falla}`);
  const registros = falla ? [] : pickRecords(payload);
  // Una vez por arranque: qué campos trae la fuente (sólo los nombres).
  if (!camposVistos && registros[0]) {
    camposVistos = true;
    console.info('[virales] campos de video/rank:', Object.keys(registros[0]).join(','));
  }
  const r: ResultadoVirales = { area: area.trim(), mercado, moneda: body.currency, videos: aVideos(registros).slice(0, 24) };
  if (guardados.size > 300) guardados.delete(guardados.keys().next().value as string);
  if (r.videos.length) guardados.set(clave, { r, hasta: Date.now() + VIGENCIA_MS });
  return r;
}
