// Nhập kết quả trên điện thoại (đợt B+C): mỗi dụng cụ một thẻ, nút Đạt / Không đạt lớn,
// header gọn, thanh thao tác cố định. Chỉ dựng HTML; trang Ban hành giữ trạng thái và xử lý sự kiện.
import { escapeHtml as esc } from '../util/html.js';
import { statusIcon } from '../components/icons3d.js';

/** Ô nhập số: mở bàn phím số trên điện thoại. */
export const NUMERIC = new Set(['r_truoc', 'r_sau', 'dong_ro']);
const UNIT = { r_truoc: 'MΩ', r_sau: 'MΩ', dong_ro: 'mA' };
const SHORT = { kiem_tra_ngoai: 'Kiểm tra bên ngoài', r_truoc: 'R trước', r_sau: 'R sau', dien_ap_thoi_gian: 'Điện áp / thời gian', dong_ro: 'Dòng rò' };

/** Màn hình hẹp (điện thoại): dùng giao diện thẻ. */
export const COMPACT_QUERY = '(max-width: 760px)';
export const isCompact = (win = globalThis) => Boolean(win.matchMedia?.(COMPACT_QUERY).matches);

const filled = (v) => String(v ?? '').trim() !== '';

/** Dụng cụ chưa nhập kết quả tiếp theo sau vị trí `from` (vòng lại từ đầu); -1 nếu đã nhập đủ. */
export function nextTodo(items = [], from = -1) {
  const n = items.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k + n) % n;
    if (!items[i].ket_qua) return i;
  }
  return -1;
}

/** Một dòng tóm tắt số đo cho thẻ đã thu gọn. */
export function entrySummary(item = {}, cols = []) {
  const parts = [];
  if (cols.includes('r_truoc') && (filled(item.r_truoc) || filled(item.r_sau))) parts.push(`R ${item.r_truoc || '–'}/${item.r_sau || '–'} MΩ`);
  if (cols.includes('dong_ro') && filled(item.dong_ro)) parts.push(`rò ${item.dong_ro} mA`);
  if (!parts.length && filled(item.kiem_tra_ngoai)) parts.push(item.kiem_tra_ngoai);
  return parts.join(' · ');
}

/** Gợi ý nguyên nhân không đạt theo các cột của loại biên bản. */
export function reasonChips(cols = []) {
  const out = [];
  if (cols.includes('dong_ro')) out.push('Dòng rò vượt mức');
  if (cols.includes('dien_ap_thoi_gian')) out.push('Phóng điện, đánh thủng');
  if (cols.includes('r_truoc')) out.push('Điện trở cách điện thấp');
  out.push('Hư hỏng bên ngoài');
  return out;
}

/** Thêm một nguyên nhân vào ô (không lặp lại). */
export function addReason(current = '', chip = '') {
  const cur = String(current || '').trim();
  if (!cur) return chip;
  if (cur.split(/;\s*/).includes(chip)) return cur;
  return `${cur}; ${chip}`;
}

/** Cột điền nhanh: các cột chữ (số đo nhập riêng từng dụng cụ). */
export const quickCols = (cols = []) => cols.filter((k) => !NUMERIC.has(k));

/**
 * Điền nhanh cho các dụng cụ CHƯA nhập kết quả: chỉ ghi vào ô còn trống.
 * pass = true: đánh dấu Đạt luôn. Trả về số dụng cụ được điền.
 */
export function quickFill(items = [], values = {}, pass = false) {
  let n = 0;
  items.forEach((it) => {
    if (it.ket_qua) return;
    n++;
    Object.entries(values).forEach(([k, v]) => { if (filled(v) && !filled(it[k])) it[k] = String(v).trim(); });
    if (pass) it.ket_qua = 'dat';
  });
  return n;
}

/** Dụng cụ không đạt mà chưa ghi nguyên nhân (chặn Hoàn tất). */
export const missingReason = (items = []) => items.findIndex((it) => it.ket_qua === 'khong_dat' && !filled(it.nguyen_nhan));

