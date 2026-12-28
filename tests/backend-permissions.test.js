import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../backend/Permissions.js');

const u = (roles, extra = {}) => ({ roles: P.parseRoles(roles), ...extra });

describe('parseRoles', () => {
  it('accepts comma/space separated, any case, drops unknown and duplicates', () => {
    expect(P.parseRoles('admin, kdv;NTN  foo KDV')).toEqual(['ADMIN', 'KDV', 'NTN']);
    expect(P.parseRoles(['qldcat'])).toEqual(['QLDCAT']);
    expect(P.parseRoles('')).toEqual([]);
  });
});

describe('permission matrix (Spec mục II.2, quyết định 25/12)', () => {
  const matrix = {
    ADMIN:  { read: 1, 'dangky.write': 1, 'dexuat.write': 1, 'dungcu.write': 1, 'bbtn.write': 1, 'bbkd.write': 1, 'cnkd.write': 1, admin: 1 },
    KDV:    { read: 1, 'dangky.write': 1, 'dexuat.write': 1, 'dungcu.write': 1, 'bbtn.write': 1, 'bbkd.write': 1, 'cnkd.write': 1, admin: 0 },
    NTN:    { read: 1, 'dangky.write': 1, 'dexuat.write': 1, 'dungcu.write': 1, 'bbtn.write': 1, 'bbkd.write': 0, 'cnkd.write': 0, admin: 0 },
    QLDCAT: { read: 1, 'dangky.write': 1, 'dexuat.write': 1, 'dungcu.write': 1, 'bbtn.write': 0, 'bbkd.write': 0, 'cnkd.write': 0, admin: 0 }
  };
  for (const [role, perms] of Object.entries(matrix)) {
    for (const [perm, allowed] of Object.entries(perms)) {
      it(`${role} ${allowed ? 'can' : 'cannot'} ${perm}`, () => {
        expect(P.can(u(role), perm)).toBe(Boolean(allowed));
      });
    }
  }
  it('only Kiểm định viên (and Admin) may issue BBKĐ/CNKĐ', () => {
    expect(P.can(u('NTN'), 'bbkd.write')).toBe(false);
    expect(P.can(u('NTN,QLDCAT'), 'cnkd.write')).toBe(false);
    expect(P.can(u('NTN,KDV'), 'cnkd.write')).toBe(true);
  });
  it('denies users without roles and unknown permissions', () => {
    expect(P.can(u(''), 'read')).toBe(false);
    expect(P.can(u('ADMIN'), 'nope')).toBe(false);
    expect(P.can(null, 'read')).toBe(false);
  });
  it('permsOf lists what the user may do', () => {
    expect(P.permsOf(u('QLDCAT'))).toEqual(['read', 'dangky.write', 'dexuat.write', 'dungcu.write']);
  });
});

describe('scopeUnits', () => {
  const pc = [
    { don_vi_tn: 'SCTNĐLĐ', don_vi_ql: 'ĐZLH' },
    { don_vi_tn: 'SCTNĐLĐ', don_vi_ql: 'TTLĐHT' },
    { don_vi_tn: 'TNĐKH', don_vi_ql: 'ĐZPR' }
  ];
  it('admin sees everything', () => {
    expect(P.scopeUnits(u('ADMIN'), pc)).toBe('*');
  });
  it('testers see units assigned to their testing unit', () => {
    expect(P.scopeUnits(u('NTN', { don_vi_tn: 'SCTNĐLĐ' }), pc)).toEqual(['ĐZLH', 'TTLĐHT']);
    expect(P.scopeUnits(u('KDV', { don_vi_tn: 'TNĐKH' }), pc)).toEqual(['ĐZPR']);
  });
  it('DCAT managers see only their own unit', () => {
    expect(P.scopeUnits(u('QLDCAT', { don_vi_ql: 'TTLĐTC', don_vi_tn: 'SCTNĐLĐ' }), pc)).toEqual(['TTLĐTC']);
  });
  it('multiple roles union their scopes without duplicates', () => {
    expect(P.scopeUnits(u('NTN,QLDCAT', { don_vi_tn: 'TNĐKH', don_vi_ql: 'ĐZPR' }), pc)).toEqual(['ĐZPR']);
  });
  it('inScope', () => {
    expect(P.inScope('*', 'X')).toBe(true);
    expect(P.inScope(['A'], 'A')).toBe(true);
    expect(P.inScope(['A'], 'B')).toBe(false);
    expect(P.inScope([], 'A')).toBe(false);
  });
});

describe('validateUserInput', () => {
  const known = { donViTn: ['SCTNĐLĐ'], donViQl: ['ĐZLH'] };
  it('accepts a valid tester', () => {
    expect(P.validateUserInput({ email: 'a@b.vn', roles: ['NTN'], don_vi_tn: 'SCTNĐLĐ' }, known)).toEqual([]);
  });
  it('requires testing unit for KDV/NTN and management unit for QLDCAT', () => {
    expect(P.validateUserInput({ email: 'a@b.vn', roles: ['KDV'] }, known).join()).toMatch(/đơn vị thí nghiệm/);
    expect(P.validateUserInput({ email: 'a@b.vn', roles: ['QLDCAT'] }, known).join()).toMatch(/đơn vị quản lý/);
  });
  it('rejects bad email, empty roles, unknown units', () => {
    const errs = P.validateUserInput({ email: 'x', roles: [], don_vi_tn: 'ZZ', don_vi_ql: 'YY' }, known);
    expect(errs).toHaveLength(4);
  });
  it('admin needs no unit', () => {
    expect(P.validateUserInput({ email: 'a@b.vn', roles: 'ADMIN' }, known)).toEqual([]);
  });
});

describe('checkTokenClaims', () => {
  const ok = { aud: 'cid', iss: 'https://accounts.google.com', exp: '2000', email: 'A@B.vn', email_verified: 'true', name: 'A' };
  it('returns normalized claims for a valid token', () => {
    expect(P.checkTokenClaims(ok, 'cid', 1000)).toEqual({ email: 'a@b.vn', name: 'A', exp: 2000 });
  });
  it.each([
    ['wrong audience', { ...ok, aud: 'other' }],
    ['wrong issuer', { ...ok, iss: 'evil.com' }],
    ['expired', { ...ok, exp: '999' }],
    ['unverified email', { ...ok, email_verified: 'false' }]
  ])('rejects %s', (_, info) => {
    expect(() => P.checkTokenClaims(info, 'cid', 1000)).toThrow();
  });
  it('refuses when server has no client id configured', () => {
    expect(() => P.checkTokenClaims(ok, '', 1000)).toThrow(/GOOGLE_CLIENT_ID/);
  });
});
