// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { enhanceUnitSelect, MIN_UNITS, unitOptions } from '../src/components/unitselect.js';

const units = ['Lâm Hà', 'Krông Nô', 'Đơn Dương', 'Phan Rí', 'Phan Rang'].map((t, i) => ({ ma: `D${i}`, ten: `Đội ĐZ ${t}`, truc_thuoc: 'TTĐLĐ' })).concat({ ma: 'N1', ten: 'Tổ <b>Nha Trang', truc_thuoc: 'TTĐKH' });
const setup = (list = units, sel = '') => {
  document.body.innerHTML = `<form><label>Đơn vị<select name="donVi" data-units required><option value="">Tất cả đơn vị</option>${unitOptions(list, sel)}</select></label></form>`;
  const select = document.querySelector('select');
  return { select, input: enhanceUnitSelect(select), list: document.querySelector('[role="listbox"]') };
};
const type = (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

describe('ô chọn đơn vị có tìm kiếm', () => {
  it('nhóm theo khối, ít đơn vị thì giữ ô chọn thường, không phủ hai lần', () => {
    expect(unitOptions(units)).toContain('<optgroup label="Truyền tải điện Khánh Hòa">');
    expect(unitOptions([{ ma: 'A', ten: 'X' }], 'A', { code: true })).toBe('<option value="A" selected>X (A)</option>');
    expect(setup(units.slice(0, MIN_UNITS - 1)).input).toBeNull();
    const { select, input } = setup(units, 'D1');
    expect(input.value).toBe('Đội ĐZ Krông Nô');
    expect(input.getAttribute('aria-label')).toBe('Đơn vị');
    expect(enhanceUnitSelect(select)).toBeNull();
  });
  it('gõ để tìm không báo thay đổi; chọn thì đổi giá trị và báo đúng một lần', () => {
    const { select, input, list } = setup();
    const change = vi.fn(); document.querySelector('form').addEventListener('change', change);
    const onInput = vi.fn(); document.querySelector('form').addEventListener('input', onInput);
    type(input, 'phan');
    expect(list.querySelectorAll('[role="option"]')).toHaveLength(2);
    expect(change).not.toHaveBeenCalled(); expect(onInput).not.toHaveBeenCalled();
    key(input, 'ArrowDown'); key(input, 'Enter');
    expect(select.value).toBe('D4');
    expect(change).toHaveBeenCalledTimes(1);
    expect(list.hidden).toBe(true);
    type(input, 'khanh hoa');
    expect(list.querySelector('[role="option"]').textContent).toBe('Tổ <b>Nha Trang');
    key(input, 'Escape');
    expect(input.value).toBe('Đội ĐZ Phan Rang');
  });
  it('rời ô: khớp một đơn vị thì chọn, không khớp thì trả lại, xóa hết là bỏ chọn', () => {
    const { select, input } = setup(units, 'D0');
    const leave = () => input.dispatchEvent(new Event('blur'));
    type(input, 'krong'); leave(); expect(select.value).toBe('D1');
    type(input, 'phan'); leave(); expect(select.value).toBe('D1'); expect(input.value).toBe('Đội ĐZ Krông Nô');
    type(input, ''); leave(); expect(select.value).toBe(''); expect(input.placeholder).toBe('Tất cả đơn vị');
  });
});
