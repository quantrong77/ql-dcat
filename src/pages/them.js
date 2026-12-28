// Mục "Thêm" của thanh menu dưới (điện thoại): tài khoản, các trang không có chỗ trên thanh dưới, đăng xuất.
import { escapeHtml as esc } from '../util/html.js';
import { menuIcon } from '../components/nav.js';
import { guideLink, initials } from '../components/topbar.js';
import { roleText } from '../session.js';
import { APP_NAME, APP_VERSION, COMPANY } from '../components/footer.js';

const CHEV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const HELP = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0b5cad" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01"/></svg>';
const INFO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0b5cad" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/></svg>';

/** Các mục của trang Thêm theo quyền của người dùng. */
export function moreItems(user = {}) {
  const perms = user.perms || [];
  return [
    { href: '#/ban-hanh', icon: menuIcon('banhanh'), title: 'Ban hành biên bản', sub: 'Lập, nhập kết quả, trình ký, nạp biên bản cũ' },
    { href: '#/giay-cn', icon: menuIcon('banhanh'), title: 'Giấy chứng nhận', sub: 'Giấy kiểm định sào: tìm, ghi số, nạp bản đã ký' },
    { href: '#/tieu-chuan', icon: menuIcon('tieuchuan'), title: 'Tiêu chuẩn', sub: 'Tra cứu tiêu chuẩn, chu kỳ thí nghiệm' },
    perms.includes('admin') ? { href: '#/quan-tri', icon: menuIcon('quantri'), title: 'Quản trị', sub: 'Người dùng, phân công, mẫu biên bản' } : null,
    { href: guideLink(), icon: HELP, title: 'Hướng dẫn sử dụng', sub: 'Cách dùng từng trang, câu hỏi thường gặp' },
    { href: '#/gioi-thieu', icon: INFO, title: 'Giới thiệu', sub: 'Tính năng của phần mềm' }
  ].filter(Boolean);
}

export function themMarkup(user = {}, year = new Date().getFullYear()) {
  const name = user.ho_ten || user.email || '';
  const items = moreItems(user).map((i) => `<a class="more-item" href="${esc(i.href)}"${i.external ? ' target="_blank" rel="noopener"' : ''}><span class="more-ic">${i.icon}</span><span class="more-txt"><strong>${esc(i.title)}</strong><small>${esc(i.sub)}</small></span>${CHEV}</a>`).join('');
  return `<section class="page more-page"><h1 class="sr-only">Thêm</h1>
    <div class="more-user"><span class="tb-avatar tb-avatar-lg" aria-hidden="true">${esc(initials(name))}</span><span><strong>${esc(name)}</strong><small>${esc(user.email || '')}${user.roles ? ` · ${esc(roleText(user.roles))}` : ''}</small></span></div>
    <nav class="more-list" aria-label="Các mục khác">${items}</nav>
    <button type="button" class="btn btn-secondary more-out" data-signout>Đăng xuất</button>
    <p class="more-foot">© ${year} ${esc(COMPANY)}<br>${esc(APP_NAME)} · Phiên bản ${esc(APP_VERSION)}</p></section>`;
}

export function render(el, params, { user = {} } = {}) {
  el.innerHTML = themMarkup(user);
}
