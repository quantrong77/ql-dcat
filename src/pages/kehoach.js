// Kế hoạch thí nghiệm, kiểm định định kỳ: dụng cụ đến hạn theo đơn vị, đợt thí nghiệm, đăng ký số lượng.
import { openReason, reasonMarkup } from '../components/lydo.js';
import { unitOptions } from '../components/unitselect.js';
import { byOldCode } from '../util/toolcode.js';
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate, normalizeText } from './thietbi.js';
import { statusIcon } from '../components/icons3d.js';
import { skeleton } from '../components/skeleton.js';
import { bindRange, hasRange, inRange, rangeFields, rangeNote, rangeNoteMarkup, repaintAround } from '../components/dateinput.js';
import { activeCount, compactRow, filterButton, filterSheet, isCompact, onCompactChange } from '../components/mobile.js';
import { exportBytes, readDangKyXlsx, templateBytes } from '../report/dangky.js';
import { XLSX_MIME } from '../report/xlsx.js';
import { pickSaveTarget } from '../docgen/index.js';

/** Màu và icon thống nhất theo mức hạn: quá hạn cam, gấp vàng, còn thời gian xanh. */
const MUC_ICON = { qua_han: 'over', gap: 'soon', con: 'ok', chua_co: 'new' };
const MUC_SHORT = { qua_han: 'Quá hạn', gap: 'Gấp', con: 'Còn thời gian', chua_co: 'Chưa có ngày' };

export const BAND = {
  qua_han: 'Quá hạn',
  gap: 'Gấp đến hạn',
  con: 'Còn thời gian',
  chua_co: 'Chưa có ngày thí nghiệm'
};
export const DOT_STATE = { mo: 'Đang đăng ký', dong: 'Đã khóa đăng ký', xong: 'Đã thí nghiệm xong' };
const NUM = ['so_luong', 'bo_sung', 'huy'];

