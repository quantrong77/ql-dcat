// Lý do quá hạn: ô nội dung dùng chung ở Kế hoạch, Rà đổi mã, chi tiết dụng cụ; một hộp thoại để ghi, sửa, xóa.
import { escapeHtml as esc } from '../util/html.js';

const COMMON = ['Chờ đợt thí nghiệm tới', 'Đã thí nghiệm, chờ biên bản', 'Đã đổi mã hiệu, chờ cập nhật', 'Lưu kho, không sử dụng', 'Thất lạc, đang tìm', 'Hư hỏng, chờ hủy'];
const MAX = 300;
const dmy = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('/');

/** Nội dung lý do kèm nút ghi/sửa. t: dòng dụng cụ có ly_do_qua_han, ly_do_ngay. attr: thuộc tính của nút theo trang. */
export function reasonMarkup(t = {}, { canEdit = false, attr = '' } = {}) {
  const text = t.ly_do_qua_han;
  return `<div class="ld"><span class="ld-text${text ? '' : ' muted'}">${text ? `${esc(text)} <small>(ghi ngày ${esc(dmy(t.ly_do_ngay))})</small>` : 'Chưa ghi lý do'}</span>${canEdit
    ? `<button type="button" class="btn btn-secondary btn-sm" ${attr} data-id="${esc(t.id)}" aria-label="${text ? 'Sửa lý do' : 'Ghi lý do'} quá hạn của ${esc(t.ma_hieu)}">${text ? 'Sửa lý do' : 'Ghi lý do'}</button>` : ''}</div>`;
}

/** Mở hộp thoại; lưu xong gọi onSaved(kết quả máy chủ, lời báo). Lỗi hiện ngay trong hộp thoại, chữ đã nhập còn nguyên. */
export function openReason(t, { call, onSaved }) {
  const d = document.createElement('dialog');
  d.className = 'gd-dlg ld-dlg';
  d.setAttribute('aria-labelledby', 'ld-title');
  const old = t.ly_do_qua_han || '';
  d.innerHTML = `<div class="gd-dlg-head"><h2 id="ld-title">Lý do quá hạn: ${esc(t.ma_hieu)}</h2></div>
    <form class="ld-form"><div class="gd-dlg-body"><p class="muted">Hạn thí nghiệm ${esc(dmy(t.ngay_tn_tiep))}. Ghi lý do không làm thay đổi hạn, dụng cụ vẫn được tính là quá hạn. Khi có kết quả thí nghiệm mới, lý do tự hết hiệu lực.</p>
      <div class="ld-common" role="group" aria-label="Lý do thường gặp">${COMMON.map((x) => `<button type="button" class="btn btn-secondary btn-sm" data-ld>${esc(x)}</button>`).join('')}</div>
      <label>Lý do<textarea name="ly_do" rows="3" maxlength="${MAX}"${old ? '' : ' required'}>${esc(old)}</textarea></label>${old ? '<p class="muted">Để trống rồi lưu nếu muốn xóa lý do.</p>' : ''}<div role="alert"></div></div>
    <div class="gd-dlg-foot"><button type="button" class="btn btn-secondary" data-close>Đóng</button><button type="submit" class="btn btn-primary">Lưu lý do</button></div></form>`;
  const area = d.querySelector('textarea');
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) d.close();
    const b = e.target.closest('[data-ld]');
    if (b) { area.value = b.textContent; area.focus(); }
  });
  d.addEventListener('close', () => d.remove());
  d.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = d.querySelector('[type="submit"]'); const alert = d.querySelector('[role="alert"]');
    const text = area.value.trim();
    btn.disabled = true; alert.textContent = '';
    try {
      const r = await call('dungcu.lydo', { id: t.id, ly_do: text });
      d.close();
      onSaved(r, text ? `Đã ghi lý do quá hạn của ${t.ma_hieu}.` : `Đã xóa lý do quá hạn của ${t.ma_hieu}.`);
    } catch (err) { alert.textContent = err?.message || 'Không lưu được lý do.'; btn.disabled = false; }
  });
  document.body.append(d);
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  area.focus();
}
