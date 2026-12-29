import { openReason, reasonMarkup } from '../components/lydo.js';
import { unitOptions } from '../components/unitselect.js';
import { escapeHtml } from '../util/html.js';
import { cabinetMarkup, detailHero, docIcon, toolState } from '../components/cabinet.js';
import { navIcon, statusChip, statusIcon } from '../components/icons3d.js';
import { pageSkeleton } from '../components/skeleton.js';
import { bindRange, hasRange, inRange, rangeFields, rangeNote, rangeNoteMarkup, repaintAround } from '../components/dateinput.js';
import { reviewMarkup } from './radoima.js';
import { activeCount, compactRow, filterButton, filterSheet, isCompact, onCompactChange } from '../components/mobile.js';

const STATUS = { dang_dung: 'Đang sử dụng', chua_tn: 'Chưa thí nghiệm', khong_dat: 'Không đạt', hu_hong: 'Hư hỏng', da_huy: 'Đã hủy' };
const DAY = 86400000;
const CHANGE_LABEL = { cap_moi: 'Cấp mới', hu_hong: 'Hư hỏng', dieu_chuyen: 'Điều chuyển', huy: 'Hủy', khoi_phuc: 'Đưa lại sử dụng', doi_ma: 'Đổi mã hiệu', gop: 'Gộp dụng cụ trùng', sua: 'Sửa thông tin', qua_han: 'Lý do quá hạn' };
const BB_LABEL = { BBTN_GUB: 'BBTN găng, ủng, bút', BBTN_THAM: 'BBTN thảm', BBTN_GHE: 'BBTN ghế', BBTN_DAY: 'BBTN dây an toàn', BBKD_SAO: 'BBKĐ sào' };
/** Ngày hôm nay theo giờ máy người dùng (Việt Nam), dạng yyyy-MM-dd. */
export const localToday = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmtDate = (iso) => {
  if (!iso) return '';
  const match = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
};
export const normalizeText = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
const dueDays = (iso, today) => iso ? Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) : null;
export function filterTools(tools = [], filters = {}, today = localToday()) {
  const q = normalizeText(filters.q || filters.search || '');
  return tools.filter((t) => {
    if (t.trang_thai === 'da_huy' && !filters.showCanceled) return false;
    if (q && ![t.ma_hieu, ...(t.ma_cu || []), t.ten, t.vi_tri, t.hieu, t.so_seri].some((v) => normalizeText(v).includes(q))) return false;
    if (filters.donVi && t.don_vi_ql !== filters.donVi) return false;
    if (filters.loai && t.loai !== filters.loai) return false;
    if (filters.trangThai && t.trang_thai !== filters.trangThai) return false;
    if (!inRange(filters.theo_ngay === 'ngay_tn_tiep' ? t.ngay_tn_tiep : t.ngay_tn_gan_nhat, filters)) return false;
    const days = dueDays(t.ngay_tn_tiep, today);
    if (filters.due === 'qua_han' && !(t.trang_thai !== 'da_huy' && days < 0)) return false;
    if (filters.due === 'sap_han' && !(t.trang_thai !== 'da_huy' && days >= 0 && days <= 30)) return false;
    if (filters.summary && filters.summary !== 'tong' && filters.summary !== 'sap_han' && filters.summary !== 'qua_han' && t.trang_thai !== filters.summary) return false;
    if (filters.summary === 'qua_han' && !(t.trang_thai !== 'da_huy' && days < 0)) return false;
    if (filters.summary === 'sap_han' && !(t.trang_thai !== 'da_huy' && days >= 0 && days <= 30)) return false;
    return true;
  });
}
export function summarize(tools = [], today = localToday()) {
  const out = { tong: tools.length, dang_dung: 0, chua_tn: 0, khong_dat: 0, hu_hong: 0, da_huy: 0, qua_han: 0, sap_han: 0 };
  tools.forEach((t) => { if (t.trang_thai in out) out[t.trang_thai]++; const d = dueDays(t.ngay_tn_tiep, today); if (t.trang_thai !== 'da_huy' && d < 0) out.qua_han++; if (t.trang_thai !== 'da_huy' && d >= 0 && d <= 30) out.sap_han++; });
  return out;
}
export function sortTools(tools = [], key = '', dir = 'asc', names = {}) {
  const field = key || 'don_vi_ql'; const sign = dir === 'desc' ? -1 : 1;
  return [...tools].sort((a, b) => {
    const av = field === 'don_vi_ql' ? names.units?.[a.don_vi_ql] || a.don_vi_ql : field === 'loai' ? names.types?.[a.loai] || a.loai : a[field];
    const bv = field === 'don_vi_ql' ? names.units?.[b.don_vi_ql] || b.don_vi_ql : field === 'loai' ? names.types?.[b.loai] || b.loai : b[field];
    return String(av ?? '').localeCompare(String(bv ?? ''), 'vi', { numeric: true }) * sign;
  });
}
export function statusLabel(code) { return STATUS[code] || String(code || ''); }
/** Ô tình trạng của một dòng: màu và icon thống nhất (toolState), kèm số ngày còn/quá hạn. */
function stateCell(t, today) {
  const st = toolState(t, today);
  const note = st.days === null ? '' : st.days < 0 ? `quá ${-st.days} ngày` : `còn ${st.days} ngày`;
  return statusChip(st.key, escapeHtml(st.label), note ? ` <span class="st-note">${note}</span>` : '');
}
const SUMMARY_ICON = { dang_dung: 'ok', chua_tn: 'new', khong_dat: 'bad', hu_hong: 'broken', da_huy: 'off', qua_han: 'over', sap_han: 'soon' };
export function renderToolRows(tools = [], danhMuc = {}) {
  const units = Object.fromEntries((danhMuc.donViQl || []).map((x) => [x.ma, x.ten]));
  const types = Object.fromEntries((danhMuc.loaiDc || []).map((x) => [x.ma, x.ten]));
  return tools.map((t) => `<tr data-tool-id="${escapeHtml(t.id)}" tabindex="0"><td>${escapeHtml(t.ma_hieu)}</td><td>${escapeHtml(types[t.loai] || t.loai)}</td><td>${escapeHtml(units[t.don_vi_ql] || t.don_vi_ql)}</td><td>${escapeHtml(t.vi_tri)}</td><td>${fmtDate(t.ngay_tn_gan_nhat)}</td><td>${fmtDate(t.ngay_tn_tiep)}</td><td>${stateCell(t, localToday())}</td></tr>`).join('');
}
const SHORT = { tong: 'Tất cả', dang_dung: 'Đang dùng', chua_tn: 'Chưa TN', khong_dat: 'Không đạt', hu_hong: 'Hư hỏng', da_huy: 'Đã hủy', qua_han: 'Quá hạn', sap_han: 'Sắp đến hạn' };
/** Điện thoại: danh sách dòng gọn, nhóm theo đơn vị khi đang xếp theo đơn vị. */
export function renderToolList(tools = [], danhMuc = {}, { group = true, today = localToday() } = {}) {
  const units = Object.fromEntries((danhMuc.donViQl || []).map((x) => [x.ma, x.ten]));
  const types = Object.fromEntries((danhMuc.loaiDc || []).map((x) => [x.ma, x.ten]));
  const row = (t) => {
    const st = toolState(t, today);
    const top = st.days === null ? (st.key === 'new' ? 'Chưa TN' : st.label) : st.days < 0 ? `Quá ${-st.days} ngày` : `Còn ${st.days} ngày`;
    const sub = [types[t.loai] || t.loai, t.cap_kv !== '' && t.cap_kv != null ? `${String(t.cap_kv).replace('.', ',')} kV` : '', group ? '' : units[t.don_vi_ql] || t.don_vi_ql].filter(Boolean).join(' · ');
    return compactRow({ attrs: `data-tool-id="${esc(t.id)}"`, state: st.key, title: t.ma_hieu, sub, top, bottom: t.ngay_tn_tiep ? `Hạn ${fmtDate(t.ngay_tn_tiep)}` : 'Chưa có ngày' });
  };
  if (!tools.length) return '<p class="m-empty">Không có dụng cụ phù hợp.</p>';
  if (!group) return `<div class="m-list">${tools.map(row).join('')}</div>`;
  const groups = [];
  tools.forEach((t) => { const g = groups[groups.length - 1]; if (g && g.unit === t.don_vi_ql) g.list.push(t); else groups.push({ unit: t.don_vi_ql, list: [t] }); });
  return groups.map((g) => `<section class="m-group"><h2 class="m-group-h">${esc(units[g.unit] || g.unit)}<span>${g.list.length} dụng cụ</span></h2><div class="m-list">${g.list.map(row).join('')}</div></section>`).join('');
}
export function actionsFor(tool, perms = []) { if (!tool || tool.trang_thai === 'da_huy') return []; const a = []; if (perms.includes('dungcu.write')) a.push('sua', 'doi_ma'); if (perms.includes('biendong.write')) { a.push('hu_hong', 'dieu_chuyen', 'huy'); if (tool.trang_thai === 'hu_hong') a.push('khoi_phuc'); a.push('gop', 'xoa'); } return a; }


