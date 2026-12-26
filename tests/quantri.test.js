// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assignmentsMarkup, filterUsers, formToPayload, groupUnits, render, renderUsersTable, syncSummary } from '../src/pages/quantri.js';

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

describe('phân công thí nghiệm dạng bảng', () => {
  const dm2 = {
    ...danhMuc,
    donViTn: [{ ma: 'TN1', ten: 'Trạm thí nghiệm 1' }, { ma: 'TN2', ten: 'Trạm thí nghiệm 2' }],
    donViQl: [
      { ma: 'QL1', ten: 'Đơn vị quản lý 1', truc_thuoc: 'TTĐLĐ' },
      { ma: 'QL2', ten: 'Đơn vị quản lý 2', truc_thuoc: 'TTĐLĐ' },
      { ma: 'QL3', ten: 'Đơn vị <b>3</b>', truc_thuoc: 'TTĐKH' }
    ]
  };
  it('có STT, cột Đơn vị QL và cột check từng đơn vị TN bên phải', () => {
    const box = document.createElement('div');
    box.innerHTML = assignmentsMarkup(dm2, [{ don_vi_tn: 'TN2', don_vi_ql: 'QL3' }]);
    const heads = [...box.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    expect(heads[0]).toBe('STT'); expect(heads[1]).toBe('Đơn vị QL');
    expect(heads[2]).toContain('Trạm thí nghiệm 1'); expect(heads[3]).toContain('Trạm thí nghiệm 2');
    const rows = [...box.querySelectorAll('tbody tr:not(.asg-group)')];
    expect(rows.map((r) => r.querySelector('.asg-stt').textContent)).toEqual(['1', '2', '3']);
    expect(box.querySelectorAll('tbody tr.asg-group')).toHaveLength(2);
    expect(box.querySelector('b')).toBeNull();
    expect(rows[2].querySelectorAll('input')[1].checked).toBe(true);
    expect(rows[2].querySelectorAll('input')[0].checked).toBe(false);
    expect([...box.querySelectorAll('[data-count]')].map((td) => td.textContent)).toEqual(['0', '1']);
  });

  it('đếm lại khi tích và chỉ lưu cột đã đổi', async () => {
    let saved = [{ don_vi_tn: 'TN2', don_vi_ql: 'QL3' }];
    const call = vi.fn(async (action, payload) => {
      if (action === 'danhmuc.get') return dm2;
      if (action === 'users.list') return [];
      if (action === 'phancong.list') return saved;
      if (action === 'phancong.save') {
        saved = [...saved.filter((r) => r.don_vi_tn !== payload.don_vi_tn), ...payload.don_vi_ql.map((ma) => ({ don_vi_tn: payload.don_vi_tn, don_vi_ql: ma }))];
        return saved;
      }
      throw new Error(`Unexpected action ${action}`);
    });
    const el = document.createElement('div'); document.body.append(el);
    render(el, {}, { user: {}, call }); await settle();
    const form = el.querySelector('[data-form="assignment"]');
    form.querySelector('[type="submit"]').click(); await settle();
    expect(form.querySelector('[role="status"]').textContent).toBe('Không có thay đổi.');
    const box = form.querySelector('input[data-tn="TN1"][value="QL2"]');
    box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(form.querySelector('[data-count="TN1"]').textContent).toBe('1');
    form.querySelector('[type="submit"]').click(); await settle(); await settle();
    const saves = call.mock.calls.filter(([a]) => a === 'phancong.save');
    expect(saves).toEqual([['phancong.save', { don_vi_tn: 'TN1', don_vi_ql: ['QL2'] }]]);
    expect(form.querySelector('[role="status"]').textContent).toBe('Đã lưu phân công.');
  });
});

describe('tìm người dùng, chip vai trò, phím tab', () => {
  const users = [
    { email: 'an@example.vn', ho_ten: 'Nguyễn Văn An', roles: ['KDV', 'NTN'], active: true },
    { email: 'binh@example.vn', ho_ten: 'Trần Bình', roles: ['QLDCAT'], active: false },
    { email: 'chi@example.vn', ho_ten: 'Lê Chi', roles: ['ADMIN'], active: true }
  ];
  it('lọc theo tên không dấu, vai trò, trạng thái; giữ chỉ số gốc', () => {
    expect(filterUsers(users, { q: 'nguyen' }).map((x) => x.index)).toEqual([0]);
    expect(filterUsers(users, { q: 'BINH@' }).map((x) => x.index)).toEqual([1]);
    expect(filterUsers(users, { role: 'NTN' }).map((x) => x.index)).toEqual([0]);
    expect(filterUsers(users, { status: 'locked' }).map((x) => x.index)).toEqual([1]);
    expect(filterUsers(users, { status: 'active', role: 'ADMIN' }).map((x) => x.index)).toEqual([2]);
  });
  it('bảng có chip vai trò, chip trạng thái, nút Sửa có tên, đếm và sửa đúng người khi đang lọc', async () => {
    const call = vi.fn(async (action) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'users.list') return users;
      if (action === 'phancong.list') return [];
      throw new Error(action);
    });
    const el = document.createElement('div'); document.body.append(el);
    render(el, {}, { user: {}, call }); await settle();
    expect(el.querySelectorAll('[data-users-table] .role-chip')).toHaveLength(4);
    expect(el.querySelector('[data-users-table] .role-kdv').textContent).toBe('Kiểm định viên');
    expect(el.querySelector('[data-users-table] .st-chip.st-off').textContent).toBe('Đã khóa');
    const q = el.querySelector('[data-user-filter="q"]');
    q.value = 'tran'; q.dispatchEvent(new Event('input', { bubbles: true }));
    expect(el.querySelector('[data-user-count]').textContent).toBe('Hiển thị 1/3 người dùng');
    const edit = el.querySelector('[data-action="edit-user"]');
    expect(edit.getAttribute('aria-label')).toBe('Sửa người dùng binh@example.vn');
    edit.click();
    expect(el.querySelector('[data-form="user"] [name="email"]').value).toBe('binh@example.vn');
    q.value = 'không có ai'; q.dispatchEvent(new Event('input', { bubbles: true }));
    expect(el.textContent).toContain('Không có người dùng nào khớp bộ lọc.');
    // Phím mũi tên trên thanh tab
    const tab = el.querySelector('[data-tab="users"]');
    expect(tab.getAttribute('tabindex')).toBe('0');
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement.dataset.tab).toBe('assignments');
    expect(el.querySelector('[data-tab="users"]').getAttribute('tabindex')).toBe('-1');
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement.dataset.tab).toBe('remind');
  });
});
