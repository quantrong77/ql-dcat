// Ban hành biên bản: danh sách, lập nháp, nhập kết quả (cả trên điện thoại), đề xuất hiệu chỉnh,
// ban hành (cấp số, lưu DOCX/PDF), cấp Giấy chứng nhận cho từng sào đạt.
import { escapeHtml as esc } from '../util/html.js';
import { fmtDate, localToday, normalizeText } from './thietbi.js';
import { readSignedPdf } from '../docgen/signed.js';
import { BB_SHORT, clockText, editorContext, guideLink, setSaveStatus, setTopbarContext } from '../components/topbar.js';
import { addReason, COMPACT_QUERY, entryMarkup, isCompact, missingReason, nextTodo, quickFill } from './entry.js';
import {
  base64ToBytes, bytesToBase64, certValidUntil, DOCX_MIME, generateBienBanDocx, generateGiayCnDocx, giayCnName, pickSaveTarget, docName, polesNeedingCert, qrDataUrl, zipFiles
} from '../docgen/index.js';
import { openDocPreview } from '../components/docpreview.js';
import { skeleton } from '../components/skeleton.js';
import { CERT_STATUS, certCandidates, certStatus } from './capgiay.js';
import { duplicateGroups } from '../import/oldbb.js';
import { bindRange, hasRange, inRange, rangeFields, rangeNote, rangeNoteMarkup, repaintAround } from '../components/dateinput.js';
import { unitOptions } from '../components/unitselect.js';
import { bindUnitCombo, filterUnits, unitComboMarkup } from '../components/unitcombo.js';
import { defaultDienAp, judgeLeak, ketLuanMismatch, ketLuanOptions, leakHint, nextTestDate, rulesOf } from '../report/mucthu.js';
import { activeCount, compactRow, filterButton, filterSheet, onCompactChange } from '../components/mobile.js';

export const BB_TYPES = {
  BBTN_GUB: 'BBTN găng, ủng, bút', BBTN_THAM: 'BBTN thảm', BBTN_GHE: 'BBTN ghế',
  BBTN_DAY: 'BBTN dây an toàn, khóa chống ngã, hộp chống rơi', BBKD_SAO: 'BBKĐ sào'
};
export const BB_STATE = { nhap: 'Nháp', cho_ky: 'Chờ ký D-Office', ban_hanh: 'Đã ban hành' };
/** Trạng thái hiển thị: đã hoàn tất trong phần mềm nhưng chưa có số D-Office = chờ ký. */
export const statusOf = (b = {}) => (b.trang_thai === 'ban_hanh' && !String(b.so_bb || '').trim() ? 'cho_ky' : b.trang_thai);
/** Biên bản đã hoàn tất, có PDF trên Drive, chưa có số D-Office (để đọc số hàng loạt). */
export const needsSignedInfo = (list = []) => list.filter((b) => statusOf(b) === 'cho_ky' && String(b.file_pdf || '').startsWith('https://'));

/** Cột kết quả nhập theo loại biên bản (khớp cột của mẫu). */
export const COLUMNS = {
  BBTN_GUB: ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro'],
  BBTN_THAM: ['kiem_tra_ngoai', 'dien_ap_thoi_gian', 'dong_ro'],
  BBTN_GHE: ['kiem_tra_ngoai', 'dien_ap_thoi_gian', 'dong_ro'],
  BBTN_DAY: ['kiem_tra_ngoai'],
  BBKD_SAO: ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian']
};
export const FIELD_LABEL = {
  kiem_tra_ngoai: 'Kiểm tra bên ngoài', r_truoc: 'R trước (MΩ)', r_sau: 'R sau (MΩ)',
  dien_ap_thoi_gian: 'Điện áp/thời gian', dong_ro: 'Dòng rò (mA)', nguyen_nhan: 'Nguyên nhân không đạt'
};
const KQ_KEYS = ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro', 'ket_qua', 'nguyen_nhan'];
const HEADER_KEYS = ['ngay_tn', 'ly_do', 'nhiet_do', 'do_am', 'nguoi_lap', 'truong', 'lanh_dao', 'ghi_chu', 'ket_luan'];
const DX_STATE = { moi: 'Chờ xử lý', da_sua: 'Đã sửa', tu_choi: 'Không sửa' };

export const writePerm = (loaiBb) => (loaiBb === 'BBKD_SAO' ? 'bbkd.write' : 'bbtn.write');
export const canWrite = (user, loaiBb) => (user?.perms || []).includes(writePerm(loaiBb));
/** Loại biên bản người dùng được lập. */
export const typesFor = (user) => Object.keys(BB_TYPES).filter((t) => canWrite(user, t));

/** Dụng cụ có thể thêm vào biên bản: cùng đơn vị, loại thuộc mẫu này, chưa hủy, chưa chọn. */
export function candidates(tools = [], loaiDc = [], loaiBb, donVi, chosen = []) {
  const loais = new Set(loaiDc.filter((l) => l.mau_bien_ban === loaiBb).map((l) => l.ma));
  const taken = new Set(chosen);
  return tools
    .filter((t) => t.don_vi_ql === donVi && loais.has(t.loai) && t.trang_thai !== 'da_huy' && !taken.has(t.id))
    .sort((a, b) => String(a.loai).localeCompare(String(b.loai)) || String(a.ma_hieu).localeCompare(String(b.ma_hieu), 'vi', { numeric: true }));
}

/** Dòng kết quả mới cho dụng cụ; rules (bảng mức thử) để điền sẵn điện áp/thời gian. */
export function newItem(tool, rules = []) {
  return {
    dung_cu_id: tool.id, ma_hieu: tool.ma_hieu, loai: tool.loai, hieu: tool.hieu, cap_kv: tool.cap_kv,
    kiem_tra_ngoai: 'Bình thường', r_truoc: '', r_sau: '', dien_ap_thoi_gian: defaultDienAp(rules, tool), dong_ro: '', ket_qua: '', nguyen_nhan: ''
  };
}

/** Tự đánh giá theo dòng rò cho một dòng; trả về true nếu kết quả hoặc nguyên nhân đổi. */
export function applyLeak(item, rules) {
  const j = judgeLeak(item, rules);
  if (!j || (j.ket_qua === item.ket_qua && j.nguyen_nhan === item.nguyen_nhan)) return false;
  item.ket_qua = j.ket_qua;
  item.nguyen_nhan = j.nguyen_nhan;
  return true;
}

export function tally(items = []) {
  const out = { tong: items.length, dat: 0, khong_dat: 0, chua: 0 };
  items.forEach((i) => { if (i.ket_qua === 'dat') out.dat++; else if (i.ket_qua === 'khong_dat') out.khong_dat++; else out.chua++; });
  return out;
}

/** Ngày ban hành thật: nháp và biên bản chờ ký chưa có (máy chủ ghi tạm ngày hoàn tất cho biên bản chờ ký). */
const issuedDate = (b) => (statusOf(b) === 'ban_hanh' ? String(b.ngay_ban_hanh || '') : '');
const rangeDate = (b, f) => (f.theo_ngay === 'ngay_tn' ? String(b.ngay_tn || '') : issuedDate(b));

/** Lọc danh sách. Khoảng ngày tính cả hai đầu, theo ngày ban hành (mặc định) hoặc ngày thí nghiệm (theo_ngay = 'ngay_tn'). */
export function filterList(list = [], f = {}) {
  return list.filter((b) => (!f.trang_thai || statusOf(b) === f.trang_thai)
    && (!f.loai_bb || b.loai_bb === f.loai_bb) && (!f.don_vi_ql || b.don_vi_ql === f.don_vi_ql) && inRange(rangeDate(b, f), f));
}

/** Câu tóm tắt khoảng ngày đang lọc; '' khi không lọc theo ngày. */
export function listNote(list = [], f = {}) {
  const kind = f.theo_ngay === 'ngay_tn' ? 'thí nghiệm' : 'ban hành';
  const none = filterList(list, { ...f, tu_ngay: '', den_ngay: '' }).filter((b) => !rangeDate(b, f)).length;
  return rangeNote(f, `${filterList(list, f).length} biên bản ${kind}`, none ? `Không tính ${none} biên bản chưa có ngày ${kind}.` : '');
}

/** Dữ liệu gửi bienban.save từ bản nháp đang sửa. */
export function savePayload(bbId, draft, base = {}) {
  const out = { ...base, items: draft.items.map((i) => Object.fromEntries([['dung_cu_id', i.dung_cu_id], ...KQ_KEYS.map((k) => [k, String(i[k] ?? '').trim()])])) };
  if (bbId) out.id = bbId;
  HEADER_KEYS.forEach((k) => { out[k] = String(draft[k] ?? '').trim(); });
  return out;
}

