import { describe, expect, it } from 'vitest';
describe('listarReferencias', () => {
  it('lee la lista venga como arreglo o dentro de items', async () => {
    process.env.HIGGSFIELD_API_KEY = process.env.HIGGSFIELD_API_KEY || 'k:s';
    const { listarReferencias } = await import('./higgsfield');
    const resp = (b: unknown) => (async () => new Response(JSON.stringify(b), { status: 200 })) as unknown as typeof fetch;
    expect((await listarReferencias(resp([{ id: 'abc12345', name: 'Julián', status: 'completed' }])))[0].name).toBe('Julián');
    expect((await listarReferencias(resp({ items: [{ id: 'abc12345', status: 'completed' }] })))[0].name).toBe('Avatar');
  });
});
