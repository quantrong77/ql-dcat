import { navIcon } from './icons3d.js';

const ITEMS = [
  ['dashboard', '#/', 'Tổng quan'],
  ['thietbi', '#/thiet-bi', 'Thiết bị'],
  ['kehoach', '#/ke-hoach', 'Kế hoạch'],
  ['banhanh', '#/ban-hanh', 'Ban hành', null, 'wide'],
  ['hientruong', '#/hien-truong', 'Hiện trường'],
  ['tieuchuan', '#/tieu-chuan', 'Tiêu chuẩn', null, 'wide'],
  ['quantri', '#/quan-tri', 'Quản trị', 'admin', 'wide'],
  ['them', '#/them', 'Thêm', null, 'narrow']
];
/** Trang nằm trong mục "Thêm" của thanh menu dưới (điện thoại). */
export const MORE_PAGES = ['banhanh', 'napbienban', 'tieuchuan', 'quantri', 'gioithieu', 'tracuu', 'them'];
const MORE_ICON = '<svg class="i3d" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="6" fill="#dbe9f8"/><circle cx="7" cy="12" r="1.9" fill="#0b5cad"/><circle cx="12" cy="12" r="1.9" fill="#0b5cad"/><circle cx="17" cy="12" r="1.9" fill="#0b5cad"/></svg>';

const LOGO = '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

/** Menu trái (điện thoại: thanh dưới 5 mục, các trang còn lại vào mục Thêm). Thông tin tài khoản nằm trên thanh header (topbar.js). */
export function renderNav(active, user = null) {
  const perms = user?.perms || [];
  const links = ITEMS
    .filter(([, , , perm]) => !perm || perms.includes(perm))
    .map(([name, href, label, , only]) => {
      const cls = [only ? `nav-${only}` : '', name === 'them' && active !== 'them' && MORE_PAGES.includes(active) ? 'nav-in' : ''].filter(Boolean).join(' ');
      return `<a href="${href}"${cls ? ` class="${cls}"` : ''}${active === name ? ' aria-current="page"' : ''}>${name === 'them' ? MORE_ICON : navIcon(name, 24)}<span>${label}</span></a>`;
    })
    .join('');
  return `<aside class="sidebar"><a class="brand" href="#/">${LOGO}<span>Quản lý đăng ký<br><span class="brand-l2">thí nghiệm định kỳ DCAT</span></span></a><nav class="nav" aria-label="Điều hướng chính">${links}</nav></aside>`;
}
