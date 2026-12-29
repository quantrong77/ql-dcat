import './styles/app.css';
import './styles/tem.css';
import './styles/mem.css';
import { API_URL } from './config.js';
import { AUTH_EXPIRED_EVENT, call } from './api.js';
import { getIdToken, signOut } from './auth.js';
import { parseRoute } from './router.js';
import { renderNav } from './components/nav.js';
import { bindTopbar, renderTopbar } from './components/topbar.js';
import { initBusy, resetBusy, trackBusy } from './components/busy.js';
import { initBackToTop } from './components/backtotop.js';
import { initScrollAreas } from './components/kbdscroll.js';
import { ensureIconDefs } from './components/icons3d.js';
import { clearShared, onDataChange, trackingCall } from './shared.js';
import { bindPrefetchLinks, prefetchIdle } from './prefetch.js';
import { clearUser, getUser, hasPerm, loadUser } from './session.js';
import { renderLogin } from './pages/login.js';
import { renderRegister } from './pages/dangky.js';
import { escapeHtml } from './util/html.js';
import { applyTheme, getTheme, THEME_EVENT } from './theme.js';
import * as dashboard from './pages/dashboard.js';
import * as thietbi from './pages/thietbi.js';
import * as kehoach from './pages/kehoach.js';
import * as banhanh from './pages/banhanh.js';
import * as hientruong from './pages/hientruong.js';
import * as napbienban from './pages/napbienban.js';
import * as giaycn from './pages/giaycn.js';
import * as tracuu from './pages/tracuu.js';
import * as quantri from './pages/quantri.js';
import * as tieuchuan from './pages/tieuchuan.js';
import * as gioithieu from './pages/gioithieu.js';
import * as them from './pages/them.js';
import * as huongdan from './pages/huongdan.js';
import { initGuideLinks } from './components/guide.js';
import { initUnitSelects } from './components/unitselect.js';
import { closeFilterSheet, initFilterSheet } from './components/mobile.js';
import * as notfound from './pages/notfound.js';
import { renderFooter } from './components/footer.js';

const PAGES = { dashboard, thietbi, kehoach, banhanh, hientruong, napbienban, giaycn, tracuu, tieuchuan, quantri, gioithieu, them, huongdan, notfound };
const app = document.querySelector('#app');
let renderSeq = 0;

function renderMessage(title, text) {
  app.innerHTML = `<div class="auth-screen"><div class="auth-card"><h1>${escapeHtml(title)}</h1><p class="auth-lead">${escapeHtml(text)}</p></div></div>`;
}

// Lệnh đọc trang đang mở đã dùng; người dùng đã thao tác trên trang chưa (để không vẽ lại giữa chừng).
let routeKeys = new Set();
let touched = false;
let prefetched = false;
const busyCall = trackBusy(call);
const pageCall = trackingCall(busyCall, { onRead: (k) => routeKeys.add(k) });
// Header và tải trước chạy ngầm: không hiện "Đang tải…".
const quietCall = trackingCall(call, { onRead: (k) => routeKeys.add(k) });
const canOpen = (name) => { const p = PAGES[name]; return Boolean(p) && (!p.perm || hasPerm(p.perm)); };

/** Tải ngầm thấy dữ liệu mới của trang đang mở: chưa thao tác thì vẽ lại tại chỗ, đã thao tác thì hiện nút Cập nhật. */
let freshTimer = 0;
onDataChange((key) => {
  if (!routeKeys.has(key)) return;
  clearTimeout(freshTimer);
  freshTimer = setTimeout(() => {
    if (!touched && !document.querySelector('dialog[open]')) return rerenderKeepScroll();
    const main = app.querySelector('main.content');
    if (!main || main.querySelector('.data-fresh')) return;
    main.insertAdjacentHTML('afterbegin', '<div class="data-fresh" role="status"><span>Có dữ liệu mới hơn trên máy chủ.</span> <button class="btn btn-secondary" type="button" data-fresh-reload>Cập nhật</button></div>');
  }, 300);
});
function rerenderKeepScroll() {
  const y = window.scrollY;
  renderRoute();
  setTimeout(() => window.scrollTo(0, y), 60);
}
['input', 'change', 'keydown', 'pointerdown'].forEach((t) => app.addEventListener(t, (e) => { if (e.target.closest?.('#page-content')) touched = true; }, true));

function handleSignOut() {
  signOut();
  clearUser();
  clearShared();
  prefetched = false;
  renderRoute();
}

async function renderRoute(notice = '') {
  const seq = ++renderSeq;
  resetBusy();
  document.body.classList.remove('entry-mode');
  closeFilterSheet();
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
      if (err.code === 'FORBIDDEN') return renderRegister(app, { call: busyCall, message: err.message, onRegistered: () => { clearUser(); renderRoute(); } });
      return renderMessage('Không tải được tài khoản', err.message);
    }
    if (seq !== renderSeq) return;
  }

  applyTheme(getUser()?.giao_dien);
  const route = parseRoute(location.hash);
  let page = PAGES[route.name] || notfound;
  const allowed = !page.perm || hasPerm(page.perm);
  const user = getUser();
  app.innerHTML = `<div class="shell"><div class="main-col">${renderTopbar(route.name, user, renderNav(['napbienban', 'giaycn'].includes(route.name) ? 'banhanh' : route.name, user))}<main class="content"><section class="page" id="page-content"></section></main>${renderFooter()}</div></div>`;
  bindTopbar(app, { route: route.name, user, call: quietCall });
  const target = app.querySelector('#page-content');
  if (!allowed) {
    target.innerHTML = '<h1>Không có quyền truy cập</h1><p>Tài khoản của bạn không được mở trang này.</p>';
    return;
  }
  routeKeys = new Set();
  touched = false;
  page.render(target, route.params, { user, call: pageCall });
  if (!prefetched) { prefetched = true; prefetchIdle(quietCall, canOpen); }
}

// Nút Đăng xuất ở menu tài khoản và trang Thêm (điện thoại).
app.addEventListener('click', (e) => {
  if (e.target.closest('[data-signout]')) handleSignOut();
  if (e.target.closest('[data-fresh-reload]')) rerenderKeepScroll();
});
bindPrefetchLinks(app, quietCall, (n) => Boolean(getUser()) && canOpen(n));
window.addEventListener('hashchange', () => renderRoute());
window.addEventListener(THEME_EVENT, () => renderRoute());
window.addEventListener(AUTH_EXPIRED_EVENT, () => {
  clearUser();
  clearShared();
  prefetched = false;
  renderRoute('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
});
applyTheme(getTheme());
renderRoute();
ensureIconDefs();
initBackToTop();
initBusy();
initFilterSheet();
initUnitSelects();
initGuideLinks();
initScrollAreas();
