import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../backend/Permissions.js');

// Apps Script chia sẻ phạm vi toàn cục giữa các file: mô phỏng bằng globalThis.
const appError = (code, message) => Object.assign(new Error(message), { appCode: code });
let users;

beforeEach(() => {
  users = {
    'admin-token': { email: 'admin@x.vn', roles: ['ADMIN'], scope: '*' },
    'ntn-token': { email: 'ntn@x.vn', roles: ['NTN'], scope: ['ĐZLH'] },
    'ql-token': { email: 'ql@x.vn', roles: ['QLDCAT'], scope: ['ĐZLH'] }
  };
  Object.assign(globalThis, {
    can: P.can,
    verifyIdToken_: vi.fn((t) => {
      if (!users[t]) throw appError('UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ.');
      return { email: users[t].email };
    }),
    loadUser_: vi.fn((claims) => Object.values(users).find((x) => x.email === claims.email)),
    handleMe: vi.fn((p, user) => ({ email: user.email })),
    handleAccountStatus: vi.fn((p, claims) => ({ email: claims.email })),
    handleAccountRequest: vi.fn((p, claims) => ({ email: claims.email, sent: true })),
    handleAccountList: vi.fn(() => []),
    handleAccountReject: vi.fn(() => []),
    handleDanhMuc: vi.fn(() => ({})),
    handleUsersList: vi.fn(() => ['list']),
    handleUsersSave: vi.fn(() => { throw appError('VALIDATION', 'Email không hợp lệ.'); }),
    handlePhanCongList: vi.fn(() => []),
    handlePhanCongSave: vi.fn(() => { throw new Error('secret stack detail'); }),
    handleAdminSync: vi.fn(() => ({})),
    handleAdminImport: vi.fn(() => ({ ket_qua: {} })),
    handleAdminStats: vi.fn(() => ({})),
    handleAdminLinkFiles: vi.fn(() => ({})),
    handleDungCuList: vi.fn(() => ({})),
    handleDungCuDetail: vi.fn(() => ({})),
    handleDungCuSave: vi.fn(() => ({})),
    handleDungCuGop: vi.fn(() => ({})),
    handleDungCuXoa: vi.fn(() => ({})),
    handleDungCuLyDo: vi.fn(() => ({})),
    handleDungCuDoiMa: vi.fn(() => ({})),
    handleDungCuNghiDoiMa: vi.fn(() => []),
    handleDungCuGopXem: vi.fn(() => ({})),
    handleBienDongList: vi.fn(() => ({})),
    handleBienDongSave: vi.fn(() => ({})),
    handleDanhMucAll: vi.fn(() => ({})),
    handleStandardList: vi.fn(() => []),
    handleStandardFile: vi.fn(() => ({})),
    handleStandardSave: vi.fn(() => []),
    handleStandardDelete: vi.fn(() => []),
    handleDonViQLSave: vi.fn(() => ({})),
    handleDonViTNSave: vi.fn(() => ({})),
    handleLoaiDCSave: vi.fn(() => ({})),
    handleMucThuSave: vi.fn(() => ({})),
    handleTemplateList: vi.fn(() => ({ mau: [] })),
    handleTemplateGet: vi.fn(() => ({})),
    handleTemplateUpload: vi.fn(() => ({})),
    handleTemplateActivate: vi.fn(() => ({})),
    handleCauHinhGet: vi.fn(() => ({})),
    handleCauHinhSave: vi.fn(() => ({})),
    handleBienBanList: vi.fn(() => []),
    handleBienBanGet: vi.fn(() => ({})),
    handleDocToPdf: vi.fn(() => ({ base64: '' })),
    handleBienBanSave: vi.fn(() => ({})),
    handleBienBanDelete: vi.fn(() => ({})),
    handleBienBanIssue: vi.fn(() => ({})),
    handleGiayCnIssue: vi.fn(() => ({})),
    handleGiayCnList: vi.fn(() => []),
    handleGiayCnSave: vi.fn(() => ({})),
    handleGiayCnTrangThai: vi.fn(() => ({})),
    handleGiayCnReissue: vi.fn(() => ({})),
    handleGiayCnDelete: vi.fn(() => ({})),
    handleBienBanPdf: vi.fn(() => ({})),
    handleBienBanSigned: vi.fn(() => ({})),
    handleDeXuatSave: vi.fn(() => ({})),
    handleDeXuatReply: vi.fn(() => ({})),
    handleKeHoachDue: vi.fn(() => ({})),
    handleDotList: vi.fn(() => []),
    handleDotSave: vi.fn(() => []),
    handleDangKyGet: vi.fn(() => ({})),
    handleDangKySave: vi.fn(() => ({})),
    handleDangKyImport: vi.fn(() => ({})),
    handleDangKyDcAdd: vi.fn(() => ({})),
    handleDangKyDcRemove: vi.fn(() => ({})),
    handleRemindRun: vi.fn(() => ({})),
    handleBienBanImport: vi.fn(() => ({})),
    handleBienBanDonTrung: vi.fn(() => ({})),
    handleThongKe: vi.fn(() => ({}))
  });
});
afterEach(() => vi.restoreAllMocks());

const { dispatch_ } = require('../backend/Code.js');

