import { renderSignInButton } from '../auth.js';
import { escapeHtml } from '../util/html.js';
import workerPhoto from '../assets/cong-nhan.jpg';
import { SLOGAN, sloganBar } from '../components/slogan.js';
import { APP_NAME, renderFooter } from '../components/footer.js';

const LOGO = '<svg width="56" height="56" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

const TOWERS = '<svg class="auth-towers" viewBox="0 0 800 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="none" stroke="#b9d2ee" stroke-width="2" stroke-linejoin="round"><path d="M90 260 L120 60 L150 260 M120 60 L120 30 M80 90 H160 M88 130 H152 M106 150 L140 200 M134 150 L100 200 M100 200 L148 250 M140 200 L94 250"/><path d="M560 260 L600 40 L640 260 M600 40 V10 M550 75 H650 M558 120 H642 M585 140 L628 200 M615 140 L572 200 M572 200 L636 252 M628 200 L566 252"/><path d="M80 90 Q340 170 550 75 M160 90 Q380 180 650 75 M88 130 Q330 205 558 120 M152 130 Q380 215 642 120 M650 75 Q740 110 800 100 M0 110 Q40 100 80 90"/></g></svg>';
const CHECK = '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#17773f"/><path d="m7.6 12.4 3 3 5.8-6.3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const GEAR = ['Nón trắng cài quai', 'Đồng phục cam, áo dài tay cài khuy', 'Dây an toàn toàn thân', 'Găng hạ thế', 'Ủng cách điện', 'Sào thử điện gắn bút thử điện'];

/** Khung chung của màn đăng nhập: header có câu khẩu hiệu chạy, hình công nhân, ô đăng nhập. */
export function frame(inner) {
  return `<div class="auth-page">
  <header class="auth-head"><div class="auth-head-in">${LOGO.replace('width="56" height="56"', 'width="36" height="36"')}<span class="auth-app">${APP_NAME}</span><span class="auth-org">Truyền tải điện Lâm Đồng &amp; Khánh Hòa</span></div>${sloganBar()}</header>
  <main class="auth-main">
    <section class="auth-hero" aria-label="An toàn lao động">${TOWERS}
      <div class="auth-hero-text"><h2 class="auth-slogan">${SLOGAN}</h2>
        <p>Trước mỗi lần thao tác, kiểm tra đủ trang bị và dụng cụ còn hạn thí nghiệm:</p>
        <ul class="auth-gear">${GEAR.map((g) => `<li>${CHECK}${g}</li>`).join('')}</ul></div>
      <div class="auth-worker"><img src="${workerPhoto}" width="720" height="1046" alt="Công nhân điện mặc đủ bảo hộ lao động: nón trắng cài quai, đồng phục cam, dây an toàn toàn thân, găng cách điện, ủng cách điện, tay cầm sào thử điện, đứng trên thảm cách điện trong trạm biến áp"></div>
    </section>
    <section class="auth-card">${LOGO}<h1>${APP_NAME}</h1>${inner}</section>
  </main>${renderFooter({ withAbout: false })}</div>`;
}

/** Màn đăng nhập. onSignedIn được gọi khi Google trả về token. */
export function renderLogin(el, onSignedIn, notice = '') {
  el.innerHTML = frame(`
    <p class="auth-lead">Đăng nhập bằng tài khoản Google đã được quản trị viên cấp quyền.</p>
    ${notice ? `<p class="auth-notice" role="status">${escapeHtml(notice)}</p>` : ''}
    <div id="gsi-button" class="auth-button"></div>
    <p class="auth-error" id="auth-error" role="alert" hidden></p>
    <p class="auth-foot"><strong>Chưa có tài khoản?</strong> Vẫn bấm Đăng nhập bằng Google, rồi điền form đăng ký để quản trị viên duyệt và phân quyền. Bạn nhận email khi xong.</p>`);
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
