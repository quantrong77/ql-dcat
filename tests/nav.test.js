import { describe, expect, it } from 'vitest';
import { renderNav } from '../src/components/nav.js';
import { parseRoute } from '../src/router.js';

describe('renderNav', () => {
  it('shows Quản trị only to admins', () => {
    expect(renderNav('dashboard', { perms: ['read', 'admin'], roles: ['ADMIN'], email: 'a@x' })).toContain('#/quan-tri');
    expect(renderNav('dashboard', { perms: ['read'], roles: ['QLDCAT'], email: 'b@x' })).not.toContain('#/quan-tri');
  });
  it('keeps account details out of the menu (they live in the header)', () => {
    const html = renderNav('dashboard', { perms: [], roles: [], ho_ten: 'Người Thử' });
    expect(html).not.toContain('Người Thử');
    expect(html).not.toContain('data-signout');
  });
  it('điện thoại: 5 mục ở thanh dưới, các trang còn lại vào mục Thêm', () => {
    const el = document.createElement('div');
    el.innerHTML = renderNav('tieuchuan', { perms: ['admin'] });
    const wide = [...el.querySelectorAll('.nav a.nav-wide')].map((a) => a.textContent);
    expect(wide).toEqual(['Ban hành', 'Tiêu chuẩn', 'Quản trị']);
    const narrow = el.querySelector('.nav a.nav-narrow');
    expect(narrow.getAttribute('href')).toBe('#/them');
    expect(narrow.classList.contains('nav-in')).toBe(true);
    expect(el.querySelectorAll('.nav a:not(.nav-wide)')).toHaveLength(5);
    el.innerHTML = renderNav('them', {});
    expect(el.querySelector('[aria-current="page"]').textContent).toBe('Thêm');
    el.innerHTML = renderNav('thietbi', {});
    expect(el.querySelector('.nav-in')).toBeNull();
  });
  it('xếp tab theo quy trình: Kế hoạch, Hiện trường, Ban hành', () => {
    const el = document.createElement('div');
    el.innerHTML = renderNav('dashboard', { perms: [] });
    expect([...el.querySelectorAll('.nav a:not(.nav-narrow)')].map((a) => a.textContent)).toEqual(['Tổng quan', 'Thiết bị', 'Kế hoạch', 'Hiện trường', 'Ban hành', 'Tiêu chuẩn']);
  });
  it('routes #/them', () => {
    expect(parseRoute('#/them')).toEqual({ name: 'them', params: {} });
  });
  it('routes #/quan-tri', () => {
    expect(parseRoute('#/quan-tri')).toEqual({ name: 'quantri', params: {} });
  });
});
