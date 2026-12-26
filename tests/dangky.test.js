import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import { checkForm, formData, registerMarkup, renderRegister } from '../src/pages/dangky.js';
import { requestToUser, requestsMarkup } from '../src/pages/quantri.js';

const require = createRequire(import.meta.url);
const { validateAccountRequest } = require('../backend/Account.js');

const units = { donViQl: [{ ma: 'ĐZLH', ten: 'Đội QLVH ĐZ Lâm Hà', truc_thuoc: 'TTĐLĐ' }], donViTn: [{ ma: 'SCTN', ten: 'Đội Sửa chữa, thí nghiệm' }] };
const known = { donViQl: ['ĐZLH'], donViTn: ['SCTN'] };

describe('kiểm tra yêu cầu đăng ký (máy chủ)', () => {
  it('bắt buộc họ tên, vai trò hợp lệ, đơn vị đúng vai trò', () => {
    expect(validateAccountRequest({ ho_ten: 'A', vai_tro: 'QLDCAT', don_vi_ql: 'ĐZLH' }, known)).toEqual([]);
    expect(validateAccountRequest({ ho_ten: 'A', vai_tro: 'NTN', don_vi_tn: 'SCTN' }, known)).toEqual([]);
    expect(validateAccountRequest({ ho_ten: '', vai_tro: 'ADMIN' }, known)).toEqual(['Nhập họ tên.', 'Chọn vai trò đề nghị.']);
    expect(validateAccountRequest({ ho_ten: 'A', vai_tro: 'QLDCAT', don_vi_ql: 'XYZ' }, known)).toEqual(['Chọn đơn vị quản lý của bạn.']);
    expect(validateAccountRequest({ ho_ten: 'A', vai_tro: 'KDV', don_vi_tn: '' }, known)).toEqual(['Chọn đơn vị thí nghiệm của bạn.']);
    expect(validateAccountRequest({ ho_ten: 'A'.repeat(81), vai_tro: 'NTN', don_vi_tn: 'SCTN', dien_thoai: 'abc', ghi_chu: 'x'.repeat(301) }, known)).toHaveLength(3);
  });
});

describe('trang đăng ký', () => {
  it('chưa gửi: hiện form, email chỉ đọc, không có vai trò Quản trị', () => {
    const html = registerMarkup({ email: 'moi@example.com', name: 'Người Mới', units, request: null });
    expect(html).toContain('chưa có trong danh sách người dùng');
    expect(html).toContain('value="moi@example.com" readonly');
    expect(html).toContain('value="Người Mới"');
    expect(html).not.toContain('value="ADMIN"');
    expect(html).toContain('Gửi yêu cầu đăng ký');
  });
  it('đang chờ duyệt: hiện tóm tắt, nút Kiểm tra lại và Sửa yêu cầu', () => {
    const st = { email: 'moi@example.com', units, request: { ho_ten: 'Người Mới', vai_tro: 'QLDCAT', don_vi_ql: 'ĐZLH', trang_thai: 'cho_duyet', ngay_gui: '2026-12-26T02:00:00Z' } };
    const html = registerMarkup(st);
    expect(html).toContain('đang chờ duyệt');
    expect(html).toContain('Đội QLVH ĐZ Lâm Hà');
    expect(html).toContain('26/12/2026');
    expect(html).toContain('data-reg-edit');
    expect(registerMarkup(st, true)).toContain('Gửi lại yêu cầu');
  });
  it('bị từ chối: hiện lý do và form gửi lại; bị khóa hoặc thiếu vai trò: chỉ thông báo', () => {
    const html = registerMarkup({ email: 'a@example.com', units, request: { ho_ten: 'A', vai_tro: 'NTN', don_vi_tn: 'SCTN', trang_thai: 'tu_choi', ngay_gui: '2026-12-01', ly_do: 'Sai đơn vị' } });
    expect(html).toContain('Sai đơn vị');
    expect(html).toContain('Gửi lại yêu cầu');
    expect(registerMarkup({ email: 'a@example.com', locked: true })).toContain('đã bị khóa');
    expect(registerMarkup({ email: 'a@example.com', no_role: true })).toContain('chưa được gán vai trò');
  });
  it('kiểm tra form phía trình duyệt; đơn vị theo vai trò', () => {
    document.body.innerHTML = registerMarkup({ email: 'a@example.com', units, request: { ho_ten: 'A', vai_tro: 'NTN', don_vi_tn: 'SCTN', don_vi_ql: 'ĐZLH', trang_thai: 'tu_choi' } });
    const p = formData(document.querySelector('form'));
    expect(p).toMatchObject({ ho_ten: 'A', vai_tro: 'NTN', don_vi_tn: 'SCTN', don_vi_ql: '' });
    expect(checkForm(p)).toBe('');
    expect(checkForm({ ...p, vai_tro: 'QLDCAT', don_vi_ql: '' })).toBe('Chọn đơn vị quản lý của bạn.');
  });
  it('gửi yêu cầu rồi chuyển sang chờ duyệt; đã được duyệt thì vào phần mềm', async () => {
    const el = document.createElement('div');
    document.body.replaceChildren(el);
    const pending = { email: 'a@example.com', units, request: { ho_ten: 'A', vai_tro: 'QLDCAT', don_vi_ql: 'ĐZLH', trang_thai: 'cho_duyet', ngay_gui: '2026-12-26' } };
    const call = vi.fn(async (action) => (action === 'taikhoan.trangthai' ? { email: 'a@example.com', name: 'A', units, request: null } : pending));
    await renderRegister(el, { call, onRegistered: vi.fn() });
    el.querySelector('input[value="QLDCAT"]').checked = true;
    el.querySelector('select[name="don_vi_ql"]').value = 'ĐZLH';
    el.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(el.textContent).toContain('đang chờ duyệt'));
    expect(call).toHaveBeenCalledWith('taikhoan.dangky', expect.objectContaining({ vai_tro: 'QLDCAT', don_vi_ql: 'ĐZLH' }));
    const done = vi.fn();
    await renderRegister(document.createElement('div'), { call: async () => ({ registered: true }), onRegistered: done });
    expect(done).toHaveBeenCalled();
  });
});

describe('Quản trị: yêu cầu đăng ký', () => {
  const reqs = [
    { email: 'a@example.com', ho_ten: 'A', vai_tro: 'QLDCAT', don_vi_ql: 'ĐZLH', trang_thai: 'cho_duyet', ngay_gui: '2026-12-26' },
    { email: 'b@example.com', ho_ten: 'B', vai_tro: 'NTN', don_vi_tn: 'SCTN', trang_thai: 'tu_choi', ngay_gui: '2026-12-01', ly_do: 'Trùng' }
  ];
  it('hiện yêu cầu chờ duyệt kèm nút; yêu cầu đã xử lý ẩn tới khi bấm xem', () => {
    const html = requestsMarkup(reqs, units);
    expect(html).toContain('1 chờ duyệt');
    expect(html).toContain('data-action="approve-req" data-email="a@example.com"');
    expect(html).not.toContain('b@example.com');
    expect(html).toContain('Xem 1 yêu cầu đã xử lý');
    expect(requestsMarkup(reqs, units, true)).toContain('Lý do: Trùng');
    expect(requestsMarkup([], units)).toBe('');
  });
  it('duyệt: điền sẵn người dùng từ yêu cầu', () => {
    expect(requestToUser(reqs[0])).toEqual({ email: 'a@example.com', ho_ten: 'A', roles: ['QLDCAT'], don_vi_tn: '', don_vi_ql: 'ĐZLH', active: true });
  });
});
