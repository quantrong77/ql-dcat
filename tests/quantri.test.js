// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formToPayload, groupUnits, render, renderUsersTable, syncSummary } from '../src/pages/quantri.js';

const danhMuc = {
  roles: [
    { ma: 'ADMIN', ten: 'Quản trị' }, { ma: 'KDV', ten: 'Kiểm định viên' },
    { ma: 'NTN', ten: 'Người thí nghiệm' }, { ma: 'QLDCAT', ten: 'Người quản lý DCAT' }
  ],
  donViTn: [{ ma: 'TN1', ten: 'Trạm thí nghiệm 1' }],
  donViQl: [{ ma: 'QL1', ten: 'Đơn vị quản lý 1', truc_thuoc: 'TTĐLĐ' }]
};
const sampleUser = { email: 'a@example.vn', ho_ten: 'An Nguyễn', roles: ['KDV'], don_vi_tn: 'TN1', don_vi_ql: '', active: true };
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('trang quản trị', () => {
  it('escape HTML trong email và tên người dùng', () => {
    const html = renderUsersTable([{ ...sampleUser, email: '<img src=x onerror=1>', ho_ten: '<img src=x onerror=1>' }], danhMuc);
    expect(html).not.toContain('<img src=x onerror=1>');
    expect(html).toContain('&lt;img src=x onerror=1&gt;');
  });

  it('groupUnits giữ thứ tự nhóm và đơn vị', () => {
    const grouped = groupUnits([
      { ma: 'A', ten: 'A', truc_thuoc: 'TTĐKH' },
      { ma: 'B', ten: 'B', truc_thuoc: 'TTĐLĐ' },
      { ma: 'C', ten: 'C', truc_thuoc: 'TTĐKH' }
    ]);
    expect(grouped).toEqual([
      { key: 'TTĐKH', label: 'Truyền tải điện Khánh Hòa', units: [{ ma: 'A', ten: 'A', truc_thuoc: 'TTĐKH' }, { ma: 'C', ten: 'C', truc_thuoc: 'TTĐKH' }] },
      { key: 'TTĐLĐ', label: 'Truyền tải điện Lâm Đồng', units: [{ ma: 'B', ten: 'B', truc_thuoc: 'TTĐLĐ' }] }
    ]);
  });

  it('tạo câu tổng kết đồng bộ', () => {
    expect(syncSummary({ DonViQL: 0, DonViTN: 0, LoaiDC: 0, PhanCong: 22 }))
      .toBe('Đã thêm 0 đơn vị quản lý, 0 đơn vị thí nghiệm, 0 loại dụng cụ, 22 phân công.');
  });

  it('đọc vai trò và trạng thái từ form', () => {
    const form = document.createElement('form');
    form.innerHTML = '<input name="email" value="a@example.vn"><input name="ho_ten" value="An"><input type="checkbox" name="roles" value="KDV" checked><input type="checkbox" name="roles" value="NTN"><select name="don_vi_tn"><option value="TN1" selected>TN1</option></select><select name="don_vi_ql"><option value="">Trống</option></select><input type="checkbox" name="active" checked>';
    expect(formToPayload(form)).toEqual({ email: 'a@example.vn', ho_ten: 'An', roles: ['KDV'], don_vi_tn: 'TN1', don_vi_ql: '', active: true });
  });

  it('tải bảng, thêm người dùng và gửi payload users.save', async () => {
    const users = [sampleUser];
    const call = vi.fn(async (action, payload) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'users.list') return users;
      if (action === 'phancong.list') return [];
      if (action === 'users.save') return [...users, payload];
      throw new Error(`Unexpected action ${action}`);
    });
    const el = document.createElement('div'); document.body.append(el);
    render(el, {}, { user: {}, call }); await settle();
    expect(el.querySelectorAll('[data-users-table] tbody tr')).toHaveLength(1);
    expect(el.textContent).toContain('An Nguyễn');
    el.querySelector('[data-action="add-user"]').click();
    const form = el.querySelector('[data-form="user"]');
    form.elements.email.value = 'moi@example.vn'; form.elements.ho_ten.value = 'Minh';
    form.querySelector('[name="roles"][value="NTN"]').checked = true;
    form.elements.don_vi_tn.value = 'TN1';
    form.querySelector('[type="submit"]').click(); await settle();
    expect(call).toHaveBeenCalledWith('users.save', {
      email: 'moi@example.vn', ho_ten: 'Minh', roles: ['NTN'], don_vi_tn: 'TN1', don_vi_ql: '', active: true
    });
    expect(el.textContent).toContain('Đã lưu người dùng moi@example.vn.');
    expect(el.querySelector('[data-form="user"]')).toBeNull();
    expect(el.querySelector('.admin-notice').textContent).toBe('Đã lưu người dùng moi@example.vn.');
    expect(el.querySelectorAll('[data-users-table] tbody tr')).toHaveLength(2);
  });

  it('hiển thị lỗi validation trong vùng alert', async () => {
    const call = vi.fn(async (action) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'users.list' || action === 'phancong.list') return [];
      if (action === 'users.save') throw Object.assign(new Error('Email không hợp lệ.'), { name: 'ApiError', code: 'VALIDATION' });
    });
    const el = document.createElement('div'); document.body.append(el);
    render(el, {}, { call }); await settle();
    el.querySelector('[data-action="add-user"]').click();
    const form = el.querySelector('[data-form="user"]');
    form.elements.email.value = 'sai@example.vn'; form.elements.ho_ten.value = 'Tên';
    form.querySelector('[type="submit"]').click(); await settle();
    expect(form.querySelector('[role="alert"]').textContent).toBe('Email không hợp lệ.');
  });
});
