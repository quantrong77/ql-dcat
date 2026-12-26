// Quản trị → Chu kỳ thí nghiệm: đổi chu kỳ (tháng) của từng loại dụng cụ, có thể tính lại hạn TN tiếp
// cho dụng cụ đang có (lần TN gần nhất + chu kỳ mới).
import { escapeHtml as esc } from '../util/html.js';
import { skeleton } from '../components/skeleton.js';

export function cycleMarkup(loaiDc = [], notice = '') {
  return `<section class="ck-section">
    <div class="admin-section-heading"><h2>Chu kỳ thí nghiệm theo loại dụng cụ</h2></div>
    <p class="muted">Chu kỳ dùng để tính hạn thí nghiệm tiếp theo khi ban hành biên bản và trong Kế hoạch thí nghiệm.</p>
    <label class="admin-check ck-apply"><input type="checkbox" name="ap_dung_lai" checked> Khi đổi chu kỳ, tính lại hạn TN tiếp của dụng cụ đang có (lần TN gần nhất + chu kỳ mới)</label>
    <p class="admin-notice" role="status" data-ck-notice>${esc(notice)}</p>
    <div class="admin-table-wrap"><table class="admin-table ck-table">
      <thead><tr><th>Loại dụng cụ</th><th>Số dụng cụ</th><th>Chu kỳ (tháng)</th><th>Thao tác</th></tr></thead>
      <tbody>${loaiDc.map((l, i) => `<tr data-i="${i}">
        <td>${esc(l.ten)} <span class="muted">(${esc(l.ma)})</span>${l.active ? '' : ' <span class="muted">· đã tắt</span>'}</td>
        <td>${Number(l.so_dc) || 0}</td>
        <td><input class="ck-input" type="number" min="1" max="120" step="1" inputmode="numeric" name="chu_ky" aria-label="Chu kỳ ${esc(l.ten)} (tháng)" value="${esc(l.chu_ky_thang)}"></td>
        <td><button class="btn btn-primary" type="button" data-ck-save="${i}" disabled>Lưu</button><span class="ck-err" role="alert"></span></td>
      </tr>`).join('') || '<tr><td colspan="4">Chưa có loại dụng cụ.</td></tr>'}</tbody>
    </table></div>
  </section>`;
}

export function bindCycles(el, call) {
  let data = null;
  const paint = (notice = '') => { el.innerHTML = cycleMarkup(data.loaiDc, notice); };
  const load = async () => {
    el.innerHTML = skeleton('table', 'Đang tải chu kỳ thí nghiệm…', 5);
    try { data = await call('danhmuc.all'); paint(); } catch (err) {
      el.innerHTML = `<p role="alert">${esc(err?.message || 'Không tải được danh mục.')}</p><button class="btn btn-primary" type="button" data-ck-retry>Thử lại</button>`;
    }
  };
  el.addEventListener('input', (e) => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr || e.target.name !== 'chu_ky') return;
    const l = data.loaiDc[Number(tr.dataset.i)];
    tr.querySelector('[data-ck-save]').disabled = Number(e.target.value) === Number(l.chu_ky_thang) || !e.target.value;
  });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-ck-retry]')) { load(); return; }
    const btn = e.target.closest('[data-ck-save]');
    if (!btn) return;
    const tr = btn.closest('tr');
    const l = data.loaiDc[Number(btn.dataset.ckSave)];
    const months = Number(tr.querySelector('[name="chu_ky"]').value);
    const err = tr.querySelector('.ck-err');
    if (!(Number.isInteger(months) && months >= 1 && months <= 120)) { err.textContent = 'Chu kỳ là số tháng từ 1 đến 120.'; return; }
    const apply = el.querySelector('[name="ap_dung_lai"]').checked;
    if (apply && Number(l.so_dc) && !confirm(`Đổi chu kỳ ${l.ten} từ ${l.chu_ky_thang} thành ${months} tháng và tính lại hạn TN tiếp cho ${l.so_dc} dụng cụ?`)) return;
    btn.disabled = true; err.textContent = '';
    try {
      data = await call('loaidc.save', { ma: l.ma, ten: l.ten, chu_ky_thang: months, mau_bien_ban: l.mau_bien_ban, active: l.active, ap_dung_lai: apply });
      paint(`Đã đổi chu kỳ ${l.ten} thành ${months} tháng${apply ? `, tính lại hạn cho ${data.cap_nhat_han || 0} dụng cụ` : ''}.`);
    } catch (ex) { err.textContent = ex?.message || 'Không lưu được chu kỳ.'; btn.disabled = false; }
  });
  load();
}
