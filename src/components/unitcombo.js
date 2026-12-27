// Ô chọn đơn vị quản lý gộp tìm kiếm và danh sách chọn (combobox theo mẫu WAI-ARIA):
// gõ để lọc (không dấu, theo tên, mã, khối), bấm hoặc mũi tên xuống để mở danh sách chia theo khối.
// Giá trị gửi đi nằm ở ô ẩn name="<name>"; chữ hiện trong ô chỉ để hiển thị và tìm.
import { escapeHtml as esc } from '../util/html.js';
import { normalizeText } from '../pages/thietbi.js';

export const KHOI = { TTĐLĐ: 'Truyền tải điện Lâm Đồng', TTĐKH: 'Truyền tải điện Khánh Hòa' };
const khoiName = (u) => KHOI[u.truc_thuoc] || u.truc_thuoc || '';

/** Lọc đơn vị theo chữ gõ (không phân biệt dấu, tìm cả mã và khối). */
export function filterUnits(units = [], q = '') {
  const k = normalizeText(q).trim();
  return k ? units.filter((u) => normalizeText(`${u.ten} ${u.ma} ${u.truc_thuoc || ''} ${khoiName(u)}`).includes(k)) : units;
}

const CARET = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

/** Các dòng của danh sách: nhóm theo khối, đơn vị đang chọn có aria-selected. */
export function unitListHtml(units, selected = '', idBase = 'ucb') {
  if (!units.length) return '<li class="ucb-empty" role="presentation">Không có đơn vị khớp. Gõ tên khác, ví dụ Lâm Hà.</li>';
  const groups = new Map();
  units.forEach((u) => { const g = khoiName(u); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(u); });
  let i = 0;
  return [...groups].map(([g, list]) => `${g ? `<li class="ucb-grp" role="presentation">${esc(g)}</li>` : ''}${list.map((u) =>
    `<li class="ucb-opt" role="option" id="${idBase}-o${i++}" data-ma="${esc(u.ma)}" aria-selected="${u.ma === selected}">${esc(u.ten)}</li>`).join('')}`).join('');
}

/** HTML của ô chọn. label: nhãn; name: tên trường gửi đi. */
export function unitComboMarkup(units = [], { name = 'don_vi_ql', label = 'Đơn vị quản lý', id = 'ucb', selected = '' } = {}) {
  const cur = units.find((u) => u.ma === selected);
  return `<div class="ucb" data-ucb="${esc(id)}">
    <label class="ucb-label" for="${id}-in">${esc(label)}</label>
    <div class="ucb-box">
      <input id="${id}-in" class="ucb-in" type="text" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list"
        aria-describedby="${id}-count" autocomplete="off" spellcheck="false" placeholder="Gõ để tìm hoặc bấm để chọn" value="${esc(cur?.ten || '')}">
      <button type="button" class="ucb-tog" data-ucb-toggle tabindex="-1" aria-label="Mở danh sách ${esc(label.toLowerCase())}">${CARET}</button>
    </div>
    <input type="hidden" name="${esc(name)}" value="${esc(cur?.ma || '')}">
    <ul class="ucb-list" id="${id}-list" role="listbox" aria-label="${esc(label)}" hidden></ul>
    <p class="muted ucb-count" id="${id}-count" role="status">${units.length} đơn vị</p>
  </div>`;
}

/**
 * Gắn hành vi cho ô chọn trong root. getUnits() trả về danh sách đơn vị hiện tại.
 * Trả về { value(), validate() }: validate() báo lỗi và đưa con trỏ về ô nếu chưa chọn.
 */