const CHEV = '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DOTS = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>';
const CHECK = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.3l3.2 3.2L15 6.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
const WAND = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L15 9M13 7l4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18 2.5v3M16.5 4h3M20.5 8v2M19.5 9h2M9 3v2M8 4h2" stroke="#f29200" stroke-width="1.8" stroke-linecap="round"/></svg>';

const KQ = {
  dat: ['ok', 'Đạt'],
  khong_dat: ['bad', 'Không đạt'],
  '': ['new', 'Chưa nhập']
};
const chip = (kq) => {
  const [k, label] = KQ[kq || ''] || KQ[''];
  return `<span class="st-chip st-${k}">${statusIcon(k, 16)}${label}</span>`;
};

function fieldMarkup(i, k, v, labels, hint = '') {
  const unit = UNIT[k] ? `<span class="ent-unit" aria-hidden="true">${UNIT[k]}</span>` : '';
  const mode = NUMERIC.has(k) ? ' inputmode="decimal" autocomplete="off"' : '';
  const label = SHORT[k] || labels[k] || k;
  const sr = UNIT[k] ? `<span class="sr-only"> (${UNIT[k]})</span>` : '';
  return `<label class="ent-fd${NUMERIC.has(k) ? '' : ' ent-wide'}"><span>${esc(label)}${sr}</span><span class="ent-in"><input data-i="${i}" name="${k}" value="${esc(v)}"${mode}${hint ? ` placeholder="${esc(hint)}"` : ''}>${unit}</span></label>`;
}

function activeCard(ctx, it, i) {
  const { cols, labels } = ctx;
  const bad = it.ket_qua === 'khong_dat';
  const fields = cols.map((k) => fieldMarkup(i, k, it[k], labels, ctx.hint?.(it, k) || '')).join('');
  const reason = bad ? `<label class="ent-fd ent-wide ent-reason"><span>Nguyên nhân không đạt <em>(bắt buộc)</em></span>
      <textarea data-i="${i}" name="nguyen_nhan" rows="2" maxlength="500" required>${esc(it.nguyen_nhan)}</textarea></label>
      <div class="ent-chips" role="group" aria-label="Chọn nhanh nguyên nhân">${reasonChips(cols).map((c) => `<button type="button" data-act="reason" data-i="${i}" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  const next = nextTodo(ctx.items, i);
  const hint = !it.ket_qua && next !== -1 && next !== i ? `<p class="ent-hint">Chọn kết quả xong tự chuyển sang dụng cụ ${next + 1}</p>` : '';
  return `<li class="ent-card ent-active${bad ? ' ent-bad' : ''}" data-card="${i}">
    <div class="ent-head"><span class="ent-n">${i + 1}</span><div><h3>${esc(it.ma_hieu)}</h3><small>${esc(ctx.loaiName(it.loai))}${it.hieu ? ' · Hiệu ' + esc(it.hieu) : ''}</small></div>
      <button type="button" class="btn-link ent-rm" data-act="remove" data-i="${i}" aria-label="Bỏ ${esc(it.ma_hieu)} khỏi biên bản">Bỏ</button></div>
    <div class="ent-grid">${fields}</div>
    <div class="ent-kq" role="group" aria-label="Kết quả ${esc(it.ma_hieu)}">
      <button type="button" class="ent-yes" data-act="kq" data-i="${i}" data-v="dat" aria-pressed="${it.ket_qua === 'dat'}">${CHECK}Đạt</button>
      <button type="button" class="ent-no" data-act="kq" data-i="${i}" data-v="khong_dat" aria-pressed="${bad}">${CROSS}Không đạt</button>
    </div>
    ${reason}${hint}
  </li>`;
}

