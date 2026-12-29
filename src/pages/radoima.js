// Rà dụng cụ nghi đổi mã: mỗi dụng cụ báo quá hạn kèm các mã có thể là mã mới của nó.
// Trang Thiết bị vẽ màn hình này và dùng chung khung chi tiết: bấm mã nào cũng xem, sửa, đổi mã, gộp được tại chỗ.
import { reasonMarkup } from '../components/lydo.js';
import { unitOptions } from '../components/unitselect.js';
import { escapeHtml as esc } from '../util/html.js';
import { statusChip } from '../components/icons3d.js';
import { toolState } from '../components/cabinet.js';
import { activeCount, filterButton, filterSheet } from '../components/mobile.js';
import { fmtDate } from './thietbi.js';

const MAX = 4;

/** Ghép kết quả máy chủ với danh sách dụng cụ và bộ lọc. Có mã trùng số seri lên trước, rồi có mã nghi trùng, rồi theo hạn. */
export function reviewRows(nghi = [], tools = [], f = {}) {
  const by = new Map(tools.map((t) => [t.id, t]));
  const rank = (r) => (r.list[0]?.trung_seri ? 0 : r.list.length ? 1 : 2);
  return nghi.map((n) => ({ tool: by.get(n.id), list: (n.ung_vien || []).map((u) => ({ ...u, tool: by.get(u.id) })).filter((u) => u.tool) }))
    .filter((r) => r.tool && (!f.donVi || r.tool.don_vi_ql === f.donVi) && (!f.loai || r.tool.loai === f.loai))
    .sort((a, b) => rank(a) - rank(b) || String(a.tool.ngay_tn_tiep).localeCompare(String(b.tool.ngay_tn_tiep)) || String(a.tool.ma_hieu).localeCompare(String(b.tool.ma_hieu), 'vi', { numeric: true }));
}

