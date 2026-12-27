import { version } from '../../package.json';

/** Tên app hiển thị ở tiêu đề tab, menu trái, màn đăng nhập, trang Giới thiệu. */
export const APP_NAME = 'Quản lý, đăng ký thí nghiệm định kỳ DCAT';
export const COMPANY = 'Công ty Truyền tải điện 3';
export const APP_VERSION = version;

/** Chân trang: tên công ty, liên kết Giới thiệu, phiên bản. withAbout=false ở màn đăng nhập (chưa vào được app). */
export function renderFooter({ withAbout = true, year = new Date().getFullYear() } = {}) {
  const about = withAbout ? '<a href="#/gioi-thieu">Giới thiệu</a>' : '';
  return `<footer class="app-foot" data-footer><span class="app-foot-org">© ${year} ${COMPANY}</span><span class="app-foot-meta">${about}<span class="app-foot-ver">Phiên bản ${APP_VERSION}</span></span></footer>`;
}
