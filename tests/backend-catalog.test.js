import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);

const P = require('../backend/Permissions.js');
globalThis.inScope = P.inScope;
const C = require('../backend/Catalog.js');

const base = { existing: null, donVi: ['ĐZLH', 'ĐZKN'], loai: ['GANG', 'SAO_CD'], scope: ['ĐZLH'] };
const all = [{ id: 'DC-1', don_vi_ql: 'ĐZLH', ma_hieu: 'G1-ĐZLH-01', loai: 'GANG', trang_thai: 'dang_dung' }];

describe('vnDate_ / plainRow_', () => {
  it('formats dates in Vietnam time regardless of host timezone', () => {
    expect(C.vnDate_(new Date('2026-12-17T17:00:00Z'))).toBe('2026-12-18');
    expect(C.vnDate_(new Date('2026-12-17T16:59:00Z'))).toBe('2026-12-17');
  });
  it('turns Date cells into strings', () => {
    const r = C.plainRow_({ ngay_tn: new Date('2026-06-03T17:00:00Z'), updated_at: new Date('2026-06-03T17:00:00Z'), ma: 'x', n: 3 });
    expect(r).toEqual({ ngay_tn: '2026-06-04', updated_at: '2026-06-03T17:00:00.000Z', ma: 'x', n: 3 });
  });
});

describe('validateDungCu', () => {
  const ok = { don_vi_ql: 'ĐZLH', ma_hieu: 'G1-ĐZLH-02', loai: 'GANG' };
  it('accepts a valid new tool', () => {
    expect(C.validateDungCu(ok, { ...base, all })).toEqual([]);
  });
  it.each([
    [{ ...ok, don_vi_ql: '' }, 'Chọn đơn vị'],
    [{ ...ok, don_vi_ql: 'XYZ' }, 'không tồn tại'],
    [{ ...ok, don_vi_ql: 'ĐZKN' }, 'ngoài phạm vi'],
    [{ ...ok, ma_hieu: ' ' }, 'Nhập mã hiệu'],
    [{ ...ok, loai: 'MU' }, 'Chọn loại'],
    [{ ...ok, ma_hieu: 'g1-đzlh-01' }, 'đã có dụng cụ mã'],
    [{ ...ok, nam_sx: '22' }, 'Năm sản xuất']
  ])('rejects %j', (input, msg) => {
    expect(C.validateDungCu(input, { ...base, all }).join(' ')).toContain(msg);
  });
  it('allows keeping its own code when editing, blocks unit change and cancelled tools', () => {
    const existing = all[0];
    expect(C.validateDungCu({ ma_hieu: 'G1-ĐZLH-01', loai: 'GANG' }, { ...base, all, existing })).toEqual([]);
    expect(C.validateDungCu({ ma_hieu: 'G1-ĐZLH-01', loai: 'GANG', don_vi_ql: 'ĐZKN' }, { ...base, all, existing }).join(' ')).toContain('Điều chuyển');
    expect(C.validateDungCu({ ma_hieu: 'x', loai: 'GANG' }, { ...base, all, existing: { ...existing, trang_thai: 'da_huy' } }).join(' ')).toContain('đã hủy');
  });
  it('accepts year formats from the old data', () => {
    expect(C.validateDungCu({ ...ok, nam_sx: '2022' }, { ...base, all })).toEqual([]);
    expect(C.validateDungCu({ ...ok, nam_sx: '11-2019' }, { ...base, all })).toEqual([]);
  });
});