export function bindUnitCombo(root, getUnits) {
  const box = root.querySelector('[data-ucb]');
  if (!box) return null;
  const input = box.querySelector('.ucb-in');
  const hidden = box.querySelector('input[type="hidden"]');
  const list = box.querySelector('.ucb-list');
  const count = box.querySelector('.ucb-count');
  const idBase = box.dataset.ucb;
  let active = -1;

  const opts = () => [...list.querySelectorAll('[role="option"]')];
  const selectedUnit = () => getUnits().find((u) => u.ma === hidden.value);
  // Chữ trong ô đang là tên đơn vị đã chọn thì mở danh sách đầy đủ, không lọc theo tên đó.
  const query = () => (selectedUnit()?.ten === input.value ? '' : input.value);

  /** i < 0: không có dòng nào đang trỏ; đi quá đầu/cuối thì vòng lại (wrap) khi dùng mũi tên. */
  function setActive(i, wrap = false) {
    const o = opts();
    active = !o.length || (i < 0 && !wrap) ? -1 : (i + o.length) % o.length;
    o.forEach((x, k) => x.classList.toggle('ucb-active', k === active));
    if (active >= 0) { input.setAttribute('aria-activedescendant', o[active].id); o[active].scrollIntoView?.({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  }
  function paint() {
    const units = getUnits();
    const q = query();
    const shown = filterUnits(units, q);
    list.innerHTML = unitListHtml(shown, hidden.value, idBase);
    count.textContent = q.trim() ? `${shown.length}/${units.length} đơn vị khớp` : `${units.length} đơn vị`;
    const sel = opts().findIndex((o) => o.dataset.ma === hidden.value);
    setActive(sel >= 0 ? sel : (q.trim() ? 0 : -1));
  }
  function open() {
    if (!list.hidden) return;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    paint();
  }
  function close() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function pick(ma) {
    const u = getUnits().find((x) => x.ma === ma);
    if (!u) return;
    hidden.value = u.ma;
    input.value = u.ten;
    input.removeAttribute('aria-invalid');
    box.classList.remove('ucb-bad');
    count.textContent = `Đã chọn: ${u.ten}`;
    close();
    hidden.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // Rời ô: chữ gõ khớp đúng một đơn vị (hoặc đúng tên) thì chọn luôn; không thì giữ chữ để sửa, chưa có giá trị.
  function settle() {
    const units = getUnits();
    if (selectedUnit()?.ten === input.value) return;
    const exact = units.find((u) => normalizeText(u.ten) === normalizeText(input.value).trim());
    const shown = filterUnits(units, input.value);
    if (exact) pick(exact.ma);
    else if (input.value.trim() && shown.length === 1) pick(shown[0].ma);
  }

  input.addEventListener('focus', () => { if (!input.value) open(); });
  input.addEventListener('click', open);
  input.addEventListener('input', () => {
    if (hidden.value) { hidden.value = ''; }
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    paint();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { open(); return; }
      setActive(active < 0 && e.key === 'ArrowUp' ? -1 : active + (e.key === 'ArrowDown' ? 1 : -1), true);
    } else if (e.key === 'Enter') {
      if (list.hidden) { settle(); if (!hidden.value) { e.preventDefault(); open(); } return; }
      e.preventDefault();
      const o = opts()[active] || (opts().length === 1 ? opts()[0] : null);
      if (o) pick(o.dataset.ma);
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab' && !list.hidden) {
      const o = opts()[active];
      if (o && input.value.trim() && !hidden.value) pick(o.dataset.ma);
      close();
    }
  });
  input.addEventListener('blur', () => setTimeout(() => {
    if (box.contains(document.activeElement)) return;
    settle();
    close();
  }, 120));
  // mousedown thay vì click để ô nhập không mất con trỏ trước khi chọn.
  list.addEventListener('mousedown', (e) => {
    const o = e.target.closest('[role="option"]');
    e.preventDefault();
    if (o) pick(o.dataset.ma);
  });
  box.querySelector('[data-ucb-toggle]').addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (list.hidden) { input.focus(); open(); } else close();
  });

  return {
    value: () => hidden.value,
    validate() {
      settle();
      if (hidden.value) return true;
      input.setAttribute('aria-invalid', 'true');
      box.classList.add('ucb-bad');
      input.focus();
      open();
      count.textContent = input.value.trim() ? 'Chưa chọn đơn vị: chọn một đơn vị trong danh sách.' : 'Chọn đơn vị quản lý.';
      return false;
    }
  };
}
