import { beforeEach, describe, expect, it } from 'vitest';
import { firmar, leerFicha } from './fichas';
import { crearReferencia, enviar, estadoReferencia, estimar, subirImagen } from './higgsfield';
import { AVATARES, aTokens, duracionDe, entradaVideo, promptVideo, tokensAvatar } from './plan';

process.env.SUPABASE_SERVICE_ROLE_KEY = 'prueba-service-role';

const guion = {
  gancho: 'Llevaba 10 años tomando café amargo',
  formato: 'POV ritual de la mañana',
  escenas: [
    { segundos: '0-3', visual: 'Taza de café de supermercado, cara de disgusto', voz: 'Llevaba 10 años tomando café amargo', texto_pantalla: '10 años' },
    { segundos: '3-8', visual: 'Abre la bolsa, se ve el grano', voz: 'Hasta que probé este "café" de Huila', texto_pantalla: '' },
  ],
  llamado_a_la_accion: 'Toca el carrito naranja',
  duracion_segundos: 25,
};

describe('el plan del video', () => {
  it('con avatar listo describe a la persona; con avatar propio usa la imagen 1 y el producto pasa a ser la 2', () => {
    const listo = promptVideo({ guion, presentador: AVATARES[0].prompt, conRetrato: false, conProducto: true, producto: 'café 340 g', idioma: 'es' });
    expect(listo).toContain(AVATARES[0].prompt);
    expect(listo).toContain('reference image 1 (café 340 g)');
    expect(listo).toContain('Colombian accent');
    expect(listo).toContain('"Llevaba 10 años tomando café amargo"');
    expect(listo).not.toContain('"café"'); // las comillas del guion no rompen las frases
    const propio = promptVideo({ guion, presentador: '', conRetrato: true, conProducto: true, producto: 'café', idioma: 'en' });
    expect(propio).toContain('the person shown in reference image 1');
    expect(propio).toContain('reference image 2');
    expect(propio).toContain('American English');
  });

  it('video vertical con voz, duración entre 5 y 30 s', () => {
    expect(entradaVideo({ prompt: 'x', imagenes: ['https://a/b.jpg'], duracion: 25, resolucion: '720p' })).toMatchObject({ aspect_ratio: '9:16', generate_audio: true, duration: 25, image_urls: ['https://a/b.jpg'] });
    expect(entradaVideo({ prompt: 'x', imagenes: [], duracion: 10, resolucion: '720p' })).not.toHaveProperty('image_urls');
    expect(duracionDe(undefined, { ...guion, duracion_segundos: 60 })).toBe(30);
    expect(duracionDe(2, guion)).toBe(5);
  });

  it('dólares a tokens con margen, y precio del avatar', () => {
    expect(aTokens(2)).toBe(12); // 2 × 1,5 / 0,25
    expect(aTokens(0.01)).toBe(1);
    expect(aTokens(2, { VIDEO_IA_MARGEN: '2', VIDEO_IA_USD_POR_TOKEN: '0.5' } as NodeJS.ProcessEnv)).toBe(8);
    expect(tokensAvatar({} as NodeJS.ProcessEnv)).toBe(8);
  });
});

describe('fichas firmadas', () => {
  it('se leen tal cual y no se pueden alterar', () => {
    const f = firmar({ t: 'trabajo', u: 'user-1', req: 'abc' });
    expect(leerFicha(f)).toEqual({ t: 'trabajo', u: 'user-1', req: 'abc' });
    const [cuerpo, firma] = f.split('.');
    const otro = Buffer.from(JSON.stringify({ t: 'trabajo', u: 'user-2', req: 'abc' })).toString('base64url');
    expect(leerFicha(`${otro}.${firma}`)).toBeNull();
    expect(leerFicha(`${cuerpo}.x${firma.slice(1)}`)).toBeNull();
    expect(leerFicha('basura')).toBeNull();
  });
});

