// Menu chính (topbar.js đặt vào header). Giao diện Cổ điển: menu cố định bên trái có logo, icon 3D.
// Giao diện Tem kiểm định: tab ngang trong header xanh, icon nét. Nổi mềm: menu trái, icon nét. Điện thoại: thanh dưới 5 mục, còn lại vào mục Thêm.
import { navIcon } from './icons3d.js';
import { flatIcons } from '../theme.js';

const ITEMS = [
  ['dashboard', '#/', 'Tổng quan'],
  ['thietbi', '#/thiet-bi', 'Thiết bị'],
  ['kehoach', '#/ke-hoach', 'Kế hoạch'],
  ['hientruong', '#/hien-truong', 'Hiện trường'],
  ['banhanh', '#/ban-hanh', 'Ban hành', null, 'wide'],
  ['tieuchuan', '#/tieu-chuan', 'Tiêu chuẩn', null, 'wide'],
  ['quantri', '#/quan-tri', 'Quản trị', 'admin', 'wide'],
  ['them', '#/them', 'Thêm', null, 'narrow']
];
/** Trang nằm trong mục "Thêm" của thanh menu dưới (điện thoại). */
export const MORE_PAGES = ['banhanh', 'napbienban', 'giaycn', 'tieuchuan', 'quantri', 'gioithieu', 'huongdan', 'tracuu', 'them'];

// Icon nét 2px, cùng một bộ: dùng ở giao diện Tem kiểm định (thanh menu dưới) và Nổi mềm.
const PATHS = {
  dashboard: '<path d="M4 15a8 8 0 0 1 16 0"/><path d="m12 15 3.5-4.5"/><path d="M3 19h18"/>',
  thietbi: '<path d="M8 3h8l3 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7z"/><circle cx="12" cy="8" r="1.6"/><path d="M8.5 13h7M8.5 16.5h4"/>',
  kehoach: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="15.5" cy="15" r="1.4"/>',
  banhanh: '<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4"/><path d="M10 12h6M10 15.5h4"/>',
  hientruong: '<path d="M9 4h6v3H9z"/><path d="M15 5h3v16H6V5h3"/><path d="m9 14 2 2 4-4"/>',
  tieuchuan: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
  quantri: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  them: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'
};
export const navLineIcon = (k) => (PATHS[k] ? `<svg class="nav-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[k]}</svg>` : '');

/** Icon menu theo giao diện đang chọn. */
export const menuIcon = (k, size = 24) => (flatIcons() ? navLineIcon(k) : navIcon(k, size));
const MORE_ICON = '<svg class="i3d" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="6" fill="#dbe9f8"/><circle cx="7" cy="12" r="1.9" fill="#0b5cad"/><circle cx="12" cy="12" r="1.9" fill="#0b5cad"/><circle cx="17" cy="12" r="1.9" fill="#0b5cad"/></svg>';
const LOGO = '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

/** Menu chính. Thông tin tài khoản nằm trên header (topbar.js). */
export function renderNav(active, user = null) {
  const perms = user?.perms || [];
  const links = ITEMS
    .filter(([, , , perm]) => !perm || perms.includes(perm))
    .map(([name, href, label, , only]) => {
      const cls = [only ? `nav-${only}` : '', name === 'them' && active !== 'them' && MORE_PAGES.includes(active) ? 'nav-in' : ''].filter(Boolean).join(' ');
      return `<a href="${href}"${cls ? ` class="${cls}"` : ''}${active === name ? ' aria-current="page"' : ''}>${name === 'them' && !flatIcons() ? MORE_ICON : menuIcon(name)}<span>${label}</span></a>`;
    })
    .join('');
  return `<aside class="sidebar"><a class="brand" href="#/">${LOGO}<span>Quản lý, đăng ký<br><span class="brand-l2">thí nghiệm định kỳ DCAT</span></span></a><nav class="nav" aria-label="Điều hướng chính">${links}</nav></aside>`;
}
