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

describe('trùng số văn bản', () => {
  const b = (x) => ({ so_bb: '20/BBTN-X', ngay_ban_hanh: '2026-01-07', ngay_tn: '2025-12-15', ...x });
  it('cùng số chỉ trùng khi cùng năm ban hành; thiếu ngày ban hành thì so ngày thí nghiệm', () => {
    expect(O.cungSo(b(), b({ so_bb: ' 20 / bbtn-x' }))).toBe(true);
    expect(O.cungSo(b(), b({ ngay_ban_hanh: '2027-01-07', ngay_tn: '2026-12-20' }))).toBe(false);
    expect(O.cungSo(b(), b({ ngay_ban_hanh: '' }))).toBe(true);
    expect(O.cungSo(b(), b({ ngay_ban_hanh: '', ngay_tn: '2026-12-20' }))).toBe(false);
    expect(O.cungSo(b({ so_bb: '' }), b({ so_bb: '' }))).toBe(false);
  });
  it('thay kết quả: cập nhật, trả lại lần thí nghiệm trước, không đụng lần mới hơn và dụng cụ hỏng', () => {
    globalThis.addMonthsIso = I.addMonthsIso;
    const dc = (id, ngay, tt = 'dang_dung') => ({ id, loai: 'SAO_CD', ngay_tn_gan_nhat: ngay, trang_thai: tt });
    const map = Object.fromEntries([dc('A', '2026-06-01'), dc('B', '2026-06-01'), dc('C', '2026-12-01'), dc('D', '2026-06-01', 'hu_hong'), dc('E', '', 'chua_tn'), dc('F', '2026-06-01')].map((d) => [d.id, d]));
    const kq = (id, k = 'dat') => ({ dung_cu_id: id, ket_qua: k });
    const out = O.replacePatches('2026-06-01', '2026-06-01', ['A', 'B', 'C', 'D', 'F'].map((x) => kq(x)), [kq('A', 'khong_dat'), kq('C', 'khong_dat'), kq('D'), kq('E')], { B: [{ ngay: '2025-06-01', ket_qua: 'dat' }] }, map, { SAO_CD: { chu_ky_thang: 12 } });
    expect(out).toEqual([
      { id: 'A', ngay_tn_gan_nhat: '2026-06-01', ngay_tn_tiep: '2027-06-01', trang_thai: 'khong_dat' },
      { id: 'B', ngay_tn_gan_nhat: '2025-06-01', ngay_tn_tiep: '2026-06-01', trang_thai: 'dang_dung' },
      { id: 'F', ngay_tn_gan_nhat: '', ngay_tn_tiep: '', trang_thai: 'chua_tn' },
      { id: 'E', ngay_tn_gan_nhat: '2026-06-01', ngay_tn_tiep: '2027-06-01', trang_thai: 'dang_dung' }]);
  });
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
