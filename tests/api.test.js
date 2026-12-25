import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, call } from '../src/api.js';

afterEach(() => vi.unstubAllGlobals());

describe('call', () => {
  it('sends action, payload, and idToken and returns data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ ok: true, data: { pong: true } }) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(call('ping', { n: 1 })).resolves.toEqual({ pong: true });
    expect(fetchMock).toHaveBeenCalledWith('', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'ping', payload: { n: 1 }, idToken: null })
    });
  });
  it('throws ApiError for an API error response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ ok: false, error: { code: 'NOPE', message: 'Không được.' } }) }));
    await expect(call('bad')).rejects.toMatchObject({ name: 'ApiError', code: 'NOPE', message: 'Không được.' });
    expect(ApiError).toBeTypeOf('function');
  });
});