describe('applyBienDong', () => {
  const ctx = { scope: ['ĐZLH'], donVi: ['ĐZLH', 'ĐZKN'], today: '2026-12-25' };
  const dc = { id: 'DC-1', don_vi_ql: 'ĐZLH', trang_thai: 'dang_dung', ngay_tn_tiep: '2027-06-01' };
  it('marks damage with a reason', () => {
    const r = C.applyBienDong({ loai: 'hu_hong', ngay: '2026-12-20', ghi_chu: 'Thủng' }, dc, ctx);
    expect(r.errors).toEqual([]);
    expect(r.patch).toEqual({ trang_thai: 'hu_hong' });
    expect(r.record).toMatchObject({ dung_cu_id: 'DC-1', loai: 'hu_hong', tu_don_vi: 'ĐZLH', ngay: '2026-12-20' });
  });
  it('transfers to another existing unit', () => {
    const r = C.applyBienDong({ loai: 'dieu_chuyen', ngay: '2026-12-20', den_don_vi: 'ĐZKN' }, dc, ctx);
    expect(r.patch).toEqual({ don_vi_ql: 'ĐZKN' });
    expect(r.record).toMatchObject({ tu_don_vi: 'ĐZLH', den_don_vi: 'ĐZKN' });
  });
  it('restores a damaged tool to the status its test date allows', () => {
    expect(C.applyBienDong({ loai: 'khoi_phuc', ngay: '2026-12-25' }, { ...dc, trang_thai: 'hu_hong' }, ctx).patch).toEqual({ trang_thai: 'dang_dung' });
    expect(C.applyBienDong({ loai: 'khoi_phuc', ngay: '2026-12-25' }, { ...dc, trang_thai: 'hu_hong', ngay_tn_tiep: '2026-01-01' }, ctx).patch).toEqual({ trang_thai: 'chua_tn' });
  });
  it.each([
    [{ loai: 'xoa', ngay: '2026-12-20' }, dc, 'không hợp lệ'],
    [{ loai: 'hu_hong', ngay: '2026-12-20' }, dc, 'lý do'],
    [{ loai: 'hu_hong', ngay: '2027-01-01', ghi_chu: 'x' }, dc, 'sau hôm nay'],
    [{ loai: 'hu_hong', ngay: '20/12/2026', ghi_chu: 'x' }, dc, 'Nhập ngày'],
    [{ loai: 'huy', ngay: '2026-12-20', ghi_chu: 'x' }, { ...dc, trang_thai: 'da_huy' }, 'đã hủy'],
    [{ loai: 'khoi_phuc', ngay: '2026-12-20' }, dc, 'Chỉ đưa lại'],
    [{ loai: 'dieu_chuyen', ngay: '2026-12-20', den_don_vi: 'ĐZLH' }, dc, 'trùng'],
    [{ loai: 'dieu_chuyen', ngay: '2026-12-20', den_don_vi: 'ABC' }, dc, 'không tồn tại'],
    [{ loai: 'hu_hong', ngay: '2026-12-20', ghi_chu: 'x' }, { ...dc, don_vi_ql: 'ĐZKN' }, 'ngoài phạm vi'],
    [{ loai: 'hu_hong', ngay: '2026-12-20', ghi_chu: 'x' }, null, 'Không tìm thấy']
  ])('rejects %j', (input, tool, msg) => {
    expect(C.applyBienDong(input, tool, ctx).errors.join(' ')).toContain(msg);
  });
  it('admins act on any unit', () => {
    expect(C.applyBienDong({ loai: 'huy', ngay: '2026-12-20', ghi_chu: 'Hết hạn' }, { ...dc, don_vi_ql: 'ĐZKN' }, { ...ctx, scope: '*' }).errors).toEqual([]);
  });
});

describe('catalog validation', () => {
  it('parses unit email lists', () => {
    expect(C.parseEmails('A@x.vn; b@y.vn, a@x.vn bad')).toEqual({ ok: ['a@x.vn', 'b@y.vn'], bad: ['bad'] });
    expect(C.parseEmails('')).toEqual({ ok: [], bad: [] });
  });
  it('validates management units', () => {
    expect(C.validateDonViQL({ ma: 'ĐZBL', ten: 'Đội QLVH ĐZ Bảo Lộc', truc_thuoc: 'TTĐLĐ', emails: 'a@x.vn' }, true)).toEqual([]);
    expect(C.validateDonViQL({ ma: 'Đ Z', ten: '', truc_thuoc: 'X', emails: 'nope' }, true)).toHaveLength(4);
    expect(C.validateDonViQL({ ma: '', ten: 'A', truc_thuoc: 'TTĐKH' }, false)).toEqual([]);
  });
  it('validates testing units and tool types', () => {
    expect(C.validateDonViTN({ ma: 'TNĐKH', ten: 'Đội' }, true)).toEqual([]);
    expect(C.validateLoaiDC({ ma: 'HOP_CR', ten: 'Hộp chống rơi', chu_ky_thang: 6, mau_bien_ban: 'BBTN_DAY' }, true)).toEqual([]);
    expect(C.validateLoaiDC({ ma: 'hop', ten: '', chu_ky_thang: 0.5, mau_bien_ban: 'X' }, true)).toHaveLength(4);
  });
});

