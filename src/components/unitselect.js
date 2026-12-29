// Tìm kiếm ngay trong ô chọn đơn vị: mọi <select data-units> có nhiều đơn vị được phủ một ô gõ để tìm.
// <select> vẫn nằm trong trang và giữ giá trị (tên trường, required, sự kiện change), nên mã của từng trang không phải đổi.
import { escapeHtml as esc } from '../util/html.js';
import { normalizeText } from '../pages/thietbi.js';
import { filterUnits, KHOI, unitListHtml } from './unitcombo.js';
import { isCompact } from './mobile.js';

/** Ít đơn vị hơn thì để ô chọn thường: nhìn là thấy hết, không cần tìm. */
export const MIN_UNITS = 6;

/** Các <option> đơn vị, nhóm theo khối khi có. code: ghi thêm mã sau tên. */
export function unitOptions(units = [], selected = '', { code = false } = {}) {
  const groups = new Map();
  (units || []).forEach((u) => { const g = KHOI[u.truc_thuoc] || u.truc_thuoc || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(u); });
  const opt = (u) => `<option value="${esc(u.ma)}"${String(u.ma) === String(selected || '') ? ' selected' : ''}>${esc(u.ten)}${code ? ` (${esc(u.ma)})` : ''}</option>`;
  return [...groups].map(([g, list]) => (g ? `<optgroup label="${esc(g)}">${list.map(opt).join('')}</optgroup>` : list.map(opt).join(''))).join('');
}

const CARET = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
let seq = 0;

