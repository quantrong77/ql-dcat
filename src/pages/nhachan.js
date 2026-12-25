// Quản trị → Nhắc hạn: số ngày cảnh báo, địa chỉ phần mềm trong email, xem trước và gửi email nhắc hạn hôm nay.
import { escapeHtml as e } from '../util/html.js';

export function reminderMarkup(state) {
  const g = state.cfg?.gia_tri || {};
  const p = state.preview;
  const off = g.nhac_email === 'tat';
  const list = p ? (p.list.length
    ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Đơn vị</th><th>Gửi tới</th><th>Tiêu đề</th></tr></thead><tbody>${p.list.map((m) => `<tr><td>${e(m.ten)}</td><td>${e(m.to.join(', '))}</td><td>${e(m.subject)}</td></tr>`).join('')}</tbody></table></div>`
    : '<p>Hôm nay không có email nhắc nào cần gửi.</p>') : '';
  // Xem trước vẫn chạy khi tắt, để biết nếu bật thì sẽ gửi những gì.
  return `<form class="admin-form" data-form="remind-cfg"><h2>Cài đặt nhắc hạn</h2>
    <label class="admin-check"><input type="checkbox" name="nhac_email"${g.nhac_email === 'tat' ? '' : ' checked'}> Gửi email nhắc hạn cho các đơn vị</label>
    <p class="muted">Bỏ chọn để tạm dừng mọi email nhắc hạn. Cảnh báo trên phần mềm vẫn hiện. Muốn dừng riêng một đơn vị, xóa email của đơn vị đó ở Danh mục → Đơn vị quản lý.</p>
    <label>Cảnh báo trước hạn (ngày)<input type="number" name="canh_bao_ngay" min="1" max="365" value="${e(g.canh_bao_ngay || '30')}"></label>
    <label>Địa chỉ phần mềm (gắn vào email)<input type="url" name="app_url" placeholder="https://…" value="${e(g.app_url || '')}"></label>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu cài đặt</button><span role="status" data-cfg-status></span></div></form>
  <section class="admin-form"><h2>Email nhắc hạn hôm nay</h2>
    <p class="muted">Mỗi ngày phần mềm gửi email cho đơn vị quản lý khi dụng cụ còn 30, 7 hoặc 0 ngày đến hạn; dụng cụ quá hạn được nhắc lại mỗi thứ Hai; đơn vị chưa đăng ký đợt thí nghiệm được nhắc khi còn 2 tháng đến ngày bắt đầu đợt, và 7 ngày, 1 ngày trước hạn đăng ký. Email gửi tới danh sách "Email nhận cảnh báo" của từng đơn vị (Danh mục → Đơn vị quản lý).</p>
    <div class="admin-form-actions"><button class="btn btn-secondary" type="button" data-remind="preview">Xem trước</button>
    ${off ? '<p class="dash-warn"><strong>Email nhắc hạn đang tắt</strong>: phần mềm không gửi email nào, kể cả khi bấm gửi ngay.</p>' : ''}
    ${p && p.list.length && !off ? `<button class="btn btn-primary" type="button" data-remind="send">Gửi ngay ${p.list.length} email</button>` : ''}</div>
    <p role="status" data-remind-status>${e(state.status || '')}</p>${list}
    ${p ? `<p class="muted">Hạn mức gửi còn lại hôm nay: ${e(p.quota)} người nhận.</p>` : ''}</section>`;
}

export function bindReminders(el, call) {
  const state = { cfg: null, preview: null, status: '' };
  const paint = () => { el.innerHTML = reminderMarkup(state); };
  const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (err) { state.status = err?.message || 'Đã xảy ra lỗi.'; paint(); } finally { if (btn.isConnected) btn.disabled = false; } };
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-remind]');
    if (!b) return;
    if (b.dataset.remind === 'preview') busy(b, async () => { state.preview = await call('remind.run', {}); state.status = ''; paint(); });
    if (b.dataset.remind === 'send') {
      if (!confirm(`Gửi ${state.preview.list.length} email nhắc hạn ngay bây giờ?`)) return;
      busy(b, async () => { const r = await call('remind.run', { send: true }); state.preview = null; state.status = `Đã gửi ${r.sent} email.`; paint(); });
    }
  });
  el.addEventListener('submit', (ev) => {
    const f = ev.target;
    if (!f.matches('[data-form="remind-cfg"]')) return;
    ev.preventDefault();
    const gia_tri = { nhac_email: f.querySelector('[name=nhac_email]').checked ? 'bat' : 'tat', canh_bao_ngay: f.querySelector('[name=canh_bao_ngay]').value.trim(), app_url: f.querySelector('[name=app_url]').value.trim() };
    busy(f.querySelector('[type=submit]'), async () => { state.cfg = await call('cauhinh.save', { gia_tri }); paint(); el.querySelector('[data-cfg-status]').textContent = gia_tri.nhac_email === 'tat' ? 'Đã lưu. Email nhắc hạn đã tắt.' : 'Đã lưu.'; });
  });
  paint();
  call('cauhinh.get').then((c) => { state.cfg = c; paint(); }).catch((err) => { state.status = err?.message || 'Không tải được cài đặt.'; paint(); });
}
