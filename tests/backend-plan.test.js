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

describe('nạp file đăng ký theo dụng cụ', () => {
  const ctx = {
    donVi: [{ ma: 'U1', ten: 'Truyền tải điện Một', ten_viet_tat: 'TTĐ Một' }, { ma: 'U2', ten: 'Truyền tải điện Hai' }],
    loai: [{ ma: 'GANG', ten: 'Găng cách điện' }, { ma: 'SAO', ten: 'Sào cách điện' }],
    tools, today
  };
  const row = (o) => ({ dong: 5, don_vi_ql: 'U1', loai: 'GANG', ma_hieu: 'G-99', ...o });

  it('nhận mã hoặc tên đơn vị/loại, bỏ dòng trống, ngày mặc định hôm nay', () => {
    const v = K.prepareDangKyDc([row({ don_vi_ql: 'truyền tải  điện một', loai: 'Găng cách điện', ngay_dk: '' }), {}, row({ dong: 7, don_vi_ql: 'TTĐ Một', ma_hieu: 'G-98', ngay_dk: '5/1/2027' })], ctx);
    expect(v.errors).toEqual([]);
    expect(v.items.map((i) => [i.don_vi_ql, i.loai, i.ngay_dk])).toEqual([['U1', 'GANG', today], ['U1', 'GANG', '2027-01-05']]);
    expect(v.items[0].dung_cu).toBeNull();
  });

  it('báo lỗi theo số dòng Excel', () => {
    const v = K.prepareDangKyDc([
      row({ don_vi_ql: 'Không có' }), row({ dong: 6, loai: '' }), row({ dong: 7, ma_hieu: '' }),
      row({ dong: 8, nam_sx: '22' }), row({ dong: 9, ngay_dk: '31/02/2027' }), row({ dong: 10, ma_hieu: 'X1' }), row({ dong: 11, ma_hieu: 'x1' }),
      row({ dong: 12, ma_hieu: 'S-01' })
    ], ctx);
    expect(v.errors).toHaveLength(7);
    expect(v.errors[0]).toMatch(/^Dòng 5: đơn vị "Không có"/);
    expect(v.errors.join(' ')).toMatch(/Dòng 6: thiếu loại/);
    expect(v.errors.join(' ')).toMatch(/Dòng 7: thiếu mã/);
    expect(v.errors.join(' ')).toMatch(/Dòng 8: năm sản xuất/);
    expect(v.errors.join(' ')).toMatch(/Dòng 9: ngày đăng ký/);
    expect(v.errors.join(' ')).toMatch(/Dòng 11: trùng mã x1 với dòng 10/);
    expect(v.errors.join(' ')).toMatch(/Dòng 12: mã S-01 đã có .*loại khác/);
  });

  it('dụng cụ đã có: khớp mã không phân biệt hoa thường, chỉ cập nhật trường khác', () => {
    const v = K.prepareDangKyDc([row({ ma_hieu: 'g-01', ten: 'Găng 1', hieu_kieu: 'Salisbury - E011B', nam_sx: '2022' }), row({ dong: 6, ma_hieu: 'G-02' })], ctx);
    expect(v.errors).toEqual([]);
    expect(v.items[0].dung_cu.id).toBe('A');
    expect(v.items[0].ma_hieu).toBe('G-01');
    expect(v.items[0].patch).toEqual({ ten: 'Găng 1', hieu: 'Salisbury', kieu: 'E011B', nam_sx: '2022' });
    expect(v.items[1].patch).toBeNull();
  });

  it('mã của dụng cụ đã hủy được dùng lại thành dụng cụ mới', () => {
    const v = K.prepareDangKyDc([row({ don_vi_ql: 'U2', ma_hieu: 'G-10' })], ctx);
    expect(v.items[0].dung_cu).toBeNull();
  });

  it('hiệu - kiểu và ngày', () => {
    expect(K.splitHieuKieu('Salisbury - E011B')).toEqual({ hieu: 'Salisbury', kieu: 'E011B' });
    expect(K.splitHieuKieu('U26.5-KN')).toEqual({ hieu: 'U26.5-KN', kieu: '' });
    expect(K.joinHieuKieu('A', '')).toBe('A');
    expect(K.parseDkDate('2027-1-5')).toBe('2027-01-05');
    expect(K.parseDkDate('05.01.2027')).toBe('2027-01-05');
    expect(K.parseDkDate('hôm qua')).toBeNull();
  });

  it('đơn vị ngoài phạm vi người nạp bị báo lỗi', () => {
    const v = K.prepareDangKyDc([row({}), row({ dong: 6, don_vi_ql: 'U2', ma_hieu: 'G-77' })], { ...ctx, scope: ['U1'] });
    expect(v.errors).toEqual(['Dòng 6: đơn vị "U2" ngoài phạm vi của bạn.']);
    expect(K.prepareDangKyDc([row({ don_vi_ql: 'U2' })], { ...ctx, scope: '*' }).errors).toEqual([]);
  });

  it('đếm số lượng theo loại, giữ bổ sung/hủy cũ, đơn vị không có trong file không đổi', () => {
    const items = [{ don_vi_ql: 'U1', loai: 'GANG' }, { don_vi_ql: 'U1', loai: 'GANG' }, { don_vi_ql: 'U1', loai: 'SAO' }];
    const old = [{ don_vi_ql: 'U1', loai: 'GANG', so_luong: 9, bo_sung: 2, huy: 1, ghi_chu: 'cũ' }, { don_vi_ql: 'U1', loai: 'UNG', so_luong: 3, bo_sung: 0, huy: 0, ghi_chu: '' }, { don_vi_ql: 'U2', loai: 'GANG', so_luong: 4 }];
    const out = K.dangKyCountsFromDc(items, old, 'D1', 'Admin', today);
    expect(out.map((r) => [r.id, r.so_luong, r.bo_sung, r.huy, r.ghi_chu])).toEqual([['D1|U1|GANG', 2, 2, 1, 'cũ'], ['D1|U1|SAO', 1, 0, 0, '']]);
  });
});