function rowCard(ctx, it, i) {
  const cls = it.ket_qua === 'dat' ? ' ent-done' : it.ket_qua === 'khong_dat' ? ' ent-fail' : '';
  const sum = it.ket_qua ? entrySummary(it, ctx.cols) : '';
  return `<li class="ent-card ent-row${cls}" data-card="${i}"><button type="button" data-act="open-card" data-i="${i}">
    <span class="sr-only">Mở dụng cụ </span><span class="ent-n">${i + 1}</span><span class="ent-m"><strong>${esc(it.ma_hieu)}</strong><small>${esc(ctx.loaiName(it.loai))}${sum ? ' · ' + esc(sum) : ''}</small></span>${chip(it.ket_qua)}</button></li>`;
}

/** Khối trên cùng: header gọn (quay lại, loại biên bản, đơn vị, trạng thái lưu, menu) và tiến độ. */
function topMarkup(ctx, s) {
  const filters = [['all', 'Tất cả', s.tong], ['todo', 'Chưa nhập', s.chua], ['fail', 'Không đạt', s.khong_dat]];
  const pct = (n) => (s.tong ? ((n / s.tong) * 100).toFixed(1) : 0);
  return `<div class="ent-top">
    <div class="ent-hd">
      <a class="ent-back" href="${esc(ctx.backHash)}" data-act="back" aria-label="Về danh sách biên bản">${CHEV}</a>
      <div class="ent-t"><strong>${esc(ctx.title)}</strong><span><span class="ent-unit-name">${esc(ctx.unit)}</span><span class="ent-save${ctx.dirty ? ' ent-dirty' : ''}" data-ent-save role="status">${esc(ctx.saveText)}</span></span></div>
      <details class="ent-menu"><summary aria-label="Thao tác khác">${DOTS}</summary>
        <div class="ent-menu-list">
          <button type="button" data-act="preview"${s.tong ? '' : ' disabled'}>Xem trước biên bản</button>
          <button type="button" data-act="docx">Tải DOCX nháp</button>
          <a href="${esc(ctx.guideHref)}" data-guide="7. Hiện trường (điện thoại)">Hướng dẫn nhập hiện trường</a>
          <button type="button" class="bb-danger" data-act="delete">Xóa nháp</button>
        </div></details>
    </div>
    <div class="ent-pg">
      <div class="ent-pg-row"><span>Đã nhập <b data-ent-done>${s.tong - s.chua}/${s.tong}</b> dụng cụ</span>${s.khong_dat ? `<span class="ent-pg-bad">${s.khong_dat} không đạt</span>` : ''}</div>
      <div class="ent-bar" role="progressbar" aria-label="Tiến độ nhập kết quả" aria-valuemin="0" aria-valuemax="${s.tong}" aria-valuenow="${s.tong - s.chua}"><i class="ent-bar-ok" style="width:${pct(s.dat)}%"></i><i class="ent-bar-bad" style="width:${pct(s.khong_dat)}%"></i></div>
      <div class="ent-filters" role="group" aria-label="Lọc dụng cụ">${filters.map(([k, label, n]) => `<button type="button" data-act="filter" data-v="${k}" aria-pressed="${ctx.filter === k}">${label} <b>${n}</b></button>`).join('')}</div>
    </div>
  </div>`;
}

function barMarkup(ctx, s) {
  const act = ctx.active >= 0 ? ctx.items[ctx.active] : null;
  let main;
  if (s.tong && !s.chua) {
    main = `<button class="btn ent-finish" type="button" data-act="issue-open"${ctx.openDx ? ` data-open-dx="${ctx.openDx}"` : ''}>${CHECK}Hoàn tất, trình ký</button>`;
  } else if (act && act.ket_qua === 'khong_dat' && nextTodo(ctx.items, ctx.active) !== -1) {
    main = `<button class="btn btn-primary ent-main" type="button" data-act="next">Tiếp: dụng cụ ${nextTodo(ctx.items, ctx.active) + 1}</button>`;
  } else {
    main = `<button class="btn btn-primary ent-main" type="button" disabled title="Nhập kết quả cho mọi dụng cụ trước khi hoàn tất">Hoàn tất (còn ${s.chua})</button>`;
  }
  return `<div class="ent-actions">
    <button class="btn btn-secondary ent-ic" type="button" data-act="sheet" aria-label="Điền nhanh cho các dụng cụ chưa nhập"${s.chua ? '' : ' disabled'}>${WAND}</button>
    <button class="btn btn-secondary" type="button" data-act="save">Lưu nháp</button>
    ${main}
  </div>`;
}

