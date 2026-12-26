// Đăng ký tài khoản: người đã đăng nhập Google nhưng chưa có trong danh sách người dùng tự gửi yêu cầu.
// Quản trị duyệt và phân quyền ở Quản trị → Người dùng. Gửi yêu cầu không cấp quyền gì.
import { escapeHtml as esc } from '../util/html.js';
import { frame } from './login.js';

export const REQ_ROLES = [
  { ma: 'QLDCAT', ten: 'Người quản lý DCAT', note: 'Đội/Tổ quản lý vận hành: xem dụng cụ, đăng ký thí nghiệm' },
  { ma: 'NTN', ten: 'Người thí nghiệm', note: 'Lập biên bản thí nghiệm găng, ủng, bút, thảm, ghế, dây' },
  { ma: 'KDV', ten: 'Kiểm định viên', note: 'Thêm biên bản kiểm định sào, giấy chứng nhận' }
];

const fmtDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const unitName = (list, ma) => (list || []).find((u) => u.ma === ma)?.ten || ma || '';

function unitOptions(list, selected, groupKey) {
  const opt = (u) => `<option value="${esc(u.ma)}"${u.ma === selected ? ' selected' : ''}>${esc(u.ten)}</option>`;
  if (!groupKey) return list.map(opt).join('');
  const groups = [...new Set(list.map((u) => u[groupKey] || ''))];
  return groups.map((g) => (g ? `<optgroup label="${esc(g)}">${list.filter((u) => (u[groupKey] || '') === g).map(opt).join('')}</optgroup>` : list.filter((u) => !u[groupKey]).map(opt).join(''))).join('');
}

/** Form đăng ký (điền sẵn yêu cầu cũ nếu có). */
export function registerForm(st) {
  const r = st.request || {};
  const role = r.vai_tro || '';
  const u = st.units || { donViQl: [], donViTn: [] };
  return `<form class="reg-form" data-reg-form novalidate>
    <p class="auth-lead">Điền thông tin để gửi yêu cầu. Quản trị sẽ duyệt và phân quyền; bạn nhận email khi có kết quả.</p>
    <label>Email Google<input type="email" value="${esc(st.email)}" readonly aria-readonly="true"></label>
    <label>Họ tên<input name="ho_ten" required maxlength="80" autocomplete="name" value="${esc(r.ho_ten || st.name || '')}"></label>
    <fieldset><legend>Vai trò đề nghị</legend>
      ${REQ_ROLES.map((x) => `<label class="reg-role"><input type="radio" name="vai_tro" value="${x.ma}"${role === x.ma ? ' checked' : ''} required><span><strong>${esc(x.ten)}</strong><small>${esc(x.note)}</small></span></label>`).join('')}
    </fieldset>
    <label data-unit="ql"${role === 'QLDCAT' ? '' : ' hidden'}>Đơn vị quản lý<select name="don_vi_ql"><option value="">— Chọn đơn vị —</option>${unitOptions(u.donViQl, r.don_vi_ql, 'truc_thuoc')}</select></label>
    <label data-unit="tn"${role === 'NTN' || role === 'KDV' ? '' : ' hidden'}>Đơn vị thí nghiệm<select name="don_vi_tn"><option value="">— Chọn đơn vị —</option>${unitOptions(u.donViTn, r.don_vi_tn)}</select></label>
    <label>Điện thoại (không bắt buộc)<input name="dien_thoai" type="tel" maxlength="20" autocomplete="tel" value="${esc(r.dien_thoai || '')}"></label>
    <label>Ghi chú cho Quản trị (không bắt buộc)<textarea name="ghi_chu" rows="2" maxlength="300">${esc(r.ghi_chu || '')}</textarea></label>
    <p class="auth-error" role="alert" data-reg-error hidden></p>
    <div class="reg-actions"><button class="btn btn-primary" type="submit">${st.request ? 'Gửi lại yêu cầu' : 'Gửi yêu cầu đăng ký'}</button>
      ${st.request?.trang_thai === 'cho_duyet' ? '<button class="btn btn-secondary" type="button" data-reg-cancel>Hủy sửa</button>' : ''}</div>
  </form>`;
}