describe('permissions for phase 5 routes', () => {
  it('QLDCAT can read and write tools but not movements; NTN can write tools and movements; only ADMIN edits catalogs', () => {
    const q = { roles: ['QLDCAT'] }, n = { roles: ['NTN'] }, a = { roles: ['ADMIN'] };
    expect([P.can(q, 'read'), P.can(q, 'dungcu.write'), P.can(q, 'biendong.write')]).toEqual([true, true, false]);
    expect([P.can(n, 'dungcu.write'), P.can(n, 'biendong.write'), P.can(n, 'admin')]).toEqual([true, true, false]);
    expect(P.can(a, 'admin')).toBe(true);
  });
  it('dispatch blocks QLDCAT from biendong.save before the handler runs', () => {
    const appError = (code, message) => Object.assign(new Error(message), { appCode: code });
    Object.assign(globalThis, {
      can: P.can,
      verifyIdToken_: () => ({ email: 'q@x.vn' }),
      loadUser_: () => ({ email: 'q@x.vn', roles: ['QLDCAT'], scope: ['ĐZLH'] }),
      handleBienDongSave: vi.fn(() => { throw appError('X', 'should not run'); })
    });
    // Bảng định tuyến tham chiếu mọi handler: tạo hàm giả cho handler chưa có.
    const src = readFileSync(require.resolve('../backend/Code.js'), 'utf8');
    for (const [, name] of src.matchAll(/fn: (\w+)/g)) if (!globalThis[name]) globalThis[name] = vi.fn();
    const { dispatch_ } = require('../backend/Code.js');
    expect(dispatch_({ action: 'biendong.save', idToken: 't' }).error.code).toBe('FORBIDDEN');
    expect(globalThis.handleDungCuSave).not.toHaveBeenCalled();
  });
});

describe('tool codes can change', () => {
  const base = { donVi: ['ĐZLH', 'ĐZKN'], loai: ['GANG'], scope: '*' };
  const all = [
    { id: 'A', ma_hieu: 'G-01', don_vi_ql: 'ĐZLH', trang_thai: 'da_huy' },
    { id: 'B', ma_hieu: 'G-02', don_vi_ql: 'ĐZLH', trang_thai: 'dang_dung' },
    { id: 'C', ma_hieu: 'G-02', don_vi_ql: 'ĐZKN', trang_thai: 'dang_dung' }
  ];
  it('lets a replacement reuse the code of a cancelled tool but not of a live one', () => {
    expect(C.validateDungCu({ don_vi_ql: 'ĐZLH', ma_hieu: 'g-01', loai: 'GANG' }, { ...base, all })).toEqual([]);
    expect(C.validateDungCu({ don_vi_ql: 'ĐZLH', ma_hieu: 'G-02', loai: 'GANG' }, { ...base, all }).join(' ')).toContain('đã có');
  });
  it('lets an existing tool be renamed', () => {
    const existing = all[1];
    expect(C.validateDungCu({ ma_hieu: 'GCĐ-ĐZLH-02', loai: 'GANG' }, { ...base, all, existing })).toEqual([]);
  });
  it('renames on transfer and blocks a clash at the receiving unit', () => {
    const ctx = { ...base, today: '2026-12-25', all };
    const dc = all[1];
    const clash = C.applyBienDong({ loai: 'dieu_chuyen', ngay: '2026-12-25', den_don_vi: 'ĐZKN' }, dc, ctx);
    expect(clash.errors.join(' ')).toContain('hãy đặt mã hiệu mới');
    const r = C.applyBienDong({ loai: 'dieu_chuyen', ngay: '2026-12-25', den_don_vi: 'ĐZKN', ma_hieu_moi: 'G-15', ghi_chu: 'Bổ sung' }, dc, ctx);
    expect(r.errors).toEqual([]);
    expect(r.patch).toEqual({ don_vi_ql: 'ĐZKN', ma_hieu: 'G-15' });
    expect(r.record.ghi_chu).toBe('Đổi mã G-02 → G-15. Bổ sung');
  });
});

