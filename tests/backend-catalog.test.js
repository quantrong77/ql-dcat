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
