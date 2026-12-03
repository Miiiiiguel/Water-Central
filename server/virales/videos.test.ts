import { beforeEach, describe, expect, it } from 'vitest';
import { aVideos, buscarVirales, olvidarVirales } from './videos';

const registros = [
  { video_id: '111', video_title: 'normal 1', belonged_creator_handle: '@ana', views: 1000, revenue: 50 },
  { video_id: '222', video_title: 'el viral', belonged_creator_handle: 'beto', views: 20000, revenue: 900, sales_volumn: 40, cover_url: 'https://p16.tiktokcdn.com/x.jpg' },
  { video_id: '333', video_title: 'normal 2', belonged_creator_handle: 'caro', views: 2000, revenue: 10 },
];

describe('videos virales', () => {
  beforeEach(() => olvidarVirales());

  it('mide qué tanto se sale cada video de la mediana y los ordena por eso', () => {
    const v = aVideos(registros);
    expect(v.map((x) => x.id)).toEqual(['222', '333', '111']);
    expect(v[0].factor).toBe(10);
    expect(v[0].url).toBe('https://www.tiktok.com/@beto/video/222');
    expect(v[0].portada).toBe('https://p16.tiktokcdn.com/x.jpg');
    expect(v[0].ventas).toBe(40);
    expect(v[2].creador).toBe('ana');
  });

  it('busca una vez y guarda el resultado', async () => {
    process.env.KALODATA_API_KEY = 'prueba';
    let llamadas = 0;
    const f = (async (_u: string, init?: RequestInit) => {
      llamadas++;
      const cuerpo = JSON.parse(String(init?.body));
      expect(cuerpo.keyword).toBe('coffee');
      return new Response(JSON.stringify({ success: true, data: { list: registros } }), { status: 200 });
    }) as typeof fetch;
    const a = await buscarVirales('coffee', 'US', 'es', f);
    const b = await buscarVirales('Coffee ', 'us', 'es', f);
    expect(a.videos).toHaveLength(3);
    expect(b).toBe(a);
    expect(llamadas).toBe(1);
  });

  it('"no encontrado" es una búsqueda vacía, no una falla', async () => {
    process.env.KALODATA_API_KEY = 'prueba';
    const f = (async () => new Response(JSON.stringify({ success: false, message: 'product not found' }), { status: 200 })) as typeof fetch;
    expect((await buscarVirales('xyz', 'US', 'es', f)).videos).toEqual([]);
  });
});

import { yaPagada } from './route';

describe('repetir una búsqueda', () => {
  it('no se cobra dos veces la misma búsqueda del mismo cliente en 24 h (antes de pagar, no cuenta)', () => {
    expect(yaPagada('u1', 'coffee', 'US')).toBe(false);
  });
});
