// Biểu đồ dựng bằng HTML/CSS (không cần thư viện): thanh ngang, thanh xếp chồng, cột theo thời gian, bảng.
// Mỗi vùng có data-tip để trang gắn tooltip khi rê chuột hoặc focus bàn phím.
import { escapeHtml as esc } from '../util/html.js';

export const fmtNum = (n) => Number(n || 0).toLocaleString('vi-VN');
export const fmtPct = (r, digits = 1) => `${(Number(r || 0) * 100).toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

/** Chú giải cho từ 2 chuỗi trở lên. */
export function legend(series) {
  if (!series || series.length < 2) return '';
  return `<ul class="viz-legend">${series.map((s) => `<li><span class="viz-key" style="background:${s.color}"></span>${esc(s.label)}</li>`).join('')}</ul>`;
}

const tipText = (title, series, parts, total) => `${title}: ${fmtNum(total)} dụng cụ` +
  series.filter((s) => parts[s.key]).map((s) => `\n${s.label}: ${fmtNum(parts[s.key])} (${fmtPct(parts[s.key] / (total || 1))})`).join('');

/** Thanh ngang xếp chồng: rows = [{ label, parts: {key: số}, total }]. Nhãn tổng ở cuối thanh. */
export function stackedBars(rows = [], series = []) {
  if (!rows.length) return '<p class="muted">Không có dữ liệu.</p>';
  const max = Math.max(...rows.map((r) => r.total), 1);
  return `<div class="viz-bars">${rows.map((r) => {
    const segs = series.filter((s) => r.parts[s.key] > 0)
      .map((s) => `<span class="viz-seg" style="flex:${r.parts[s.key]} 0 0;background:${s.color}"></span>`).join('');
    return `<div class="viz-row" tabindex="0" data-tip="${esc(tipText(r.label, series, r.parts, r.total))}">
      <span class="viz-label" title="${esc(r.label)}">${esc(r.label)}</span>
      <span class="viz-track"><span class="viz-bar" style="width:${(r.total / max) * 100}%">${segs}</span></span>
      <span class="viz-val">${fmtNum(r.total)}</span></div>`;
  }).join('')}</div>`;
}

/** Thanh ngang một chuỗi: rows = [{ label, value, note }]. */
export function bars(rows = [], color = 'var(--brand-700)', cls = '') {
  if (!rows.length) return '<p class="muted">Không có dữ liệu.</p>';
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<div class="viz-bars${cls ? ` ${cls}` : ''}">${rows.map((r) => `<div class="viz-row" tabindex="0" data-tip="${esc(`${r.label}: ${fmtNum(r.value)}${r.note ? ` (${r.note})` : ''}`)}">
      <span class="viz-label" title="${esc(r.label)}">${esc(r.label)}</span>
      <span class="viz-track"><span class="viz-bar" style="width:${(r.value / max) * 100}%">${r.value ? `<span class="viz-seg" style="flex:1 0 0;background:${color}"></span>` : ''}</span></span>
      <span class="viz-val">${fmtNum(r.value)}${r.note ? ` <small>${esc(r.note)}</small>` : ''}</span></div>`).join('')}</div>`;
}

/** Cột xếp chồng theo thời gian: cols = [{ label, parts }]. Trục y từ 0, nhãn tổng trên đỉnh cột. */
export function columns(cols = [], series = []) {
  if (!cols.length) return '<p class="muted">Chưa có kết quả thí nghiệm trong kỳ này.</p>';
  const total = (c) => series.reduce((s, x) => s + (c.parts[x.key] || 0), 0);
  const max = Math.max(...cols.map(total), 1);
  return `<div class="viz-cols" style="--n:${cols.length}">${cols.map((c) => {
    const t = total(c);
    const segs = series.filter((s) => c.parts[s.key] > 0).reverse()
      .map((s) => `<span class="viz-cseg" style="flex:${c.parts[s.key]} 0 0;background:${s.color}"></span>`).join('');
    const tip = `${c.label}` + series.map((s) => `\n${s.label}: ${fmtNum(c.parts[s.key] || 0)}`).join('');
    return `<div class="viz-col" tabindex="0" data-tip="${esc(tip)}">
      <span class="viz-cval">${fmtNum(t)}</span>
      <span class="viz-cbar" style="height:${(t / max) * 100}%">${segs}</span>
      <span class="viz-clabel">${esc(c.label)}</span></div>`;
  }).join('')}</div>`;
}

/** Bảng số liệu. head = [..], rows = [[..]], foot = [..] (tùy chọn). Ô số canh phải. */
export function dataTable(head = [], rows = [], foot = null, caption = '') {
  const td = (v, tag = 'td') => `<${tag}${typeof v === 'number' ? ' class="num"' : ''}>${typeof v === 'number' ? (v ? fmtNum(v) : '<span class="muted">0</span>') : esc(v ?? '')}</${tag}>`;
  return `<div class="table-wrap"><table class="viz-table">${caption ? `<caption>${esc(caption)}</caption>` : ''}
    <thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : td(v))).join('')}</tr>`).join('')}</tbody>
    ${foot ? `<tfoot><tr>${foot.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : td(v, 'td'))).join('')}</tr></tfoot>` : ''}</table></div>`;
}

/** Khung một biểu đồ: tiêu đề, mô tả ngắn, chú giải, biểu đồ, bảng số liệu thu gọn. */
export function figure({ title, sub = '', legendHtml = '', body = '', table = '', wide = false, id = '' }) {
  return `<section class="viz-card${wide ? ' viz-wide' : ''}"${id ? ` data-fig="${id}"` : ''}>
    <h2>${esc(title)}</h2>${sub ? `<p class="viz-sub">${esc(sub)}</p>` : ''}${legendHtml}${body}
    ${table ? `<details class="viz-details"><summary>Xem bảng số liệu</summary>${table}</details>` : ''}</section>`;
}