/** Nội dung ô đăng ký theo trạng thái: chưa gửi, chờ duyệt, bị từ chối, bị khóa. */
export function registerMarkup(st, editing = false) {
  const other = '<button type="button" class="btn btn-secondary" data-signout>Đăng nhập tài khoản khác</button>';
  if (st.locked) {
    return `<p class="auth-error" role="alert">Tài khoản ${esc(st.email)} đã bị khóa.</p><p class="auth-lead">Liên hệ quản trị viên nếu cần mở lại.</p>${other}`;
  }
  if (st.no_role) {
    return `<p class="auth-error" role="alert">Tài khoản ${esc(st.email)} chưa được gán vai trò.</p><p class="auth-lead">Liên hệ quản trị viên để được phân quyền.</p>${other}`;
  }
  const r = st.request;
  if (r && r.trang_thai === 'cho_duyet' && !editing) {
    const unit = r.vai_tro === 'QLDCAT' ? unitName(st.units?.donViQl, r.don_vi_ql) : unitName(st.units?.donViTn, r.don_vi_tn);
    const role = REQ_ROLES.find((x) => x.ma === r.vai_tro)?.ten || r.vai_tro;
    return `<div class="reg-wait" role="status"><h2>Đã gửi yêu cầu, đang chờ duyệt</h2>
      <p>Gửi ngày ${esc(fmtDay(r.ngay_gui))} cho email <strong>${esc(st.email)}</strong>.</p>
      <dl class="reg-sum"><dt>Họ tên</dt><dd>${esc(r.ho_ten)}</dd><dt>Vai trò đề nghị</dt><dd>${esc(role)}</dd><dt>Đơn vị</dt><dd>${esc(unit)}</dd></dl>
      <p class="muted">Quản trị duyệt xong, bạn nhận email báo. Sau đó bấm <strong>Kiểm tra lại</strong> hoặc tải lại trang.</p></div>
      <div class="reg-actions"><button class="btn btn-primary" type="button" data-reg-reload>Kiểm tra lại</button><button class="btn btn-secondary" type="button" data-reg-edit>Sửa yêu cầu</button></div>${other}`;
  }
  const rejected = r && r.trang_thai === 'tu_choi'
    ? `<p class="auth-error" role="alert">Yêu cầu gửi ngày ${esc(fmtDay(r.ngay_gui))} chưa được chấp nhận${r.ly_do ? `: ${esc(r.ly_do)}` : '.'} Bạn có thể sửa và gửi lại.</p>` : '';
  const intro = r ? '' : `<p class="auth-notice">Tài khoản <strong>${esc(st.email)}</strong> chưa có trong danh sách người dùng.</p>`;
  return `${intro}${rejected}${registerForm(st)}${other}`;
}

export function formData(form) {
  const d = new FormData(form);
  const role = String(d.get('vai_tro') || '');
  return {
    ho_ten: String(d.get('ho_ten') || '').trim(), vai_tro: role,
    don_vi_ql: role === 'QLDCAT' ? String(d.get('don_vi_ql') || '') : '',
    don_vi_tn: role === 'NTN' || role === 'KDV' ? String(d.get('don_vi_tn') || '') : '',
    dien_thoai: String(d.get('dien_thoai') || '').trim(), ghi_chu: String(d.get('ghi_chu') || '').trim()
  };
}

/** Kiểm tra phía trình duyệt (máy chủ kiểm tra lại). */
export function checkForm(p) {
  if (!p.ho_ten) return 'Nhập họ tên.';
  if (!p.vai_tro) return 'Chọn vai trò đề nghị.';
  if (p.vai_tro === 'QLDCAT' && !p.don_vi_ql) return 'Chọn đơn vị quản lý của bạn.';
  if ((p.vai_tro === 'NTN' || p.vai_tro === 'KDV') && !p.don_vi_tn) return 'Chọn đơn vị thí nghiệm của bạn.';
  if (p.dien_thoai && !/^[0-9+().\s-]{6,20}$/.test(p.dien_thoai)) return 'Số điện thoại không hợp lệ.';
  return '';
}

/**
 * Trang đăng ký (thay cho thông báo "chưa được cấp quyền"). onRegistered: tài khoản đã được duyệt → tải lại.
 * Nút [data-signout] do main.js xử lý.
 */
export async function renderRegister(el, { call, onRegistered, message = '' }) {
  let st = null;
  let editing = false;
  const card = () => el.querySelector('.auth-card');
  const paint = () => { card().querySelector('.reg-box').innerHTML = registerMarkup(st, editing); };
  el.innerHTML = frame(`<div class="reg-box"><p class="auth-lead" role="status">Đang kiểm tra tài khoản…</p></div>`);
  const load = async () => {
    try {
      st = await call('taikhoan.trangthai');
    } catch (err) {
      card().querySelector('.reg-box').innerHTML = `<p class="auth-error" role="alert">${esc(message || err?.message || 'Không kiểm tra được tài khoản.')}</p><button type="button" class="btn btn-secondary" data-signout>Đăng nhập tài khoản khác</button>`;
      return;
    }
    if (st.registered) { onRegistered(); return; }
    paint();
  };
  el.addEventListener('change', (e) => {
    if (e.target.name !== 'vai_tro') return;
    const f = e.target.form;
    f.querySelector('[data-unit="ql"]').hidden = e.target.value !== 'QLDCAT';
    f.querySelector('[data-unit="tn"]').hidden = e.target.value === 'QLDCAT';
  });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-reg-reload]')) { load(); return; }
    if (e.target.closest('[data-reg-edit]')) { editing = true; paint(); card().querySelector('input[name="ho_ten"]')?.focus(); return; }
    if (e.target.closest('[data-reg-cancel]')) { editing = false; paint(); }
  });
  el.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-reg-form]');
    if (!form) return;
    e.preventDefault();
    const box = form.querySelector('[data-reg-error]');
    const p = formData(form);
    const bad = checkForm(p);
    if (bad) { box.textContent = bad; box.hidden = false; return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true; box.hidden = true;
    try {
      st = await call('taikhoan.dangky', p);
      editing = false;
      if (st.registered) { onRegistered(); return; }
      paint();
      card().querySelector('.reg-wait h2')?.focus?.();
    } catch (err) {
      box.textContent = err?.message || 'Không gửi được yêu cầu.'; box.hidden = false; btn.disabled = false;
    }
  });
  await load();
}