const unitName = (dm, ma) => (dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
const loaiName = (dm, ma) => (dm.loaiDc || []).find((l) => l.ma === ma)?.ten || ma;
const has = (user, p) => (user.perms || []).includes(p);

export function daysText(n) {
  if (n === null || n === undefined || n === '') return 'Chưa có ngày';
  if (n < 0) return `Quá ${-n} ngày`;
  if (n === 0) return 'Đến hạn hôm nay';
  return `Còn ${n} ngày`;
}

/** Lọc dụng cụ đến hạn. Chỉ có Đến ngày thì vẫn gồm dụng cụ chưa có ngày thí nghiệm, vì cũng cần đưa đi thử. */
export function filterDue(rows = [], f = {}, dm = {}) {
  const q = normalizeText(f.q || '').trim();
  return rows.filter((r) => (!f.muc || r.muc === f.muc) &&
    (!f.donVi || r.don_vi_ql === f.donVi) &&
    (!f.loai || r.loai === f.loai) &&
    (inRange(r.ngay_tn_tiep, f) || (!r.ngay_tn_tiep && !f.tu_ngay)) &&
    (!q || normalizeText(`${r.ma_hieu} ${loaiName(dm, r.loai)} ${unitName(dm, r.don_vi_ql)}`).includes(q)));
}

export function countBands(rows = []) {
  const c = { qua_han: 0, gap: 0, con: 0, chua_co: 0 };
  rows.forEach((r) => { c[r.muc] = (c[r.muc] || 0) + 1; });
  return c;
}

/** Nhóm theo đơn vị, đơn vị gấp nhất lên trước (dụng cụ chưa có ngày coi như đến hạn hôm nay). */
export function groupByUnit(rows = []) {
  const map = new Map();
  rows.forEach((r) => { if (!map.has(r.don_vi_ql)) map.set(r.don_vi_ql, []); map.get(r.don_vi_ql).push(r); });
  return [...map.entries()].map(([don_vi_ql, list]) => {
    const dated = list.filter((r) => r.ngay_tn_tiep);
    const first = dated.length ? dated.reduce((a, b) => (b.ngay_tn_tiep < a.ngay_tn_tiep ? b : a)) : null;
    const undated = list.length - dated.length;
    const urgency = Math.min(first ? first.con_ngay : Infinity, undated ? 0 : Infinity);
    return { don_vi_ql, rows: list, som_nhat: first ? first.ngay_tn_tiep : null, con_ngay: first ? first.con_ngay : null, undated, urgency };
  }).sort((a, b) => a.urgency - b.urgency || String(a.don_vi_ql).localeCompare(String(b.don_vi_ql)));
}

/** Các dòng đăng ký của một đơn vị: mọi loại đang dùng; số lượng TN mặc định = gợi ý khi đơn vị chưa đăng ký. */
export function dangKyRows(dk = {}, unit, loaiDc = []) {
  const listed = listCounts(dk, unit);
  const mine = (dk.dangKy || []).filter((r) => r.don_vi_ql === unit);
  // Chưa đăng ký số lượng (bỏ qua các loại đã tính theo danh sách dụng cụ): điền sẵn gợi ý.
  const fresh = !mine.some((r) => !listed[r.loai]);
  return loaiDc.map((l) => {
    const r = mine.find((x) => x.loai === l.ma) || {};
    const goiY = (dk.goiY || {})[`${unit}|${l.ma}`] || 0;
    return {
      loai: l.ma, ten: l.ten, goi_y: goiY, theo_ds: listed[l.ma] || 0,
      so_luong: listed[l.ma] || (fresh ? goiY : Number(r.so_luong) || 0),
      bo_sung: Number(r.bo_sung) || 0, huy: Number(r.huy) || 0, ghi_chu: r.ghi_chu || ''
    };
  });
}

/** Số dụng cụ trong danh sách đăng ký của đơn vị, theo loại. */
export function listCounts(dk = {}, unit) {
  const c = {};
  (dk.dangKyDc || []).forEach((r) => { if (r.don_vi_ql === unit) c[r.loai] = (c[r.loai] || 0) + 1; });
  return c;
}

/** Dụng cụ của đơn vị có thể chọn để đăng ký: chưa hủy, chưa có trong danh sách của đợt. */
export function pickableTools(tools = [], dk = {}, unit) {
  const taken = new Set((dk.dangKyDc || []).filter((r) => r.don_vi_ql === unit).map((r) => String(r.ma_hieu).toUpperCase()));
  return tools.filter((t) => t.don_vi_ql === unit && t.trang_thai !== 'da_huy' && !taken.has(String(t.ma_hieu).toUpperCase()))
    .sort((a, b) => String(a.ma_hieu).localeCompare(String(b.ma_hieu), 'vi', { numeric: true }));
}

/** Dụng cụ đã có trong Thiết bị theo mã đang dùng, không có thì theo mã cũ (không phân biệt hoa thường). */
export function findTool(tools = [], unit, ma) {
  const key = String(ma || '').trim().toUpperCase();
  if (!key) return null;
  return tools.find((t) => t.don_vi_ql === unit && t.trang_thai !== 'da_huy' && String(t.ma_hieu).toUpperCase() === key) || byOldCode(tools, unit, ma);
}
/** Gợi ý dưới ô mã khi đăng ký một dụng cụ. */
function toolHint(tool, ma) {
  if (!tool) return 'Dụng cụ mới: lưu xong sẽ có trong Thiết bị, trạng thái Chưa thí nghiệm.';
  if (String(tool.ma_hieu).toUpperCase() !== String(ma).trim().toUpperCase()) return `Mã cũ của ${tool.ma_hieu}: sẽ đăng ký theo mã ${tool.ma_hieu}.`;
  return 'Dụng cụ đã có trong Thiết bị: thông tin được điền sẵn, sửa nếu cần.';
}

const hieuKieu = (t) => [t.hieu, t.kieu].map((x) => String(x || '').trim()).filter(Boolean).join(' - ');

/** Tổng đăng ký theo loại trên mọi đơn vị (cho người thí nghiệm chuẩn bị đợt). */
export function totals(dangKy = []) {
  const t = {};
  dangKy.forEach((r) => {
    const x = t[r.loai] || (t[r.loai] = { loai: r.loai, so_luong: 0, bo_sung: 0, huy: 0, don_vi: new Set() });
    NUM.forEach((k) => { x[k] += Number(r[k]) || 0; });
    x.don_vi.add(r.don_vi_ql);
  });
  return Object.values(t).map((x) => ({ ...x, don_vi: x.don_vi.size }));
}

/** Gợi ý tên đợt kế tiếp trong năm của ngày bắt đầu: "Đợt n.yyyy". */
export function nextDotName(dots = [], tuNgay = '') {
  const y = String(tuNgay || '').slice(0, 4) || String(new Date().getFullYear());
  const n = dots.filter((d) => String(d.tu_ngay || '').startsWith(y)).length + 1;
  return `Đợt ${n}.${y}`;
}

/* ---------- Giao diện ---------- */

function dueMarkup(state, user = {}) {
  const { due, dm } = state;
  if (!due) return skeleton('table', 'Đang tải dụng cụ đến hạn…', 6);
  const f = state.filters;
  const base = filterDue(due.rows, { ...f, muc: '' }, dm);
  const c = countBands(base);
  const rows = filterDue(due.rows, f, dm);
  const groups = groupByUnit(rows);
  const chips = Object.entries(BAND).map(([k, l]) => `<button type="button" class="kh-chip kh-${k}" data-muc="${k}" aria-pressed="${f.muc === k}"><span class="kh-chip-label">${statusIcon(MUC_ICON[k], 20)}<span class="st-l-full">${k === 'gap' ? `${l} (dưới ${due.canh_bao_ngay} ngày)` : l}</span><span class="st-l-short">${k === 'gap' ? `Gấp &lt; ${due.canh_bao_ngay} ngày` : MUC_SHORT[k]}</span></span><strong>${c[k]}</strong></button>`).join('');
  const filters = `<div class="tool-filters">
    <label class="tool-q">Tìm kiếm<input name="q" type="search" value="${esc(f.q || '')}" placeholder="Mã hiệu, loại, đơn vị"></label>${filterButton(activeCount(f, ['donVi', 'loai']) + (hasRange(f) ? 1 : 0))}${filterSheet(`
    <label>Đơn vị<select name="donVi" data-units><option value="">Tất cả đơn vị</option>${unitOptions(dm.donViQl, f.donVi)}</select></label>
    <label>Loại<select name="loai"><option value="">Tất cả loại</option>${(dm.loaiDc || []).map((l) => `<option value="${esc(l.ma)}"${f.loai === l.ma ? ' selected' : ''}>${esc(l.ten)}</option>`).join('')}</select></label>
    ${rangeFields(f, [], ['Hạn từ ngày', 'Hạn đến ngày'])}`, { title: 'Lọc dụng cụ đến hạn', result: `Xem ${rows.length} dụng cụ` })}</div>`;
  const compact = isCompact();
  const late = rows.filter((r) => r.muc === 'qua_han');
  const missing = late.filter((r) => !r.ly_do_qua_han).length;
  const reason = (r) => (r.muc === 'qua_han' ? reasonMarkup(r, { canEdit: has(user, 'dungcu.write'), attr: 'data-act="ly-do"' }) : '');
  const mRow = (r) => compactRow({ tag: 'a', attrs: `href="#/thiet-bi/${encodeURIComponent(r.don_vi_ql)}/${encodeURIComponent(r.id || '')}"`, state: MUC_ICON[r.muc] || 'new', title: r.ma_hieu,
    sub: [loaiName(dm, r.loai), r.chu_ky_thang ? `${r.chu_ky_thang} tháng` : '', r.ngay_tn_gan_nhat ? `TN ${fmtDate(r.ngay_tn_gan_nhat)}` : ''].filter(Boolean).join(' · '),
    top: r.ngay_tn_tiep ? daysText(r.con_ngay) : 'Chưa có ngày', bottom: r.ngay_tn_tiep ? `Hạn ${fmtDate(r.ngay_tn_tiep)}` : `${String(r.cap_kv).replace(".", ",")} kV` }) + (r.muc === 'qua_han' ? `<div class="ld-m">${reason(r)}</div>` : '');
  const body = compact ? groups.map((g) => `<section class="m-group"><h3 class="m-group-h">${esc(unitName(dm, g.don_vi_ql))}<span>${g.rows.length} dụng cụ</span></h3><div class="m-list">${g.rows.map(mRow).join('')}</div></section>`).join('') : groups.map((g) => `<section class="kh-unit">
      <h3>${esc(unitName(dm, g.don_vi_ql))}</h3>
      <p class="kh-unit-meta">${[g.som_nhat ? `Sớm nhất ${fmtDate(g.som_nhat)} · ${esc(daysText(g.con_ngay))}` : '', g.undated ? `${g.undated} chưa có ngày thí nghiệm` : '', `${g.rows.length} dụng cụ`].filter(Boolean).join(' · ')}</p>
      <div class="admin-table-wrap"><table class="admin-table kh-table"><thead><tr><th>Mã hiệu</th><th>Loại</th><th>Cấp kV</th><th>TN gần nhất</th><th>Hạn TN tiếp</th><th>Chu kỳ</th><th>Tình trạng</th>${late.length ? '<th>Lý do quá hạn</th>' : ''}</tr></thead><tbody>
      ${g.rows.map((r) => `<tr class="kh-row kh-${r.muc}"><td data-label="Mã hiệu"><strong>${esc(r.ma_hieu)}</strong></td><td data-label="Loại">${esc(loaiName(dm, r.loai))}</td><td data-label="Cấp kV">${esc(r.cap_kv)}</td><td data-label="TN gần nhất">${fmtDate(r.ngay_tn_gan_nhat)}</td><td data-label="Hạn TN tiếp">${fmtDate(r.ngay_tn_tiep)}</td><td data-label="Chu kỳ">${r.chu_ky_thang ? `${r.chu_ky_thang} tháng` : ''}</td><td data-label="Tình trạng"><span class="kh-badge kh-${r.muc}">${statusIcon(MUC_ICON[r.muc], 14)}${esc(daysText(r.con_ngay))}</span></td>${late.length ? `<td data-label="Lý do quá hạn">${reason(r)}</td>` : ''}</tr>`).join('')}
      </tbody></table></div></section>`).join('');
  return `<p class="muted kh-lead">Tính đến ${fmtDate(due.today)}.<span class="m-hide"> Hạn thí nghiệm tiếp = lần thí nghiệm gần nhất + chu kỳ của loại dụng cụ. Không tính dụng cụ hư hỏng, không đạt, đã hủy.</span></p>
    <div class="kh-chips">${chips}</div>${filters}
    ${rangeNoteMarkup(rangeNote(f, 'Dụng cụ có hạn thí nghiệm', !f.tu_ngay && rows.some((r) => !r.ngay_tn_tiep) ? 'Gồm cả dụng cụ chưa có ngày thí nghiệm.' : ''))}
    <p role="status" class="kh-count">${rows.length} dụng cụ${groups.length ? ` ở ${groups.length} đơn vị` : ''}.</p>
    ${late.length ? `<p class="kh-ra">${missing ? `<strong>${missing} dụng cụ quá hạn chưa ghi lý do.</strong> ` : ''}Dụng cụ báo quá hạn nhưng đã đổi mã và thí nghiệm lại? <a href="#/ra-doi-ma${f.donVi ? `/${encodeURIComponent(f.donVi)}` : ''}">Rà dụng cụ nghi đổi mã</a></p>` : ''}
    ${body || '<p>Không có dụng cụ phù hợp.</p>'}`;
}

function dotFormMarkup(state) {
  const d = state.dotForm;
  return `<form class="admin-form kh-dot-form" data-form="dot"><h2>${d.id ? 'Sửa đợt thí nghiệm' : 'Thêm đợt thí nghiệm'}</h2>
    <label>Tên đợt<input name="ten" required maxlength="60" value="${esc(d.ten || '')}" placeholder="Đợt 1.2027"></label>
    <label>Bắt đầu<input type="date" name="tu_ngay" required value="${esc(d.tu_ngay || '')}"></label>
    <label>Kết thúc<input type="date" name="den_ngay" required value="${esc(d.den_ngay || '')}"></label>
    <label>Hạn đăng ký<input type="date" name="han_dang_ky" required value="${esc(d.han_dang_ky || '')}"><span class="muted">Người quản lý DCAT đăng ký số lượng đến hết ngày này. Phần mềm gửi email mời đăng ký khi còn 2 tháng đến ngày bắt đầu đợt, nên lập đợt sớm hơn mốc đó.</span></label>
    <label>Trạng thái<select name="trang_thai">${Object.entries(DOT_STATE).map(([k, l]) => `<option value="${k}"${(d.trang_thai || 'mo') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <div role="alert"></div>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu đợt</button><button class="btn btn-secondary" type="button" data-act="dot-cancel">Hủy</button></div></form>`;
}

function dotsMarkup(state, user) {
  if (!state.dots) return skeleton('table', 'Đang tải đợt thí nghiệm…', 4);
  if (state.dk) return dangKyMarkup(state, user);
  const canPlan = has(user, 'bbtn.write');
  const rows = state.dots.map((d) => `<tr><td data-label="Đợt"><strong>${esc(d.ten)}</strong></td><td data-label="Thời gian">${fmtDate(d.tu_ngay)} – ${fmtDate(d.den_ngay)}</td><td data-label="Hạn đăng ký">${fmtDate(d.han_dang_ky)}</td><td data-label="Trạng thái">${esc(DOT_STATE[d.trang_thai] || d.trang_thai)}</td><td data-label="Đã đăng ký">${d.so_don_vi_dk} đơn vị</td>
    <td class="kh-actions"><button class="btn btn-primary btn-sm" type="button" data-act="dk-open" data-id="${esc(d.id)}">${d.trang_thai === 'mo' ? 'Đăng ký' : 'Xem đăng ký'}</button>${canPlan ? ` <button class="btn btn-secondary btn-sm" type="button" data-act="dot-edit" data-id="${esc(d.id)}">Sửa</button>` : ''}</td></tr>`).join('');
  return `<p class="muted">Trước mỗi đợt, người quản lý DCAT đăng ký dụng cụ đưa đi thí nghiệm: thêm từng dụng cụ (đã có hoặc mới) hoặc nhập số lượng từng loại, số bổ sung mới và số hủy sau đợt.</p>
    ${canPlan ? '<button class="btn btn-primary" type="button" data-act="dot-add">Thêm đợt thí nghiệm</button>' : ''}
    <div data-dot-form>${state.dotForm ? dotFormMarkup(state) : ''}</div>
    <div class="admin-table-wrap"><table class="admin-table kh-dots"><thead><tr><th>Đợt</th><th>Thời gian</th><th>Hạn đăng ký</th><th>Trạng thái</th><th>Đã đăng ký</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6">Chưa có đợt thí nghiệm.${canPlan ? ' Bấm "Thêm đợt thí nghiệm" để lập đợt đầu tiên.' : ''}</td></tr>`}</tbody></table></div>`;
}

const fileSafe = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Danh sách dụng cụ đăng ký theo file Excel: tải mẫu, nạp (Quản trị), xuất. */
export function dcMarkup(state, user) {
  const { dk, dm } = state;
  const list = dk.dangKyDc || [];
  const canLoad = dk.mo && has(user, 'dangky.write');
  const per = new Map();
  list.forEach((r) => per.set(r.don_vi_ql, (per.get(r.don_vi_ql) || 0) + 1));
  const perText = [...per].map(([u, n]) => `${unitName(dm, u)} ${n}`).join(', ');
  const p = state.dkdc;
  let preview = '';
  if (p?.error) preview = `<p role="alert" class="kh-dkdc-err">${esc(p.name)}: ${esc(p.error)}</p>`;
  else if (p?.summary) {
    const s = p.summary;
    const units = s.don_vi.map((u) => `${esc(unitName(dm, u.ma))} (${u.so_dc})`).join(', ');
    preview = `<div class="kh-dkdc-preview" role="region" aria-label="Xem trước file đăng ký">
      <p><strong>${esc(p.name)}</strong>: ${s.so_dong} dụng cụ hợp lệ${s.so_dong ? `, trong đó ${s.them} dụng cụ mới sẽ thêm vào Thiết bị, ${s.cap_nhat} dụng cụ đã có được cập nhật thông tin` : ''}.</p>${(s.ma_cu || []).length ? `<p>File còn ghi mã cũ, phần mềm dùng mã hiện nay: ${s.ma_cu.map((m) => `${esc(m.cu)} → ${esc(m.moi)}`).join(', ')}.</p>` : ''}
      ${units ? `<p>Đơn vị trong file: ${units}. Nạp sẽ thay danh sách đăng ký của các đơn vị này trong đợt và tính lại cột "Số lượng thí nghiệm".</p>` : ''}
      ${s.so_loi ? `<div role="alert"><p class="kh-dkdc-err">${s.so_loi} dòng có lỗi. Sửa trong file rồi chọn lại file:</p><ul class="kh-dkdc-errs">${s.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>${s.so_loi > s.errors.length ? `<p>… và ${s.so_loi - s.errors.length} lỗi khác.</p>` : ''}</div>` : ''}
      <div class="kh-dkdc-act">${s.so_loi || !s.so_dong ? '' : `<button class="btn btn-primary" type="button" data-act="dkdc-commit">Nạp ${s.so_dong} dụng cụ vào đợt</button>`}<button class="btn btn-secondary" type="button" data-act="dkdc-cancel">Bỏ file này</button></div></div>`;
  }
  return `<section class="kh-dkdc" aria-labelledby="kh-dkdc-h"><h3 id="kh-dkdc-h">Danh sách dụng cụ đăng ký</h3>
    <p class="muted">${list.length ? `${list.length} dụng cụ đã đăng ký theo danh sách: ${esc(perText)}.` : `Chưa có danh sách dụng cụ.`}${canLoad ? ' Thêm từng dụng cụ ở thẻ của đơn vị bên dưới, hoặc điền file mẫu (mỗi dòng một dụng cụ) rồi nạp. Nạp file thay toàn bộ danh sách của các đơn vị có trong file.' : ''}</p>
    <div class="kh-dkdc-act"><button class="btn btn-secondary" type="button" data-act="dkdc-template">Tải mẫu đăng ký</button>${canLoad ? '<button class="btn btn-secondary" type="button" data-act="dkdc-pick">Nạp file đăng ký</button><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-dkdc-file hidden>' : ''}${list.length ? '<button class="btn btn-secondary" type="button" data-act="dkdc-export">Xuất Excel danh sách</button>' : ''}</div>
    ${preview}</section>`;
}

/** Danh sách từng dụng cụ đăng ký của một đơn vị, kèm biểu mẫu thêm dụng cụ. */
function toolListMarkup(state, u, writable) {
  const { dk, dm } = state;
  const list = (dk.dangKyDc || []).filter((r) => r.don_vi_ql === u.ma);
  const open = writable && state.dkt?.unit === u.ma;
  const table = list.length ? `<div class="admin-table-wrap"><table class="admin-table kh-dkt-table"><thead><tr><th>Mã dụng cụ</th><th>Loại</th><th>Tên dụng cụ</th><th>Hiệu - kiểu</th><th>Năm SX</th><th>Số chế tạo</th><th>Ghi chú</th>${writable ? '<th><span class="sr-only">Thao tác</span></th>' : ''}</tr></thead><tbody>
    ${list.map((r) => `<tr><td data-label="Mã dụng cụ"><strong>${esc(r.ma_hieu)}</strong></td><td data-label="Loại">${esc(loaiName(dm, r.loai))}</td><td data-label="Tên">${esc(r.ten)}</td><td data-label="Hiệu - kiểu">${esc(r.hieu_kieu)}</td><td data-label="Năm SX">${esc(r.nam_sx)}</td><td data-label="Số chế tạo">${esc(r.so_seri)}</td><td data-label="Ghi chú">${esc(r.ghi_chu)}</td>${writable ? `<td class="kh-actions"><button class="btn btn-secondary btn-sm" type="button" data-act="dkt-remove" data-unit="${esc(u.ma)}" data-id="${esc(r.id)}" aria-label="Bỏ ${esc(r.ma_hieu)} khỏi đăng ký">Bỏ</button></td>` : ''}</tr>`).join('')}
    </tbody></table></div>` : `<p class="muted">Chưa có dụng cụ nào trong danh sách.${writable ? ' Bấm "Thêm dụng cụ vào đăng ký" để chọn dụng cụ đã có hoặc nhập dụng cụ mới.' : ''}</p>`;
  return `<div class="kh-dkt"><h4>Dụng cụ đăng ký${list.length ? ` (${list.length})` : ''}</h4>${table}
    ${writable && !open ? `<button class="btn btn-secondary" type="button" data-act="dkt-open" data-unit="${esc(u.ma)}">Thêm dụng cụ vào đăng ký</button>` : ''}
    ${open ? toolFormMarkup(state, u) : ''}</div>`;
}

function toolFormMarkup(state, u) {
  const { dm } = state;
  const f = state.dkt;
  const tools = state.tools ? pickableTools(state.tools, state.dk, u.ma) : [];
  const listId = `kh-dkt-list-${u.ma}`;
  const v = (k) => esc(f.values?.[k] || '');
  const match = state.tools ? findTool(state.tools, u.ma, f.values?.ma_hieu) : null;
  const hint = !f.values?.ma_hieu ? `Gõ mã để chọn dụng cụ đã có (${state.tools ? `${tools.length} dụng cụ` : 'đang tải danh sách…'}), hoặc nhập mã mới.`
    : toolHint(match, f.values.ma_hieu);
  return `<form class="admin-form kh-dkt-form" data-form="dkt" data-unit="${esc(u.ma)}"><h4>Thêm dụng cụ vào đăng ký</h4>
    <label>Mã dụng cụ<input name="ma_hieu" required maxlength="60" autocomplete="off" list="${esc(listId)}" value="${v('ma_hieu')}" aria-describedby="${esc(listId)}-hint"></label>
    <datalist id="${esc(listId)}">${tools.map((t) => `<option value="${esc(t.ma_hieu)}">${esc([loaiName(dm, t.loai), t.ten].filter(Boolean).join(' · '))}</option>`).join('')}</datalist>
    <p class="tool-hint" id="${esc(listId)}-hint" data-dkt-hint aria-live="polite">${esc(hint)}</p>
    <label>Loại<select name="loai" required><option value="">Chọn loại</option>${(dm.loaiDc || []).map((l) => `<option value="${esc(l.ma)}"${f.values?.loai === l.ma ? ' selected' : ''}>${esc(l.ten)}</option>`).join('')}</select></label>
    ${[['ten', 'Tên dụng cụ', 120], ['hieu_kieu', 'Hiệu - kiểu', 120], ['nam_sx', 'Năm sản xuất', 10], ['so_seri', 'Số chế tạo', 120], ['ghi_chu', 'Ghi chú', 300]].map(([k, l, max]) => `<label>${l}<input name="${k}" maxlength="${max}" value="${v(k)}"${k === 'nam_sx' ? ' inputmode="numeric" placeholder="2024 hoặc 11-2019"' : ''}></label>`).join('')}
    <div role="alert"></div>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Thêm vào đăng ký</button><button class="btn btn-secondary" type="button" data-act="dkt-close">Đóng</button></div></form>`;
}

function dangKyMarkup(state, user) {
  const { dk, dm } = state;
  const d = dk.dot;
  const writable = dk.mo && has(user, 'dangky.write');
  const units = (dm.donViQl || []);
  const sum = totals(dk.dangKy);
  const cards = units.map((u) => {
    const rows = dangKyRows(dk, u.ma, dm.loaiDc || []);
    const mine = (dk.dangKy || []).filter((r) => r.don_vi_ql === u.ma);
    const who = mine[0] ? `Đã đăng ký: ${esc(mine[0].nguoi_dk)}, ${fmtDate(mine[0].ngay_dk)}` : 'Chưa đăng ký';
    const fixed = (r, k) => k === 'so_luong' && r.theo_ds;
    return `<section class="kh-dk" aria-labelledby="kh-dk-${esc(u.ma)}"><h3 id="kh-dk-${esc(u.ma)}">${esc(u.ten)}</h3><p class="kh-unit-meta">${who}</p>
      <form data-form="dangky" data-unit="${esc(u.ma)}">
      <div class="admin-table-wrap"><table class="admin-table kh-dk-table"><thead><tr><th>Loại</th><th>Đến hạn trong đợt</th><th>Số lượng thí nghiệm</th><th>Bổ sung mới</th><th>Hủy sau đợt</th><th>Ghi chú</th></tr></thead><tbody>
      ${rows.map((r) => `<tr data-loai="${esc(r.loai)}"><td data-label="Loại">${esc(r.ten)}</td><td data-label="Đến hạn trong đợt">${r.goi_y}</td>
        ${NUM.map((k) => `<td data-label="${({ so_luong: 'Số lượng TN', bo_sung: 'Bổ sung mới', huy: 'Hủy sau đợt' })[k]}"><span class="kh-num"><input type="number" inputmode="numeric" min="0" max="9999" step="1" name="${k}" value="${r[k]}" aria-label="${esc(r.ten)}: ${k === 'so_luong' ? 'số lượng thí nghiệm' : k === 'bo_sung' ? 'bổ sung mới' : 'hủy sau đợt'}"${fixed(r, k) ? ` readonly aria-describedby="kh-ds-${esc(u.ma)}-${esc(r.loai)}"` : ''}${writable ? '' : ' disabled'}>${fixed(r, k) ? `<small id="kh-ds-${esc(u.ma)}-${esc(r.loai)}">theo danh sách</small>` : ''}</span></td>`).join('')}
        <td data-label="Ghi chú"><input name="ghi_chu" maxlength="300" value="${esc(r.ghi_chu)}" aria-label="${esc(r.ten)}: ghi chú"${writable ? '' : ' disabled'}></td></tr>`).join('')}
      </tbody></table></div><div role="alert"></div>
      ${writable ? `<button class="btn btn-primary" type="submit">Lưu đăng ký ${esc(u.ten)}</button>` : ''}</form>
      ${toolListMarkup(state, u, writable)}</section>`;
  }).join('');
  const sumTable = sum.length && units.length > 1 ? `<section><h3>Tổng đăng ký</h3><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Loại</th><th>Số đơn vị</th><th>Số lượng TN</th><th>Bổ sung mới</th><th>Hủy</th></tr></thead><tbody>
    ${sum.map((t) => `<tr><td>${esc(loaiName(dm, t.loai))}</td><td>${t.don_vi}</td><td>${t.so_luong}</td><td>${t.bo_sung}</td><td>${t.huy}</td></tr>`).join('')}</tbody></table></div></section>` : '';
  const note = dk.mo
    ? (has(user, 'dangky.write') ? `Đăng ký đến hết ngày ${fmtDate(d.han_dang_ky)}. Cột "Đến hạn trong đợt" đếm dụng cụ có hạn thí nghiệm trước ${fmtDate(d.den_ngay)}.` : 'Bạn chỉ xem được đăng ký.')
    : 'Đợt đã hết hạn hoặc đã khóa đăng ký. Cần bổ sung, liên hệ người thí nghiệm.';
  return `<p><a href="#/ke-hoach" data-act="dk-close">← Danh sách đợt</a></p>
    <h2>${esc(d.ten)}: ${fmtDate(d.tu_ngay)} – ${fmtDate(d.den_ngay)}</h2>
    <p class="muted">${esc(note)}</p>${dcMarkup(state, user)}${sumTable}${cards || '<p>Không có đơn vị trong phạm vi của bạn.</p>'}`;
}

export function render(el, params = {}, { user = {}, call } = {}) {
  const state = { tab: 'due', dm: {}, due: null, dots: null, dk: null, dkdc: null, dkt: null, tools: null, dotForm: null, filters: {}, notice: '', busy: false };
  const html = () => `<section class="page kh-page"><h1>Kế hoạch thí nghiệm, kiểm định</h1>
      <div class="kh-tabs" role="tablist">
        <button type="button" role="tab" data-tab="due" aria-selected="${state.tab === 'due'}">Dụng cụ đến hạn</button>
        <button type="button" role="tab" data-tab="dots" aria-selected="${state.tab === 'dots'}"><span class="st-l-full">Đợt thí nghiệm và đăng ký</span><span class="st-l-short">Đợt &amp; đăng ký</span></button></div>
      <p role="status" class="tool-notice" data-notice>${esc(state.notice)}</p>
      <div role="tabpanel">${state.tab === 'due' ? dueMarkup(state, user) : dotsMarkup(state, user)}</div></section>`;
  const paint = () => { el.innerHTML = html(); };
  const setNotice = (t) => { state.notice = t; const n = el.querySelector('[data-notice]'); if (n) n.textContent = t; };
  const run = async (btn, fn) => {
    if (state.busy) return;
    state.busy = true; if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { setNotice(e?.message || 'Đã xảy ra lỗi.'); } finally { state.busy = false; if (btn?.isConnected) btn.disabled = false; }
  };
  const loadDots = async () => { state.dots = await call('dot.list'); };
  const formValues = (f) => Object.fromEntries(['ma_hieu', 'loai', 'ten', 'hieu_kieu', 'nam_sx', 'so_seri', 'ghi_chu'].map((k) => [k, f.querySelector(`[name="${k}"]`)?.value || '']));
  const focusTool = () => el.querySelector('[data-form="dkt"] [name="ma_hieu"]')?.focus();
  const loadTools = async () => {
    state.tools = await call('dungcu.list');
    const f = el.querySelector('[data-form="dkt"]');
    if (!f || !state.dkt) return;
    const focused = document.activeElement?.name;
    state.dkt.values = formValues(f); paint();
    const nf = el.querySelector('[data-form="dkt"]');
    if (nf) syncToolForm(nf, !state.dkt.values.loai);
    el.querySelector(`[data-form="dkt"] [name="${focused || 'ma_hieu'}"]`)?.focus();
  };
  /** Gõ mã trùng dụng cụ đã có: điền sẵn loại và thông tin; cập nhật dòng gợi ý. */
  const syncToolForm = (f, fill) => {
    const unit = f.dataset.unit;
    const ma = f.querySelector('[name="ma_hieu"]').value;
    const tool = state.tools ? findTool(state.tools, unit, ma) : null;
    if (tool && fill) {
      const set = (k, val) => { const i = f.querySelector(`[name="${k}"]`); if (i) i.value = val || ''; };
      set('loai', tool.loai); set('ten', tool.ten); set('hieu_kieu', hieuKieu(tool)); set('nam_sx', tool.nam_sx); set('so_seri', tool.so_seri);
    }
    const hint = f.querySelector('[data-dkt-hint]');
    if (hint) hint.textContent = !ma.trim() ? 'Gõ mã để chọn dụng cụ đã có, hoặc nhập mã mới.'
      : toolHint(tool, ma);
  };

  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-muc],[data-act]');
    if (!t) return;
    if (t.dataset.tab) {
      state.tab = t.dataset.tab; state.notice = ''; paint();
      if (state.tab === 'dots' && !state.dots) run(null, async () => { await loadDots(); paint(); });
      return;
    }
    if (t.dataset.muc) { state.filters.muc = state.filters.muc === t.dataset.muc ? '' : t.dataset.muc; paint(); return; }
    const act = t.dataset.act;
    if (act === 'ly-do') {
      const id = t.dataset.id;
      openReason(state.due.rows.find((r) => r.id === id), { call, onSaved: (r, msg) => {
        const { ly_do_qua_han, ly_do_ngay } = r.dungCu;
        state.due.rows = state.due.rows.map((x) => (x.id === id ? { ...x, ly_do_qua_han, ly_do_ngay } : x));
        state.notice = msg; paint();
        el.querySelector(`[data-act="ly-do"][data-id="${CSS.escape(id)}"]`)?.focus();
      } });
      return;
    }
    if (act === 'dot-add') {
      state.dotForm = { ten: nextDotName(state.dots || [], ''), trang_thai: 'mo' };
      paint(); el.querySelector('[data-form="dot"] input')?.focus(); return;
    }
    if (act === 'dot-edit') { state.dotForm = { ...(state.dots || []).find((d) => d.id === t.dataset.id) }; paint(); el.querySelector('[data-form="dot"] input')?.focus(); return; }
    if (act === 'dot-cancel') { state.dotForm = null; paint(); return; }
    if (act === 'dk-open') { run(t, async () => { state.dk = await call('dangky.get', { dot_id: t.dataset.id }); state.notice = ''; paint(); }); return; }
    if (act === 'dkdc-template' || act === 'dkdc-export') {
      const d = state.dk.dot;
      const tpl = act === 'dkdc-template';
      run(t, async () => {
        const target = await pickSaveTarget(`${tpl ? 'Mau_dang_ky' : 'Dang_ky'}_${fileSafe(d.ten)}.xlsx`, XLSX_MIME, 'Bảng tính Excel');
        if (!target) return;
        await target.write(tpl ? templateBytes(state.dm, { dot: d, donVi: Array.isArray(user.scope) && user.scope.length === 1 ? user.scope[0] : '' }) : exportBytes(state.dk, state.dm));
        setNotice(tpl ? 'Đã tải file mẫu đăng ký.' : `Đã xuất ${state.dk.dangKyDc.length} dụng cụ đăng ký.`);
      });
      return;
    }
    if (act === 'dkdc-pick') { el.querySelector('[data-dkdc-file]')?.click(); return; }
    if (act === 'dkdc-cancel') { state.dkdc = null; paint(); el.querySelector('[data-act="dkdc-pick"]')?.focus(); return; }
    if (act === 'dkdc-commit') {
      run(t, async () => {
        const res = await call('dangky.import', { dot_id: state.dk.dot.id, rows: state.dkdc.rows });
        const s = res.nap || {};
        state.dk = res; state.dkdc = null;
        state.notice = `Đã nạp ${s.so_dong} dụng cụ đăng ký: thêm mới ${s.them}, cập nhật ${s.cap_nhat}.`;
        paint();
      });
      return;
    }
    if (act === 'dkt-open') {
      state.dkt = { unit: t.dataset.unit, values: {} };
      paint(); focusTool();
      if (!state.tools) run(null, loadTools);
      return;
    }
    if (act === 'dkt-close') { const unit = state.dkt?.unit; state.dkt = null; paint(); el.querySelector(`[data-act="dkt-open"][data-unit="${CSS.escape(unit || '')}"]`)?.focus(); return; }
    if (act === 'dkt-remove') {
      const row = (state.dk.dangKyDc || []).find((r) => r.id === t.dataset.id);
      run(t, async () => {
        state.dk = await call('dangkydc.remove', { dot_id: state.dk.dot.id, don_vi_ql: t.dataset.unit, id: t.dataset.id });
        state.notice = `Đã bỏ ${row?.ma_hieu || 'dụng cụ'} khỏi đăng ký của ${unitName(state.dm, t.dataset.unit)}.`;
        paint();
      });
      return;
    }
    if (act === 'dk-close') { e.preventDefault(); state.dk = null; state.dkdc = null; state.dkt = null; paint(); run(null, async () => { await loadDots(); paint(); }); }
  });

  el.addEventListener('change', (e) => {
    const inp = e.target.closest?.('[data-dkdc-file]');
    if (!inp || !inp.files?.[0]) return;
    const file = inp.files[0];
    run(null, async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const r = readDangKyXlsx(bytes);
      if (r.error) { state.dkdc = { name: file.name, error: r.error }; paint(); return; }
      const summary = await call('dangky.import', { dot_id: state.dk.dot.id, rows: r.rows, dry_run: true });
      state.dkdc = { name: file.name, rows: r.rows, summary };
      paint();
      el.querySelector('.kh-dkdc-preview')?.focus?.();
    });
  });

  el.addEventListener('mf-clear', () => { state.filters = { q: state.filters.q, muc: state.filters.muc }; paint(); });
  bindRange(el, (patch) => { Object.assign(state.filters, patch); repaintAround(el, html()); });
  onCompactChange(el, () => paint());

  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.closest('.tool-filters') && t.name) {
      state.filters[t.name] = t.value;
      if (t.name !== 'q') { paint(); return; }
      paint();
      const q = el.querySelector('.tool-filters [name=q]');
      q?.focus(); q?.setSelectionRange(q.value.length, q.value.length);
    }
    if (t.closest('[data-form="dot"]') && t.name === 'tu_ngay' && !state.dotForm.id) {
      const ten = t.form.querySelector('[name="ten"]');
      if (!ten.dataset.touched) ten.value = nextDotName(state.dots || [], t.value);
    }
    if (t.closest('[data-form="dot"]') && t.name === 'ten') t.dataset.touched = '1';
    if (t.closest('[data-form="dkt"]') && t.name === 'ma_hieu') syncToolForm(t.form, true);
  });

  el.addEventListener('submit', (e) => {
    const f = e.target;
    e.preventDefault();
    const alert = f.querySelector('[role="alert"]');
    const btn = f.querySelector('[type="submit"]');
    if (f.matches('[data-form="dot"]')) {
      const v = (n) => f.querySelector(`[name="${n}"]`).value.trim();
      const payload = { id: state.dotForm.id || '', ten: v('ten'), tu_ngay: v('tu_ngay'), den_ngay: v('den_ngay'), han_dang_ky: v('han_dang_ky'), trang_thai: v('trang_thai') };
      run(btn, async () => {
        try { state.dots = await call('dot.save', payload); } catch (err) { alert.textContent = err?.message || 'Không lưu được đợt.'; return; }
        state.dotForm = null; state.notice = `Đã lưu ${payload.ten}.`; paint();
      });
      return;
    }
    if (f.matches('[data-form="dkt"]')) {
      const unit = f.dataset.unit;
      const item = formValues(f);
      Object.keys(item).forEach((k) => { item[k] = item[k].trim(); });
      run(btn, async () => {
        try { state.dk = await call('dangkydc.add', { dot_id: state.dk.dot.id, don_vi_ql: unit, item }); } catch (err) { alert.textContent = err?.message || 'Không thêm được dụng cụ.'; return; }
        const r = state.dk.them || { ma_hieu: item.ma_hieu };
        state.notice = `Đã thêm ${r.ma_hieu} vào đăng ký của ${unitName(state.dm, unit)}${r.moi ? '. Dụng cụ mới đã có trong Thiết bị' : ''}.`;
        state.dkt = { unit, values: { loai: item.loai } };
        paint(); focusTool();
        if (r.moi) run(null, loadTools);
      });
      return;
    }
    if (f.matches('[data-form="dangky"]')) {
      const unit = f.dataset.unit;
      const rows = [...f.querySelectorAll('tr[data-loai]')].map((tr) => {
        const val = (n) => tr.querySelector(`[name="${n}"]`).value;
        return { loai: tr.dataset.loai, so_luong: Number(val('so_luong') || 0), bo_sung: Number(val('bo_sung') || 0), huy: Number(val('huy') || 0), ghi_chu: val('ghi_chu').trim() };
      });
      run(btn, async () => {
        try { state.dk = await call('dangky.save', { dot_id: state.dk.dot.id, don_vi_ql: unit, rows }); } catch (err) { alert.textContent = err?.message || 'Không lưu được đăng ký.'; return; }
        const name = unitName(state.dm, unit);
        state.notice = `Đã lưu đăng ký của ${name}.`; paint();
      });
    }
  });

  paint();
  run(null, async () => {
    const [dm, due] = await Promise.all([call('danhmuc.get'), call('kehoach.due')]);
    state.dm = dm; state.due = due; paint();
  });
}
