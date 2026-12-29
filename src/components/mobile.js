// Giao diện riêng cho điện thoại (màn hình rộng ≤ 760px): bảng lọc trượt từ dưới lên, dòng dụng cụ gọn.
import { escapeHtml as esc } from '../util/html.js';
import { COMPACT_QUERY, isCompact } from '../pages/entry.js';

export { COMPACT_QUERY, isCompact };

const OPEN = 'mf-open';
const X = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const FUNNEL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
const CHEV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

/** Số bộ lọc đang chọn (bỏ qua ô tìm kiếm và giá trị rỗng/false). */
export function activeCount(filters = {}, keys = []) {
  return keys.filter((k) => filters[k] !== undefined && filters[k] !== '' && filters[k] !== false && filters[k] !== null).length;
}

/** Nút "Lọc" (chỉ hiện trên điện thoại) kèm số bộ lọc đang chọn. */
export function filterButton(count = 0, id = 'mf-sheet') {
  const open = typeof document !== 'undefined' && document.body?.classList.contains(OPEN);
  return `<button type="button" class="mf-btn" data-mf-open aria-controls="${id}" aria-expanded="${open}">${FUNNEL}Lọc${count ? `<span class="mf-badge" aria-label="${count} bộ lọc đang chọn">${count}</span>` : ''}</button>`;
}

/**
 * Vỏ bảng lọc: trên máy tính chỉ là phần thân (display: contents), trên điện thoại là bảng trượt từ dưới lên.
 * body: các ô lọc; result: chữ trên nút đóng, ví dụ "Xem 6 dụng cụ".
 */
export function filterSheet(body, { title = 'Bộ lọc', result = 'Xem kết quả', id = 'mf-sheet', clear = true } = {}) {
  return `<div class="mf-scrim" data-mf-close aria-hidden="true"></div><div class="mf-sheet" id="${id}" role="group" aria-label="${esc(title)}">
    <div class="mf-head"><h2>${esc(title)}</h2><button type="button" class="mf-x" data-mf-close aria-label="Đóng bộ lọc">${X}</button></div>
    <div class="mf-body">${body}</div>
    <div class="mf-foot">${clear ? '<button type="button" class="btn btn-secondary" data-mf-clear>Xóa lọc</button>' : ''}<button type="button" class="btn btn-primary" data-mf-close>${esc(result)}</button></div>
  </div>`;
}

/** Dòng gọn hai tầng: chấm màu, mã hiệu + mô tả bên trái, tình trạng + hạn bên phải. */
export function compactRow({ tag = 'button', attrs = '', state = 'new', title = '', sub = '', top = '', bottom = '', label = '' }) {
  const open = tag === 'a' ? `<a class="m-row" ${attrs}` : `<button type="button" class="m-row" ${attrs}`;
  const close = tag === 'a' ? '</a>' : '</button>';
  return `${open}${label ? ` aria-label="${esc(label)}"` : ''}><span class="m-dot st-dot-${state}" aria-hidden="true"></span><span class="m-main"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span><span class="m-side"><b class="m-st-${state}">${esc(top)}</b><small>${esc(bottom)}</small></span><span class="m-chev">${CHEV}</span>${close}`;
}

/** Vẽ lại khi đổi qua lại giữa điện thoại và máy tính (xoay màn hình, đổi cỡ cửa sổ); tự gỡ khi trang đã bị thay. */
export function onCompactChange(el, fn, win = globalThis) {
  const mq = win.matchMedia?.(COMPACT_QUERY);
  if (!mq?.addEventListener) return () => {};
  const handler = () => { if (!el.isConnected) { mq.removeEventListener('change', handler); return; } fn(mq.matches); };
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}

export function closeFilterSheet(doc = document) {
  doc.body.classList.remove(OPEN);
  doc.querySelectorAll('[data-mf-open]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

/**
 * Gắn một lần cho cả app. Trạng thái mở nằm ở lớp của body nên vẫn giữ khi trang vẽ lại danh sách;
 * sau khi vẽ lại, đưa con trỏ về đúng ô lọc vừa đổi.
 */
export function initFilterSheet(doc = document) {
  doc.addEventListener('click', (e) => {
    const openBtn = e.target.closest?.('[data-mf-open]');
    if (openBtn) {
      doc.body.classList.add(OPEN);
      openBtn.setAttribute('aria-expanded', 'true');
      doc.getElementById(openBtn.getAttribute('aria-controls'))?.querySelector('select, input:not(.us-in), button:not([data-mf-close])')?.focus();
      return;
    }
    if (e.target.closest?.('[data-mf-close]')) {
      closeFilterSheet(doc);
      doc.querySelector('[data-mf-open]')?.focus();
      return;
    }
    const clear = e.target.closest?.('[data-mf-clear]');
    if (clear) clear.dispatchEvent(new CustomEvent('mf-clear', { bubbles: true }));
  });
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && doc.body.classList.contains(OPEN)) { closeFilterSheet(doc); doc.querySelector('[data-mf-open]')?.focus(); }
  });
  doc.addEventListener('change', (e) => {
    const name = e.target.closest?.('.mf-sheet') && e.target.name;
    if (!name || !doc.body.classList.contains(OPEN)) return;
    setTimeout(() => { const again = doc.querySelector(`.mf-sheet [name="${name}"]`); if (again && doc.activeElement !== again) again.focus(); }, 0);
  });
}
