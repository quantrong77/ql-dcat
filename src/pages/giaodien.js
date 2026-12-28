// Quản trị → Giao diện: admin chọn giao diện chung cho mọi người dùng (Cổ điển, Tem kiểm định hoặc Nổi mềm).
import { escapeHtml as e } from '../util/html.js';
import { applyTheme, getTheme, THEMES } from '../theme.js';
import { patchUser } from '../session.js';

/** Hình thu nhỏ (vẽ bằng khối, không phải ảnh chụp) để admin hình dung bố cục. */
const PREVIEW = {
  co_dien: '<span class="gd-pv gd-pv-co" aria-hidden="true"><i class="gd-side"></i><i class="gd-top"></i><i class="gd-rack"></i><i class="gd-tiles"><b></b><b></b><b></b><b></b></i></span>',
  tem: '<span class="gd-pv gd-pv-tem" aria-hidden="true"><i class="gd-head"></i><i class="gd-tags"><b></b><b></b><b></b><b class="o"></b></i><i class="gd-rack"></i></span>',
  mem: '<span class="gd-pv gd-pv-mem" aria-hidden="true"><i class="gd-side"></i><i class="gd-alert"></i><i class="gd-tiles"><b></b><b></b><b></b><b></b></i><i class="gd-rack"></i></span>'
};

export function themeMarkup(state) {
  const cur = state.value;
  return `<form class="admin-form gd-form" data-form="giao-dien"><h2>Giao diện</h2>
    <p class="muted">Áp dụng cho mọi người dùng. Người đang mở phần mềm thấy giao diện mới khi tải lại trang hoặc đăng nhập lại (chậm nhất khoảng 10 phút).</p>
    <fieldset class="gd-options"><legend class="sr-only">Chọn giao diện</legend>
      ${Object.entries(THEMES).map(([k, t]) => `<label class="gd-opt"><input type="radio" name="giao_dien" value="${e(k)}"${k === cur ? ' checked' : ''}>
        ${PREVIEW[k]}<span class="gd-text"><strong>${e(t.ten)}${k === state.saved ? ' <em>Đang dùng</em>' : ''}</strong><span>${e(t.mo_ta)}</span></span></label>`).join('')}
    </fieldset>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu giao diện</button><span role="status" data-gd-status>${e(state.status || '')}</span></div>
    <p class="admin-inline-error" role="alert">${e(state.error || '')}</p></form>`;
}

/** Gắn vào khung tab. onSaved: vẽ lại toàn bộ app theo giao diện mới. */
export function bindTheme(el, call) {
  const state = { value: getTheme(), saved: getTheme(), status: '', error: '' };
  const paint = () => { el.innerHTML = themeMarkup(state); };
  paint();
  call('cauhinh.get').then((cfg) => {
    const v = cfg?.gia_tri?.giao_dien || 'co_dien';
    state.value = v; state.saved = v; paint();
  }).catch(() => { /* giữ giá trị đang dùng */ });
  el.addEventListener('change', (ev) => { if (ev.target.name === 'giao_dien') state.value = ev.target.value; });
  el.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = el.querySelector('[type=submit]');
    btn.disabled = true; state.error = '';
    try {
      await call('cauhinh.save', { gia_tri: { giao_dien: state.value } });
      state.saved = state.value;
      state.status = `Đã lưu. Giao diện: ${THEMES[state.value].ten}.`;
      patchUser({ giao_dien: state.value });
      try { sessionStorage.setItem('qldcat.adminTab', 'theme'); } catch { /* bỏ qua */ }
      if (!applyTheme(state.value, { notify: true })) paint();
    } catch (err) {
      state.error = err?.message || 'Không lưu được giao diện.';
      paint();
    } finally { const b = el.querySelector('[type=submit]'); if (b) b.disabled = false; }
  });
}
