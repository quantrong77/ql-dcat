import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bindTopbar, clockText, draftsOf, editorContext, guideAnchor, guideLink, initials, renderTopbar, scopeText, setSaveStatus, setTopbarContext
} from '../src/components/topbar.js';
import { clearShared, trackingCall } from '../src/shared.js';

const USER = { email: 'ntn@example.com', ho_ten: 'Người Thí Nghiệm', roles: ['NTN'], scope: ['ĐZLH', 'ĐZKN'], perms: ['read', 'bbtn.write'], don_vi_tn: 'SCTNĐLĐ' };
const LIST = [
  { id: 'BB-1', loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZLH', trang_thai: 'nhap', so_dc: 16, da_nhap: 12, updated_at: '2026-12-26T03:42:00Z', nguoi_lap: 'Người Thí Nghiệm' },
  { id: 'BB-2', loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZKN', trang_thai: 'nhap', so_dc: 10, da_nhap: 3, updated_at: '2026-12-25T09:05:00Z' },
  { id: 'BB-3', loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZKN', trang_thai: 'ban_hanh', so_dc: 4, da_nhap: 4 }
];
const DM = { donViQl: [{ ma: 'ĐZLH', ten: 'Đội QLVH ĐZ Lâm Hà' }, { ma: 'ĐZKN', ten: 'Đội QLVH ĐZ Krông Nô' }], donViTn: [{ ma: 'SCTNĐLĐ', ten: 'Đội Sửa chữa, thí nghiệm điện Lâm Đồng' }], donViQlTatCa: [] };

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('topbar helpers', () => {
  it('builds GitHub anchors for Vietnamese headings', () => {
    expect(guideAnchor('3. Tổng quan và thống kê')).toBe('3-tổng-quan-và-thống-kê');
    expect(guideAnchor('7. Hiện trường (điện thoại)')).toBe('7-hiện-trường-điện-thoại');
    expect(guideAnchor('6.8. Nạp biên bản cũ')).toBe('68-nạp-biên-bản-cũ');
    expect(guideLink('10. Câu hỏi thường gặp')).toBe('#/huong-dan/10-c%C3%A2u-h%E1%BB%8Fi-th%C6%B0%E1%BB%9Dng-g%E1%BA%B7p');
    expect(guideLink()).toBe('#/huong-dan');
  });
  it('makes initials, scope text and save times', () => {
    expect(initials('Người Thí Nghiệm')).toBe('NN');
    expect(initials('admin@example.com')).toBe('AC');
    expect(initials('')).toBe('?');
    expect(scopeText({ scope: '*' })).toBe('Tất cả đơn vị');
    expect(scopeText({ scope: ['A', 'B'] })).toBe('2 đơn vị quản lý');
    const now = new Date(2026, 11, 26, 15, 0);
    expect(clockText(new Date(2026, 11, 26, 10, 42).toISOString(), now)).toBe('10:42');
    expect(clockText(new Date(2026, 11, 5, 9, 7).toISOString(), now)).toBe('05/12 09:07');
    expect(clockText('', now)).toBe('');
  });
  it('lists only drafts, most recently changed first', () => {
    expect(draftsOf(LIST).map((b) => b.id)).toEqual(['BB-1', 'BB-2']);
  });
  it('escapes the user name and shows account details', () => {
    const html = renderTopbar('dashboard', { ...USER, ho_ten: '<img src=x onerror=1>' });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
    expect(html).toContain('ntn@example.com');
    expect(html).toContain('Người thí nghiệm');
    expect(html).toContain('data-signout');
    expect(html).toContain('3-t%E1%BB%95ng-quan');
  });
});

describe('topbar behaviour', () => {
  let call;
  beforeEach(() => {
    clearShared();
    document.body.innerHTML = '';
    call = vi.fn(async (action) => (action === 'bienban.list' ? LIST : action === 'danhmuc.get' ? DM : {}));
  });

  const mount = (route = 'dashboard') => {
    const root = document.createElement('div');
    root.innerHTML = renderTopbar(route, USER);
    document.body.appendChild(root);
    bindTopbar(root, { route, user: USER, call });
    return root;
  };

  it('counts drafts and lists them with progress', async () => {
    const root = mount();
    await flush();
    expect(root.querySelector('[data-tb-count]').textContent).toBe('2');
    root.querySelector('[data-tb="drafts"]').click();
    await flush();
    const pop = root.querySelector('[data-pop="drafts"]');
    expect(pop.hidden).toBe(false);
    expect(root.querySelector('[data-tb="drafts"]').getAttribute('aria-expanded')).toBe('true');
    expect(pop.textContent).toContain('Đội QLVH ĐZ Lâm Hà');
    expect(pop.textContent).toContain('12/16 dụng cụ');
    expect(pop.querySelector('a[href="#/ban-hanh/BB-1"]')).not.toBeNull();
  });

  it('opens one panel at a time and closes on Escape', async () => {
    const root = mount();
    root.querySelector('[data-tb="help"]').click();
    expect(root.querySelector('[data-pop="help"]').hidden).toBe(false);
    root.querySelector('[data-tb="user"]').click();
    expect(root.querySelector('[data-pop="help"]').hidden).toBe(true);
    expect(root.querySelector('[data-pop="user"]').hidden).toBe(false);
    await flush();
    expect(root.querySelector('[data-tb-unit]').textContent).toBe('Đội Sửa chữa, thí nghiệm điện Lâm Đồng');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(root.querySelector('[data-pop="user"]').hidden).toBe(true);
  });

  it('shows the open report and its save state', async () => {
    const root = mount('banhanh');
    await flush();
    setTopbarContext(editorContext({ loai_bb: 'BBTN_GUB', donVi: 'Đội QLVH ĐZ Lâm Hà', ngayTn: '05/12/2026', trangThai: 'Nháp' }), 'BB-1');
    setSaveStatus('saved', '10:42');
    const save = root.querySelector('[data-tb-save]');
    expect(save.textContent).toBe('Đã lưu 10:42');
    setSaveStatus('dirty');
    expect(save.textContent).toBe('Có thay đổi chưa lưu');
    setSaveStatus('saving');
    expect(save.textContent).toBe('Đang lưu…');
    expect(root.querySelector('[data-tb-ctx]').textContent).toContain('Ngày TN 05/12/2026');
    expect(root.querySelector('[data-tb-banner]').textContent).toContain('đang mở BBTN găng, ủng, bút');
    setTopbarContext(null);
    expect(root.querySelector('[data-tb-ctx]').textContent).toContain('Phạm vi: 2 đơn vị quản lý');
  });

  it('reloads the draft count after a report is saved', async () => {
    const root = mount();
    await flush();
    expect(call).toHaveBeenCalledTimes(2);
    LIST[1] = { ...LIST[1], trang_thai: 'ban_hanh' };
    await trackingCall(call)('bienban.save', {});
    await flush();
    expect(root.querySelector('[data-tb-count]').textContent).toBe('1');
    await trackingCall(call)('dungcu.list');
    await flush();
    expect(call.mock.calls.filter(([a]) => a === 'bienban.list')).toHaveLength(2);
  });
});
