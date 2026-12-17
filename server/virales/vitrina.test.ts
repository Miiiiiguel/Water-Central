import { afterEach, describe, expect, it } from 'vitest';
import { elegir, excluidos, guionPorReglas, limpiarTitulo, vitrina } from './vitrina';
import { olvidarVirales, type VideoViral } from './videos';

const v = (id: string, ventas: number | null, ingresos: number | null, vistas = 1000): VideoViral => ({
  id, titulo: `video ${id} #shampoo @alguien`, creador: 'c', vistas, ventas, ingresos, gpm: null, factor: null, url: null, portada: null, producto: null, duracion: null,
});

describe('vitrina de la portada', () => {
  afterEach(() => {
    olvidarVirales();
    delete process.env.KALODATA_API_KEY;
  });

  it('elige sólo los que venden, por lo que vendieron', () => {
    const r = elegir([v('1', 0, 0, 9e6), v('2', 10, 500), v('3', null, 9000), v('x', 99, 99999), v('4', 5, 100), v('5', null, null)]);
    expect(r.map((x) => x.id)).toEqual(['3', '2', '4']);
  });

  it('limpia hashtags y menciones del título', () => {
    expect(limpiarTitulo('Mi rutina #hair #fyp @marca  ya')).toBe('Mi rutina ya');
  });

  it('arma un guion con reglas cuando no hay IA, con la prueba social', () => {
    const g = guionPorReglas({ ventas: 38400 }, 'fajas', 1);
    expect(g.conIA).toBe(false);
    expect(g.pasos.length).toBeGreaterThanOrEqual(3);
    expect(g.cierre).toMatch(/38\.400 personas/);
  });

  it('trae los dos lados y no se cae si la fuente falla', async () => {
    process.env.KALODATA_API_KEY = 'x';
    const ok = { code: 0, data: { list: [{ video_id: '7001', video_title: 'Shampoo review', belonged_creator_handle: 'ana', views: 5000, sales_volumn: 30, revenue: 900 }] } };
    const fetchFn = (async (url: string) => {
      if (String(url).includes('oembed')) return new Response(JSON.stringify({ thumbnail_url: 'https://p16.example/t.jpg' }));
      return new Response(JSON.stringify(ok));
    }) as unknown as typeof fetch;
    const r = await vitrina(fetchFn);
    expect(r.lados.map((l) => l.id)).toEqual(['shampoo', 'fajas']);
    expect(r.lados[0].videos[0]).toMatchObject({ id: '7001', ventas: 30, portada: 'https://p16.example/t.jpg' });

    olvidarVirales();
    const falla = (async () => new Response('x', { status: 500 })) as unknown as typeof fetch;
    const r2 = await vitrina(falla);
    expect(r2.lados.every((l) => l.videos.length === 0)).toBe(true);
  });
});

describe('videos que no van en la portada', () => {
  const mk = (id: string, creador: string, ingresos: number) => ({ id, creador, ingresos, ventas: null, vistas: 1, titulo: '', factor: null, portada: null, url: null }) as unknown as Parameters<typeof elegir>[0][number];

  it('saca los excluidos por id o por @creador, y el de siempre', () => {
    const fuera = excluidos({ VITRINA_EXCLUIR: ' 222 , @MalaCuenta ' } as NodeJS.ProcessEnv);
    const r = elegir([mk('7705062252012899614', 'nickkcarss', 9e9), mk('111', 'buena', 10), mk('222', 'otra', 50), mk('333', 'malacuenta', 90)], 3, fuera);
    expect(r.map((v) => v.id)).toEqual(['111']);
  });
});