describe('đổi mã đơn vị quản lý', () => {
  it('mã trùng không phân biệt hoa thường, bỏ qua mã cũ của chính đơn vị', () => {
    const units = [{ ma: 'ĐZLH', ten: 'Lâm Hà' }, { ma: 'ĐZKN', ten: 'Krông Nô' }];
    expect(C.unitCodeTaken(units, 'đzkn', 'ĐZLH').ten).toBe('Krông Nô');
    expect(C.unitCodeTaken(units, 'đzlh', 'ĐZLH')).toBeNull();
    expect(C.unitCodeTaken(units, 'MOI', '')).toBeNull();
  });
  it('chỉ sửa dòng có mã cũ, cả cột nơi đi và nơi đến', () => {
    const ref = C.UNIT_REFS.find((r) => r.sheet === 'BienDong');
    const rows = [{ id: 'B1', tu_don_vi: 'A', den_don_vi: 'B' }, { id: 'B2', tu_don_vi: 'B', den_don_vi: 'B' }, { id: 'B3', tu_don_vi: 'C', den_don_vi: '' }];
    expect(C.unitRenamePatches(rows, ref, 'B', 'B2')).toEqual([{ id: 'B1', den_don_vi: 'B2' }, { id: 'B2', tu_don_vi: 'B2', den_don_vi: 'B2' }]);
    expect(C.UNIT_REFS.map((r) => r.sheet)).toEqual(['DungCu', 'BienBan', 'DangKy', 'DangKyDC', 'BienDong', 'Users']);
  });
});

