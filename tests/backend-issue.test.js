import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const P = require('../backend/Permissions.js');
const C = require('../backend/Catalog.js');
Object.assign(globalThis, { str_: C.str_ || ((v) => (v == null ? '' : String(v).trim())), inScope: P.inScope, MAU_BIEN_BAN: ['BBTN_GUB', 'BBTN_THAM', 'BBTN_GHE', 'BBTN_DAY', 'BBKD_SAO'] });
const I = require('../backend/Issue.js');

const loaiMap = { GANG: { ma: 'GANG', chu_ky_thang: 6, mau_bien_ban: 'BBTN_GUB' }, SAO_CD: { ma: 'SAO_CD', chu_ky_thang: 12, mau_bien_ban: 'BBKD_SAO' } };
const dungCu = {
  'DC-1': { id: 'DC-1', ma_hieu: 'G-01', loai: 'GANG', don_vi_ql: 'U1', trang_thai: 'dang_dung' },
  'DC-2': { id: 'DC-2', ma_hieu: 'G-02', loai: 'GANG', don_vi_ql: 'U1', trang_thai: 'da_huy' },
  'DC-3': { id: 'DC-3', ma_hieu: 'S-01', loai: 'SAO_CD', don_vi_ql: 'U1', trang_thai: 'chua_tn' },
  'DC-4': { id: 'DC-4', ma_hieu: 'G-09', loai: 'GANG', don_vi_ql: 'U2', trang_thai: 'dang_dung' }
};
const ctx = (extra = {}) => ({ existing: null, scope: ['U1'], donVi: ['U1', 'U2'], loaiMap, dungCu, perms: ['bbtn.write'], ...extra });
const draft = (extra = {}) => ({ loai_bb: 'BBTN_GUB', don_vi_ql: 'U1', ngay_tn: '2026-12-10', items: [{ dung_cu_id: 'DC-1', ket_qua: 'dat' }], ...extra });

describe('numbering', () => {
  it('parses and continues the yearly sequence of one code', () => {
    expect(I.parseSo('541/BBTN-SCTNĐ3')).toEqual({ n: 541, kyHieu: 'BBTN-SCTNĐ3' });
    expect(I.parseSo('   /BBTN').n).toBe(0);
    const used = [{ so: '540/BBTN-SCTNĐ3', ngay: '2026-06-15' }, { so: '541/BBTN-SCTNĐ3', ngay: '2026-06-20' },
      { so: '900/BBTN-SCTNĐ3', ngay: '2025-12-01' }, { so: '7/GCN-SCTNĐ3', ngay: '2026-06-20' }];
    expect(I.nextSo(used, 'BBTN-SCTNĐ3', 2026)).toBe('542/BBTN-SCTNĐ3');
    expect(I.nextSo(used, 'BBTN-SCTNĐ3', 2027)).toBe('1/BBTN-SCTNĐ3');
    expect(I.nextSo(used, 'GCN-SCTNĐ3', 2026)).toBe('8/GCN-SCTNĐ3');
  });
  it('adds months clamping to the month end', () => {
    expect(I.addMonthsIso('2026-08-31', 6)).toBe('2027-02-28');
    expect(I.addMonthsIso('2026-12-10', 12)).toBe('2027-12-10');
    expect(I.addMonthsIso('', 6)).toBe('');
  });
});

