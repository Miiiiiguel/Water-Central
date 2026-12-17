import { afterEach, describe, expect, it } from 'vitest';
import { clonarVoz, hablar, pcmAWav, revisarVoz, segundosDe, textoDelGuion } from './voz';
import { duracionConVoz, entradaVideo, promptVideo } from './plan';

describe('mi voz', () => {
  afterEach(() => {
    delete process.env.ELEVENLABS_API_KEY;
  });

  it('le pone la cabecera WAV al PCM y calcula la duración', () => {
    const pcm = Buffer.alloc(24_000 * 2 * 3); // 3 s
    const wav = pcmAWav(pcm);
    expect(wav.subarray(0, 4).toString()).toBe('RIFF');
    expect(wav.subarray(8, 12).toString()).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(24_000);
    expect(wav.readUInt32LE(40)).toBe(pcm.length);
    expect(segundosDe(pcm)).toBe(3);
  });

  it('lee las frases del guion y el cierre, sin marcadores', () => {
    const t = textoDelGuion({ escenas: [{ voz: 'Mira esto.' }, { voz: 'Cuesta [precio].' }], llamado_a_la_accion: 'Toca el carrito.' });
    expect(t).toBe('Mira esto. Cuesta . Toca el carrito.');
  });

  it('clona la voz con la llave sólo del servidor', async () => {
    process.env.ELEVENLABS_API_KEY = 'k';
    let enviado: RequestInit | undefined;
    const f = (async (_u: string, init: RequestInit) => {
      enviado = init;
      return new Response(JSON.stringify({ voice_id: 'abc123def456' }));
    }) as unknown as typeof fetch;
    expect(await clonarVoz('Julián', Buffer.alloc(30_000), 'audio/mpeg', f)).toBe('abc123def456');
    expect((enviado!.headers as Record<string, string>)['xi-api-key']).toBe('k');
    expect(enviado!.body).toBeInstanceOf(FormData);
  });

  it('el guion leído sale en WAV con su duración', async () => {
    process.env.ELEVENLABS_API_KEY = 'k';
    const f = (async () => new Response(new Uint8Array(24_000 * 2 * 5))) as unknown as typeof fetch;
    const r = await hablar('abc123def456', 'Hola', 'es', f);
    expect(r.segundos).toBe(5);
    expect(r.wav.subarray(0, 4).toString()).toBe('RIFF');
  });

  it('con voz el video dura lo del audio y lo lleva como referencia', () => {
    expect(duracionConVoz(12.2)).toBe(13);
    expect(duracionConVoz(1)).toBe(4);
    expect(duracionConVoz(40)).toBe(30);
    expect(entradaVideo({ prompt: 'p', imagenes: ['a'], duracion: 10, resolucion: '720p', audios: ['https://x/v.wav'] })).toMatchObject({ audio_urls: ['https://x/v.wav'] });
    const g = { gancho: 'g', formato: 'f', escenas: [{ segundos: '0-3', visual: 'v', voz: 'hola', texto_pantalla: '' }], llamado_a_la_accion: 'c', duracion_segundos: 10 };
    expect(promptVideo({ guion: g, presentador: '', conRetrato: true, conProducto: false, producto: 'x', idioma: 'es', conVoz: true })).toContain('reference audio');
  });
});

