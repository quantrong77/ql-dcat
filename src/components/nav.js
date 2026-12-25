import { escapeHtml } from '../util/html.js';
import { roleText } from '../session.js';

const ITEMS = [
  ['dashboard', '#/', 'Tổng quan'],
  ['thietbi', '#/thiet-bi', 'Thiết bị'],
  ['kehoach', '#/ke-hoach', 'Kế hoạch'],
  ['banhanh', '#/ban-hanh', 'Ban hành'],
  ['hientruong', '#/hien-truong', 'Hiện trường'],
  ['quantri', '#/quan-tri', 'Quản trị', 'admin']
];

const LOGO = '<svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

export function renderNav(active, user = null) {
  const perms = user?.perms || [];
  const links = ITEMS
    .filter(([, , , perm]) => !perm || perms.includes(perm))
    .map(([name, href, label]) => `<a href="${href}"${active === name ? ' aria-current="page"' : ''}>${label}</a>`)
    .join('');
  const who = user
    ? `<div class="user-box"><span class="user-name">${escapeHtml(user.ho_ten || user.email)}</span><span class="user-role">${escapeHtml(roleText(user.roles))}</span><button type="button" class="btn-link" data-signout>Đăng xuất</button></div>`
    : '';
  return `<aside class="sidebar"><a class="brand" href="#/" aria-label="QL DCAT, Tổng quan">${LOGO}<span>Quản lý dụng cụ<br>an toàn</span></a><nav class="nav" aria-label="Điều hướng chính">${links}</nav>${who}</aside>`;
}
