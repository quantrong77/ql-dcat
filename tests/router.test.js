import { describe, expect, it } from 'vitest';
import { parseRoute } from '../src/router.js';

describe('parseRoute', () => {
  it.each([
    ['#/', 'dashboard', {}],
    ['#/thiet-bi', 'thietbi', {}],
    ['#/ra-doi-ma', 'thietbi', { ra: true }],
    ['#/ra-doi-ma/dv-01', 'thietbi', { ra: true, donVi: 'dv-01' }],
    ['#/thiet-bi/dv-01', 'thietbi', { donVi: 'dv-01' }],
    ['#/thiet-bi/dv-01/DC-9', 'thietbi', { donVi: 'dv-01', toolId: 'DC-9' }],
    ['#/ke-hoach', 'kehoach', {}],
    ['#/ban-hanh', 'banhanh', {}],
    ['#/ban-hanh/bb-7', 'banhanh', { id: 'bb-7' }],
    ['#/cap-giay', 'giaycn', { cap: true }],
    ['#/giay-cn', 'giaycn', {}],
    ['#/giay-cn/GCN-1', 'giaycn', { id: 'GCN-1' }],
    ['#/hien-truong', 'hientruong', {}],
    ['#/tra-cuu/bb-8', 'tracuu', { id: 'bb-8' }],
    ['#/huong-dan', 'huongdan', {}],
    ['#/huong-dan/9-qu%E1%BA%A3n-tr%E1%BB%8B', 'huongdan', { muc: '9-quản-trị' }],
    ['#/khong-co', 'notfound', {}]
  ])('%s', (hash, name, params) => expect(parseRoute(hash)).toEqual({ name, params }));
  it('decodes route params', () => expect(parseRoute('#/thiet-bi/Điện%20lực')).toEqual({ name: 'thietbi', params: { donVi: 'Điện lực' } }));
});

describe('malformed hash', () => {
  it('does not throw on bad percent-encoding', () => {
    expect(parseRoute('#/tra-cuu/%E0')).toEqual({ name: 'tracuu', params: { id: '%E0' } });
  });
});
