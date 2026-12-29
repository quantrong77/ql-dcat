// Lọc theo khoảng ngày, dùng chung cho các danh sách. Ô ngày dd/mm/yyyy: gõ tay hoặc chọn trên lịch của máy. Ô type="date" hiện theo ngôn ngữ máy (có máy là tháng/ngày)
// và báo đổi ngay khi gõ dở năm, nên chỉ dùng để mở lịch.
import { escapeHtml as esc } from '../util/html.js';

const ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 2.8V7M16 2.8V7"/></svg>';

const toText = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

/**
 * Chữ người dùng gõ → yyyy-mm-dd; trống → ''; không phải ngày → null.
 * Nhận 5/3/2026, 5-3-26, 05.03.2026, 05032026, 050326; thiếu năm (5/3) thì lấy năm hiện tại; và 2026-03-05 khi dán.
 */
export function parseDateInput(text, year = new Date().getFullYear()) {
  const s = String(text ?? '').trim();
  if (!s) return '';
  let d, m, y;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (r) [, y, m, d] = r;
  else {
    r = /^(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})(?:\s*[/.\-\s]\s*(\d{4}|\d{2}))?$/.exec(s) || /^(\d{2})(\d{2})(\d{4}|\d{2})?$/.exec(s);
    if (!r) return null;
    [, d, m, y] = r;
  }
  const n = y === undefined ? year : y.length === 2 ? 2000 + Number(y) : Number(y);
  if (n < 2000 || n > 2100) return null;
  const at = new Date(Date.UTC(n, Number(m) - 1, Number(d)));
  if (at.getUTCMonth() !== Number(m) - 1 || at.getUTCDate() !== Number(d)) return null;
  return at.toISOString().slice(0, 10);
}

function dateField(name, label, iso = '') {
  const id = `df-${name}`;
  return `<div class="df" data-df-box><label for="${id}">${esc(label)}</label>
    <div class="df-row"><input type="text" id="${id}" data-df="${name}" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="dd/mm/yyyy" value="${esc(toText(iso))}" aria-describedby="${id}-err">
      <input type="date" class="df-native" data-df-native tabindex="-1" aria-hidden="true" value="${esc(iso)}">
      <button type="button" class="df-btn" data-df-pick aria-label="${esc(label)}: mở lịch">${ICON}</button></div>
    <small class="df-err" id="${id}-err" role="alert"></small></div>`;
}

/** Đang lọc theo khoảng ngày? Bộ lọc giữ ở f.tu_ngay, f.den_ngay (yyyy-mm-dd) và f.theo_ngay (tính theo ngày nào). */
export const hasRange = (f = {}) => Boolean(f.tu_ngay || f.den_ngay);
/** Ngày nằm trong khoảng, tính cả hai đầu. Không có ngày thì không thuộc khoảng nào. */
export function inRange(iso, f = {}) {
  if (!hasRange(f)) return true;
  const d = String(iso || '').slice(0, 10);
  return Boolean(d) && (!f.tu_ngay || d >= f.tu_ngay) && (!f.den_ngay || d <= f.den_ngay);
}
/** Dòng tóm tắt dưới bộ lọc, ví dụ "12 biên bản ban hành từ 01/03/2026 đến 31/03/2026."; '' khi không lọc theo ngày. */
export function rangeNote(f, what, extra = '') {
  if (!hasRange(f)) return '';
  if (f.tu_ngay && f.den_ngay && f.tu_ngay > f.den_ngay) return 'Từ ngày đang sau Đến ngày. Sửa lại khoảng ngày.';
  return `${what} ${[f.tu_ngay && `từ ${toText(f.tu_ngay)}`, f.den_ngay && `đến ${toText(f.den_ngay)}`].filter(Boolean).join(' ')}.${extra ? ` ${extra}` : ''}`;
}
export const rangeNoteMarkup = (text) => (text ? `<p class="df-note" role="status">${esc(text)}</p>` : '');

