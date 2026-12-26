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

describe('call batching', () => {
  it('sends calls made together as one batch and shares identical reads', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: async () => ({ ok: true, data: [
      { ok: true, data: 'dm' }, { ok: true, data: [1] }, { ok: false, error: { code: 'FORBIDDEN', message: 'Không có quyền.' } }
    ] }) });
    vi.stubGlobal('fetch', fetchMock);
    const all = Promise.allSettled([call('danhmuc.get'), call('bienban.list'), call('danhmuc.get'), call('users.list')]);
    const [a, b, c, d] = await all;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.action).toBe('batch');
    expect(body.calls.map((x) => x.action)).toEqual(['danhmuc.get', 'bienban.list', 'users.list']);
    expect([a.value, b.value, c.value]).toEqual(['dm', [1], 'dm']);
    expect(d.reason).toMatchObject({ name: 'ApiError', code: 'FORBIDDEN' });
  });
  it('falls back to single calls when the server has no batch action', async () => {
    const fetchMock = vi.fn(async (url, o) => {
      const b = JSON.parse(o.body);
      return { json: async () => (b.action === 'batch' ? { ok: false, error: { code: 'UNKNOWN_ACTION', message: 'x' } } : { ok: true, data: b.action }) };
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(Promise.all([call('me'), call('dot.list')])).resolves.toEqual(['me', 'dot.list']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