function sheetMarkup(ctx, s) {
  const cols = quickCols(ctx.cols);
  return `<div class="ent-scrim" data-act="sheet-close"></div>
  <div class="ent-sheet" role="dialog" aria-modal="true" aria-labelledby="ent-sheet-h">
    <h2 id="ent-sheet-h">Điền nhanh cho ${s.chua} dụng cụ chưa nhập</h2>
    <p>Chỉ điền vào ô còn trống, không ghi đè số đã nhập.${ctx.cols.some((k) => NUMERIC.has(k)) ? ' Điện trở và dòng rò vẫn nhập riêng từng dụng cụ.' : ''}</p>
    ${cols.map((k) => `<label class="ent-fd ent-wide"><span>${esc(SHORT[k] || ctx.labels[k] || k)}</span><span class="ent-in"><input data-quick="${k}" value="${esc(ctx.quick?.[k] ?? (k === 'kiem_tra_ngoai' ? 'Bình thường' : ''))}"></span></label>`).join('')}
    <label class="ent-check"><input type="checkbox" data-quick-pass> Đánh dấu Đạt luôn cho các dụng cụ này</label>
    <div class="ent-sheet-btns"><button class="btn btn-secondary" type="button" data-act="sheet-close">Hủy</button><button class="btn btn-primary" type="button" data-act="sheet-fill">Điền ${s.chua} dụng cụ</button></div>
  </div>`;
}

/**
 * Toàn bộ màn nhập trên điện thoại.
 * ctx: { items, cols, labels, loaiName(fn), title, unit, saveText, backHash, guideHref, active, filter, genOpen, sheet,
 *        genSummary, headHtml, pickerHtml, dexuatHtml, issueHtml, notice, openDx, tally }
 */
export function entryMarkup(ctx) {
  const s = ctx.tally;
  const keep = (it, i) => i === ctx.active
    || ctx.filter === 'all'
    || (ctx.filter === 'todo' && !it.ket_qua)
    || (ctx.filter === 'fail' && it.ket_qua === 'khong_dat');
  const cards = ctx.items.map((it, i) => (keep(it, i) ? (i === ctx.active ? activeCard(ctx, it, i) : rowCard(ctx, it, i)) : '')).join('');
  const empty = !ctx.items.length ? '<p class="ent-empty">Chưa có dụng cụ nào. Bấm Thêm dụng cụ bên dưới.</p>'
    : !cards ? '<p class="ent-empty">Không có dụng cụ nào ở mục lọc này.</p>' : '';
  const gen = ctx.genOpen
    ? `<div class="ent-gen-open">${ctx.headHtml}<button type="button" class="btn btn-secondary" data-act="gen">Thu gọn thông tin chung</button></div>`
    : `<div class="ent-gen"><div><strong>Thông tin chung</strong><span>${esc(ctx.genSummary)}</span></div><button type="button" class="btn-link" data-act="gen" aria-expanded="false">Sửa</button></div>`;
  return `<div class="ent" data-entry>
    ${topMarkup(ctx, s)}
    <p role="status" class="tool-notice" data-notice>${esc(ctx.notice)}</p>
    ${gen}
    <ol class="ent-list" aria-label="Dụng cụ trong biên bản">${cards}</ol>${empty}
    ${ctx.pickerHtml}
    ${ctx.dexuatHtml}
    <div data-issue>${ctx.issueHtml}</div>
    ${barMarkup(ctx, s)}
    ${ctx.sheet ? sheetMarkup(ctx, s) : ''}
  </div>`;
}