describe('cliente de Higgsfield', () => {
  const llamadas: Array<{ url: string; init?: RequestInit }> = [];
  const f = (async (url: string, init?: RequestInit) => {
    llamadas.push({ url, init });
    if (url.endsWith('/files/generate-upload-url')) return new Response(JSON.stringify({ public_url: 'https://cdn/x.jpg', upload_url: 'https://s3/put', upload_headers: { 'x-amz-tagging': 'retention=temporary' } }));
    if (url === 'https://s3/put') return new Response('', { status: 200 });
    if (url.includes('/estimate/')) return new Response(JSON.stringify({ usd: '1.80' }));
    if (url.endsWith('/v1/custom-references')) return new Response(JSON.stringify({ id: 'ref-12345678', name: 'Yo', status: 'queued' }));
    if (url.endsWith('/bytedance/seedance-2.5/reference-to-video')) return new Response(JSON.stringify({ request_id: 'req-12345678', status: 'queued' }));
    if (url.includes('/sin-saldo')) return new Response(JSON.stringify({ detail: 'Insufficient balance' }), { status: 403 });
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  beforeEach(() => {
    llamadas.length = 0;
    process.env.HIGGSFIELD_KEY_ID = 'kid';
    process.env.HIGGSFIELD_KEY_SECRET = 'ksecret';
  });

  it('autentica con "Key id:secret" y nunca manda las llaves al almacenamiento', async () => {
    expect(await subirImagen(Buffer.alloc(2000), 'image/jpeg', f)).toBe('https://cdn/x.jpg');
    const [pedir, subir] = llamadas;
    expect((pedir.init?.headers as Record<string, string>).Authorization).toBe('Key kid:ksecret');
    expect(subir.url).toBe('https://s3/put');
    expect(JSON.stringify(subir.init?.headers)).not.toContain('ksecret');
    expect((subir.init?.headers as Record<string, string>)['x-amz-tagging']).toBe('retention=temporary');
  });

  it('estima, entrena y envía', async () => {
    expect(await estimar('bytedance/seedance-2.5/reference-to-video', { prompt: 'x' }, f)).toBe(1.8);
    const r = await crearReferencia('Yo', ['https://cdn/1.jpg', 'https://cdn/2.jpg', 'https://cdn/3.jpg'], f);
    expect(r.id).toBe('ref-12345678');
    const cuerpo = JSON.parse(String(llamadas[1].init?.body));
    expect(cuerpo).toMatchObject({ name: 'Yo', model_version: 'v2' });
    expect(cuerpo.input_images[0]).toEqual({ type: 'image_url', image_url: 'https://cdn/1.jpg' });
    expect((await enviar('bytedance/seedance-2.5/reference-to-video', { prompt: 'x' }, 'idem-1', f)).request_id).toBe('req-12345678');
    expect((llamadas[2].init?.headers as Record<string, string>)['Idempotency-Key']).toBe('idem-1');
  });

  it('sin llaves no llama a nadie, y un 403 se reporta con su estado', async () => {
    await expect(enviar('sin-saldo', {}, undefined, f)).rejects.toMatchObject({ status: 403 });
    delete process.env.HIGGSFIELD_KEY_ID;
    await expect(estimar('x', {}, f)).rejects.toThrow(/no está configurado/);
  });
});

describe('credencial de Higgsfield', async () => {
  const { credencial } = await import('./higgsfield');
  it('usa la llave única de la consola nueva, tal cual', () => {
    expect(credencial({ HIGGSFIELD_API_KEY: ' abc:def ' } as NodeJS.ProcessEnv)).toBe('abc:def');
    expect(credencial({ HIGGSFIELD_API_KEY: 'Key solo' } as NodeJS.ProcessEnv)).toBe('solo');
  });
  it('o el par viejo id + secreto', () => {
    expect(credencial({ HIGGSFIELD_KEY_ID: 'a', HIGGSFIELD_KEY_SECRET: 'b' } as NodeJS.ProcessEnv)).toBe('a:b');
    expect(credencial({} as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe('el estimado de Higgsfield', async () => {
  const { leerUsd } = await import('./higgsfield');
  it('lee el precio en sus formas posibles', () => {
    expect(leerUsd({ usd: '0.094' })).toBeCloseTo(0.094);
    expect(leerUsd({ cost: 1.2 })).toBe(1.2);
    expect(leerUsd({ estimate: { usd: 2 } })).toBe(2);
    expect(leerUsd('0.5')).toBe(0.5);
    expect(leerUsd({ nada: true })).toBeNull();
  });
});

describe('la tarifa en texto de Seedance', async () => {
  const { usdDeDescripcion } = await import('./higgsfield');
  const t = 'Standard self-serve rates in USD per second of generated video.\n\n- Without video input: 480p: $0.1177; 720p: $0.2647; 1080p: $0.6518.\n- With video input: 480p: $0.2; 720p: $0.4; 1080p: $0.9.';
  it('toma la de la resolución, sin video de entrada, por los segundos', () => {
    expect(usdDeDescripcion(t, '720p', 15)).toBeCloseTo(0.2647 * 15, 6);
    expect(usdDeDescripcion(t, '1080p', 10)).toBeCloseTo(6.518, 6);
    expect(usdDeDescripcion(t, '4k', 10)).toBeNull();
  });
});

describe('el fondo del video', async () => {
  const { promptVideo, promptRetrato } = await import('./plan');
  const guion = { gancho: 'g', formato: 'reseña', escenas: [{ segundos: '0-3', visual: 'v', voz: 'hola', texto_pantalla: '' }], llamado_a_la_accion: 'compra', duracion_segundos: 15 };
  it('la foto del lugar va como referencia después del retrato y el producto', () => {
    const p = promptVideo({ guion, presentador: '', conRetrato: true, conProducto: true, producto: 'faja', idioma: 'es', fondo: { texto: null, lugar: 'https://x/l.jpg', estilo: false } });
    expect(p).toContain('reference image 3');
    const sinProducto = promptVideo({ guion, presentador: '', conRetrato: true, conProducto: false, producto: 'faja', idioma: 'es', fondo: { texto: null, lugar: 'https://x/l.jpg', estilo: false } });
    expect(sinProducto).toContain('place shown in reference image 2');
  });
  it('el estilo replicado pide la misma luz, encuadre y cámara', () => {
    const p = promptVideo({ guion, presentador: '', conRetrato: true, conProducto: false, producto: 'faja', idioma: 'es', fondo: { texto: 'bathroom, ring light, close-up selfie', lugar: null, estilo: true } });
    expect(p).toMatch(/Visual style to match .*ring light/);
  });
  it('el retrato ya sale en el escenario elegido', () => {
    expect(promptRetrato('a woman', { texto: 'a bright kitchen', lugar: null, estilo: false })).toContain('a bright kitchen');
    expect(promptRetrato('a woman')).toContain('casual setting');
  });
});

describe('pausa de los videos con IA', () => {
  it('VIDEO_IA_PAUSADO=1 apaga la llave sin borrarla', async () => {
    const { credencial } = await import('./higgsfield');
    expect(credencial({ HIGGSFIELD_API_KEY: 'k' } as NodeJS.ProcessEnv)).toBe('k');
    expect(credencial({ HIGGSFIELD_API_KEY: 'k', VIDEO_IA_PAUSADO: '1' } as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe('estado del avatar propio', () => {
  it('reconoce terminado, fallido y en curso aunque la API use otros nombres', () => {
    expect(estadoReferencia({ status: 'completed' })).toBe('completed');
    expect(estadoReferencia({ status: 'READY' })).toBe('completed');
    expect(estadoReferencia({ state: 'succeeded' })).toBe('completed');
    expect(estadoReferencia({ status: 'nsfw' })).toBe('failed');
    expect(estadoReferencia({ status: 'in_progress' })).toBe('en_curso');
    expect(estadoReferencia({ status: 'queued', thumbnail_url: 'https://x/y.jpg' })).toBe('en_curso');
    expect(estadoReferencia({ thumbnail_url: 'https://x/y.jpg' })).toBe('completed');
    expect(estadoReferencia({})).toBe('en_curso');
  });
});
