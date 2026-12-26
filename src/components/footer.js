import { version } from '../../package.json';

export const COMPANY = 'Công ty Truyền tải điện 3';
export const APP_VERSION = version;

/** Chân trang: tên công ty, liên kết Giới thiệu, phiên bản. withAbout=false ở màn đăng nhập (chưa vào được app). */
export function renderFooter({ withAbout = true, year = new Date().getFullYear() } = {}) {
  const about = withAbout ? '<a href="#/gioi-thieu">Giới thiệu</a>' : '';
  return `<footer class="app-foot" data-footer><span class="app-foot-org">© ${year} ${COMPANY}</span><span class="app-foot-meta">${about}<span>Phiên bản ${APP_VERSION}</span></span></footer>`;
}
