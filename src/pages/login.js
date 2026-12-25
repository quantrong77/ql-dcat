import { renderSignInButton } from '../auth.js';
import { escapeHtml } from '../util/html.js';

const LOGO = '<svg width="56" height="56" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

function frame(inner) {
  return `<div class="auth-screen"><div class="auth-card">${LOGO}<h1>Quản lý dụng cụ an toàn</h1>${inner}</div></div>`;
}

/** Màn đăng nhập. onSignedIn được gọi khi Google trả về token. */
export function renderLogin(el, onSignedIn, notice = '') {
  el.innerHTML = frame(`
    <p class="auth-lead">Đăng nhập bằng tài khoản Google đã được quản trị viên cấp quyền.</p>
    ${notice ? `<p class="auth-notice" role="status">${escapeHtml(notice)}</p>` : ''}
    <div id="gsi-button" class="auth-button"></div>
    <p class="auth-error" id="auth-error" role="alert" hidden></p>`);
  renderSignInButton(el.querySelector('#gsi-button'), onSignedIn).catch((err) => {
    const box = el.querySelector('#auth-error');
    box.textContent = err.message;
    box.hidden = false;
  });
}

/** Đăng nhập Google thành công nhưng tài khoản chưa có trong danh sách người dùng. */
export function renderForbidden(el, message, onSignOut) {
  el.innerHTML = frame(`
    <p class="auth-error" role="alert">${escapeHtml(message)}</p>
    <p class="auth-lead">Gửi email Google của bạn cho quản trị viên để được thêm vào hệ thống, rồi đăng nhập lại.</p>
    <button type="button" class="btn btn-secondary" id="btn-signout">Đăng nhập tài khoản khác</button>`);
  el.querySelector('#btn-signout').addEventListener('click', onSignOut);
}
