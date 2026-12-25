import { escapeHtml } from '../util/html.js';
import { roleText } from '../session.js';

export function render(el, params, { user }) {
  const scope = user.scope === '*' ? 'Tất cả đơn vị' : `${user.scope.length} đơn vị quản lý`;
  el.innerHTML = `<h1>Tổng quan</h1>
    <p>Xin chào ${escapeHtml(user.ho_ten || user.email)}. Vai trò: ${escapeHtml(roleText(user.roles))}. Phạm vi: ${escapeHtml(scope)}.</p>
    <p class="muted">Bảng tổng quan sẽ có ở giai đoạn 10.</p>`;
}
