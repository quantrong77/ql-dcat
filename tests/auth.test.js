import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearIdToken, decodeJwt, getIdToken, setIdToken } from '../src/auth.js';
import { AUTH_EXPIRED_EVENT, call } from '../src/api.js';

const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const jwt = (claims) => `h.${b64url(claims)}.s`;

afterEach(() => { clearIdToken(); vi.unstubAllGlobals(); });

describe('auth token storage', () => {
  it('decodes UTF-8 payloads', () => {
    expect(decodeJwt(jwt({ name: 'Trọng Hoàng', exp: 1 }))).toEqual({ name: 'Trọng Hoàng', exp: 1 });
    expect(decodeJwt('garbage')).toBeNull();
  });
  it('returns a fresh token and drops an expired one', () => {
    const fresh = jwt({ exp: Math.floor(Date.now() / 1000) + 3600 });
    setIdToken(fresh);
    expect(getIdToken()).toBe(fresh);
    setIdToken(jwt({ exp: Math.floor(Date.now() / 1000) + 10 }));
    expect(getIdToken()).toBeNull();
    expect(sessionStorage.getItem('qldcat.idToken')).toBeNull();
  });
});

describe('call() on expired session', () => {
  it('clears the token and announces expiry', async () => {
    setIdToken(jwt({ exp: Math.floor(Date.now() / 1000) + 3600 }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ ok: false, error: { code: 'UNAUTHENTICATED', message: 'Hết hạn.' } }) }));
    const heard = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, heard, { once: true });
    await expect(call('me')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(getIdToken()).toBeNull();
    expect(heard).toHaveBeenCalledOnce();
  });
  it('maps network failures to a readable error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(call('ping')).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
