import './styles/app.css';
import { API_URL } from './config.js';
import { AUTH_EXPIRED_EVENT, call } from './api.js';
import { getIdToken, signOut } from './auth.js';
import { parseRoute } from './router.js';
import { renderNav } from './components/nav.js';
import { clearUser, getUser, hasPerm, loadUser } from './session.js';
import { renderForbidden, renderLogin } from './pages/login.js';
import { escapeHtml } from './util/html.js';
import * as dashboard from './pages/dashboard.js';
import * as thietbi from './pages/thietbi.js';
import * as kehoach from './pages/kehoach.js';
import * as banhanh from './pages/banhanh.js';
import * as hientruong from './pages/hientruong.js';
import * as napbienban from './pages/napbienban.js';
import * as tracuu from './pages/tracuu.js';
import * as quantri from './pages/quantri.js';
import * as notfound from './pages/notfound.js';

const PAGES = { dashboard, thietbi, kehoach, banhanh, hientruong, napbienban, tracuu, quantri, notfound };
const app = document.querySelector('#app');
let renderSeq = 0;

function renderMessage(title, text) {
  app.innerHTML = `<div class="auth-screen"><div class="auth-card"><h1>${escapeHtml(title)}</h1><p class="auth-lead">${escapeHtml(text)}</p></div></div>`;
}

function mobileUserBar(user) {
  return `<div class="mobile-user"><span>${escapeHtml(user.ho_ten || user.email)}</span><button type="button" class="btn-link" data-signout>Đăng xuất</button></div>`;
}

function handleSignOut() {
  signOut();
  clearUser();
  renderRoute();
}

async function renderRoute(notice = '') {
  const seq = ++renderSeq;
  if (!API_URL) return renderMessage('Chưa cấu hình máy chủ', 'Thiếu địa chỉ máy chủ (VITE_API_URL). Liên hệ quản trị viên.');

  if (!getIdToken()) {
    clearUser();
    return renderLogin(app, () => renderRoute(), notice);
  }

  if (!getUser()) {
    app.innerHTML = '<div class="auth-screen"><p class="auth-lead" role="status">Đang tải thông tin tài khoản…</p></div>';
    try {
      await loadUser();
    } catch (err) {
      if (seq !== renderSeq) return;
      if (err.code === 'UNAUTHENTICATED') return renderRoute(err.message);
      if (err.code === 'FORBIDDEN') return renderForbidden(app, err.message, handleSignOut);
      return renderMessage('Không tải được tài khoản', err.message);
    }
    if (seq !== renderSeq) return;
  }

  const route = parseRoute(location.hash);
  let page = PAGES[route.name] || notfound;
  const allowed = !page.perm || hasPerm(page.perm);
  app.innerHTML = `<div class="shell">${renderNav(route.name === 'napbienban' ? 'banhanh' : route.name, getUser())}<main class="content">${mobileUserBar(getUser())}<section class="page" id="page-content"></section></main></div>`;
  app.querySelectorAll('[data-signout]').forEach((b) => b.addEventListener('click', handleSignOut));
  const target = app.querySelector('#page-content');
  if (!allowed) {
    target.innerHTML = '<h1>Không có quyền truy cập</h1><p>Tài khoản của bạn không được mở trang này.</p>';
    return;
  }
  page.render(target, route.params, { user: getUser(), call });
}

window.addEventListener('hashchange', () => renderRoute());
window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  clearUser();
  renderRoute('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
});
renderRoute();
