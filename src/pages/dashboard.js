import { escapeHtml } from '../util/html.js';
import { roleText } from '../session.js';
import { fmtDate } from './thietbi.js';
import { countBands, daysText } from './kehoach.js';

/** Thẻ cảnh báo hạn thí nghiệm: số quá hạn / gấp và 5 dụng cụ cần làm trước. */
export function alertMarkup(due, dm = {}) {
  if (!due) return '';
  const c = countBands(due.rows);
  if (!c.qua_han && !c.gap) return '<section class="dash-alert dash-ok"><h2>Hạn thí nghiệm</h2><p>Không có dụng cụ quá hạn hoặc sắp đến hạn trong ' + due.canh_bao_ngay + ' ngày tới.</p></section>';
  const unit = (ma) => (dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
  const top = due.rows.filter((r) => r.muc === 'qua_han' || r.muc === 'gap').slice(0, 5);
  return `<section class="dash-alert"><h2>Hạn thí nghiệm</h2>
    <p><strong class="dash-fail">${c.qua_han} dụng cụ quá hạn</strong>, <strong class="dash-warn">${c.gap} dụng cụ đến hạn trong ${due.canh_bao_ngay} ngày</strong>.</p>
    <ul>${top.map((r) => `<li>${escapeHtml(r.ma_hieu)} · ${escapeHtml(unit(r.don_vi_ql))} · hạn ${fmtDate(r.ngay_tn_tiep)} (${escapeHtml(daysText(r.con_ngay))})</li>`).join('')}</ul>
    <p><a class="btn btn-primary" href="#/ke-hoach">Xem kế hoạch thí nghiệm</a></p></section>`;
}

export function render(el, params, { user, call }) {
  const scope = user.scope === '*' ? 'Tất cả đơn vị' : `${user.scope.length} đơn vị quản lý`;
  el.innerHTML = `<h1>Tổng quan</h1>
    <p>Xin chào ${escapeHtml(user.ho_ten || user.email)}. Vai trò: ${escapeHtml(roleText(user.roles))}. Phạm vi: ${escapeHtml(scope)}.</p>
    <div data-alert><p role="status" class="muted">Đang kiểm tra hạn thí nghiệm…</p></div>
    <p class="muted">Bảng tổng quan sẽ có ở giai đoạn 10.</p>`;
  if (!call) return;
  Promise.all([call('kehoach.due'), call('danhmuc.get')]).then(([due, dm]) => {
    const box = el.querySelector('[data-alert]');
    if (box) box.innerHTML = alertMarkup(due, dm);
  }).catch((e) => {
    const box = el.querySelector('[data-alert]');
    if (box) box.innerHTML = `<p role="alert">${escapeHtml(e?.message || 'Không tải được hạn thí nghiệm.')}</p>`;
  });
}