const info = (t) => [t.so_seri ? `Seri ${t.so_seri}` : 'Chưa ghi số seri', t.nam_sx ? `SX ${t.nam_sx}` : '', [t.hieu, t.kieu].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
const chip = (t, today) => {
  const s = toolState(t, today);
  return statusChip(s.key, esc(s.days === null ? s.label : s.days < 0 ? `Quá ${-s.days} ngày` : `Còn ${s.days} ngày`));
};
const code = (t) => `<button type="button" class="ra-code" data-tool-id="${esc(t.id)}" title="Xem và sửa thông tin">${esc(t.ma_hieu)}</button>`;

function itemMarkup(r, ctx) {
  const { units, types, today, canEdit, canMerge } = ctx;
  const t = r.tool;
  const act = (a, label) => `<button class="btn btn-secondary btn-sm" type="button" data-action="${a}" data-id="${esc(t.id)}" aria-label="${label} ${esc(t.ma_hieu)}">${label}</button>`;
  const cands = r.list.slice(0, MAX).map((u) => `<li>
      <div class="ra-main">${code(u.tool)}${chip(u.tool, today)}</div>
      <p class="ra-info">Thí nghiệm ${fmtDate(u.tool.ngay_tn_gan_nhat)} · ${esc(info(u.tool))}</p>
      <p class="ra-why">${u.giong.length ? `<span><strong>Giống:</strong> ${esc(u.giong.join(', '))}</span>` : '<span>Cùng đơn vị, cùng loại</span>'}${u.khac.length ? `<span class="ra-diff"><strong>Khác:</strong> ${esc(u.khac.join(', '))}</span>` : ''}</p>
      ${canMerge ? `<button class="btn btn-${u.trung_seri ? 'primary' : 'secondary'} btn-sm" type="button" data-action="gop" data-id="${esc(t.id)}" data-khac="${esc(u.id)}" aria-label="Gộp với mã này: ${esc(u.tool.ma_hieu)}, mã cũ ${esc(t.ma_hieu)}">Gộp với mã này</button>` : ''}</li>`).join('');
  return `<article class="ra-item">
    <div class="ra-old"><div class="ra-main">${code(t)}${chip(t, today)}</div>
      <p class="ra-info">${esc(types[t.loai] || t.loai)} · ${esc(units[t.don_vi_ql] || t.don_vi_ql)}</p>
      <p class="ra-info">Thí nghiệm ${fmtDate(t.ngay_tn_gan_nhat) || 'chưa có'} · ${esc(info(t))}</p>
      <p class="ra-info"><strong>Lý do quá hạn</strong></p>${reasonMarkup(t, { canEdit, attr: 'data-action="ly_do"' })}
      ${canEdit ? `<div class="ra-act">${act('sua', 'Sửa thông tin')}${act('doi_ma', 'Đổi mã hiệu')}</div>` : ''}</div>
    ${cands ? `<div class="ra-new"><h3>Có thể là mã mới</h3><ul>${cands}</ul>${r.list.length > MAX ? `<p class="ra-info">Còn ${r.list.length - MAX} mã khác ít giống hơn.${canMerge ? ' Mở chi tiết, bấm Gộp dụng cụ trùng để chọn.' : ''}</p>` : ''}</div>` : ''}</article>`;
}

export function reviewMarkup(state, user = {}, today = '') {
  const dm = state.danhMuc; const f = state.filters; const perms = user.perms || [];
  const names = (list) => Object.fromEntries((list || []).map((x) => [x.ma, x.ten]));
  const ctx = { units: names(dm.donViQl), types: names(dm.loaiDc), today, canEdit: perms.includes('dungcu.write'), canMerge: perms.includes('biendong.write') };
  const rows = reviewRows(state.nghi, state.tools, f);
  const found = rows.filter((r) => r.list.length); const none = rows.filter((r) => !r.list.length);
  const opts = (list, val) => (list || []).map((x) => `<option value="${esc(x.ma)}"${val === x.ma ? ' selected' : ''}>${esc(x.ten)}</option>`).join('');
  const section = (h, note, list) => (list.length ? `<section class="ra-sec"><h2>${h} (${list.length})</h2><p class="muted">${note}</p>${list.map((r) => itemMarkup(r, ctx)).join('')}</section>` : '');
  return `<p><a href="#/thiet-bi${f.donVi ? `/${encodeURIComponent(f.donVi)}` : ''}">← Dụng cụ an toàn</a></p>
    <h1>Rà dụng cụ nghi đổi mã</h1><p role="status" class="tool-notice" tabindex="-1">${esc(state.notice)}</p>
    <p class="muted">Dụng cụ báo quá hạn có thể đã đổi mã và thí nghiệm lại theo mã mới. Bấm vào mã để xem và sửa thông tin ngay tại đây.</p>
    <div class="tool-filters">${filterButton(activeCount(f, ['donVi', 'loai']))}${filterSheet(`<label>Đơn vị<select name="donVi" data-units><option value="">Tất cả đơn vị</option>${unitOptions(dm.donViQl, f.donVi)}</select></label><label>Loại<select name="loai"><option value="">Tất cả loại</option>${opts(dm.loaiDc, f.loai)}</select></label>`, { title: 'Lọc dụng cụ', result: `Xem ${rows.length} dụng cụ` })}</div>
    ${section('Có mã nghi trùng', ctx.canMerge ? 'Phần mềm chỉ gợi ý. Đối chiếu số seri, năm sản xuất trên dụng cụ thật rồi mới gộp.' : 'Phần mềm chỉ gợi ý. Nếu đúng là một dụng cụ, nhờ người thí nghiệm gộp hai mã.', found)}
    ${section('Chưa thấy mã mới', `Nếu đã thí nghiệm lại: ${ctx.canEdit ? 'bấm <strong>Đổi mã hiệu</strong> khi dụng cụ đã đổi mã, rồi ' : ''}${perms.includes('bbtn.write') ? '<a href="#/nap-bien-ban">nạp biên bản đã ký</a>' : 'nhờ người thí nghiệm nạp biên bản đã ký'}. Nếu chưa thì đưa đi thí nghiệm.`, none)}
    ${rows.length ? '' : `<p class="m-empty">${f.donVi || f.loai ? 'Không có dụng cụ quá hạn theo bộ lọc này.' : 'Không có dụng cụ nào quá hạn.'}</p>`}`;
}