describe('sincronizar los labios', async () => {
  const { sincronizar, estadoLabios, usdLabios, hayLabios } = await import('./labios');
  afterEach(() => {
    delete process.env.SYNC_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;
  });
  it('usa ElevenLabs cuando está su llave, y lee su estado', async () => {
    process.env.ELEVENLABS_API_KEY = 'e';
    process.env.SYNC_API_KEY = 's';
    let form: FormData | null = null;
    const crear = (async (_u: string, init: RequestInit) => {
      form = init.body as FormData;
      return new Response(JSON.stringify({ lipsync_id: 'lip_abcdef', status: 'preparing' }), { status: 202 });
    }) as unknown as typeof fetch;
    expect(await sincronizar('https://x/v.mp4', 'https://x/a.wav', 'k', crear)).toBe('el:lip_abcdef');
    expect(form!.get('video_url')).toBe('https://x/v.mp4');
    expect(form!.get('audio_url')).toBe('https://x/a.wav');
    const listo = (async () => new Response(JSON.stringify({ status: 'completed', outputs: { synced_video: 'https://x/sync.mp4' } }))) as unknown as typeof fetch;
    expect(await estadoLabios('el:lip_abcdef', listo)).toEqual({ estado: 'listo', url: 'https://x/sync.mp4', motivo: null });
    const fallo = (async () => new Response(JSON.stringify({ status: 'failed', error: { code: 'no_audio', message: 'sin audio' } }))) as unknown as typeof fetch;
    expect(await estadoLabios('el:lip_abcdef', fallo)).toMatchObject({ estado: 'fallo', motivo: 'sin audio' });
  });
  it('manda el video y el audio a Sync con la llave del servidor', async () => {
    process.env.SYNC_API_KEY = 's';
    expect(hayLabios()).toBe(true);
    let cuerpo: Record<string, unknown> = {};
    let cabeceras: Record<string, string> = {};
    const f = (async (_u: string, init: RequestInit) => {
      cuerpo = JSON.parse(String(init.body));
      cabeceras = init.headers as Record<string, string>;
      return new Response(JSON.stringify({ id: 'gen_123456', status: 'PENDING' }), { status: 201 });
    }) as unknown as typeof fetch;
    expect(await sincronizar('https://x/v.mp4', 'https://x/a.wav', 'k1', f)).toBe('sy:gen_123456');
    expect(cabeceras['x-api-key']).toBe('s');
    expect(cuerpo).toMatchObject({ model: 'lipsync-2', input: [{ type: 'video', url: 'https://x/v.mp4' }, { type: 'audio', url: 'https://x/a.wav' }] });
  });
  it('lee el estado y cobra por segundo', async () => {
    process.env.SYNC_API_KEY = 's';
    const respuesta = (status: string, outputUrl: string | null = null) => (async () => new Response(JSON.stringify({ status, outputUrl }))) as unknown as typeof fetch;
    expect((await estadoLabios('sy:gen_123456', respuesta('PROCESSING'))).estado).toBe('en_proceso');
    expect(await estadoLabios('sy:gen_123456', respuesta('COMPLETED', 'https://x/out.mp4'))).toEqual({ estado: 'listo', url: 'https://x/out.mp4', motivo: null });
    expect((await estadoLabios('sy:gen_123456', respuesta('FAILED'))).estado).toBe('fallo');
    expect(usdLabios(15)).toBeCloseTo(0.75, 9);
  });
});

describe('revisar la llave de voz', () => {
  const antes = process.env.ELEVENLABS_API_KEY;
  afterEach(() => {
    process.env.ELEVENLABS_API_KEY = antes;
  });

  it('sin llave no llama a nadie', async () => {
    delete process.env.ELEVENLABS_API_KEY;
    const f = (() => {
      throw new Error('no debía llamar');
    }) as unknown as typeof fetch;
    expect(await revisarVoz(f)).toEqual({ conectado: false, detalle: 'sin llave (ELEVENLABS_API_KEY)' });
  });

  it('dice si la llave responde, si la rechazan o si le falta un permiso', async () => {
    process.env.ELEVENLABS_API_KEY = 'k';
    const ok = (async () => new Response('{"voices":[]}', { status: 200 })) as unknown as typeof fetch;
    expect((await revisarVoz(ok)).conectado).toBe(true);
    const mala = (async () => new Response('{"detail":{"status":"invalid_api_key","message":"Invalid API key"}}', { status: 401 })) as unknown as typeof fetch;
    expect(await revisarVoz(mala)).toEqual({ conectado: false, detalle: 'la llave fue rechazada (401)' });
    const permiso = (async () => new Response('{"detail":{"status":"missing_permissions","message":"The API key you used is missing the permission voices_read"}}', { status: 401 })) as unknown as typeof fetch;
    expect((await revisarVoz(permiso)).detalle).toContain('falta un permiso');
  });
});