/** Biên bản như đang nhập trên màn hình (chưa cần lưu), để xem trước. Dụng cụ mới thêm lấy thông số từ danh sách. */
export function draftAsBb(bb, draft, tools = []) {
  const byId = Object.fromEntries((tools || []).map((t) => [t.id, t]));
  const { items, ...head } = savePayload('', draft);
  return {
    ...bb,
    bienBan: { ...bb.bienBan, ...head },
    items: draft.items.map((i, k) => ({ ...byId[i.dung_cu_id], ...i, ...items[k] }))
  };
}

function draftFrom(bb) {
  const d = {};
  HEADER_KEYS.forEach((k) => { d[k] = bb.bienBan[k] ?? ''; });
  d.items = (bb.items || []).map((i) => ({ ...i }));
  return d;
}

const unitName = (danhMuc, ma) => (danhMuc.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
const loaiName = (danhMuc, ma) => (danhMuc.loaiDc || []).find((l) => l.ma === ma)?.ten || ma;
const stateBadge = (b) => { const s = statusOf(b); return `<span class="tool-status tool-${s === 'ban_hanh' ? 'pass' : s === 'cho_ky' ? 'info' : 'warn'}">${esc(BB_STATE[s] || s || '')}</span>`; };
const link = (url, text) => (String(url || '').startsWith('https://') ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '');

/* ---------- Danh sách ---------- */

const BB_DOT = { nhap: 'soon', cho_ky: 'new', ban_hanh: 'ok' };
/** Điện thoại: mỗi biên bản một dòng gọn (loại, đơn vị, số dụng cụ; trạng thái, ngày). */
export function mobileList(state, rows) {
  if (!rows.length) return '<p class="m-empty">Không có biên bản phù hợp.</p>';
  return `<div class="m-list">${rows.slice(0, state.visible).map((b) => {
    const st = statusOf(b);
    const n = Number(b.so_dc) || 0;
    return compactRow({ tag: 'a', attrs: `href="#/ban-hanh/${encodeURIComponent(b.id)}" data-open="${esc(b.id)}"`, state: b.khong_dat ? 'bad' : BB_DOT[st] || 'new',
      title: b.so_bb || BB_SHORT[b.loai_bb] || BB_TYPES[b.loai_bb] || b.loai_bb,
      sub: [b.so_bb ? BB_SHORT[b.loai_bb] || BB_TYPES[b.loai_bb] : '', unitName(state.danhMuc, b.don_vi_ql), `${n} dụng cụ${b.khong_dat ? `, ${b.khong_dat} không đạt` : ''}`].filter(Boolean).join(' · '),
      top: BB_STATE[st] || st, bottom: hasRange(state.filters || {}) && state.filters.theo_ngay !== 'ngay_tn' ? `BH ${fmtDate(issuedDate(b))}` : fmtDate(b.ngay_tn) });
  }).join('')}</div>`;
}

const filterCount = (f) => activeCount(f, ['trang_thai', 'loai_bb', 'don_vi_ql']) + (hasRange(f) ? 1 : 0);

/** Bảng (máy tính) hoặc danh sách gọn (điện thoại) theo bộ lọc. */
function resultsMarkup(state) {
  const rows = filterList(state.list, state.filters);
  const body = rows.slice(0, state.visible).map((b) => `<tr data-open="${esc(b.id)}" tabindex="0">
    <td data-label="Ngày TN">${fmtDate(b.ngay_tn)}</td>
    <td data-label="Loại">${esc(BB_TYPES[b.loai_bb] || b.loai_bb)}</td>
    <td data-label="Đơn vị">${esc(unitName(state.danhMuc, b.don_vi_ql))}</td>
    <td data-label="Số">${esc(b.so_bb || '—')}</td>
    <td data-label="Ngày ban hành">${fmtDate(issuedDate(b)) || '—'}</td>
    <td data-label="Dụng cụ">${Number(b.so_dc) || 0}${b.khong_dat ? ` <span class="bb-fail">${b.khong_dat} không đạt</span>` : ''}</td>
    <td data-label="Trạng thái">${stateBadge(b)}${b.de_xuat ? ` <span class="bb-flag">${b.de_xuat} đề xuất</span>` : ''}</td></tr>`).join('');
  return `${isCompact() ? mobileList(state, rows) : `<div class="admin-table-wrap"><table class="admin-table bb-list"><thead><tr><th>Ngày TN</th><th>Loại</th><th>Đơn vị</th><th>Số biên bản</th><th>Ngày ban hành</th><th>Dụng cụ</th><th>Trạng thái</th></tr></thead>
    <tbody>${body || '<tr><td colspan="7">Không có biên bản phù hợp.</td></tr>'}</tbody></table></div>`}
    ${rows.length > state.visible ? '<button class="btn btn-secondary" type="button" data-act="more">Xem thêm 50</button>' : ''}`;
}

function listMarkup(state, user, opts) {
  const f = state.filters;
  const rows = filterList(state.list, f);
  const sel = (name, options, label) => `<label>${label}<select name="${name}"><option value="">Tất cả</option>${options.map(([v, t]) => `<option value="${esc(v)}"${f[name] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const types = typesFor(user);
  const dups = (user.perms || []).includes('admin') ? duplicateGroups(state.list).reduce((n, g) => n + g.bo.length + g.khac.length, 0) : 0;
  const certs = (user.perms || []).includes('cnkd.write') && !opts.onlyDraft ? certCandidates(state.list, state.danhMuc.loaiDc) : [];
  const pending = needsSignedInfo(state.list).filter((b) => canWrite(user, b.loai_bb));
  return `<h1>${esc(opts.title)}</h1>
    <p class="bb-lead">${esc(opts.lead)}</p>
    <p role="status" class="tool-notice">${esc(state.notice)}</p>
    ${types.length ? '<button class="btn btn-primary" type="button" data-act="new">Lập biên bản mới</button>' : ''}
    ${(user.perms || []).includes('bbtn.write') && !opts.onlyDraft ? '<a class="btn btn-secondary" href="#/nap-bien-ban">Nạp biên bản cũ (DOCX/PDF)</a>' : ''}
    ${dups && !opts.onlyDraft ? `<a class="btn btn-secondary" href="#/nap-bien-ban">Dọn ${dups} biên bản trùng số</a>` : ''}
    ${pending.length ? `<button class="btn btn-secondary" type="button" data-act="bulk-signed">Lấy số, ngày D-Office cho ${pending.length} biên bản chờ ký</button>` : ''}
    ${opts.onlyDraft ? '' : '<a class="btn btn-secondary" href="#/giay-cn">Giấy chứng nhận sào</a>'}
    ${certs.length ? `<a class="btn btn-secondary" href="#/cap-giay">Cấp giấy chứng nhận: ${certs.length} BBKĐ còn thiếu giấy</a>` : ''}
    <div data-new></div>
    <div class="tool-filters bb-filters"><p class="bb-count" aria-hidden="true">${rows.length} biên bản</p>${filterButton(filterCount(f))}${filterSheet(`
      ${sel('trang_thai', Object.entries(BB_STATE), 'Trạng thái')}
      ${sel('loai_bb', Object.entries(BB_TYPES), 'Loại biên bản')}
      <label>Đơn vị<select name="don_vi_ql" data-units><option value="">Tất cả đơn vị</option>${unitOptions(state.danhMuc.donViQl, f.don_vi_ql)}</select></label>${opts.onlyDraft ? '' : rangeFields(f, [['', 'Ngày ban hành'], ['ngay_tn', 'Ngày thí nghiệm']])}`, { title: 'Lọc biên bản', result: `Xem ${rows.length} biên bản` })}
    </div>
    ${rangeNoteMarkup(listNote(state.list, f))}
    ${resultsMarkup(state)}`;
}

export { filterUnits };

function newFormMarkup(state, user) {
  const types = typesFor(user);
  return `<form class="admin-form bb-new" data-form="new"><h2>Lập biên bản mới</h2>
    <label>Loại biên bản<select name="loai_bb" required>${types.map((t) => `<option value="${t}">${esc(BB_TYPES[t])}</option>`).join('')}</select></label>
    ${unitComboMarkup(state.danhMuc.donViQl || [], { id: 'bb-unit' })}
    <label>Ngày thí nghiệm<input type="date" name="ngay_tn" value="${localToday()}" required></label>
    <label>Lý do thí nghiệm<input name="ly_do" value="Thí nghiệm định kỳ" maxlength="200"></label>
    <label class="admin-check"><input type="checkbox" name="tat_ca" checked> Đưa sẵn mọi dụng cụ của đơn vị thuộc loại này vào biên bản</label>
    <div role="alert"></div>
    <button class="btn btn-primary" type="submit">Tạo bản nháp</button>
    <button class="btn btn-secondary" type="button" data-act="cancel-new">Hủy</button></form>`;
}

/* ---------- Biên bản ---------- */

function headerMarkup(state, editable) {
  const d = state.draft;
  const cfg = state.bb.cauHinh || {};
  const f = (name, label, attrs = '', ph = '') => `<label>${label}<input name="${name}" value="${esc(d[name])}" ${attrs}${ph ? ` placeholder="${esc(ph)}"` : ''}${editable ? '' : ' readonly'}></label>`;
  const t = (name, label, ph) => `<label class="bb-wide">${label}<textarea name="${name}" rows="2" maxlength="500" placeholder="${esc(ph)}"${editable ? '' : ' readonly'}>${esc(d[name])}</textarea></label>`;
  return `<fieldset class="bb-head" data-head><legend>Thông tin chung</legend>
    ${f('ngay_tn', 'Ngày thí nghiệm', 'type="date" required')}
    ${f('ly_do', 'Lý do thí nghiệm', 'maxlength="200"')}
    ${f('nhiet_do', 'Nhiệt độ (°C)', 'inputmode="decimal"')}
    ${f('do_am', 'Độ ẩm (%)', 'inputmode="decimal"')}
    ${f('nguoi_lap', 'Người thí nghiệm', 'maxlength="100"')}
    ${f('truong', 'Đội trưởng/Đội phó ký', 'maxlength="100"', cfg.ky_truong)}
    ${f('lanh_dao', 'Lãnh đạo ký', 'maxlength="100"', cfg.ky_lanh_dao)}
    ${t('ghi_chu', 'Ghi chú', 'Để trống: tự ghi các dụng cụ không đạt')}
    ${t('ket_luan', 'Kết luận', 'Để trống: tự viết theo kết quả')}
    ${editable ? `<div class="bb-wide bb-kl-opts" role="group" aria-label="Kết luận soạn sẵn"><span>Kết luận soạn sẵn:</span>${ketLuanOptions(state.bb.bienBan.loai_bb, d.items)
      .map(([label, text]) => `<button type="button" class="btn btn-secondary" data-act="ket-luan" data-v="${esc(text)}">${esc(label)}</button>`).join('')}</div>` : ''}
    <p class="bb-wide bb-warn" data-kl-warn role="status"${ketLuanMismatch(d.ket_luan, d.items) ? '' : ' hidden'}>Kết luận ghi đạt yêu cầu nhưng có dụng cụ không đạt. Kiểm tra lại kết luận.</p>
    <div class="bb-wide" data-next-date>${nextDateMarkup(state)}</div>
  </fieldset>`;
}

/** Ngày thí nghiệm lần sau (tự tính) và cảnh báo khi biên bản gộp loại khác chu kỳ. */
function nextDateMarkup(state) {
  const d = state.draft;
  const n = nextTestDate(d.ngay_tn, d.items, state.danhMuc.loaiDc || []);
  if (!n.date) return '<p class="bb-next muted">Ngày thí nghiệm lần sau: tự tính khi có ngày thí nghiệm và dụng cụ.</p>';
  const mixed = n.mixed.length ? `<p class="bb-warn">Biên bản có loại khác chu kỳ (${n.mixed.map((x) => `${esc(x.ten)} ${x.months} tháng`).join(', ')}): ngày lần sau lấy chu kỳ ngắn nhất. Nên lập biên bản riêng cho các loại khác chu kỳ.</p>` : '';
  return `<p class="bb-next">Ngày thí nghiệm lần sau: <strong>${fmtDate(n.date)}</strong> <span class="muted">(ngày thí nghiệm + ${n.months} tháng, tự đưa vào biên bản)</span></p>${mixed}`;
}

function itemsMarkup(state, editable) {
  const loaiBb = state.bb.bienBan.loai_bb;
  const cols = COLUMNS[loaiBb] || [];
  const items = state.draft.items;
  const s = tally(items);
  const rules = rulesOf(state.danhMuc);
  const cell = (i, k, v) => {
    if (!editable) return esc(v);
    const hint = k === 'dong_ro' ? leakHint(items[i], rules) : '';
    return `<input data-i="${i}" name="${k}" value="${esc(v)}" aria-label="${esc(FIELD_LABEL[k])}"${hint ? ` placeholder="${esc(hint)}" title="Mức cho phép ${esc(hint)}"` : ''}${k === 'dong_ro' ? ' inputmode="decimal"' : ''}>`;
  };
  const rows = items.map((it, i) => `<tr class="${it.ket_qua === 'khong_dat' ? 'bb-row-fail' : it.ket_qua ? '' : 'bb-row-todo'}">
    <td data-label="TT">${i + 1}</td>
    <td data-label="Mã hiệu"><strong>${esc(it.ma_hieu)}</strong><small>${esc(loaiName(state.danhMuc, it.loai))}${it.hieu ? ' · ' + esc(it.hieu) : ''}</small></td>
    ${cols.map((k) => `<td data-label="${esc(FIELD_LABEL[k])}">${cell(i, k, it[k])}</td>`).join('')}
    <td data-label="Kết quả">${editable
      ? `<select data-i="${i}" name="ket_qua" aria-label="Kết quả ${esc(it.ma_hieu)}"><option value="">Chưa nhập</option><option value="dat"${it.ket_qua === 'dat' ? ' selected' : ''}>Đạt</option><option value="khong_dat"${it.ket_qua === 'khong_dat' ? ' selected' : ''}>Không đạt</option></select>`
      : esc(it.ket_qua === 'dat' ? 'Đạt' : it.ket_qua === 'khong_dat' ? 'Không đạt' : 'Chưa nhập')}</td>
    <td data-label="${FIELD_LABEL.nguyen_nhan}">${cell(i, 'nguyen_nhan', it.nguyen_nhan)}</td>
    ${editable ? `<td class="bb-del"><button type="button" class="btn-link" data-act="remove" data-i="${i}" aria-label="Bỏ ${esc(it.ma_hieu)} khỏi biên bản">Bỏ</button></td>` : ''}
  </tr>`).join('');
  const bulk = editable && items.length ? `<div class="bb-bulk"><span>Điền nhanh cho mọi dòng:</span>
    ${cols.map((k) => `<label>${esc(FIELD_LABEL[k])}<input data-bulk="${k}"></label>`).join('')}
    <button class="btn btn-secondary" type="button" data-act="bulk">Điền</button>
    <button class="btn btn-secondary" type="button" data-act="all-pass">Đánh dấu tất cả Đạt</button></div>` : '';
  return `<section class="bb-items-sec"><h2>Kết quả thí nghiệm</h2>
    <p class="bb-tally" data-tally>${s.tong} dụng cụ · ${s.dat} đạt · ${s.khong_dat} không đạt · ${s.chua} chưa nhập</p>
    ${bulk}
    <div class="admin-table-wrap"><table class="admin-table bb-items"><thead><tr><th>TT</th><th>Mã hiệu</th>${cols.map((k) => `<th>${esc(FIELD_LABEL[k])}</th>`).join('')}<th>Kết quả</th><th>${FIELD_LABEL.nguyen_nhan}</th>${editable ? '<th><span class="sr-only">Bỏ</span></th>' : ''}</tr></thead>
    <tbody>${rows || `<tr><td colspan="${cols.length + 5}">Chưa có dụng cụ nào.</td></tr>`}</tbody></table></div>
    ${editable ? pickerMarkup(state) : ''}</section>`;
}

function pickerMarkup(state) {
  if (!state.picker) return '<button class="btn btn-secondary" type="button" data-act="picker">Thêm dụng cụ</button>';
  if (!state.tools) return skeleton('cards', 'Đang tải danh sách dụng cụ…', 3);
  const bb = state.bb.bienBan;
  const q = normalizeText(state.pickQ);
  const list = candidates(state.tools, state.danhMuc.loaiDc, bb.loai_bb, bb.don_vi_ql, state.draft.items.map((i) => i.dung_cu_id))
    .filter((t) => !q || normalizeText(`${t.ma_hieu} ${(t.ma_cu || []).join(' ')} ${t.vi_tri} ${t.hieu}`).includes(q));
  return `<div class="bb-picker"><h3>Thêm dụng cụ của ${esc(unitName(state.danhMuc, bb.don_vi_ql))}</h3>
    <label>Tìm<input type="search" data-pick-q value="${esc(state.pickQ)}"></label>
    <ul>${list.map((t) => `<li><label><input type="checkbox" data-pick="${esc(t.id)}"> ${esc(t.ma_hieu)} <small>${esc(loaiName(state.danhMuc, t.loai))}${t.ngay_tn_tiep ? ' · hạn ' + fmtDate(t.ngay_tn_tiep) : ''}</small></label></li>`).join('') || '<li>Không còn dụng cụ nào để thêm.</li>'}</ul>
    <button class="btn btn-primary" type="button" data-act="pick-add">Thêm các mục đã chọn</button>
    <button class="btn btn-secondary" type="button" data-act="pick-all">Thêm tất cả ${list.length}</button>
    <button class="btn btn-secondary" type="button" data-act="picker-close">Đóng</button></div>`;
}

function deXuatMarkup(state, user, writable) {
  const bb = state.bb.bienBan;
  const list = (state.bb.deXuat || []).slice().sort((a, b) => String(a.ngay) < String(b.ngay) ? -1 : 1);
  const items = list.map((d) => `<li class="bb-dx bb-dx-${esc(d.trang_thai)}">
    <p><strong>${esc(d.nguoi_de_xuat)}</strong> · ${fmtDate(d.ngay)} · ${esc(DX_STATE[d.trang_thai] || d.trang_thai)}</p>
    <p>${esc(d.noi_dung)}</p>${d.tra_loi ? `<p class="bb-reply">Trả lời: ${esc(d.tra_loi)}</p>` : ''}
    ${writable && d.trang_thai === 'moi' && bb.trang_thai === 'nhap' ? `<form data-form="reply" data-id="${esc(d.id)}" class="bb-reply-form">
      <label>Trả lời<input name="tra_loi" maxlength="1000"></label>
      <button class="btn btn-secondary" name="trang_thai" value="da_sua">Đã sửa</button>
      <button class="btn btn-secondary" name="trang_thai" value="tu_choi">Không sửa</button><div role="alert"></div></form>` : ''}</li>`).join('');
  const canPropose = bb.trang_thai === 'nhap' && !writable && (user.perms || []).includes('dexuat.write');
  if (!items && !canPropose) return '';
  return `<section class="bb-dexuat"><h2>Đề xuất hiệu chỉnh</h2><ul>${items || '<li>Chưa có đề xuất.</li>'}</ul>
    ${canPropose ? `<form class="admin-form" data-form="dexuat"><label>Nội dung đề xuất<textarea name="noi_dung" rows="3" maxlength="1000" required placeholder="Ví dụ: Găng G-03 đã điều chuyển, đề nghị bỏ khỏi biên bản."></textarea></label><div role="alert"></div><button class="btn btn-primary" type="submit">Gửi đề xuất</button></form>` : ''}</section>`;
}

function issuedMarkup(state, user) {
  const bb = state.bb.bienBan;
  const certs = state.bb.giayCn || [];
  const need = polesNeedingCert(state.bb);
  const canCert = (user.perms || []).includes('cnkd.write');
  const passing = (state.bb.items || []).filter((i) => i.ket_qua === 'dat');
  const certRows = passing.map((it) => {
    const g = certs.find((c) => c.dung_cu_id === it.dung_cu_id);
    const drive = g ? [link(g.file_docx, 'DOCX trên Drive'), link(g.file_pdf, 'PDF trên Drive')].filter(Boolean).join(' · ') : '';
    return `<li><strong>${esc(it.ma_hieu)}</strong> · ${g ? `${CERT_STATUS[certStatus(g)][0].toLowerCase()}${g.so_giay ? ` số ${esc(g.so_giay)}` : ''}, hiệu lực đến ${fmtDate(g.hieu_luc_den)}` : 'chưa cấp'}
      ${bb.so_bb ? `<button class="btn btn-secondary btn-sm" type="button" data-act="cert-local" data-dc="${esc(it.dung_cu_id)}">Lưu DOCX về máy</button>` : ''}${drive ? ' ' + drive : ''}${g?.id ? ` <a href="#/giay-cn/${encodeURIComponent(g.id)}">${canCert ? 'Trạng thái, số, cấp lại, xóa' : 'Xem giấy'}</a>` : ''}</li>`;
  }).join('');
  const certList = bb.loai_bb === 'BBKD_SAO' ? `<section><h2>Giấy chứng nhận kiểm định</h2>
    <ul class="bb-certs">${certRows || '<li>Biên bản không có sào đạt.</li>'}</ul>
    ${passing.length && !bb.so_bb ? '<p>Nạp bản đã ký trên D-Office (phần trên) để có số, ngày biên bản rồi mới cấp hoặc tải giấy.</p>' : ''}
    <div class="bb-signed-tools">
    ${passing.length > 1 && bb.so_bb ? `<button class="btn btn-secondary" type="button" data-act="certs-zip">Lưu tất cả ${passing.length} giấy về máy (ZIP)</button>` : ''}
    ${need.length && bb.so_bb && canCert ? `<button class="btn btn-primary" type="button" data-act="certs">Cấp ${need.length} giấy chứng nhận còn thiếu (lưu Drive)</button>` : ''}
    </div>
    ${need.length && bb.so_bb && !canCert ? `<p>${need.length} sào đạt chưa có giấy; Kiểm định viên cấp giấy.</p>` : ''}</section>` : '';
  const writable = canWrite(user, bb.loai_bb);
  const s = state.signed;
  const signedForm = s ? `<form class="bb-signed-form" data-form="signed">
      <p>${s.from ? `Đọc từ ${esc(s.from)}` : ''}${s.so ? '' : ' — không thấy số, hãy nhập tay'}.</p>
      <label>Số biên bản<input name="so_bb" value="${esc(s.so)}" required placeholder="1853/BBTN-SCTNĐ3"></label>
      <label>Ngày ban hành<input type="date" name="ngay_ban_hanh" value="${esc(s.ngay)}" min="${esc(bb.ngay_tn)}" required></label>
      <div role="alert"></div>
      <button class="btn btn-primary" type="submit">Lưu số, ngày${bb.loai_bb === 'BBKD_SAO' && (user.perms || []).includes('cnkd.write') ? ' và cấp giấy chứng nhận' : ''}</button>
      <button class="btn btn-secondary" type="button" data-act="signed-cancel">Hủy</button></form>` : '';
  const signedTools = writable ? `<div class="bb-signed-tools">
      <label class="btn btn-secondary bb-upload">Nạp PDF đã ký<input type="file" accept="application/pdf,.pdf" data-signed-file class="tpl-file"></label>
      ${bb.file_pdf ? '<button class="btn btn-secondary" type="button" data-act="read-signed">Đọc số, ngày từ PDF đang lưu</button>' : ''}</div>` : '';
  return `<section class="bb-issued${bb.so_bb ? '' : ' bb-wait'}"><h2>${bb.so_bb ? 'Đã ban hành' : 'Chờ ký trên D-Office'}</h2>
    <p>${bb.so_bb ? `Số <strong>${esc(bb.so_bb)}</strong>, ngày ${fmtDate(bb.ngay_ban_hanh)}.` : 'Trình ký file PDF/DOCX dưới đây trên D-Office. Ký xong, nạp PDF đã ký để lấy số và ngày ban hành.'} ${link(bb.file_pdf, 'Mở PDF')} ${link(bb.file_docx, 'Mở DOCX')}</p>
    ${signedTools}${signedForm}
    ${bb.file_pdf ? '<button class="btn btn-secondary" type="button" data-act="qr">Mã QR của biên bản</button><div data-qr></div>' : ''}
  </section>${certList}`;
}

function issueFormMarkup(state) {
  return `<form class="admin-form bb-issue" data-form="issue" aria-labelledby="bb-issue-h"><h2 id="bb-issue-h" tabindex="-1">Hoàn tất để trình ký</h2>
    <p>Biên bản được lưu DOCX và PDF vào Drive để trình ký trên D-Office, hạn thí nghiệm của dụng cụ được cập nhật. Sau đó không sửa được biên bản. Ô "Số:" và ngày ký để trống, D-Office đóng khi ký.</p>
    <p>Ký xong trên D-Office, nạp PDF đã ký vào biên bản này để lấy số, ngày ban hành${state.bb.bienBan.loai_bb === 'BBKD_SAO' ? ' rồi cấp giấy chứng nhận cho từng sào đạt' : ''}.</p>
    <div role="alert"></div>
    <p role="status" class="bb-issue-progress" data-issue-progress></p>
    <button class="btn btn-secondary" type="button" data-act="preview">Xem trước biên bản</button>
    <button class="btn btn-primary" type="submit">Hoàn tất</button>
    <button class="btn btn-secondary" type="button" data-act="issue-cancel">Hủy</button></form>`;
}

/** Lý do nút "Hoàn tất, trình ký…" chưa bấm được, hiện ngay cạnh nút. */
const issueBlocked = (s) => (!s.tong ? 'Chưa có dụng cụ nào để hoàn tất.' : s.chua ? `Còn ${s.chua} dụng cụ chưa nhập kết quả, chưa hoàn tất được.` : '');

/** Đang mở giao diện thẻ (điện thoại, biên bản nháp được sửa). */
export const entryMode = (state, user) => Boolean(state.compact && state.bb && state.draft
  && canWrite(user, state.bb.bienBan.loai_bb) && state.bb.bienBan.trang_thai === 'nhap');

function genSummary(d = {}) {
  return [d.ngay_tn ? fmtDate(d.ngay_tn) : '', d.nhiet_do ? `${d.nhiet_do} °C` : '', d.do_am ? `${d.do_am} %` : '', d.ly_do || '']
    .filter(Boolean).join(' · ') || 'Chưa nhập';
}

function entryEditorMarkup(state, user) {
  const bb = state.bb.bienBan;
  const items = state.draft.items;
  if (state.active == null || state.active >= items.length) state.active = nextTodo(items, -1);
  const saved = state.dirty ? 'Chưa lưu' : `Đã lưu${clockText(state.savedAt || bb.updated_at) ? ' ' + clockText(state.savedAt || bb.updated_at) : ''}`;
  return entryMarkup({
    items, cols: COLUMNS[bb.loai_bb] || [], labels: FIELD_LABEL, loaiName: (ma) => loaiName(state.danhMuc, ma),
    title: BB_SHORT[bb.loai_bb] || BB_TYPES[bb.loai_bb] || bb.loai_bb, dirty: state.dirty, unit: unitName(state.danhMuc, bb.don_vi_ql), saveText: saved,
    backHash: '#/ban-hanh', guideHref: guideLink('7. Hiện trường (điện thoại)'),
    hint: (it, k) => (k === 'dong_ro' ? leakHint(it, rulesOf(state.danhMuc)) : ''),
    active: state.active, filter: state.filter, genOpen: state.genOpen, sheet: state.sheet, quick: state.quick,
    genSummary: genSummary(state.draft), headHtml: headerMarkup(state, true), pickerHtml: pickerMarkup(state),
    dexuatHtml: deXuatMarkup(state, user, true), issueHtml: state.issue ? issueFormMarkup(state) : '', notice: state.notice,
    openDx: (state.bb.deXuat || []).filter((d) => d.trang_thai === 'moi').length, tally: tally(items)
  });
}

function editorMarkup(state, user) {
  if (entryMode(state, user)) return entryEditorMarkup(state, user);
  const bb = state.bb.bienBan;
  const writable = canWrite(user, bb.loai_bb);
  const editable = writable && bb.trang_thai === 'nhap';
  const s = tally(state.draft.items);
  const openDx = (state.bb.deXuat || []).filter((d) => d.trang_thai === 'moi').length;
  return `<p><a href="#/ban-hanh" data-act="back">← Danh sách biên bản</a></p>
    <h1>${esc(BB_TYPES[bb.loai_bb] || bb.loai_bb)}</h1>
    <p class="bb-lead">${esc(unitName(state.danhMuc, bb.don_vi_ql))} · ${stateBadge(bb)}${bb.so_bb ? ' · ' + esc(bb.so_bb) : ''}</p>
    <p role="status" class="tool-notice" data-notice>${esc(state.notice)}</p>
    ${bb.trang_thai === 'ban_hanh' ? issuedMarkup(state, user) : ''}
    ${headerMarkup(state, editable)}
    ${itemsMarkup(state, editable)}
    ${deXuatMarkup(state, user, writable)}
    <div class="bb-actions">
      ${editable ? `<button class="btn btn-primary" type="button" data-act="save">Lưu nháp</button><span class="bb-dirty" data-dirty>${state.dirty ? 'Có thay đổi chưa lưu' : ''}</span>` : ''}
      ${editable ? `<button class="btn btn-secondary" type="button" data-act="preview"${s.tong ? '' : ' disabled title="Thêm dụng cụ trước khi xem trước"'}>Xem trước</button>` : ''}
      <button class="btn btn-secondary" type="button" data-act="docx">${bb.trang_thai === 'nhap' ? 'Tải DOCX nháp' : 'Tải lại DOCX'}</button>
      ${editable ? `<button class="btn btn-primary" type="button" data-act="issue-open"${s.chua || !s.tong ? ' disabled title="Nhập kết quả cho mọi dụng cụ trước khi hoàn tất"' : ''}${openDx ? ` data-open-dx="${openDx}"` : ''}>Hoàn tất, trình ký…</button><span class="bb-issue-why" data-issue-why>${issueBlocked(s)}</span>` : ''}
      ${editable ? '<button class="btn btn-secondary bb-danger" type="button" data-act="delete">Xóa nháp</button>' : ''}
    </div>
    <div data-issue>${state.issue ? issueFormMarkup(state) : ''}</div>`;
}

/* ---------- Trang ---------- */

/** Bộ lọc của danh sách, giữ lại khi mở một biên bản rồi quay về. */
let kept = null;

export function render(el, params = {}, { user = {}, call } = {}, opts = {}) {
  const options = {
    title: 'Ban hành biên bản',
    lead: 'Lập biên bản nháp, nhập kết quả, ban hành và cấp giấy chứng nhận.',
    ...opts
  };
  const state = {
    list: [], danhMuc: {}, filters: { trang_thai: options.onlyDraft ? 'nhap' : '' }, visible: 50, notice: '',
    bb: null, draft: null, dirty: false, picker: false, tools: null, pickQ: '', issue: null, signed: null, busy: false, savedAt: '',
    compact: isCompact(), active: null, filter: 'all', genOpen: false, sheet: false, quick: null
  };
  /** Trạng thái lưu: header chung và header gọn của màn nhập trên điện thoại. */
  const saveStatus = (kind, at = '') => {
    setSaveStatus(kind, at);
    const e = el.querySelector('[data-ent-save]');
    if (e && kind) {
      e.textContent = { saved: `Đã lưu${at ? ' ' + at : ''}`, dirty: 'Chưa lưu', saving: 'Đang lưu…', error: 'Chưa lưu được' }[kind];
      e.classList.toggle('ent-dirty', kind !== 'saved');
    }
  };
  if (!options.onlyDraft && kept && kept.email === user.email) state.filters = { ...kept.filters };
  const keep = () => { if (!options.onlyDraft) kept = { email: user.email, filters: { ...state.filters } }; };
  const wrap = (inner) => `<section class="page bb-page">${inner}</section>`;
  const page = (inner) => { el.innerHTML = wrap(inner); };
  /** Header: loại biên bản, đơn vị, ngày thí nghiệm và trạng thái lưu của biên bản đang mở. */
  const syncTopbar = () => {
    if (!state.bb) { setTopbarContext(null); return; }
    const bb = state.bb.bienBan;
    setTopbarContext(editorContext({
      loai_bb: bb.loai_bb, donVi: unitName(state.danhMuc, bb.don_vi_ql), ngayTn: fmtDate(bb.ngay_tn), trangThai: BB_STATE[statusOf(bb)] || ''
    }), bb.id);
    const editable = canWrite(user, bb.loai_bb) && bb.trang_thai === 'nhap';
    saveStatus(editable ? (state.dirty ? 'dirty' : 'saved') : null, clockText(state.savedAt || bb.updated_at));
  };
  const paint = () => {
    page(state.bb ? editorMarkup(state, user) : listMarkup(state, user, options));
    document.body.classList.toggle('entry-mode', entryMode(state, user));
    syncTopbar();
  };
  /** Cuộn tới phần vừa hiện và đưa con trỏ vào đó, để người dùng thấy nút bấm đã có tác dụng. */
  const reveal = (box, target) => {
    if (!box) return;
    const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    target?.focus({ preventScroll: true });
  };
  /** Sau khi chọn kết quả: cuộn tới thẻ đang mở, đưa con trỏ vào ô số còn trống (hoặc nút Đạt). */
  const focusActive = () => {
    const card = el.querySelector('.ent-active');
    if (!card) return;
    reveal(card, [...card.querySelectorAll('input[inputmode="decimal"]')].find((x) => !x.value) || card.querySelector('.ent-yes'));
  };
  const mq = globalThis.matchMedia?.(COMPACT_QUERY);
  const onMq = () => {
    if (!el.isConnected) { mq.removeEventListener?.('change', onMq); return; }
    state.compact = mq.matches;
    if (state.bb) paint();
  };
  mq?.addEventListener?.('change', onMq);
  const setNotice = (text) => {
    state.notice = text;
    const n = el.querySelector('[data-notice], .tool-notice');
    if (n) n.textContent = text;
  };
  const markDirty = () => {
    if (!state.dirty) saveStatus('dirty');
    state.dirty = true;
    const d = el.querySelector('[data-dirty]');
    if (d) d.textContent = 'Có thay đổi chưa lưu';
    const s = tally(state.draft.items);
    const t = el.querySelector('[data-tally]');
    if (t) t.textContent = `${s.tong} dụng cụ · ${s.dat} đạt · ${s.khong_dat} không đạt · ${s.chua} chưa nhập`;
    const issueBtn = el.querySelector('[data-act="issue-open"]');
    if (issueBtn) issueBtn.disabled = Boolean(s.chua || !s.tong);
    const why = el.querySelector('[data-issue-why]');
    if (why) why.textContent = issueBlocked(s);
  };
  // Cập nhật một dòng của bảng sau khi tự đánh giá theo dòng rò (không vẽ lại cả bảng để giữ con trỏ).
  const syncRow = (tr, it) => {
    if (!tr) return;
    const sel = tr.querySelector('select[name="ket_qua"]');
    if (sel) sel.value = it.ket_qua;
    const nn = tr.querySelector('[name="nguyen_nhan"]');
    if (nn && document.activeElement !== nn) nn.value = it.nguyen_nhan;
    tr.className = it.ket_qua === 'khong_dat' ? 'bb-row-fail' : it.ket_qua ? '' : 'bb-row-todo';
  };
  // Ngày thí nghiệm lần sau, cảnh báo kết luận và nút kết luận "không đạt" theo dữ liệu đang nhập.
  const syncHead = () => {
    if (!state.draft) return;
    const nd = el.querySelector('[data-next-date]');
    if (nd) nd.innerHTML = nextDateMarkup(state);
    const w = el.querySelector('[data-kl-warn]');
    if (w) w.hidden = !ketLuanMismatch(state.draft.ket_luan, state.draft.items);
    const fail = el.querySelectorAll('[data-act="ket-luan"]')[1];
    if (fail) fail.dataset.v = ketLuanOptions(state.bb.bienBan.loai_bb, state.draft.items)[1][1];
  };
  const run = async (btn, fn) => {
    if (state.busy) return;
    state.busy = true;
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { setNotice(e?.message || 'Đã xảy ra lỗi.'); } finally {
      state.busy = false;
      if (btn && btn.isConnected) btn.disabled = false;
    }
  };

  const loadBb = async (id) => {
    state.bb = await call('bienban.get', { id });
    state.draft = draftFrom(state.bb);
    state.dirty = false;
    state.savedAt = '';
    state.issue = null;
    state.signed = null;
    state.active = null; state.filter = 'all'; state.genOpen = false; state.sheet = false; state.quick = null;
  };
  const saveDraft = async () => {
    saveStatus('saving');
    try {
      state.bb = await call('bienban.save', savePayload(state.bb.bienBan.id, state.draft));
    } catch (e) { saveStatus('error'); throw e; }
    state.draft = draftFrom(state.bb);
    state.dirty = false;
    state.savedAt = new Date().toISOString();
    saveStatus('saved', clockText(state.savedAt));
  };
  const issueCerts = async () => {
    const need = polesNeedingCert(state.bb);
    if (!need.length) return 0;
    const tpl = await call('template.get', { loai_bb: 'GCN_SAO' });
    let done = 0;
    for (const item of need) {
      const giay = { hieu_luc_den: certValidUntil(state.bb, item) };
      setNotice(`Đang cấp giấy ${done + 1}/${need.length} (${item.ma_hieu})…`);
      const bytes = await generateGiayCnDocx(state.bb, item, giay, tpl);
      await call('giaycn.issue', { bien_ban_id: state.bb.bienBan.id, dung_cu_id: item.dung_cu_id, ...giay, base64: bytesToBase64(bytes) });
      done++;
    }
    await loadBb(state.bb.bienBan.id);
    return done;
  };

  const localCert = async (items) => {
    const tpl = await call('template.get', { loai_bb: 'GCN_SAO' });
    const out = [];
    for (const [k, item] of items.entries()) {
      setNotice(`Đang sinh giấy ${k + 1}/${items.length} (${item.ma_hieu})…`);
      const g = (state.bb.giayCn || []).find((c) => c.dung_cu_id === item.dung_cu_id);
      const giay = { so_giay: g?.so_giay || '', hieu_luc_den: g?.hieu_luc_den || certValidUntil(state.bb, item) };
      out.push({ name: giayCnName(state.bb, item), bytes: await generateGiayCnDocx(state.bb, item, giay, tpl) });
    }
    return out;
  };

  const loadList = async () => {
    page(`<h1>${esc(options.title)}</h1>${skeleton(options.onlyDraft ? 'cards' : 'table', 'Đang tải danh sách biên bản…', 5)}`);
    try {
      const [d, l] = await Promise.all([call('danhmuc.get'), call('bienban.list')]);
      state.danhMuc = d || {};
      state.list = l || [];
      if (params.id) await loadBb(params.id);
      paint();
    } catch (e) {
      page(`<h1>${esc(options.title)}</h1><p role="alert">${esc(e?.message || 'Không tải được dữ liệu.')}</p><button class="btn btn-primary" type="button" data-act="retry">Thử lại</button>`);
    }
  };

  el.addEventListener('click', (e) => {
    const row = e.target.closest('[data-open]');
    if (row) { location.hash = `#/ban-hanh/${encodeURIComponent(row.dataset.open)}`; return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const i = Number(b.dataset.i);
    if (act === 'retry') { loadList(); return; }
    if (act === 'more') { state.visible += 50; paint(); return; }
    if (act === 'new') {
      const box = el.querySelector('[data-new]');
      box.innerHTML = newFormMarkup(state, user);
      state.unitCombo = bindUnitCombo(box, () => state.danhMuc.donViQl || []);
      box.querySelector('select')?.focus();
      return;
    }
    if (act === 'cancel-new') { el.querySelector('[data-new]').innerHTML = ''; return; }
    if (act === 'back') {
      if (state.dirty && !confirm('Biên bản có thay đổi chưa lưu. Rời trang?')) e.preventDefault();
      return;
    }
    if (act === 'remove') { state.draft.items.splice(i, 1); state.dirty = true; state.active = null; paint(); return; }
    if (act === 'kq') {
      const it = state.draft.items[i];
      it.ket_qua = b.dataset.v;
      state.dirty = true;
      if (b.dataset.v === 'dat') state.active = nextTodo(state.draft.items, i);
      else state.active = i;
      paint();
      if (b.dataset.v === 'dat') focusActive();
      else el.querySelector('.ent-active textarea')?.focus();
      return;
    }
    if (act === 'open-card') { state.active = i; paint(); focusActive(); return; }
    if (act === 'next') {
      const k = missingReason([state.draft.items[state.active]]) === 0 ? -1 : nextTodo(state.draft.items, state.active);
      if (k === -1) { setNotice('Ghi nguyên nhân không đạt trước khi sang dụng cụ khác.'); el.querySelector('.ent-active textarea')?.focus(); return; }
      state.active = k; paint(); focusActive(); return;
    }
    if (act === 'reason') {
      const it = state.draft.items[i];
      it.nguyen_nhan = addReason(it.nguyen_nhan, b.dataset.v);
      const ta = el.querySelector(`.ent-active textarea[data-i="${i}"]`);
      if (ta) ta.value = it.nguyen_nhan;
      markDirty(); return;
    }
    if (act === 'filter') { state.filter = b.dataset.v; paint(); return; }
    if (act === 'gen') { state.genOpen = !state.genOpen; paint(); if (state.genOpen) el.querySelector('[data-head] input')?.focus(); return; }
    if (act === 'sheet') { state.sheet = true; paint(); el.querySelector('.ent-sheet input')?.focus(); return; }
    if (act === 'sheet-close') { state.sheet = false; paint(); el.querySelector('[data-act="sheet"]')?.focus(); return; }
    if (act === 'sheet-fill') {
      const values = {};
      el.querySelectorAll('[data-quick]').forEach((inp) => { values[inp.dataset.quick] = inp.value; });
      state.quick = values;
      const n = quickFill(state.draft.items, values, Boolean(el.querySelector('[data-quick-pass]')?.checked));
      state.draft.items.forEach((it) => applyLeak(it, rulesOf(state.danhMuc)));
      state.sheet = false; state.active = null;
      if (n) state.dirty = true;
      state.notice = n ? `Đã điền nhanh cho ${n} dụng cụ.` : 'Không có dụng cụ nào chưa nhập.';
      paint(); return;
    }
    if (act === 'ket-luan') {
      state.draft.ket_luan = b.dataset.v;
      const ta = el.querySelector('[data-head] [name="ket_luan"]');
      if (ta) { ta.value = b.dataset.v; ta.focus(); }
      syncHead();
      markDirty(); return;
    }
    if (act === 'all-pass') { state.draft.items.forEach((it) => { it.ket_qua = 'dat'; }); state.dirty = true; paint(); return; }
    if (act === 'bulk') {
      el.querySelectorAll('[data-bulk]').forEach((inp) => {
        const v = inp.value.trim();
        if (v) state.draft.items.forEach((it) => { it[inp.dataset.bulk] = v; });
      });
      state.draft.items.forEach((it) => applyLeak(it, rulesOf(state.danhMuc)));
      state.dirty = true; paint(); return;
    }
    if (act === 'picker') {
      state.picker = true; paint();
      if (!state.tools) run(null, async () => { state.tools = await call('dungcu.list'); paint(); });
      return;
    }
    if (act === 'picker-close') { state.picker = false; paint(); return; }
    if (act === 'pick-add' || act === 'pick-all') {
      const boxes = [...el.querySelectorAll('[data-pick]')].filter((x) => act === 'pick-all' || x.checked);
      const byId = Object.fromEntries((state.tools || []).map((t) => [t.id, t]));
      boxes.forEach((x) => { if (byId[x.dataset.pick]) state.draft.items.push(newItem(byId[x.dataset.pick], rulesOf(state.danhMuc))); });
      if (boxes.length) state.dirty = true;
      paint(); return;
    }
    if (act === 'save') { run(b, async () => { await saveDraft(); state.notice = 'Đã lưu nháp.'; paint(); }); return; }
    if (act === 'preview') {
      b.closest('details')?.removeAttribute('open');
      // Chỉ đọc, không qua run(): đóng khung giữa chừng vẫn lưu, sửa được ngay.
      const now = draftAsBb(state.bb, state.draft, state.tools);
      openDocPreview({
        title: 'Xem trước biên bản',
        note: state.dirty ? 'Theo dữ liệu đang nhập, chưa lưu.' : 'Theo bản nháp đã lưu.',
        make: async () => {
          const gen = await generateBienBanDocx(call, now.bienBan.id, {}, now);
          const res = await call('doc.toPdf', { ten: gen.name, base64: bytesToBase64(gen.bytes) });
          return {
            pdf: base64ToBytes(res.base64),
            download: async () => (await pickSaveTarget(gen.name, DOCX_MIME, 'Văn bản Word'))?.write(gen.bytes)
          };
        }
      });
      return;
    }
    if (act === 'docx') {
      run(b, async () => {
        const target = await pickSaveTarget(docName(state.bb.bienBan, state.bb.donVi) + '.docx', DOCX_MIME, 'Văn bản Word');
        if (!target) return;
        if (state.dirty) await saveDraft();
        setNotice('Đang sinh DOCX…');
        const gen = await generateBienBanDocx(call, state.bb.bienBan.id, {}, state.bb);
        await target.write(gen.bytes);
        state.notice = `Đã lưu ${target.name}.`; paint();
      });
      return;
    }
    if (act === 'issue-open') {
      if (entryMode(state, user)) {
        const miss = missingReason(state.draft.items);
        if (miss !== -1) {
          state.active = miss; state.notice = `Dụng cụ ${miss + 1} không đạt nhưng chưa ghi nguyên nhân.`;
          paint(); el.querySelector('.ent-active textarea')?.focus(); return;
        }
      }
      if (b.dataset.openDx && !confirm(`Còn ${b.dataset.openDx} đề xuất hiệu chỉnh chưa xử lý. Vẫn hoàn tất?`)) return;
      run(b, async () => {
        if (state.dirty) {
          const label = b.innerHTML;
          b.textContent = 'Đang lưu nháp…';
          try { await saveDraft(); } catch (err) {
            b.innerHTML = label;
            const box = el.querySelector('[data-issue]');
            box.innerHTML = `<p role="alert">Chưa lưu được nháp nên chưa hoàn tất được. ${esc(err?.message || '')}</p>`;
            reveal(box);
            return;
          }
        }
        const today = localToday();
        state.issue = { ngay: today < state.draft.ngay_tn ? state.draft.ngay_tn : today };
        paint();
        reveal(el.querySelector('[data-form="issue"]'), el.querySelector('#bb-issue-h'));
      });
      return;
    }
    if (act === 'issue-cancel') {
      if (state.busy) return;
      state.issue = null; paint();
      el.querySelector('[data-act="issue-open"]')?.focus();
      return;
    }
    if (act === 'delete') {
      if (!confirm('Xóa biên bản nháp này cùng toàn bộ kết quả đã nhập?')) return;
      run(b, async () => { await call('bienban.delete', { id: state.bb.bienBan.id }); location.hash = '#/ban-hanh'; });
      return;
    }
    if (act === 'signed-cancel') { state.signed = null; paint(); return; }
    if (act === 'read-signed') {
      run(b, async () => {
        setNotice('Đang đọc PDF đã lưu…');
        const { base64 } = await call('bienban.pdf', { id: state.bb.bienBan.id });
        const r = await readSignedPdf(base64ToBytes(base64));
        state.signed = { so: r.so, ngay: r.ngay, from: 'PDF đang lưu' + (r.signed ? '' : ' (không thấy chữ ký số D-Office)') };
        state.notice = ''; paint();
      });
      return;
    }
    if (act === 'bulk-signed') {
      run(b, async () => {
        const todo = needsSignedInfo(state.list).filter((x) => canWrite(user, x.loai_bb));
        let ok = 0; const miss = [];
        for (const [k, x] of todo.entries()) {
          setNotice(`Đang đọc ${k + 1}/${todo.length}…`);
          try {
            const { base64 } = await call('bienban.pdf', { id: x.id });
            const r = await readSignedPdf(base64ToBytes(base64));
            if (!r.so || !r.ngay) { miss.push(x); continue; }
            await call('bienban.signed', { id: x.id, so_bb: r.so, ngay_ban_hanh: r.ngay });
            ok++;
          } catch { miss.push(x); }
        }
        state.list = await call('bienban.list');
        state.notice = `Đã lấy số, ngày cho ${ok}/${todo.length} biên bản.` + (miss.length ? ` Chưa đọc được ${miss.length} biên bản (${miss.slice(0, 3).map((x) => `${fmtDate(x.ngay_tn)} ${unitName(state.danhMuc, x.don_vi_ql)}`).join('; ')}${miss.length > 3 ? '…' : ''}): mở từng biên bản để nạp PDF đã ký hoặc nhập tay.` : '');
        paint();
      });
      return;
    }
    if (act === 'cert-local') {
      const item = (state.bb.items || []).find((i) => i.dung_cu_id === b.dataset.dc);
      if (!item) return;
      run(b, async () => {
        const target = await pickSaveTarget(giayCnName(state.bb, item), DOCX_MIME, 'Văn bản Word');
        if (!target) return;
        const [f] = await localCert([item]);
        await target.write(f.bytes);
        setNotice(`Đã lưu ${target.name}.`);
      });
      return;
    }
    if (act === 'certs-zip') {
      run(b, async () => {
        const name = `GCN_${state.bb.bienBan.ngay_tn}_${unitName(state.danhMuc, state.bb.bienBan.don_vi_ql)}.zip`.replace(/[\\/:*?"<>|]+/g, '-');
        const target = await pickSaveTarget(name, 'application/zip', 'Tệp nén ZIP');
        if (!target) return;
        const files = await localCert((state.bb.items || []).filter((i) => i.ket_qua === 'dat'));
        await target.write(await zipFiles(files));
        setNotice(`Đã lưu ${files.length} giấy trong ${target.name}.`);
      });
      return;
    }
    if (act === 'certs') {
      run(b, async () => { const n = await issueCerts(); state.notice = `Đã cấp ${n} giấy chứng nhận.`; paint(); });
      return;
    }
    if (act === 'qr') {
      run(b, async () => {
        const url = await qrDataUrl(state.bb.bienBan.file_pdf);
        const name = `QR ${state.bb.bienBan.ngay_tn} ${state.bb.bienBan.loai_bb}.png`;
        el.querySelector('[data-qr]').innerHTML = `<figure class="bb-qr"><img src="${url}" alt="Mã QR mở PDF biên bản" width="180" height="180"><figcaption><a href="${url}" download="${esc(name)}">Tải ảnh QR</a></figcaption></figure>`;
      });
    }
  });

  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-pick-q]')) {
      state.pickQ = t.value; paint();
      const q = el.querySelector('[data-pick-q]');
      q?.focus(); q?.setSelectionRange(q.value.length, q.value.length);
      return;
    }
    if (!state.draft) return;
    if (t.dataset.i !== undefined && t.name) {
      const it = state.draft.items[Number(t.dataset.i)];
      it[t.name] = t.value;
      // Bảng (máy tính): đánh giá theo dòng rò ngay khi gõ. Thẻ (điện thoại): đánh giá khi rời ô (sự kiện change).
      if ((t.name === 'dong_ro' || t.name === 'kiem_tra_ngoai') && !t.closest('[data-entry]') && applyLeak(it, rulesOf(state.danhMuc))) syncRow(t.closest('tr'), it);
      markDirty(); syncHead(); return;
    }
    if (t.closest('[data-head]') && t.name) { state.draft[t.name] = t.value; markDirty(); syncHead(); }
  });

  onCompactChange(el, () => { if (!state.bb && state.list.length) paint(); });
  el.addEventListener('mf-clear', () => { state.filters = { trang_thai: options.onlyDraft ? 'nhap' : '' }; state.visible = 50; keep(); paint(); });
  bindRange(el, (patch) => { Object.assign(state.filters, patch); state.visible = 50; keep(); repaintAround(el, wrap(listMarkup(state, user, options))); });
  el.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-signed-file]') && t.files?.[0]) {
      const file = t.files[0];
      run(null, async () => {
        if (file.size > 15 * 1024 * 1024) throw new Error('File PDF lớn hơn 15 MB.');
        setNotice(`Đang đọc ${file.name}…`);
        const bytes = new Uint8Array(await file.arrayBuffer());
        const r = await readSignedPdf(bytes.slice());
        state.signed = { so: r.so, ngay: r.ngay, base64: bytesToBase64(bytes), from: file.name + (r.signed ? '' : ' (không thấy chữ ký số D-Office)') };
        state.notice = ''; paint();
      });
      return;
    }
    if (t.matches('.bb-filters select')) { state.filters[t.name] = t.value; state.visible = 50; keep(); paint(); return; }
    if (state.draft && (t.name === 'dong_ro' || t.name === 'kiem_tra_ngoai') && t.dataset.i !== undefined && t.closest('[data-entry]')) {
      const i = Number(t.dataset.i);
      if (applyLeak(state.draft.items[i], rulesOf(state.danhMuc))) {
        state.dirty = true;
        if (state.draft.items[i].ket_qua === 'dat') state.active = nextTodo(state.draft.items, i);
        paint();
      }
      return;
    }
    if (state.draft && t.name === 'ket_qua' && t.dataset.i !== undefined) {
      state.draft.items[Number(t.dataset.i)].ket_qua = t.value;
      const tr = t.closest('tr');
      tr.className = t.value === 'khong_dat' ? 'bb-row-fail' : t.value ? '' : 'bb-row-todo';
      markDirty(); syncHead();
    }
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.sheet) { state.sheet = false; paint(); el.querySelector('[data-act="sheet"]')?.focus(); return; }
    const menu = e.target.closest?.('.ent-menu[open]');
    if (e.key === 'Escape' && menu) { menu.open = false; menu.querySelector('summary')?.focus(); return; }
    const row = e.target.closest?.('[data-open]');
    if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = `#/ban-hanh/${encodeURIComponent(row.dataset.open)}`; }
  });

  el.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form.matches('[data-form]')) return;
    e.preventDefault();
    const alert = form.querySelector('[role="alert"]');
    const submit = e.submitter || form.querySelector('[type="submit"]');
    if (form.dataset.form === 'new' && state.unitCombo && !state.unitCombo.validate()) return;
    const fd = new FormData(form);
    const fail = (err) => { if (alert) alert.textContent = err?.message || 'Không thực hiện được.'; };
    if (form.dataset.form === 'new') {
      run(submit, async () => {
        try {
          const loai = fd.get('loai_bb');
          const donVi = fd.get('don_vi_ql');
          let items = [];
          if (fd.has('tat_ca')) {
            const tools = state.tools || (state.tools = await call('dungcu.list'));
            items = candidates(tools, state.danhMuc.loaiDc, loai, donVi).map((t) => newItem(t, rulesOf(state.danhMuc)));
          }
          const draft = { ngay_tn: fd.get('ngay_tn'), ly_do: fd.get('ly_do'), ket_luan: ketLuanOptions(loai)[0][1], items };
          const res = await call('bienban.save', { ...savePayload('', { ...Object.fromEntries(HEADER_KEYS.map((k) => [k, ''])), ...draft }), loai_bb: loai, don_vi_ql: donVi });
          location.hash = `#/ban-hanh/${encodeURIComponent(res.bienBan.id)}`;
        } catch (err) { fail(err); }
      });
      return;
    }
    if (form.dataset.form === 'issue') {
      if (ketLuanMismatch(state.draft?.ket_luan, state.draft?.items)) {
        fail(new Error('Kết luận ghi đạt yêu cầu nhưng có dụng cụ không đạt. Sửa kết luận ở Thông tin chung (hoặc bấm "Có dụng cụ không đạt") rồi hoàn tất.'));
        return;
      }
      if (alert) alert.textContent = '';
      const progress = (text) => { const p = form.querySelector('[data-issue-progress]'); if (p) p.textContent = text; };
      run(submit, async () => {
        const label = submit?.textContent;
        try {
          if (submit) submit.textContent = 'Đang xử lý…';
          progress('Bước 1/2: đang tạo biên bản từ mẫu…');
          // Ngày ký để trống trong file (D-Office đóng); ngay_ban_hanh tạm = hôm nay, thay bằng ngày D-Office khi nạp bản đã ký.
          const gen = await generateBienBanDocx(call, state.bb.bienBan.id, {}, state.bb);
          progress('Bước 2/2: đang lưu DOCX và PDF lên Drive, khoảng 20 giây. Không đóng trang này.');
          state.bb = await call('bienban.issue', { id: state.bb.bienBan.id, ngay_ban_hanh: state.issue.ngay, base64: bytesToBase64(gen.bytes) });
          state.draft = draftFrom(state.bb);
          state.issue = null;
          state.notice = 'Đã hoàn tất. Trình ký file trên D-Office, ký xong nạp PDF đã ký vào đây.';
          paint();
          const done = el.querySelector('.bb-issued');
          const h = done?.querySelector('h2');
          if (h) h.tabIndex = -1;
          reveal(done, h);
        } catch (err) { fail(err); progress(''); if (submit) submit.textContent = label; }
      });
      return;
    }
    if (form.dataset.form === 'signed') {
      run(submit, async () => {
        try {
          const s = state.signed;
          state.bb = await call('bienban.signed', { id: state.bb.bienBan.id, so_bb: String(fd.get('so_bb')).trim(), ngay_ban_hanh: fd.get('ngay_ban_hanh'), ...(s.base64 ? { base64: s.base64 } : {}) });
          state.signed = null;
          let note = `Đã lưu số ${state.bb.bienBan.so_bb}, ngày ${fmtDate(state.bb.bienBan.ngay_ban_hanh)}.`;
          state.list = state.list.map((x) => (x.id === state.bb.bienBan.id ? { ...x, so_bb: state.bb.bienBan.so_bb } : x));
          if (polesNeedingCert(state.bb).length && (user.perms || []).includes('cnkd.write')) {
            paint();
            const n = await issueCerts();
            note += ` Đã cấp ${n} giấy chứng nhận.`;
          }
          state.notice = note; paint();
        } catch (err) { fail(err); }
      });
      return;
    }
    if (form.dataset.form === 'dexuat') {
      run(submit, async () => {
        try { state.bb = await call('dexuat.save', { bien_ban_id: state.bb.bienBan.id, noi_dung: fd.get('noi_dung') }); state.notice = 'Đã gửi đề xuất.'; paint(); } catch (err) { fail(err); }
      });
      return;
    }
    if (form.dataset.form === 'reply') {
      run(submit, async () => {
        try {
          const keep = state.dirty ? state.draft : null;
          state.bb = await call('dexuat.reply', { id: form.dataset.id, trang_thai: submit?.value, tra_loi: fd.get('tra_loi') });
          if (keep) state.bb.items = keep.items;
          state.draft = keep || draftFrom(state.bb);
          state.notice = 'Đã trả lời đề xuất.'; paint();
        } catch (err) { fail(err); }
      });
    }
  });

  loadList();
}