/** Phủ ô tìm lên một <select>. Trả về ô gõ, hoặc null khi không cần (ít đơn vị, đã phủ). */
export function enhanceUnitSelect(select) {
  const real = [...select.options].filter((o) => o.value);
  if (select.dataset.us || real.length < MIN_UNITS) return null;
  select.dataset.us = '1';
  const label = select.closest('label');
  const name = select.getAttribute('aria-label') || [...(label?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim() || 'Đơn vị';
  const id = `us${++seq}`;
  const blank = [...select.options].find((o) => !o.value);
  const units = real.map((o) => ({ ma: o.value, ten: o.textContent, truc_thuoc: o.parentNode.label || '' }));
  const box = document.createElement('span');
  box.className = 'us';
  box.innerHTML = `<input id="${id}" class="us-in" type="text" role="combobox" aria-label="${esc(name)}" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${esc(blank?.textContent || 'Gõ để tìm đơn vị')}">
    <button type="button" class="ucb-tog" tabindex="-1" aria-label="Mở danh sách: ${esc(name)}">${CARET}</button>
    <ul class="ucb-list" id="${id}-list" role="listbox" aria-label="${esc(name)}" hidden></ul><span class="sr-only" role="status"></span>`;
  select.before(box);
  box.append(select);
  select.classList.add('us-select');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  const [input, tog, list, status] = [box.querySelector('input'), box.querySelector('button'), box.querySelector('ul'), box.querySelector('[role="status"]')];
  input.disabled = tog.disabled = select.disabled;
  let active = -1;

  const text = () => units.find((u) => u.ma === select.value)?.ten || '';
  const sync = () => { input.value = text(); };
  const opts = () => [...list.querySelectorAll('[role="option"]')];
  const query = () => (input.value === text() ? '' : input.value.trim());
  const setActive = (i) => {
    const o = opts();
    active = o.length && i !== null ? (i + o.length) % o.length : -1;
    o.forEach((x, k) => x.classList.toggle('ucb-active', k === active));
    if (active >= 0) { input.setAttribute('aria-activedescendant', o[active].id); o[active].scrollIntoView?.({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };
  const paint = () => {
    const q = query();
    const shown = filterUnits(units, q);
    list.innerHTML = `${blank && !q ? `<li class="ucb-opt us-all" role="option" id="${id}-all" data-ma="" aria-selected="${!select.value}">${esc(blank.textContent)}</li>` : ''}${unitListHtml(shown, select.value, id)}`;
    status.textContent = q ? `${shown.length}/${units.length} đơn vị khớp` : `${units.length} đơn vị`;
    const sel = opts().findIndex((o) => o.dataset.ma === select.value);
    setActive(q ? (shown.length ? 0 : null) : sel >= 0 ? sel : null);
  };
  const show = () => {
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    paint();
    list.scrollIntoView?.({ block: 'nearest' });
  };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); setActive(null); };
  const pick = (ma) => {
    close();
    input.removeAttribute('aria-invalid');
    const changed = select.value !== ma;
    select.value = ma;
    sync();
    if (!changed) return;
    const twins = () => [...document.querySelectorAll('select[data-units]')].filter((s) => s.name === select.name);
    const at = twins().indexOf(select);
    ['input', 'change'].forEach((t) => select.dispatchEvent(new Event(t, { bubbles: true })));
    // Trang có thể đã vẽ lại: đưa con trỏ về ô đơn vị mới thay cho ô vừa mất.
    setTimeout(() => { if (!input.isConnected && document.activeElement === document.body) twins()[at]?.focus(); }, 0);
  };
  /** Rời ô: xóa hết chữ là bỏ chọn; chữ khớp đúng một đơn vị thì chọn; còn lại trả về lựa chọn cũ. */
  const settle = () => {
    const q = input.value.trim();
    if (input.value === text()) return;
    if (!q && blank) { pick(''); return; }
    const exact = units.find((u) => normalizeText(u.ten) === normalizeText(q));
    const shown = q ? filterUnits(units, q) : [];
    if (exact || shown.length === 1) pick((exact || shown[0]).ma); else sync();
  };

  input.addEventListener('click', () => { if (list.hidden) { input.select(); show(); } });
  // Chữ đang gõ là để tìm, chưa phải giá trị: không cho sự kiện này tới mã của trang.
  input.addEventListener('input', (e) => { e.stopPropagation(); show(); });
  input.addEventListener('change', (e) => e.stopPropagation());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) show(); else setActive(active < 0 ? (e.key === 'ArrowDown' ? 0 : -1) : active + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      if (list.hidden) return;
      e.preventDefault();
      const o = opts()[active];
      if (o) pick(o.dataset.ma);
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault(); e.stopPropagation(); sync(); close();
    }
  });
  input.addEventListener('blur', () => { close(); settle(); });
  // mousedown thay vì click để ô không mất con trỏ trước khi chọn; chặn click để nhãn không mở lại danh sách.
  list.addEventListener('mousedown', (e) => { e.preventDefault(); const o = e.target.closest('[role="option"]'); if (o) pick(o.dataset.ma); });
  list.addEventListener('click', (e) => e.preventDefault());
  tog.addEventListener('mousedown', (e) => { e.preventDefault(); if (list.hidden) { input.focus(); input.select(); show(); } else close(); });
  tog.addEventListener('click', (e) => e.preventDefault());
  select.addEventListener('change', sync);
  select.form?.addEventListener('reset', () => setTimeout(sync, 0));
  // Mã của trang đưa con trỏ về <select>: chuyển sang ô gõ (điện thoại: sang nút mở, để bàn phím không tự bật).
  select.addEventListener('focus', () => (isCompact() ? tog : input).focus());
  select.addEventListener('invalid', (e) => {
    e.preventDefault();
    input.setAttribute('aria-invalid', 'true');
    if (select.form?.querySelector(':invalid:not(fieldset)') === select) { input.focus(); show(); status.textContent = `Chưa chọn: ${name}`; }
  });
  sync();
  return input;
}

let started = false;
/** Gắn một lần cho cả app: ô chọn đơn vị vừa được vẽ ra là có tìm kiếm ngay. */
export function initUnitSelects(root = document.body) {
  if (started) return;
  started = true;
  const run = () => root.querySelectorAll('select[data-units]:not([data-us])').forEach(enhanceUnitSelect);
  new MutationObserver(run).observe(root, { childList: true, subtree: true });
  run();
}
