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

describe('dates', () => {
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
  const input = { ngay_ban_hanh: '2026-12-12' };
  it('accepts a complete draft without a number (D-Office numbers it)', () => {
    expect(I.validateIssue(bb, items, input)).toEqual([]);
  });
  it('rejects missing results, missing or early dates and issued reports', () => {
    expect(I.validateIssue(bb, [{ ma_hieu: 'G-01', ket_qua: '' }], input).join(' ')).toContain('Chưa nhập kết quả: G-01');
    expect(I.validateIssue(bb, items, {}).join(' ')).toContain('ngày ban hành');
    expect(I.validateIssue(bb, items, { ngay_ban_hanh: '2026-12-01' }).join(' ')).toContain('trước ngày thí nghiệm');
    expect(I.validateIssue({ ...bb, trang_thai: 'ban_hanh' }, items, input)).toEqual(['Biên bản đã ban hành.']);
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

describe('signed copy from D-Office', () => {
  const bb = { id: 'BB-1', trang_thai: 'ban_hanh', ngay_tn: '2026-12-10' };
  it('accepts the number and date stamped by D-Office', () => {
    expect(I.validateSigned(bb, { so_bb: '1853/BBTN-SCTNĐ3', ngay_ban_hanh: '2026-12-14' })).toEqual([]);
  });
  it('rejects drafts, bad numbers and early dates', () => {
    expect(I.validateSigned({ ...bb, trang_thai: 'nhap' }, {})).toEqual(['Chỉ nạp bản đã ký cho biên bản đã ban hành.']);
    expect(I.validateSigned(bb, { so_bb: '/BBTN', ngay_ban_hanh: '2026-12-14' }).join(' ')).toContain('Số biên bản');
    expect(I.validateSigned(bb, { so_bb: '1/BB', ngay_ban_hanh: '2026-12-01' }).join(' ')).toContain('trước ngày thí nghiệm');
  });
  it('reads Drive file ids from links', () => {
    expect(I.driveIdFromUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWx/view?usp=drivesdk')).toBe('1AbCdEfGhIjKlMnOpQrStUvWx');
    expect(I.driveIdFromUrl('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWx')).toBe('1AbCdEfGhIjKlMnOpQrStUvWx');
    expect(I.driveIdFromUrl('')).toBe('');
  });
});

describe('giấy chứng nhận', () => {
  it('trạng thái: đang soạn, chờ số, đã cấp; giấy cũ chưa có số là chờ số', () => {
    expect([{ so_giay: '5/G', trang_thai: 'soan' }, { trang_thai: 'soan' }, { trang_thai: 'cho_so' }, {}].map(I.giayCnState)).toEqual(['da_cap', 'soan', 'cho_so', 'cho_so']);
  });
  it('kiểm tra số và hiệu lực trước khi lưu', () => {
    const ctx = { ngay_tn: '2026-12-10', admin: false };
    const ok = { so_giay: '5/G', hieu_luc_den: '2027-12-10' };
    expect(I.validateGiayCn({}, ok, ctx)).toEqual([]);
    expect(I.validateGiayCn({}, { ...ok, so_giay: 'x'.repeat(61) }, ctx)).toHaveLength(1);
    expect(I.validateGiayCn({ so_giay: '5/G' }, { ...ok, so_giay: '' }, ctx)).toEqual(['Chỉ Quản trị được bỏ số của giấy đã ký.']);
    expect(I.validateGiayCn({ so_giay: '5/G' }, { ...ok, so_giay: '' }, { ...ctx, admin: true })).toEqual([]);
    expect(I.validateGiayCn({}, { so_giay: '', base64: 'x', hieu_luc_den: '' }, ctx)).toHaveLength(2);
  });
});