describe('dispatch_', () => {
  it('đăng ký tài khoản chỉ cần token Google, không cần có trong Users; không gộp trong batch', () => {
    users['new-token'] = { email: 'moi@x.vn' };
    globalThis.loadUser_.mockImplementation(() => { throw appError('FORBIDDEN', 'chưa được cấp quyền'); });
    expect(dispatch_({ action: 'taikhoan.dangky', payload: {}, idToken: 'new-token' })).toMatchObject({ ok: true, data: { email: 'moi@x.vn', sent: true } });
    expect(dispatch_({ action: 'taikhoan.trangthai', idToken: 'bad' }).error.code).toBe('UNAUTHENTICATED');
    expect(dispatch_({ action: 'yeucau.list', idToken: 'new-token' }).error.code).toBe('FORBIDDEN');
  });
  it('yêu cầu đăng ký: chỉ Quản trị xem và từ chối; batch từ chối thao tác chỉ cần token', () => {
    expect(dispatch_({ action: 'yeucau.list', idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'yeucau.tuchoi', payload: { email: 'a@x.vn' }, idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'yeucau.list', idToken: 'admin-token' }).ok).toBe(true);
    const r = dispatch_({ action: 'batch', calls: [{ action: 'taikhoan.dangky', payload: {} }], idToken: 'admin-token' });
    expect(r.data[0].error.code).toBe('BAD_REQUEST');
  });
  it('ping is public', () => {
    expect(dispatch_({ action: 'ping' })).toMatchObject({ ok: true, data: { pong: true } });
    expect(globalThis.verifyIdToken_).not.toHaveBeenCalled();
  });
  it('rejects malformed requests and unknown or prototype actions', () => {
    expect(dispatch_(null).error.code).toBe('BAD_REQUEST');
    expect(dispatch_({ action: 'nope' }).error.code).toBe('UNKNOWN_ACTION');
    expect(dispatch_({ action: 'toString' }).error.code).toBe('UNKNOWN_ACTION');
    expect(dispatch_({ action: '__proto__' }).error.code).toBe('UNKNOWN_ACTION');
  });
  it('requires a valid token for protected actions', () => {
    const r = dispatch_({ action: 'me' });
    expect(r).toEqual({ ok: false, error: { code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập không hợp lệ.' } });
  });
  it('returns the user for me', () => {
    expect(dispatch_({ action: 'me', idToken: 'ntn-token' })).toEqual({ ok: true, data: { email: 'ntn@x.vn' } });
  });
  it('blocks non-admins from admin actions before running the handler', () => {
    const r = dispatch_({ action: 'users.list', idToken: 'ntn-token' });
    expect(r.error.code).toBe('FORBIDDEN');
    expect(globalThis.handleUsersList).not.toHaveBeenCalled();
  });
  it('lets admins run admin actions', () => {
    expect(dispatch_({ action: 'users.list', idToken: 'admin-token' })).toEqual({ ok: true, data: ['list'] });
  });
  it('lets everyone read standards but only admins change them', () => {
    expect(dispatch_({ action: 'tieuchuan.list', idToken: 'ql-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'tieuchuan.file', idToken: 'ntn-token', payload: { id: 'TC-1' } }).ok).toBe(true);
    expect(dispatch_({ action: 'tieuchuan.save', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'tieuchuan.delete', idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'tieuchuan.save', idToken: 'admin-token' }).ok).toBe(true);
    expect(globalThis.handleStandardSave).toHaveBeenCalledTimes(1);
  });
  it('passes app errors through and hides internal errors', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(dispatch_({ action: 'users.save', idToken: 'admin-token' }).error).toEqual({ code: 'VALIDATION', message: 'Email không hợp lệ.' });
    const internal = dispatch_({ action: 'phancong.save', idToken: 'admin-token' });
    expect(internal.error).toEqual({ code: 'INTERNAL', message: 'Đã xảy ra lỗi nội bộ.' });
    expect(JSON.stringify(internal)).not.toMatch(/secret/);
  });
  it('guards template and PDF actions by role', () => {
    expect(dispatch_({ action: 'template.list', idToken: 'ql-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'template.upload', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'template.upload', idToken: 'admin-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'cauhinh.save', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'doc.toPdf', idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'dexuat.save', idToken: 'ql-token' }).ok).toBe(true);
    for (const action of ['bienban.save', 'bienban.delete', 'bienban.issue', 'bienban.signed', 'dexuat.reply']) {
      expect(dispatch_({ action, idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
      expect(dispatch_({ action, idToken: 'ntn-token' }).ok).toBe(true);
    }
    expect(dispatch_({ action: 'giaycn.issue', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'doc.toPdf', idToken: 'ntn-token' }).ok).toBe(true);
    expect(globalThis.handleDocToPdf).toHaveBeenCalledTimes(1);
    for (const action of ['kehoach.due', 'dot.list', 'dangky.get', 'dangky.save', 'thongke.data']) expect(dispatch_({ action, idToken: 'ql-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'dot.save', idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'dot.save', idToken: 'ntn-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'remind.run', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'remind.run', idToken: 'admin-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'bienban.import', idToken: 'ql-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'bienban.import', idToken: 'ntn-token' }).ok).toBe(true);
    expect(dispatch_({ action: 'bienban.dontrung', idToken: 'ntn-token' }).error.code).toBe('FORBIDDEN');
    expect(dispatch_({ action: 'bienban.dontrung', idToken: 'admin-token' }).ok).toBe(true);
  });
});