const esc = escapeHtml;
const same = (a, b) => Boolean(a && b) && normalizeText(a).trim() === normalizeText(b).trim();
/** Dụng cụ có thể là bản trùng của t: cùng đơn vị, cùng loại (kể cả đã hủy); cùng số seri xếp trước. */
export function mergeCandidates(tools = [], t = {}) {
  return tools.filter((x) => x.id !== t.id && x.don_vi_ql === t.don_vi_ql && x.loai === t.loai)
    .sort((a, b) => same(b.so_seri, t.so_seri) - same(a.so_seri, t.so_seri) || String(a.ma_hieu).localeCompare(String(b.ma_hieu), 'vi', { numeric: true }));
}
/** Mã nên giữ: dụng cụ chưa hủy có lần thí nghiệm mới hơn; bằng nhau thì giữ dụng cụ đang mở. */
export function suggestKeep(t, other) {
  if (other.trang_thai === 'da_huy') return t.id;
  return String(other.ngay_tn_gan_nhat || '') > String(t.ngay_tn_gan_nhat || '') ? other.id : t.id;
}
/** Hai mã cùng có trong một biên bản: bắt đối chiếu bản đã ký và xác nhận riêng. */
export function mergeDupMarkup(p) {
  const list = p?.trung_bb || []; if (!list.length) return '';
  const names = list.map(esc).join(', ');
  return `<div class="gop-warn"><strong>Hai mã cùng có trong ${names}.</strong><p>Thường đây là hai dụng cụ khác nhau. Chỉ gộp khi bản đã ký có một dòng cho dụng cụ này, dòng còn lại là ghi trùng do gõ mã khác nhau. Gộp xong, dòng ghi trùng bị bỏ khỏi biên bản.</p></div><label class="admin-check"><input name="ghi_hai_lan" type="checkbox" required> Tôi đã đối chiếu ${names} bản đã ký: chỉ có một dòng, đây là một dụng cụ bị ghi hai lần.</label>`;
}
/** Nội dung xem trước do máy chủ tính. */
export function mergePreview(p, now = localToday()) {
  const s = p.sau || {}; const st = toolState(s, now);
  const moved = [[p.so_ket_qua, 'kết quả thí nghiệm'], [p.so_giay, 'giấy chứng nhận'], [p.so_bien_dong, 'biến động'], [p.so_dang_ky, 'dòng đăng ký thí nghiệm']].filter(([n]) => n).map(([n, l]) => `${n} ${l}`).join(', ');
  const rows = [['Mã hiệu', esc(s.ma_hieu)], ['Lần thí nghiệm gần nhất', fmtDate(s.ngay_tn_gan_nhat) || 'Chưa có'], ['Hạn thí nghiệm tiếp', fmtDate(s.ngay_tn_tiep) || 'Chưa có'], ['Trạng thái', stateCell(s, now)], ['Chuyển sang', moved || 'Không có dữ liệu cần chuyển']];
  return `<h4>Sau khi gộp</h4><dl class="tool-detail-dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${p.so_dang_ky_trung ? `<p>Có ${p.so_dang_ky_trung} đợt đăng ký cả hai mã: bỏ dòng trùng và tính lại số lượng.</p>` : ''}${st.days !== null && st.days < 0 ? '<p><strong>Dụng cụ vẫn quá hạn sau khi gộp</strong> vì cả hai mã đều chưa có lần thí nghiệm mới.</p>' : ''}${(p.canh_bao || []).length ? `<div class="gop-warn"><strong>Kiểm tra lại, có thể là hai dụng cụ khác nhau:</strong><ul>${p.canh_bao.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}`;
}
const isOverdue = (t) => t.trang_thai !== 'da_huy' && Boolean(t.ngay_tn_tiep) && dueDays(t.ngay_tn_tiep, localToday()) < 0;
function detailMarkup(detail, danhMuc, user) {
  const t = detail.dungCu || {}; const types = Object.fromEntries((danhMuc.loaiDc || []).map(x => [x.ma, x.ten])); const units = Object.fromEntries([...(danhMuc.donViQlTatCa || []), ...(danhMuc.donViQl || [])].map(x => [x.ma, x.ten]));
  const link = (value) => String(value || '').startsWith('https://') ? `<a href="${esc(value)}" target="_blank" rel="noopener">Mở PDF</a>` : esc(value || '');
  const loaiRow = (danhMuc.loaiDc || []).find(x => x.ma === t.loai) || {};
  const results = (detail.ketQua || []).map((r) => `<article class="tool-doc">${docIcon(String(r.bien_ban?.loai_bb || '').startsWith('BBKD') ? 'BBKĐ' : 'BBTN')}<div><h3>${fmtDate(r.bien_ban?.ngay_tn)} · ${esc(r.bien_ban?.so_bb || 'Chưa có số')}</h3><p>${esc(BB_LABEL[r.bien_ban?.loai_bb] || r.bien_ban?.loai_bb)} · <strong>${r.ket_qua === 'dat' ? 'Đạt' : 'Không đạt'}</strong> ${esc(r.nguyen_nhan || '')} ${link(r.bien_ban?.file_pdf)}</p><p>${[['Kiểm tra ngoài',r.kiem_tra_ngoai],['R trước',r.r_truoc],['R sau',r.r_sau],['Điện áp/thời gian',r.dien_ap_thoi_gian],['Dòng rò',r.dong_ro]].filter(x=>x[1] != null && x[1] !== '').map(x=>`${esc(x[0])}: ${esc(x[1])}`).join(' · ')}</p></div></article>`).join('') || '<p class="muted">Chưa có kết quả thí nghiệm.</p>';
  const certs = (detail.giayCn || []).map(x => `<li class="tool-doc">${docIcon('GCN')}<a href="#/giay-cn/${encodeURIComponent(x.id)}">${x.so_giay ? `Số ${esc(x.so_giay)}` : 'Chưa có số'}</a> · hiệu lực đến ${fmtDate(x.hieu_luc_den)} ${link(x.file_pdf || x.file_docx)}</li>`).join('');
  const changes = (detail.bienDong || []).map(x => { const route = x.den_don_vi && x.tu_don_vi !== x.den_don_vi ? `${x.tu_don_vi ? `${units[x.tu_don_vi] || x.tu_don_vi} → ` : ''}${units[x.den_don_vi] || x.den_don_vi}` : ''; return `<li><strong>${esc(CHANGE_LABEL[x.loai] || x.loai)}</strong> ${fmtDate(x.ngay)}${route ? `<br>${esc(route)}` : ''}${x.ghi_chu ? `<br>${esc(x.ghi_chu)}` : x.loai === 'qua_han' ? '<br>Đã xóa lý do' : ''}${x.nguoi || x.nguoi_ghi ? `<br><small>Người ghi: ${esc(x.nguoi || x.nguoi_ghi)}</small>` : ''}</li>`; }).join('');
  const actions = actionsFor(t, user.perms || []);
  return `<div class="tool-detail-head"><h2>${esc(t.ma_hieu)}</h2><button class="tool-close" type="button" data-action="close" aria-label="Đóng chi tiết" title="Đóng (Esc)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>${detailHero(t, loaiRow, today())}${isOverdue(t) ? `<div class="ld-box"><strong>Lý do quá hạn</strong>${reasonMarkup(t, { canEdit: (user.perms || []).includes('dungcu.write'), attr: 'data-action="ly_do"' })}</div>` : ''}<dl class="tool-detail-dl">${[['Đơn vị',units[t.don_vi_ql]||t.don_vi_ql],['Mã cũ',(t.ma_cu||[]).join(', ')],['Vị trí',t.vi_tri],['Loại',types[t.loai]||t.loai],['Tên dụng cụ',t.ten],['Cấp kV',t.cap_kv],['Hiệu',t.hieu],['Kiểu',t.kieu],['Năm sản xuất',t.nam_sx],['Số seri',t.so_seri],['Trạng thái sử dụng',statusLabel(t.trang_thai)]].filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${t.loai?`<p class="tool-std"><a href="#/tieu-chuan/${encodeURIComponent(t.loai)}">Tiêu chuẩn áp dụng cho ${esc(types[t.loai]||t.loai)}</a></p>`:''}<h3>Lịch sử thí nghiệm</h3>${results}${certs ? `<h3>Giấy chứng nhận</h3><ul>${certs}</ul>` : ''}<h3>Lịch sử thay đổi</h3><ul class="tool-history">${changes || '<li>Chưa có thay đổi.</li>'}</ul><div class="tool-actions">${actions.map(a=>`<button class="btn btn-secondary" type="button" data-action="${a}">${({sua:'Sửa thông tin',doi_ma:'Đổi mã hiệu',hu_hong:'Báo hư hỏng',dieu_chuyen:'Điều chuyển',huy:'Hủy dụng cụ',khoi_phuc:'Đưa lại sử dụng',gop:'Gộp dụng cụ trùng',xoa:'Xóa dụng cụ ghi nhầm'})[a]}</button>`).join('')}</div><div data-detail-form></div>`;
}
const today = () => localToday();
export function render(el, params = {}, { user = {}, call } = {}) {
  const state = { tools: [], danhMuc: {}, filters: { donVi: params.donVi || '' }, detail: null, view: 'cabinet', visible: 100, sort: '', dir: 'asc', notice: '', editing: null, removeAfterClose: false, ra: Boolean(params.ra), nghi: [] };
  const base = state.ra ? '#/ra-doi-ma' : '#/thiet-bi';
  const panelHtml = () => `<aside class="tool-detail" data-detail${state.detail ? ' data-open="true"' : ''} tabindex="-1" aria-label="Chi tiết dụng cụ">${state.detail ? detailMarkup(state.detail, state.danhMuc, user) : ''}</aside>`;
  const listHtml = () => {
    if (state.ra) return `<section class="page tool-page ra-page">${reviewMarkup(state, user, today())}${panelHtml()}</section>`;
    const filtered = filterTools(state.tools, state.filters, today()); const names = { units: Object.fromEntries((state.danhMuc.donViQl||[]).map(x=>[x.ma,x.ten])), types: Object.fromEntries((state.danhMuc.loaiDc||[]).map(x=>[x.ma,x.ten])) };
    const sorted = sortTools(filtered, state.sort || 'don_vi_ql', state.dir, names); const s = summarize(filtered, today());
    const cabinet = state.view === 'cabinet' && Boolean(state.filters.donVi); const compact = isCompact();
    const viewBar = `<div class="tool-view" role="group" aria-label="Kiểu xem"><button type="button" data-view="cabinet" aria-pressed="${cabinet}"${state.filters.donVi ? '' : ' disabled'}>Tủ dụng cụ</button><button type="button" data-view="table" aria-pressed="${!cabinet}">${compact?'Danh sách':'Bảng'}</button>${state.filters.donVi ? '' : '<span class="tool-view-hint">Chọn một đơn vị để xem tủ dụng cụ.</span>'}</div>`;
    return `<section class="page tool-page"><h1>Dụng cụ an toàn</h1><p role="status" class="tool-notice" tabindex="-1">${esc(state.notice)}</p><div class="tool-summary">${[['tong','Tổng số'],['dang_dung','Đang sử dụng'],['chua_tn','Chưa thí nghiệm'],['khong_dat','Không đạt'],['hu_hong','Hư hỏng'],['da_huy','Đã hủy'],['qua_han','Quá hạn thí nghiệm'],['sap_han','Đến hạn trong 30 ngày']].map(([k,l])=>`<button type="button" class="st-tile${SUMMARY_ICON[k]?` st-${SUMMARY_ICON[k]}`:''}" data-summary="${k}" aria-pressed="${state.filters.summary===k}"><span class="st-tile-label">${SUMMARY_ICON[k]?statusIcon(SUMMARY_ICON[k],22):navIcon('thietbi',22)}<span class="st-l-full">${l}</span><span class="st-l-short">${SHORT[k]}</span></span><strong>${s[k]}</strong></button>`).join('')}</div><div class="tool-filters"><label class="tool-q">Tìm kiếm<input name="q" type="search" value="${esc(state.filters.q||'')}" placeholder="Mã hiệu, vị trí, hiệu, số seri"></label>${filterButton(activeCount(state.filters,['donVi','loai','trangThai','showCanceled'])+(hasRange(state.filters)?1:0))}${filterSheet(`<label>Đơn vị<select name="donVi" data-units><option value="">Tất cả đơn vị</option>${unitOptions(state.danhMuc.donViQl,state.filters.donVi)}</select></label><label>Loại<select name="loai"><option value="">Tất cả loại</option>${(state.danhMuc.loaiDc||[]).map(x=>`<option value="${esc(x.ma)}"${state.filters.loai===x.ma?' selected':''}>${esc(x.ten)}</option>`).join('')}</select></label><label>Trạng thái<select name="trangThai"><option value="">Tất cả trạng thái</option>${Object.entries(STATUS).map(([k,v])=>`<option value="${k}"${state.filters.trangThai===k?' selected':''}>${v}</option>`).join('')}</select></label>${rangeFields(state.filters,[['','Lần thí nghiệm gần nhất'],['ngay_tn_tiep','Hạn thí nghiệm tiếp theo']])}<label class="tool-check"><input type="checkbox" name="showCanceled"${state.filters.showCanceled?' checked':''}> Hiện cả dụng cụ đã hủy</label>`,{title:'Lọc dụng cụ',result:`Xem ${filtered.length} dụng cụ`})}</div>${rangeNoteMarkup(rangeNote(state.filters,`${filtered.length} dụng cụ ${state.filters.theo_ngay==='ngay_tn_tiep'?'có hạn thí nghiệm':'thí nghiệm lần gần nhất'}`))}${(user.perms||[]).includes('dungcu.write')?'<button class="btn btn-primary" data-action="add" type="button">Thêm dụng cụ</button>':''}${s.qua_han?` <a class="btn btn-secondary" href="#/ra-doi-ma${state.filters.donVi?`/${encodeURIComponent(state.filters.donVi)}`:''}">Rà dụng cụ nghi đổi mã</a>`:''}<div data-tool-form></div>${viewBar}${cabinet?cabinetMarkup(sorted,state.danhMuc,{unitName:names.units[state.filters.donVi]||state.filters.donVi,selected:state.detail?.dungCu?.id,today:today()}):compact?`${renderToolList(sorted.slice(0,state.visible),state.danhMuc,{group:(state.sort||'don_vi_ql')==='don_vi_ql',today:today()})}${sorted.length>state.visible?'<button class="btn btn-secondary" data-action="more" type="button">Xem thêm 100</button>':''}`:`<div class="admin-table-wrap"><table class="admin-table tool-table"><thead><tr><th>Mã hiệu <button data-sort="ma_hieu" type="button">↕</button></th><th>Loại</th><th>Đơn vị</th><th>Vị trí</th><th>Lần TN gần nhất</th><th>Hạn TN tiếp <button data-sort="ngay_tn_tiep" type="button">↕</button></th><th>Trạng thái</th></tr></thead><tbody>${renderToolRows(sorted.slice(0,state.visible),state.danhMuc)||'<tr><td colspan="7">Không có dụng cụ phù hợp.</td></tr>'}</tbody></table></div>${sorted.length>state.visible?'<button class="btn btn-secondary" data-action="more" type="button">Xem thêm 100</button>':''}`}${panelHtml()}</section>`;
  };
  const renderList = () => { el.innerHTML = listHtml(); };
  bindRange(el, (patch) => { Object.assign(state.filters, patch); state.visible = 100; repaintAround(el, listHtml()); });
  const title = state.ra ? 'Rà dụng cụ nghi đổi mã' : 'Dụng cụ an toàn';
  // Màn hình rà đổi mã: sau mỗi lần lưu, hỏi lại máy chủ dụng cụ nào còn quá hạn. Lỗi mạng ở đây không phải lỗi lưu.
  const refreshReview = async () => { if (!state.ra) return; try { state.nghi = await call('dungcu.nghidoima') || []; } catch { state.notice = `${state.notice} Chưa tải lại được danh sách, bấm F5 để xem danh sách mới.`.trim(); } };
  /** Đóng khung chi tiết; ở màn hình rà đổi mã thì trả con trỏ về dụng cụ vừa xem. */
  const closeDetail = () => { const id = state.detail?.dungCu?.id; if (state.removeAfterClose && id) state.tools = state.tools.filter((x) => x.id !== id); state.removeAfterClose = false; state.detail = null; renderList(); if (state.ra) [...el.querySelectorAll('[data-tool-id]')].find((x) => x.dataset.toolId === id)?.focus(); };
  const load = async () => { el.innerHTML=pageSkeleton(title,state.ra?['table']:['tiles:5','table'],'Đang tải danh sách dụng cụ…',6); try { const [d,l,n]=await Promise.all([call('danhmuc.get'),call('dungcu.list'),state.ra?call('dungcu.nghidoima'):[]]); state.danhMuc=d||{};state.tools=l||[];state.nghi=n||[]; renderList(); if(params.toolId) await open(params.toolId); } catch(e) { el.innerHTML=`<section class="page"><h1>${title}</h1><p role="alert">${esc(e?.message||'Không tải được dữ liệu.')}</p><button class="btn btn-primary" data-action="retry">Thử lại</button></section>`; } };
  const open = async (id) => { try { state.detail=await call('dungcu.detail',{id}); renderList(); el.querySelector('[data-detail]')?.focus(); return true; } catch(e) { state.notice=e?.message||'Không tải được chi tiết.';renderList(); return false; } };
  el.addEventListener('click', async (e) => { const row=e.target.closest('[data-tool-id]'); if(row){await open(row.dataset.toolId);return;} const b=e.target.closest('[data-action],[data-summary],[data-sort],[data-view]');if(!b)return;
    if(b.dataset.view){state.view=b.dataset.view;renderList();return;}
    if(b.dataset.summary){state.filters.summary=state.filters.summary===b.dataset.summary?'':b.dataset.summary;renderList();return;}
    if(b.dataset.sort){state.dir=state.sort===b.dataset.sort&&state.dir==='asc'?'desc':'asc';state.sort=b.dataset.sort;renderList();return;}
    if(b.dataset.action==='retry'){load();return;} if(b.dataset.action==='more'){state.visible+=100;renderList();return;} if(b.dataset.action==='close'){closeDetail();return;}
    if(b.dataset.action==='ly_do'){editReason(b.dataset.id);return;}
    if(b.dataset.id&&['sua','doi_ma','gop'].includes(b.dataset.action)&&!await open(b.dataset.id))return;
    if(b.dataset.action==='add'||b.dataset.action==='sua'){state.editing=b.dataset.action==='sua'?state.detail?.dungCu:null; showToolForm();return;}
    if(b.dataset.action==='doi_ma'){showRenameForm();return;}
    if(b.dataset.action==='gop'){showMergeForm(b.dataset.khac);return;}
    if(b.dataset.action==='xoa'){showDeleteForm();return;}
    if(['hu_hong','dieu_chuyen','huy','khoi_phuc'].includes(b.dataset.action)){showChangeForm(b.dataset.action);return;}
  });
  const editReason = (id) => {
    const t = state.tools.find((x) => x.id === id) || state.detail?.dungCu; if (!t) return;
    openReason(t, { call, onSaved: (r, msg) => {
      state.tools = state.tools.map((x) => (x.id === id ? r.dungCu : x));
      if (state.detail?.dungCu?.id === id) state.detail = r;
      state.notice = msg; renderList();
      [...el.querySelectorAll('[data-action="ly_do"]')].reverse().find((x) => x.dataset.id === id)?.focus();
    } });
  };
  const showChangeForm=(action)=>{const c=el.querySelector('[data-detail-form]');if(!c)return;const units=state.danhMuc.donViQlTatCa||[];c.innerHTML=`<form class="admin-form" data-form="change"><h3>${action==='dieu_chuyen'?'Điều chuyển':action==='huy'?'Hủy dụng cụ':action==='hu_hong'?'Báo hư hỏng':'Đưa lại sử dụng'}</h3><label>Ngày<input type="date" name="ngay" value="${today()}" max="${today()}" required></label>${action==='dieu_chuyen'?`<label>Đơn vị nhận<select name="den_don_vi" data-units required><option value="">Chọn đơn vị</option>${unitOptions(units.filter(x=>x.ma!==state.detail.dungCu.don_vi_ql))}</select></label><label>Mã hiệu mới (nếu đơn vị nhận đặt lại mã)<input name="ma_hieu_moi" maxlength="60" placeholder="${esc(state.detail.dungCu.ma_hieu)}"></label>`:''}<label>Ghi chú${['hu_hong','huy'].includes(action)?' (bắt buộc)':''}<textarea name="ghi_chu"${['hu_hong','huy'].includes(action)?' required':''}></textarea></label>${action==='huy'?'<label class="admin-check"><input name="xac_nhan" type="checkbox" required> Tôi xác nhận hủy dụng cụ này</label>':''}<div role="alert"></div><button class="btn btn-primary" type="submit">Lưu</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button><input type="hidden" name="loai" value="${action}"></form>`;};
  // Xóa hẳn dòng do đọc hoặc gõ nhầm; máy chủ kiểm tra điều kiện, dụng cụ thật thì phải dùng Hủy.
  const showDeleteForm = () => {
    const c = el.querySelector('[data-detail-form]'); if (!c) return;
    const t = state.detail.dungCu;
    const bbs = (state.detail.ketQua || []).map((k) => `<li>${esc(k.bien_ban?.so_bb || 'Biên bản chưa có số')}, thí nghiệm ngày ${fmtDate(k.bien_ban?.ngay_tn)}</li>`).join('');
    c.innerHTML = `<form class="admin-form" data-form="delete"><h3>Xóa dụng cụ ghi nhầm</h3><p>Chỉ dùng cho mã không có ngoài thực tế, ví dụ đọc nhầm từ biên bản cũ. Dụng cụ có thật nhưng không dùng nữa thì chọn Hủy dụng cụ.</p>${bbs ? `<div class="gop-warn"><strong>Kết quả của mã này trong biên bản sau cũng bị xóa:</strong><ul>${bbs}</ul></div>` : ''}<label>Lý do (bắt buộc)<textarea name="ly_do" maxlength="400" required placeholder="Ví dụ: không có trong biên bản đã ký"></textarea></label><label class="admin-check"><input name="xac_nhan" type="checkbox" required> Tôi đã đối chiếu bản đã ký và xác nhận ${esc(t.ma_hieu)} là ghi nhầm.</label><div role="alert"></div><button class="btn btn-primary" type="submit">Xóa ${esc(t.ma_hieu)}</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Không xóa</button></form>`;
    c.querySelector('textarea').focus();
  };
  const showRenameForm = () => {
    const c = el.querySelector('[data-detail-form]'); if (!c) return;
    c.innerHTML = `<form class="admin-form" data-form="rename"><h3>Đổi mã hiệu</h3><p>Lịch sử và hạn thí nghiệm giữ nguyên. Mã cũ vẫn tìm được, biên bản và file đăng ký còn ghi mã cũ vẫn được nhận đúng dụng cụ.</p><label>Mã hiệu mới<input name="ma_hieu_moi" required maxlength="60" autocomplete="off" placeholder="${esc(state.detail.dungCu.ma_hieu)}"></label><label>Lý do (không bắt buộc)<textarea name="ghi_chu" maxlength="400"></textarea></label><div role="alert"></div><button class="btn btn-primary" type="submit">Lưu mã mới</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button></form>`;
    c.querySelector('input')?.focus();
  };
  // Gộp dụng cụ trùng: chọn mã kia, chọn mã giữ lại, xem trước từ máy chủ rồi mới xác nhận.
  const showMergeForm = (khac = '') => {
    const c = el.querySelector('[data-detail-form]'); if (!c) return;
    const t = state.detail.dungCu; const list = mergeCandidates(state.tools, t);
    const note = (x) => [same(x.so_seri, t.so_seri) ? 'cùng số seri' : '', x.trang_thai === 'da_huy' ? 'đã hủy' : x.ngay_tn_tiep ? `hạn ${fmtDate(x.ngay_tn_tiep)}` : 'chưa thí nghiệm'].filter(Boolean).join(', ');
    c.innerHTML = `<form class="admin-form" data-form="merge"><h3>Gộp dụng cụ trùng</h3><p>Dùng khi một dụng cụ có hai mã, ví dụ đã đổi mã hiệu rồi thí nghiệm lại theo mã mới. Lịch sử của cả hai mã được giữ, không tính là hủy.</p>${list.length
      ? `<label>Dụng cụ trùng với ${esc(t.ma_hieu)}<select name="khac" required><option value="">Chọn mã trùng</option>${list.map((x) => `<option value="${esc(x.id)}">${esc(x.ma_hieu)} (${esc(note(x))})</option>`).join('')}</select></label><div data-merge-keep></div><div data-merge-preview role="status"></div><div data-merge-dup></div><label class="admin-check"><input name="xac_nhan" type="checkbox" required> Tôi xác nhận hai mã là cùng một dụng cụ. Gộp xong không tách lại được.</label><div role="alert"></div><button class="btn btn-primary" type="submit" disabled>Gộp dụng cụ</button>`
      : '<p>Đơn vị không có dụng cụ nào khác cùng loại để gộp.</p>'}<button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button></form>`;
    const pick = c.querySelector('select'); if (!pick) return;
    if (khac) { pick.value = khac; if (pick.value) refreshMerge(pick.form, true); }
    pick.focus(); if (khac) pick.form.scrollIntoView({ block: 'start' });
  };
  let mergeSeq = 0;
  const mergeIds = (form) => { const t = state.detail.dungCu; const khac = form.elements.khac.value; const giu = form.querySelector('[name="giu"]:checked')?.value; return { giu_id: giu, bo_id: giu === t.id ? khac : t.id }; };
  const refreshMerge = async (form, picked) => {
    const seq = ++mergeSeq; const t = state.detail.dungCu;
    const other = state.tools.find((x) => x.id === form.elements.khac.value);
    const keep = form.querySelector('[data-merge-keep]'); const box = form.querySelector('[data-merge-preview]'); const dup = form.querySelector('[data-merge-dup]'); const submit = form.querySelector('[type="submit"]');
    dup.innerHTML = ''; submit.disabled = true; form.querySelector('[role="alert"]').textContent = ''; form.elements.xac_nhan.checked = false; box.innerHTML = '';
    if (!other) { keep.innerHTML = ''; return; }
    if (picked) { const def = suggestKeep(t, other); keep.innerHTML = `<fieldset><legend>Mã hiệu giữ lại</legend>${[t, other].map((x) => `<label class="admin-check"><input type="radio" name="giu" value="${esc(x.id)}"${x.id === def ? ' checked' : ''}${x.trang_thai === 'da_huy' ? ' disabled' : ''}> ${esc(x.ma_hieu)}</label>`).join('')}</fieldset>`; }
    box.textContent = 'Đang tính kết quả gộp…';
    try { const p = await call('dungcu.gop.xem', mergeIds(form)); if (seq !== mergeSeq || !form.isConnected) return; box.innerHTML = mergePreview(p, today()); dup.innerHTML = mergeDupMarkup(p); submit.disabled = false; }
    catch (err) { if (seq !== mergeSeq || !form.isConnected) return; box.innerHTML = ''; form.querySelector('[role="alert"]').textContent = err?.message || 'Không xem trước được.'; }
  };
  el.addEventListener('change', (e) => { const form = e.target.closest?.('[data-form="merge"]'); if (form && ['khac', 'giu'].includes(e.target.name)) refreshMerge(form, e.target.name === 'khac'); });
  const showToolForm=()=>{const c=state.detail?el.querySelector('[data-detail-form]'):el.querySelector('[data-tool-form]');if(!c)return;const t=state.editing||{};const edit=!!state.editing; c.innerHTML=`<form class="admin-form" data-form="tool"><h2>${edit?'Sửa dụng cụ':'Thêm dụng cụ'}</h2>${edit?`<p>Đơn vị: ${esc((state.danhMuc.donViQl||[]).find(x=>x.ma===t.don_vi_ql)?.ten||t.don_vi_ql)}</p>`:`<label>Đơn vị<select required name="don_vi_ql" data-units>${!state.filters.donVi&&(state.danhMuc.donViQl||[]).length>1?'<option value="">Chọn đơn vị</option>':''}${unitOptions(state.danhMuc.donViQl,state.filters.donVi)}</select></label>`}<label>Loại<select name="loai">${(state.danhMuc.loaiDc||[]).map(x=>`<option value="${esc(x.ma)}"${t.loai===x.ma?' selected':''}>${esc(x.ten)}</option>`).join('')}</select></label>${[['ma_hieu','Mã hiệu'],['ten','Tên dụng cụ'],['vi_tri','Vị trí'],['cap_kv','Cấp điện áp (kV)'],['hieu','Hiệu'],['kieu','Kiểu'],['nam_sx','Năm SX'],['so_seri','Số seri']].map(([n,l])=>`<label>${l}<input name="${n}" value="${esc(t[n]||'')}"${n==='ma_hieu'?' required maxlength="60"':''}></label>${n==='ma_hieu'&&edit?'<p class="tool-hint">Đổi mã hiệu được (đặt lại theo quy định đơn vị, sau điều chuyển…). Lịch sử thí nghiệm giữ nguyên; mã cũ được ghi vào Lịch sử thay đổi.</p>':''}${n==='ma_hieu'&&!edit?'<p class="tool-hint">Dụng cụ thay thế dụng cụ đã hủy có thể dùng lại mã cũ.</p>':''}`).join('')}<label>Ghi chú<textarea name="ghi_chu"></textarea></label><div role="alert"></div><button class="btn btn-primary" type="submit">Lưu</button><button class="btn btn-secondary" type="button" data-action="cancel-form">Hủy</button><input type="hidden" name="id" value="${esc(t.id||'')}"></form>`;if(edit){c.querySelector('[name="ma_hieu"]').focus();c.firstElementChild.scrollIntoView({block:'start'});}};
  el.addEventListener('mf-clear',()=>{const {q,summary}=state.filters;state.filters={q,summary};history.replaceState(null,'',base);state.visible=100;renderList();});
  onCompactChange(el,()=>{if(state.tools.length||state.danhMuc.loaiDc)renderList();});
  el.addEventListener('keydown',e=>{const row=e.target.closest?.('[data-tool-id]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open(row.dataset.toolId);return;}if(e.key==='Escape'&&state.detail)closeDetail();});
  el.addEventListener('change',e=>{if(e.target.name!=='q'&&e.target.matches('.tool-filters [name]')){state.filters[e.target.name]=e.target.type==='checkbox'?e.target.checked:e.target.value;if(e.target.name==='donVi'){history.replaceState(null,'',`${base}${e.target.value?`/${encodeURIComponent(e.target.value)}`:''}`);}state.visible=100;renderList();}});
  el.addEventListener('input',e=>{if(e.target.name==='q'){state.filters.q=e.target.value;renderList();const input=el.querySelector('[name="q"]');input?.focus();input?.setSelectionRange(input.value.length,input.value.length);}});
  el.addEventListener('click',e=>{if(e.target.closest('[data-action="cancel-form"]')){e.preventDefault();e.target.closest('form')?.remove();}});
  el.addEventListener('submit',async e=>{const form=e.target;if(!form.matches('[data-form]'))return;e.preventDefault();const alert=form.querySelector('[role="alert"]'),submit=form.querySelector('[type="submit"]');submit.disabled=true;alert.textContent='';const d=new FormData(form);try{if(form.dataset.form==='delete'){const r=await call('dungcu.xoa',{id:state.detail.dungCu.id,ly_do:String(d.get('ly_do')||'').trim(),xac_nhan:d.has('xac_nhan')});state.tools=state.tools.filter(x=>x.id!==r.id);state.detail=null;state.notice=`Đã xóa ${r.ma_hieu}.`;await refreshReview();renderList();el.querySelector('.tool-notice')?.focus();return;}if(form.dataset.form==='rename'){const cu=state.detail.dungCu.ma_hieu;state.detail=await call('dungcu.doima',{id:state.detail.dungCu.id,ma_hieu_moi:String(d.get('ma_hieu_moi')||'').trim(),ghi_chu:String(d.get('ghi_chu')||'').trim()});state.notice=`Đã đổi mã ${cu} thành ${state.detail.dungCu.ma_hieu}.`;}else if(form.dataset.form==='merge'){const ids=mergeIds(form);const r=await call('dungcu.gop',{...ids,xac_nhan:d.has('xac_nhan'),ghi_hai_lan:d.has('ghi_hai_lan')});state.detail=r;state.tools=state.tools.filter(x=>x.id!==ids.bo_id);state.notice=`Đã gộp ${r.gop?.ma_cu||''} vào ${r.dungCu.ma_hieu}.`;}else if(form.dataset.form==='change'){const loai=d.get('loai'),payload={dung_cu_id:state.detail.dungCu.id,loai,ngay:d.get('ngay'),ghi_chu:String(d.get('ghi_chu')||'').trim()};if(loai==='dieu_chuyen'){payload.den_don_vi=d.get('den_don_vi');const moi=String(d.get('ma_hieu_moi')||'').trim();if(moi)payload.ma_hieu_moi=moi;}if(loai==='huy'&&!d.has('xac_nhan'))throw new Error('Hãy xác nhận hủy dụng cụ.');state.detail=await call('biendong.save',payload);const unit=(state.danhMuc.donViQlTatCa||[]).find(x=>x.ma===payload.den_don_vi);state.notice=loai==='dieu_chuyen'?`Đã ghi điều chuyển sang ${unit?.ten||payload.den_don_vi}.`:'Đã ghi biến động.';state.removeAfterClose=loai==='dieu_chuyen'&&user.scope!=='*'&&Array.isArray(user.scope)&&!user.scope.includes(payload.den_don_vi);}else{const payload={};for(const k of ['don_vi_ql','vi_tri','ma_hieu','ten','loai','cap_kv','hieu','kieu','nam_sx','so_seri','ghi_chu'])if(d.has(k))payload[k]=String(d.get(k)||'').trim();if(d.get('id'))payload.id=d.get('id');state.detail=await call('dungcu.save',payload);if(!payload.id)state.tools.push(state.detail.dungCu);if(state.ra)state.notice=`Đã lưu thông tin ${state.detail.dungCu.ma_hieu}.`;}state.tools=state.tools.map(x=>x.id===state.detail.dungCu?.id?state.detail.dungCu:x);if(state.detail?.dungCu)state.detail={...state.detail,dungCu:{...state.detail.dungCu,don_vi_ql:state.detail.dungCu.don_vi_ql||state.detail.dungCu.don_vi}};await refreshReview();if(state.ra&&form.dataset.form==='merge'){state.detail=null;renderList();el.querySelector('.tool-notice')?.focus();return;}renderList();if(['merge','rename'].includes(form.dataset.form))el.querySelector('[data-detail]')?.focus();}catch(err){alert.textContent=err?.message||'Không lưu được.';submit.disabled=false;}});
  load();
}