describe('suspectRecodes (rà dụng cụ nghi đổi mã)', () => {
  const dc = (id, x = {}) => ({ id, don_vi_ql: 'A', loai: 'GANG', ma_hieu: id, so_seri: '', nam_sx: '', hieu: '', kieu: '', cap_kv: '', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-10-01', ...x });
  const cu = dc('G-07', { ngay_tn_gan_nhat: '2026-01-01', so_seri: 'S 1', nam_sx: '2020' });
  const bb = [{ id: 'B0', ngay_tn: '2025-06-01', trang_thai: 'ban_hanh' }, { id: 'B1', ngay_tn: '2026-01-01', trang_thai: 'ban_hanh' }, { id: 'B2', ngay_tn: '2026-10-01', trang_thai: 'ban_hanh' }, { id: 'BN', ngay_tn: '2025-01-01', trang_thai: 'nhap' }];
  const kq = (dcId, b) => ({ dung_cu_id: dcId, bien_ban_id: b });
  const ids = (tools, ketQua = []) => C.suspectRecodes(['G-07'], [cu, ...tools], ketQua, bb)[0].ung_vien.map((u) => u.id);
  it('chỉ nhận mã cùng đơn vị, cùng loại, chưa hủy và thí nghiệm sau mã cũ', () => {
    expect(ids([dc('X1'), dc('X2', { don_vi_ql: 'B' }), dc('X3', { loai: 'UNG' }), dc('X4', { trang_thai: 'da_huy' }), dc('X5', { ngay_tn_gan_nhat: '2026-01-01' }), dc('X6', { ngay_tn_gan_nhat: '' })])).toEqual(['X1']);
  });
  it('loại mã khác số seri, mã chung biên bản, mã đã thí nghiệm khi mã cũ còn dùng', () => {
    const tools = [dc('X1', { so_seri: 'S2' }), dc('X2'), dc('X3'), dc('X4'), dc('X5', { so_seri: 's1' })];
    expect(ids(tools, [kq('G-07', 'B1'), kq('X2', 'B1'), kq('X3', 'B0'), kq('X4', 'BN'), kq('X4', 'B2'), kq('X5', 'B0')])).toEqual(['X5', 'X4']);
  });
  it('xếp trùng số seri trước, rồi giống thông số và số cuối; nêu chỗ khác', () => {
    const r = C.suspectRecodes(['G-07', 'KHONG-CO'], [cu, dc('M-09', { nam_sx: '2021' }), dc('M-007'), dc('M-10', { so_seri: 'S1' }), dc('M-11', { so_seri: '-' })], [], []);
    expect(r).toHaveLength(1);
    expect(r[0].ung_vien).toEqual([
      { id: 'M-10', trung_seri: true, giong: ['số seri'], khac: [] }, { id: 'M-007', trung_seri: false, giong: ['số cuối của mã'], khac: [] },
      { id: 'M-11', trung_seri: false, giong: [], khac: [] }, { id: 'M-09', trung_seri: false, giong: [], khac: ['năm sản xuất'] }
    ]);
  });
});

describe('planGop (gộp dụng cụ trùng)', () => {
  const cu = { id: 'DC-CU', don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: 'G-CU', so_seri: 'S1', nam_sx: '11-2019', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2025-06-01', ngay_tn_tiep: '2025-12-01' };
  const moi = { id: 'DC-MOI', don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: 'G-MOI', so_seri: '', nam_sx: '', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-10-01', ngay_tn_tiep: '2027-04-01' };
  const ctx = {
    scope: ['ĐZLH'],
    bienBan: [{ id: 'B1', ngay_tn: '2025-06-01', trang_thai: 'ban_hanh' }, { id: 'B2', ngay_tn: '2026-10-01', trang_thai: 'ban_hanh', so_bb: '5/BBTN' }],
    ketQua: [{ id: 'K1', bien_ban_id: 'B1', dung_cu_id: 'DC-CU', ket_qua: 'dat' }, { id: 'K2', bien_ban_id: 'B2', dung_cu_id: 'DC-MOI', ket_qua: 'khong_dat' }],
    giayCn: [{ id: 'G1', dung_cu_id: 'DC-CU' }], bienDong: [{ id: 'BD1', dung_cu_id: 'DC-CU', loai: 'huy', ghi_chu: 'Đổi mã' }],
    dangKyDc: [{ id: 'D1|ĐZLH|G-CU', dot_id: 'D1', don_vi_ql: 'ĐZLH', dung_cu_id: 'DC-CU', loai: 'GANG' }, { id: 'D2|ĐZLH|G-CU', dot_id: 'D2', don_vi_ql: 'ĐZLH', dung_cu_id: 'DC-CU', loai: 'GANG' }, { id: 'D2|ĐZLH|G-MOI', dot_id: 'D2', don_vi_ql: 'ĐZLH', dung_cu_id: 'DC-MOI', loai: 'GANG' }]
  };
  it('giữ mã mới và hạn mới, điền ô trống, chuyển mọi dòng tham chiếu', () => {
    const p = C.planGop(moi, cu, ctx);
    expect(p.errors).toEqual([]);
    expect(p.patch).toEqual({ so_seri: 'S1', nam_sx: '11-2019' });
    expect(p.sau).toMatchObject({ ma_hieu: 'G-MOI', ngay_tn_tiep: '2027-04-01', trang_thai: 'dang_dung' });
    expect(p.ketQua).toEqual([{ id: 'K1', dung_cu_id: 'DC-MOI' }]);
    expect(p.giayCn).toEqual([{ id: 'G1', dung_cu_id: 'DC-MOI' }]);
    expect(p.bienDong).toEqual([{ id: 'BD1', dung_cu_id: 'DC-MOI', ghi_chu: 'Mã cũ G-CU: Đổi mã' }]);
    expect(p.dangKy).toMatchObject([{ id: 'D1|ĐZLH|G-MOI', dung_cu_id: 'DC-MOI', ma_hieu: 'G-MOI' }]);
    expect(p.dangKyTrung.map((r) => r.dot_id)).toEqual(['D2']);
  });
  it('giữ mã cũ vẫn lấy hạn và trạng thái của lần thí nghiệm mới', () => {
    expect(C.planGop(cu, moi, ctx).sau).toMatchObject({ ma_hieu: 'G-CU', ngay_tn_gan_nhat: '2026-10-01', ngay_tn_tiep: '2027-04-01' });
    // mã bỏ đã hủy: trạng thái theo kết quả của chính lần thí nghiệm đó
    expect(C.planGop(cu, { ...moi, trang_thai: 'da_huy' }, ctx).sau.trang_thai).toBe('khong_dat');
  });
  it('dụng cụ giữ đang hư hỏng thì vẫn hư hỏng; mã bỏ hư hỏng không đè lần thí nghiệm mới hơn', () => {
    expect(C.planGop({ ...cu, trang_thai: 'hu_hong' }, moi, ctx).sau.trang_thai).toBe('hu_hong');
    expect(C.planGop(moi, { ...cu, trang_thai: 'hu_hong' }, ctx).sau.trang_thai).toBe('dang_dung');
    const chua = { trang_thai: 'chua_tn', ngay_tn_gan_nhat: '', ngay_tn_tiep: '' };
    expect(C.planGop({ ...moi, ...chua }, { ...cu, ...chua, trang_thai: 'hu_hong' }, ctx).sau.trang_thai).toBe('hu_hong');
  });
  it('cảnh báo khi thông số khác nhau', () => {
    expect(C.planGop({ ...moi, so_seri: 'S2' }, cu, ctx).canh_bao).toEqual(['Số seri khác nhau: G-MOI là S2, G-CU là S1.']);
  });
  it.each([
    [moi, moi, 'khác nhau'],
    [moi, null, 'Không tìm thấy'],
    [moi, { ...cu, don_vi_ql: 'ĐZKN' }, 'phạm vi'],
    [moi, { ...cu, loai: 'UNG' }, 'khác loại'],
    [{ ...moi, trang_thai: 'da_huy' }, cu, 'đã hủy']
  ])('chặn trường hợp sai %#', (giu, bo, msg) => { expect(C.planGop(giu, bo, ctx).errors.join(' ')).toContain(msg); });
  it('chặn khi khác đơn vị', () => {
    expect(C.planGop(moi, { ...cu, don_vi_ql: 'ĐZKN' }, { ...ctx, scope: '*' }).errors[0]).toContain('hai đơn vị');
  });
  describe('hai mã cùng có trong một biên bản', () => {
    const plan = (a, b, extra = {}, bbExtra = {}) => C.planGop(moi, cu, {
      ...ctx, ...extra, bienBan: [ctx.bienBan[0], { ...ctx.bienBan[1], nguon: 'excel', ...bbExtra }],
      ketQua: [ctx.ketQua[0], { id: 'K2', bien_ban_id: 'B2', dung_cu_id: 'DC-MOI', ket_qua: 'dat', ...a }, { id: 'K3', bien_ban_id: 'B2', dung_cu_id: 'DC-CU', ket_qua: 'dat', ...b }]
    });
    it('ghi trùng: bỏ một dòng, bù ô trống, cách viết số khác nhau không tính là lệch', () => {
      const p = plan({ r_truoc: '>100.000', dong_ro: 1.2, r_sau: '-' }, { r_truoc: '> 100000', dong_ro: '1,20', r_sau: '>100.000' });
      expect(p.errors).toEqual([]);
      expect(p.ketQua).toEqual([{ id: 'K1', dung_cu_id: 'DC-MOI' }]);
      expect(p.trungBb).toMatchObject([{ so_bb: 'biên bản 5/BBTN', bo: { id: 'K3' }, sua: { id: 'K2', r_sau: '>100.000' } }]);
      expect(p.canh_bao).toEqual([]);
    });
    it('khác cách ghi kiểm tra ngoài thì chỉ cảnh báo', () => {
      const p = plan({ kiem_tra_ngoai: 'Tốt' }, { kiem_tra_ngoai: 'Bình thường' });
      expect(p.errors).toEqual([]);
      expect(p.canh_bao[0]).toContain('kiểm tra ngoài');
    });
    it.each([
      [{}, { ket_qua: 'khong_dat' }, {}, {}, 'kết luận khác nhau'],
      [{ dong_ro: 1.2 }, { dong_ro: 1.3 }, {}, {}, 'dòng rò khác nhau'],
      [{ dong_ro: 1.234 }, { dong_ro: 1234 }, {}, {}, 'dòng rò khác nhau'],
      [{ r_truoc: '>100.000' }, { r_truoc: '<100.000' }, {}, {}, 'R trước khác nhau'],
      [{}, {}, {}, { nguon: 'app' }, 'lập trong phần mềm'],
      [{}, {}, {}, { trang_thai: 'nhap' }, 'đang soạn'],
      [{}, {}, { giayCn: ['DC-CU', 'DC-MOI'].map((d) => ({ id: d, dung_cu_id: d, bien_ban_id: 'B2' })) }, {}, 'giấy chứng nhận']
    ])('vẫn chặn %#', (a, b, extra, bbExtra, msg) => { expect(plan(a, b, extra, bbExtra).errors.join(' ')).toContain(msg); });
  });
});

describe('loiXoaNham (xóa dụng cụ ghi nhầm)', () => {
  const k = (bb) => ({ dung_cu_id: 'D', bien_ban_id: bb });
  const ctx = { ketQua: [k('B1')], giayCn: [], dangKyDc: [], bienDong: [{ dung_cu_id: 'D', loai: 'sua' }], bienBan: [{ id: 'B1', trang_thai: 'ban_hanh', nguon: 'excel' }, { id: 'B2', trang_thai: 'ban_hanh', nguon: 'nap_pdf' }] };
  const bb = (x) => ({ bienBan: [{ ...ctx.bienBan[0], ...x }] });
  it('cho xóa khi chỉ có trong một biên bản cũ hoặc chưa có kết quả', () => {
    expect(C.loiXoaNham({ id: 'D' }, ctx)).toBe('');
    expect(C.loiXoaNham({ id: 'D' }, { ...ctx, ketQua: [] })).toBe('');
    expect(C.loiXoaNham({ id: 'D' }, { ...ctx, giayCn: [{ dung_cu_id: 'KHAC' }] })).toBe('');
  });
  it.each([
    [{ ketQua: [k('B1'), k('B2')] }, '2 biên bản'],
    [bb({ nguon: 'app' }), 'lập trong phần mềm'],
    [bb({ trang_thai: 'nhap', nguon: 'app' }), 'biên bản nháp'],
    [{ giayCn: [{ dung_cu_id: 'D' }] }, 'giấy chứng nhận'],
    [{ dangKyDc: [{ dung_cu_id: 'D' }] }, 'đăng ký'],
    [{ bienDong: [{ dung_cu_id: 'D', loai: 'gop' }] }, 'Lịch sử thay đổi']
  ])('chặn %#', (x, msg) => { expect(C.loiXoaNham({ id: 'D' }, { ...ctx, ...x })).toContain(msg); });
});

describe('kemLyDo (lý do quá hạn)', () => {
  const t = (x) => ({ id: 'D', trang_thai: 'dang_dung', ngay_tn_tiep: '2026-12-01', ...x });
  const r = (ngay, ghi_chu, loai = 'qua_han') => ({ dung_cu_id: 'D', loai, ngay, ghi_chu });
  const ly = (tool, rows, today = '2026-12-29') => C.kemLyDo([tool], rows, today)[0].ly_do_qua_han;
  it('lấy lần ghi mới nhất, cùng ngày thì dòng sau', () => {
    expect(ly(t(), [r('2026-12-20', 'B'), r('2026-12-05', 'A')])).toBe('B');
    expect(ly(t(), [r('2026-12-20', 'B'), r('2026-12-20', 'C'), r('2026-12-21', 'sửa', 'sua')])).toBe('C');
  });
  it('bỏ lý do đã xóa, của lần quá hạn trước, của dụng cụ còn hạn hoặc đã hủy', () => {
    expect(ly(t(), [r('2026-12-20', 'B'), r('2026-12-21', '')])).toBeUndefined();
    expect(ly(t(), [r('2026-06-20', 'Đợt trước')])).toBeUndefined();
    expect(ly(t({ ngay_tn_tiep: '2027-06-01' }), [r('2026-12-20', 'B')])).toBeUndefined();
    expect(ly(t({ trang_thai: 'da_huy' }), [r('2026-12-20', 'B')])).toBeUndefined();
  });
});

describe('mã cũ', () => {
  it('đọc mã cũ từ lịch sử đổi mã, điều chuyển và gộp', () => {
    const t = C.withOldCodes([{ id: 'A', ma_hieu: 'M4' }], [
      { dung_cu_id: 'A', loai: 'doi_ma', ghi_chu: 'Mã cũ M1: Đổi mã M0 → M1' }, { dung_cu_id: 'A', loai: 'gop', ghi_chu: 'Gộp mã M1 vào M2' },
      { dung_cu_id: 'A', loai: 'dieu_chuyen', ghi_chu: 'Đổi mã M 2 → M4. Theo QĐ' }, { dung_cu_id: 'A', loai: 'doi_ma', ghi_chu: 'Đổi mã M4 → M5' },
      { dung_cu_id: 'A', loai: 'hu_hong', ghi_chu: 'Đổi mã X → Y' }, { dung_cu_id: 'B', loai: 'doi_ma', ghi_chu: 'Đổi mã Z → Y' }]);
    expect(t[0].ma_cu).toEqual(['M0', 'M1', 'M 2']);
  });
});

describe('changeNote (lịch sử sửa thông tin)', () => {
  it('ghi giá trị cũ và mới, bỏ qua trường không đổi, không gửi và mã hiệu', () => {
    const cu = { ma_hieu: 'A', so_seri: 'S1', vi_tri: '', cap_kv: 26.5, hieu: 'H' };
    expect(C.changeNote(cu, { ma_hieu: 'B', so_seri: 'S2', vi_tri: 'Kho', cap_kv: '26.5', hieu: '' })).toBe('Vị trí: (trống) → Kho; Hiệu: H → (trống); Số seri: S1 → S2');
    expect(C.changeNote(cu, { so_seri: 'S1' })).toBe('');
  });
});
