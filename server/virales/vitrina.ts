import { escribirGuion, hayGuiones } from './guion';
import { buscarVirales, type VideoViral } from './videos';

// La vitrina de la portada: los videos que más venden de dos áreas de
// ejemplo (shampoo a la izquierda, fajas a la derecha), con sus resultados
// de venta y un guion corto. Es pública y no se cobra: usa la misma
// búsqueda guardada 24 h que el buscador, así que cuesta una consulta a la
// fuente por área y por día, no una por visita.
//
// El guion breve sale de Claude una vez por video (se guarda en memoria);
// mientras tanto, o si Claude no está disponible, va uno armado con reglas
// a partir del título del video.

export interface GuionBreve {
  gancho: string;
  pasos: Array<{ segundos: string; texto: string }>;
  cierre: string;
  porQue: string | null;
  conIA: boolean;
}

export interface VideoVitrina {
  id: string;
  titulo: string;
  creador: string | null;
  vistas: number | null;
  ventas: number | null;
  ingresos: number | null;
  factor: number | null;
  portada: string | null;
  url: string | null;
  guion: GuionBreve;
}

export interface Vitrina {
  moneda: string;
  lados: Array<{ id: 'shampoo' | 'fajas'; es: string; en: string; videos: VideoVitrina[] }>;
}

export const LADOS = [
  { id: 'shampoo' as const, buscar: 'shampoo', es: 'Shampoo', en: 'Shampoo', producto: 'un shampoo' },
  { id: 'fajas' as const, buscar: 'shapewear', es: 'Fajas', en: 'Shapewear', producto: 'una faja moldeadora' },
];

const POR_LADO = 3;

