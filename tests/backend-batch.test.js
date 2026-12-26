import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createSim, fakeToken } = require('../e2e/gas-sim.cjs');

const post = (sim, body) => JSON.parse(sim.post(JSON.stringify(body)));

describe('batch requests and sheet caching', () => {
  it('runs several actions in one request with per-call permissions', () => {
    const sim = createSim({ adminEmail: 'admin@example.com' });
    sim.insert('Users', [{ email: 'ql@example.com', ho_ten: 'Quản Lý', roles: 'QLDCAT', don_vi_tn: '', don_vi_ql: 'ĐZLH', active: true }]);
    const res = post(sim, { action: 'batch', idToken: fakeToken('ql@example.com'), calls: [{ action: 'me' }, { action: 'users.list' }, { action: 'nope' }, { action: 'batch' }] });
    expect(res.ok).toBe(true);
    expect(res.data[0]).toMatchObject({ ok: true, data: { email: 'ql@example.com', scope: ['ĐZLH'] } });
    expect(res.data[1]).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(res.data[2]).toMatchObject({ ok: false, error: { code: 'UNKNOWN_ACTION' } });
    expect(res.data[3]).toMatchObject({ ok: false, error: { code: 'BAD_REQUEST' } });
    expect(post(sim, { action: 'batch', idToken: 'bad', calls: [{ action: 'me' }] })).toMatchObject({ ok: false, error: { code: 'UNAUTHENTICATED' } });
    expect(post(sim, { action: 'batch', idToken: fakeToken('ql@example.com'), calls: [] })).toMatchObject({ ok: false, error: { code: 'BAD_REQUEST' } });
  });

  it('sees its own writes straight away despite the cache', () => {
    const sim = createSim({ adminEmail: 'admin@example.com' });
    const tok = fakeToken('admin@example.com');
    expect(post(sim, { action: 'me', idToken: tok }).ok).toBe(true);
    const before = post(sim, { action: 'users.list', idToken: tok }).data.length;
    const res = post(sim, { action: 'batch', idToken: tok, calls: [
      { action: 'users.save', payload: { email: 'moi@example.com', ho_ten: 'Người Mới', roles: ['NTN'], don_vi_tn: 'SCTNĐLĐ', active: true } },
      { action: 'users.list' }
    ] });
    expect(res.data[0].ok).toBe(true);
    expect(res.data[1].data).toHaveLength(before + 1);
    expect(post(sim, { action: 'me', idToken: fakeToken('moi@example.com') })).toMatchObject({ ok: true, data: { ho_ten: 'Người Mới' } });
  });
});