describe('đăng ký từng dụng cụ trên phần mềm', () => {
  const old = [
    { loai: 'GANG', so_luong: 9, bo_sung: 2, huy: 0, ghi_chu: 'cũ', nguoi_dk: 'A', ngay_dk: '2026-12-01' },
    { loai: 'UNG', so_luong: 3, bo_sung: 0, huy: 0, ghi_chu: '', nguoi_dk: 'A', ngay_dk: '2026-12-01' }
  ];
  it('chỉ tính lại loại vừa đổi, loại khác giữ số đã đăng ký', () => {
    const out = K.syncDangKyCounts(old, [{ loai: 'GANG' }, { loai: 'SAO' }], ['GANG'], 'D1', 'U1', 'QL', today);
    expect(out.map((r) => [r.id, r.so_luong, r.bo_sung, r.ghi_chu, r.nguoi_dk])).toEqual([['D1|U1|GANG', 1, 2, 'cũ', 'QL'], ['D1|U1|UNG', 3, 0, '', 'A']]);
  });
  it('loại mới có dòng; bỏ hết dụng cụ của loại thì số lượng về 0 và dòng trống bị bỏ', () => {
    expect(K.syncDangKyCounts([], [{ loai: 'SAO' }], ['SAO'], 'D1', 'U1', 'QL', today)).toEqual([
      { id: 'D1|U1|SAO', dot_id: 'D1', don_vi_ql: 'U1', loai: 'SAO', so_luong: 1, bo_sung: 0, huy: 0, ghi_chu: '', nguoi_dk: 'QL', ngay_dk: today }
    ]);
    expect(K.syncDangKyCounts(old, [], ['UNG'], 'D1', 'U1', 'QL', today).map((r) => r.loai)).toEqual(['GANG']);
  });
  it('lưu số lượng: loại có danh sách lấy theo danh sách', () => {
    const rows = [{ loai: 'GANG', so_luong: 7, bo_sung: 1, huy: 0, ghi_chu: '' }, { loai: 'UNG', so_luong: 4, bo_sung: 0, huy: 0, ghi_chu: '' }];
    expect(K.countsFollowList(rows, [{ loai: 'GANG' }, { loai: 'GANG' }, { loai: 'SAO' }]).map((r) => [r.loai, r.so_luong, r.bo_sung]))
      .toEqual([['GANG', 2, 1], ['UNG', 4, 0], ['SAO', 1, 0]]);
    expect(rows[0].so_luong).toBe(7);
  });
});