describe('validateBienBanDraft', () => {
  it('accepts a valid draft', () => {
    expect(I.validateBienBanDraft(draft(), ctx())).toEqual([]);
  });
  it.each([
    [draft({ loai_bb: 'XX' }), {}, 'loại biên bản'],
    [draft({ don_vi_ql: 'U2' }), {}, 'ngoài phạm vi'],
    [draft({ ngay_tn: '10/12/2026' }), {}, 'ngày thí nghiệm'],
    [draft({ do_am: 120 }), {}, 'Độ ẩm'],
    [draft({ items: [{ dung_cu_id: 'DC-2' }] }), {}, 'đã hủy'],
    [draft({ items: [{ dung_cu_id: 'DC-4' }] }), {}, 'không thuộc đơn vị'],
    [draft({ items: [{ dung_cu_id: 'DC-3' }] }), {}, 'không thuộc loại'],
    [draft({ items: [{ dung_cu_id: 'DC-1' }, { dung_cu_id: 'DC-1' }] }), {}, 'hai lần'],
    [draft({ items: [{ dung_cu_id: 'DC-1', ket_qua: 'ok' }] }), {}, 'kết quả không hợp lệ'],
    [draft({ loai_bb: 'BBKD_SAO', items: [] }), {}, 'Kiểm định viên'],
    [draft(), { existing: { trang_thai: 'ban_hanh', loai_bb: 'BBTN_GUB', don_vi_ql: 'U1' } }, 'đã ban hành']
  ])('rejects %#', (input, extra, msg) => {
    expect(I.validateBienBanDraft(input, ctx(extra)).join(' ')).toContain(msg);
  });
  it('keeps type and unit of an existing draft', () => {
    const existing = { trang_thai: 'nhap', loai_bb: 'BBTN_GUB', don_vi_ql: 'U1' };
    expect(I.validateBienBanDraft(draft({ loai_bb: 'BBKD_SAO', don_vi_ql: 'U2' }), ctx({ existing }))).toEqual([]);
  });
  it('lets an inspector draft a pole report', () => {
    const input = draft({ loai_bb: 'BBKD_SAO', items: [{ dung_cu_id: 'DC-3', ket_qua: 'dat' }] });
    expect(I.validateBienBanDraft(input, ctx({ perms: ['bbtn.write', 'bbkd.write'] }))).toEqual([]);
  });
});

describe('validateIssue', () => {
  const bb = { id: 'BB-1', trang_thai: 'nhap', ngay_tn: '2026-12-10' };
  const items = [{ ma_hieu: 'G-01', ket_qua: 'dat' }];
  const input = { so_bb: '571/BBTN-SCTNĐ3', ngay_ban_hanh: '2026-12-12' };
  it('accepts a complete draft with a free number', () => {
    expect(I.validateIssue(bb, items, input, [{ id: 'BB-0', so: '571/BBTN-SCTNĐ3', ngay: '2025-03-01' }])).toEqual([]);
  });
  it('rejects missing results, bad numbers, early dates and reused numbers', () => {
    expect(I.validateIssue(bb, [{ ma_hieu: 'G-01', ket_qua: '' }], input, []).join(' ')).toContain('Chưa nhập kết quả: G-01');
    expect(I.validateIssue(bb, items, { ...input, so_bb: 'abc' }, []).join(' ')).toContain('Số biên bản');
    expect(I.validateIssue(bb, items, { ...input, ngay_ban_hanh: '2026-12-01' }, []).join(' ')).toContain('trước ngày thí nghiệm');
    expect(I.validateIssue(bb, items, input, [{ id: 'BB-9', so: '571/BBTN-SCTNĐ3', ngay: '2026-01-05' }]).join(' ')).toContain('đã cấp');
    expect(I.validateIssue({ ...bb, trang_thai: 'ban_hanh' }, items, input, [])).toEqual(['Biên bản đã ban hành.']);
  });
});

describe('issuePatches', () => {
  it('sets last/next test dates and status, skipping cancelled and newer results', () => {
    const dc = { ...dungCu, 'DC-5': { id: 'DC-5', loai: 'GANG', ngay_tn_gan_nhat: '2027-01-01' } };
    const items = ['DC-1', 'DC-2', 'DC-3', 'DC-5'].map((id, i) => ({ dung_cu_id: id, ket_qua: i === 2 ? 'khong_dat' : 'dat' }));
    expect(I.issuePatches({ ngay_tn: '2026-12-10' }, items, dc, loaiMap)).toEqual([
      { id: 'DC-1', ngay_tn_gan_nhat: '2026-12-10', ngay_tn_tiep: '2027-06-10', trang_thai: 'dang_dung' },
      { id: 'DC-3', ngay_tn_gan_nhat: '2026-12-10', ngay_tn_tiep: '2027-12-10', trang_thai: 'khong_dat' }
    ]);
  });
  it('needs inspector rights for pole reports only', () => {
    expect(I.bbWritePerm('BBKD_SAO')).toBe('bbkd.write');
    expect(I.bbWritePerm('BBTN_THAM')).toBe('bbtn.write');
  });
});
