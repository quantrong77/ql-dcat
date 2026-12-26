import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const P = require('../backend/Permissions.js');
const C = require('../backend/Catalog.js');
Object.assign(globalThis, { str_: (v) => (v == null ? '' : String(v).trim()), inScope: P.inScope, parseEmails: C.parseEmails, MAU_BIEN_BAN: [] });
const I = require('../backend/Issue.js');
globalThis.addMonthsIso = I.addMonthsIso;
const K = require('../backend/Plan.js');

const loaiMap = { GANG: { ma: 'GANG', ten: 'Găng', chu_ky_thang: 6 }, SAO: { ma: 'SAO', ten: 'Sào', chu_ky_thang: 12 } };
const tools = [
  { id: 'A', don_vi_ql: 'U1', ma_hieu: 'G-01', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-06-04', ngay_tn_tiep: '2026-12-04' },
  { id: 'B', don_vi_ql: 'U1', ma_hieu: 'G-02', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-07-01', ngay_tn_tiep: '' },
  { id: 'C', don_vi_ql: 'U1', ma_hieu: 'S-01', loai: 'SAO', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-06-04', ngay_tn_tiep: '2027-06-04' },
  { id: 'D', don_vi_ql: 'U2', ma_hieu: 'G-09', loai: 'GANG', trang_thai: 'chua_tn' },
  { id: 'E', don_vi_ql: 'U2', ma_hieu: 'G-10', loai: 'GANG', trang_thai: 'da_huy', ngay_tn_tiep: '2026-01-01' },
  { id: 'F', don_vi_ql: 'U2', ma_hieu: 'G-11', loai: 'GANG', trang_thai: 'hu_hong', ngay_tn_tiep: '2026-01-01' },
  { id: 'G', don_vi_ql: 'U2', ma_hieu: 'G-12', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_tiep: '2027-01-10' },
  { id: 'H', don_vi_ql: 'U2', ma_hieu: 'G-13', loai: 'GANG', trang_thai: 'khong_dat', ngay_tn_tiep: '2027-01-10' }
];
const today = '2026-12-25';

describe('due list', () => {
  const rows = K.dueList(tools, today, loaiMap, 30);
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  it('skips cancelled, broken and failed tools', () => {
    expect(rows.map((r) => r.id).sort()).toEqual(['A', 'B', 'C', 'D', 'G']);
  });
  it('computes days left and band', () => {
    expect(by.A).toMatchObject({ con_ngay: -21, muc: 'qua_han' });
    expect(by.G).toMatchObject({ con_ngay: 16, muc: 'gap' });
    expect(by.C).toMatchObject({ con_ngay: 161, muc: 'con' });
    expect(by.D).toMatchObject({ con_ngay: null, muc: 'chua_co', ngay_tn_tiep: '' });
  });
  it('falls back to last test plus cycle', () => {
    expect(by.B).toMatchObject({ ngay_tn_tiep: '2027-01-01', con_ngay: 7, muc: 'gap' });
  });
  it('sorts undated first, then by due date', () => {
    expect(rows.map((r) => r.id)).toEqual(['D', 'A', 'B', 'G', 'C']);
  });
  it('summarises per unit', () => {
    expect(K.dueSummary(rows)).toEqual([
      { don_vi_ql: 'U1', tong: 3, qua_han: 1, gap: 1, con: 1, chua_co: 0, som_nhat: '2026-12-04' },
      { don_vi_ql: 'U2', tong: 2, qua_han: 0, gap: 1, con: 0, chua_co: 1, som_nhat: '2027-01-10' }
    ]);
  });
  it('counts days across month and year ends', () => {
    expect(K.daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(K.daysBetween('2027-03-01', '2027-02-28')).toBe(-1);
  });
});

describe('registration', () => {
  const rows = K.dueList(tools, today, loaiMap, 30);
  it('suggests tools due before the end of the round', () => {
    expect(K.suggestDangKy(rows, { den_ngay: '2027-01-31' })).toEqual({ 'U1|GANG': 2, 'U2|GANG': 2 });
    expect(K.suggestDangKy(rows, { den_ngay: '2027-06-30' })).toEqual({ 'U1|GANG': 2, 'U1|SAO': 1, 'U2|GANG': 2 });
  });
  it('validates a round', () => {
    const ok = { ten: 'Đợt 1.2027', tu_ngay: '2027-01-05', den_ngay: '2027-02-28', han_dang_ky: '2026-12-31' };
    expect(K.validateDot(ok, [])).toEqual([]);
    expect(K.validateDot({ ...ok, den_ngay: '2027-01-01' }, [])).toContain('Ngày kết thúc phải sau ngày bắt đầu.');
    expect(K.validateDot({ ...ok, han_dang_ky: '2027-01-10' }, [])).toContain('Hạn đăng ký phải trước hoặc bằng ngày bắt đầu đợt.');
    expect(K.validateDot(ok, [{ id: 'X', ten: 'đợt 1.2027' }])[0]).toMatch(/Đã có đợt/);
    expect(K.validateDot({ ...ok, id: 'X' }, [{ id: 'X', ten: 'Đợt 1.2027' }])).toEqual([]);
    expect(K.validateDot({ ...ok, trang_thai: 'abc' }, [])).toContain('Trạng thái đợt không hợp lệ.');
  });
  it('opens registration until the deadline, testers any time', () => {
    const dot = { trang_thai: 'mo', han_dang_ky: '2026-12-31' };
    expect(K.dangKyOpen(dot, '2026-12-31', ['dangky.write'])).toBe(true);
    expect(K.dangKyOpen(dot, '2027-01-01', ['dangky.write'])).toBe(false);
    expect(K.dangKyOpen({ ...dot, trang_thai: 'dong' }, '2026-12-01', ['dangky.write'])).toBe(false);
    expect(K.dangKyOpen({ ...dot, trang_thai: 'dong' }, '2027-03-01', ['bbtn.write'])).toBe(true);
  });
  it('validates registered quantities', () => {
    const v = K.validateDangKy([{ loai: 'GANG', so_luong: '4', bo_sung: '', huy: 1, ghi_chu: ' 2 găng thủng ' }], loaiMap);
    expect(v).toEqual({ errors: [], rows: [{ loai: 'GANG', so_luong: 4, bo_sung: 0, huy: 1, ghi_chu: '2 găng thủng' }] });
    expect(K.validateDangKy([{ loai: 'XX' }], loaiMap).errors[0]).toMatch(/không hợp lệ/);
    expect(K.validateDangKy([{ loai: 'GANG', so_luong: -1 }], loaiMap).errors[0]).toMatch(/số nguyên/);
    expect(K.validateDangKy([{ loai: 'GANG', so_luong: 1.5 }], loaiMap).errors[0]).toMatch(/số nguyên/);
    expect(K.validateDangKy([{ loai: 'GANG' }, { loai: 'GANG' }], loaiMap).errors[0]).toMatch(/Trùng/);
  });
});

describe('email switch', () => {
  it('is on unless set to tat', () => {
    expect([K.emailOn(''), K.emailOn('bat'), K.emailOn('tat'), K.emailOn(' TAT ')]).toEqual([true, true, false, false]);
  });
});

describe('reminders', () => {
  const units = [
    { ma: 'U1', ten: 'Đội A', emails: 'a@example.com, b@example.com' },
    { ma: 'U2', ten: 'Đội B', emails: 'c@example.com' },
    { ma: 'U3', ten: 'Đội C', emails: '' }
  ];
  const at = (day) => K.remindPlan(K.dueList(tools, day, loaiMap, 30), units, [], {}, day);
  it('sends on the 30, 7 and 0 day marks', () => {
    // 2026-12-25 là thứ Sáu: G-02 (B) còn 7 ngày → nhắc U1; U2 không chạm mốc.
    const m = at('2026-12-25');
    expect(m.map((x) => x.don_vi_ql)).toEqual(['U1']);
    expect(m[0].to).toEqual(['a@example.com', 'b@example.com']);
    expect(m[0].tools.map((r) => r.ma_hieu)).toEqual(['G-01', 'G-02']);
    expect(m[0].subject).toBe('[TN định kỳ DCAT] Đội A: 1 dụng cụ quá hạn, 1 dụng cụ đến hạn trong 30 ngày');
    expect(at('2026-12-26')).toEqual([]);
    expect(at('2027-01-10').map((x) => x.don_vi_ql)).toEqual(['U2']);
  });
  it('repeats overdue tools every Monday', () => {
    expect(at('2026-12-28').map((x) => x.don_vi_ql)).toEqual(['U1']);
  });
  it('reminds units that have not registered for an open round', () => {
    const dots = [{ id: 'D1', ten: 'Đợt 1.2027', trang_thai: 'mo', han_dang_ky: '2027-01-02', tu_ngay: '2027-01-05', den_ngay: '2027-02-28' }];
    const m = K.remindPlan([], units, dots, { 'D1|U1': true }, '2026-12-26');
    expect(m.map((x) => x.don_vi_ql)).toEqual(['U2']);
    expect(m[0].subject).toBe('[TN định kỳ DCAT] Đội B: nhắc đăng ký đợt thí nghiệm');
    expect(K.remindPlan([], units, dots, {}, '2026-12-27')).toEqual([]);
  });
  it('invites units to register two months before a round starts', () => {
    const dots = [{ id: 'D2', ten: 'Đợt 2.2027', trang_thai: 'mo', tu_ngay: '2027-06-01', den_ngay: '2027-06-30', han_dang_ky: '2027-05-15' }];
    expect(K.remindPlan([], units, dots, { 'D2|U2': true }, '2027-04-01').map((x) => x.don_vi_ql)).toEqual(['U1']);
    expect(K.remindPlan([], units, dots, {}, '2027-04-02')).toEqual([]);
    expect(K.remindPlan([], units, dots, {}, '2027-05-08').map((x) => x.don_vi_ql)).toEqual(['U1', 'U2']);
    expect(K.remindPlan([], units, [{ ...dots[0], han_dang_ky: '2027-03-01' }], {}, '2027-04-01')).toEqual([]);
  });
});
