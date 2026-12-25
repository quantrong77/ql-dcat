import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const P = require('../backend/Permissions.js');
Object.assign(globalThis, { str_: (v) => (v == null ? '' : String(v).trim()), inScope: P.inScope, MAU_BIEN_BAN: [] });
const I = require('../backend/Issue.js');
Object.assign(globalThis, { bbWritePerm: I.bbWritePerm, isIso_: (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) });
const O = require('../backend/OldBB.js');

const loaiMap = { GANG: { ma: 'GANG' }, SAO_CD: { ma: 'SAO_CD' } };
const dungCu = { 'DC-1': { id: 'DC-1', don_vi_ql: 'U1' }, 'DC-9': { id: 'DC-9', don_vi_ql: 'U2' } };
const ctx = (x = {}) => ({ scope: ['U1'], loaiMap, dungCu, perms: ['bbtn.write'], ...x });
const input = (x = {}) => ({
  mode: 'new', meta: { don_vi_ql: 'U1', loai_bb: 'BBTN_GUB', ngay_tn: '2026-06-05', so_bb: '540/BBTN-SCTNĐ3' },
  items: [{ dung_cu_id: 'DC-1', ket_qua: 'dat' }, { dung_cu_id: '', ma_hieu: 'G-NEW-01', loai: 'GANG', ket_qua: 'khong_dat', nguyen_nhan: 'Thủng' }],
  ...x
});

describe('validateImport', () => {
  it('accepts a new report with existing and new tools', () => {
    expect(O.validateImport(input(), ctx())).toEqual([]);
  });
  it('accepts a report with only a file (no results)', () => {
    expect(O.validateImport(input({ items: [] }), ctx())).toEqual([]);
  });
  it('checks unit scope, type and permission', () => {
    expect(O.validateImport(input({ meta: { ...input().meta, don_vi_ql: 'U2' } }), ctx())[0]).toMatch(/ngoài phạm vi/);
    expect(O.validateImport(input({ meta: { ...input().meta, loai_bb: 'X' } }), ctx())).toContain('Chọn loại biên bản.');
    expect(O.validateImport(input({ meta: { ...input().meta, loai_bb: 'BBKD_SAO' } }), ctx())).toContain('Bạn không có quyền nạp loại biên bản này.');
    expect(O.validateImport(input({ meta: { ...input().meta, loai_bb: 'BBKD_SAO' } }), ctx({ perms: ['bbtn.write', 'bbkd.write'] }))).toEqual([]);
    expect(O.validateImport(input({ meta: { ...input().meta, ngay_tn: '05/06/2026' } }), ctx())).toContain('Nhập ngày thí nghiệm.');
  });
  it('checks rows', () => {
    const bad = O.validateImport(input({ items: [
      { dung_cu_id: 'DC-9', ket_qua: 'dat' },
      { dung_cu_id: 'DC-X' },
      { dung_cu_id: '', ma_hieu: 'A-1', loai: '' },
      { dung_cu_id: '', ma_hieu: 'B-1', loai: 'GANG' }, { dung_cu_id: '', ma_hieu: 'b-1', loai: 'GANG' },
      { dung_cu_id: 'DC-1', ket_qua: 'ok' }
    ] }), ctx());
    expect(bad.join(' ')).toMatch(/Dòng 1 .*đơn vị khác/);
    expect(bad.join(' ')).toMatch(/Dòng 2 .*không thấy dụng cụ/);
    expect(bad.join(' ')).toMatch(/Dòng 3 .*chưa chọn loại/);
    expect(bad.join(' ')).toMatch(/Dòng 5 .*trùng mã/);
    expect(bad.join(' ')).toMatch(/Dòng 6 .*kết quả không hợp lệ/);
  });
  it('only needs the target when attaching files', () => {
    expect(O.validateImport({ mode: 'attach', id: 'BB-1' }, ctx())).toEqual([]);
    expect(O.validateImport({ mode: 'attach' }, ctx())).toEqual(['Thiếu biên bản cần gắn file.']);
    expect(O.validateImport({ mode: 'x' }, ctx())).toEqual(['Cách nạp không hợp lệ.']);
  });
});