/** El título del video sin hashtags ni menciones, para usarlo como gancho. */
export function limpiarTitulo(t: string): string {
  return t
    .replace(/#[^\s#]+/g, '')
    .replace(/@[\w.]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

/** Un guion breve con reglas, sin IA. Puro, para probarlo. */
// Los videos son del mercado de EE. UU. (títulos en inglés): el gancho de
// la versión con reglas es uno probado del formato, en español.
const GANCHOS = {
  shampoo: ['¿Tu cabello sigue igual después de lavarlo? Mira esto.', 'Dejé de usar mi shampoo de siempre y pasó esto.', 'La razón por la que tu cabello no brilla (y cómo arreglarlo).'],
  fajas: ['El truco para que la ropa te quede perfecta en 3 segundos.', 'Mismo vestido, dos cuerpos distintos: mira la diferencia.', 'La faja que sí se puede usar todo el día.'],
};

export function guionPorReglas(v: Pick<VideoViral, 'ventas'>, lado: 'shampoo' | 'fajas', i = 0): GuionBreve {
  const gancho = GANCHOS[lado][i % GANCHOS[lado].length];
  const pasos =
    lado === 'shampoo'
      ? [
          { segundos: '0-3', texto: `Gancho en primer plano: "${gancho}"` },
          { segundos: '3-10', texto: 'El problema: cabello seco o sin brillo, mostrado en cámara.' },
          { segundos: '10-20', texto: 'Aplica el producto en la ducha; plano cerrado de la espuma.' },
          { segundos: '20-28', texto: 'Resultado: cabello suelto con luz natural, antes y después.' },
        ]
      : [
          { segundos: '0-3', texto: `Gancho frente al espejo: "${gancho}"` },
          { segundos: '3-10', texto: 'Antes: el vestido sin la faja, de perfil.' },
          { segundos: '10-18', texto: 'Se pone la faja en cámara: qué tan fácil es.' },
          { segundos: '18-26', texto: 'Después: el mismo vestido, giro completo.' },
        ];
  const prueba = v.ventas && v.ventas > 0 ? `Más de ${Math.floor(v.ventas).toLocaleString('es-CO')} personas ya lo compraron. ` : '';
  return { gancho, pasos, cierre: `${prueba}Toca el carrito naranja y pídelo hoy.`, porQue: null, conIA: false };
}

const guiones = new Map<string, GuionBreve>();
const pendientes = new Set<string>();

// Los guiones con IA del banner se guardan sólo en memoria: cada reinicio
// del servidor (cada despliegue) los volvía a pedir, 6 por vez, y eso se
// comía el saldo de Anthropic. Ahora van con reglas, salvo que se active
// a propósito con VITRINA_GUIONES_IA=1.
const conIA = () => process.env.VITRINA_GUIONES_IA === '1';

function pedirGuionIA(v: VideoViral, lado: (typeof LADOS)[number]) {
  if (!conIA() || !hayGuiones() || guiones.has(v.id) || pendientes.has(v.id) || pendientes.size > 4) return;
  pendientes.add(v.id);
  escribirGuion({ video: v, producto: lado.producto, area: lado.es.toLowerCase(), idioma: 'es', tono: 'natural' })
    .then((g) => {
      if (guiones.size > 200) guiones.delete(guiones.keys().next().value as string);
      guiones.set(v.id, {
        gancho: g.gancho,
        pasos: g.escenas.slice(0, 5).map((e) => ({ segundos: e.segundos, texto: e.voz || e.visual })),
        cierre: g.llamado_a_la_accion,
        porQue: g.por_que_funciono,
        conIA: true,
      });
    })
    .catch((err) => console.error('[vitrina] guion:', (err as Error).message))
    .finally(() => pendientes.delete(v.id));
}

// Videos que venden mucho pero no sirven de ejemplo en la portada (ganchos
// de mal gusto, contenido que no tiene que ver con el producto). Se pueden
// sumar más sin tocar código: VITRINA_EXCLUIR=id1,id2,@creador
const EXCLUIDOS_SIEMPRE = [
  '7705062252012899614', // shampoo: gancho de mal gusto en un video de carros
];

export function excluidos(env: NodeJS.ProcessEnv = process.env): Set<string> {
  const extra = (env.VITRINA_EXCLUIR ?? '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...EXCLUIDOS_SIEMPRE, ...extra]);
}

/** Los que de verdad venden: con ventas (ingresos o unidades), por ingresos y después por vistas. */
export function elegir(videos: VideoViral[], n = POR_LADO, fuera: Set<string> = excluidos()): VideoViral[] {
  return videos
    .filter((v) => !fuera.has(v.id) && !(v.creador && fuera.has(`@${v.creador.toLowerCase()}`)))
    .filter((v) => /^\d+$/.test(v.id) && ((v.ingresos ?? 0) > 0 || (v.ventas ?? 0) > 0))
    .sort((a, b) => (b.ingresos ?? 0) - (a.ingresos ?? 0) || (b.vistas ?? 0) - (a.vistas ?? 0))
    .slice(0, n);
}

// La portada del video cuando la fuente no la trae: la da el oEmbed
// público de TikTok. Se guarda con la vitrina (las URL duran días).
const portadas = new Map<string, string | null>();
async function portadaTikTok(v: VideoViral, fetchFn: typeof fetch): Promise<string | null> {
  if (v.portada) return v.portada;
  if (portadas.has(v.id)) return portadas.get(v.id) ?? null;
  const url = v.creador ? `https://www.tiktok.com/@${v.creador}/video/${v.id}` : v.url;
  if (!url) return null;
  try {
    const r = await fetchFn(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(5000) });
    const j = r.ok ? ((await r.json()) as { thumbnail_url?: unknown }) : {};
    const t = typeof j.thumbnail_url === 'string' && /^https:\/\//.test(j.thumbnail_url) ? j.thumbnail_url : null;
    if (portadas.size > 500) portadas.delete(portadas.keys().next().value as string);
    portadas.set(v.id, t);
    return t;
  } catch {
    return null;
  }
}

export async function vitrina(fetchFn: typeof fetch = fetch): Promise<Vitrina> {
  let moneda = 'USD';
  const lados = await Promise.all(
    LADOS.map(async (lado) => {
      try {
        const r = await buscarVirales(lado.buscar, 'US', 'en', fetchFn);
        moneda = r.moneda || moneda;
        const elegidos = elegir(r.videos);
        if (!elegidos.length) {
          // Para entender por qué no quedó ninguno (sin datos del cliente: sólo formas).
          const m = r.videos[0];
          console.warn(`[vitrina] ${lado.id}: ${r.videos.length} videos, ninguno con ventas e id numérico.`, m ? JSON.stringify({ id: m.id, ventas: m.ventas, ingresos: m.ingresos, vistas: m.vistas }) : '');
        }
        const fotos = await Promise.all(elegidos.map((v) => portadaTikTok(v, fetchFn)));
        const videos = elegidos.map((v, i): VideoVitrina => {
          pedirGuionIA(v, lado);
          return {
            id: v.id,
            titulo: limpiarTitulo(v.titulo),
            creador: v.creador,
            vistas: v.vistas,
            ventas: v.ventas,
            ingresos: v.ingresos,
            factor: v.factor,
            portada: fotos[i],
            url: v.url,
            guion: guiones.get(v.id) ?? guionPorReglas(v, lado.id, i),
          };
        });
        return { id: lado.id, es: lado.es, en: lado.en, videos };
      } catch (err) {
        console.error(`[vitrina] ${lado.id}:`, (err as Error).message);
        return { id: lado.id, es: lado.es, en: lado.en, videos: [] };
      }
    }),
  );
  return { moneda, lados };
}