/** Các ô lọc khoảng ngày, đặt trong filterSheet. bases: [[giá trị, tên], …], mục đầu là mặc định (giá trị ''). */
export function rangeFields(f = {}, bases = [], [from, to] = ['Từ ngày', 'Đến ngày']) {
  const by = bases.length > 1 ? `<label>Khoảng ngày tính theo<select name="theo_ngay">${bases.map(([v, t]) => `<option value="${v}"${(f.theo_ngay || '') === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '';
  return `<div class="df-range" role="group" aria-label="Khoảng ngày">${by}${dateField('tu_ngay', from, f.tu_ngay)}${dateField('den_ngay', to, f.den_ngay)}
    <button type="button" class="btn btn-secondary df-clear" data-df-clear${hasRange(f) ? '' : ' hidden'}>Xóa khoảng ngày</button></div>`;
}

/**
 * Gắn một lần cho trang. onChange({ tu_ngay?, den_ngay? }) chạy khi ngày hợp lệ hoặc bị xóa; gõ sai thì báo ở ô và coi như trống.
 * onChange vẽ lại bằng repaintAround để không mất ô đang gõ.
 */
export function bindRange(el, onChange) {
  const set = (box, iso) => {
    const input = box.querySelector('[data-df]');
    const bad = iso === null;
    box.querySelector('.df-err').textContent = bad ? 'Ngày chưa đúng. Nhập dạng 05/03/2026.' : '';
    if (bad) input.setAttribute('aria-invalid', 'true');
    else { input.removeAttribute('aria-invalid'); input.value = toText(iso); }
    box.querySelector('[data-df-native]').value = iso || '';
    return { [input.dataset.df]: iso || '' };
  };
  const done = (range, patch) => {
    onChange(patch);
    range.querySelector('[data-df-clear]').hidden = ![...range.querySelectorAll('[data-df]')].some((i) => i.value);
  };
  el.addEventListener('click', (e) => {
    const clear = e.target.closest('[data-df-clear]');
    if (clear) {
      const range = clear.closest('.df-range');
      done(range, Object.assign({}, ...[...range.querySelectorAll('[data-df-box]')].map((b) => set(b, ''))));
      range.querySelector('[data-df-pick]').focus();
      return;
    }
    const btn = e.target.closest('[data-df-pick]');
    if (!btn) return;
    const native = btn.closest('[data-df-box]').querySelector('[data-df-native]');
    try { native.showPicker(); } catch { native.focus(); native.click(); }
  });
  el.addEventListener('change', (e) => {
    const box = e.target.closest('[data-df-box]');
    if (!box) return;
    done(box.closest('.df-range'), set(box, e.target.matches('[data-df-native]') ? e.target.value : parseDateInput(e.target.value)));
  });
}

/**
 * Vẽ lại trang theo html nhưng giữ nguyên khối bộ lọc đang có trên màn hình (ô đang gõ, lịch đang mở, con trỏ);
 * trong khối đó chỉ cập nhật các chỗ ghi số lượng.
 */
export function repaintAround(el, html) {
  const next = document.createElement('div');
  next.innerHTML = html;
  let a = el.querySelector('.tool-filters');
  let b = next.querySelector('.tool-filters');
  if (!a || !b) { el.innerHTML = html; return; }
  ['.bb-count', '[data-mf-open]', '.mf-foot .btn-primary'].forEach((s) => {
    const to = b.querySelector(s);
    if (to) a.querySelector(s)?.replaceWith(to);
  });
  while (a !== el) {
    while (a.previousSibling) a.previousSibling.remove();
    while (a.nextSibling) a.nextSibling.remove();
    while (b.previousSibling) a.before(b.parentNode.firstChild);
    while (b.nextSibling) a.parentNode.append(b.nextSibling);
    a = a.parentNode; b = b.parentNode;
  }
}
