// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyTheme, getTheme, THEME_EVENT } from '../src/theme.js';
import { bindTheme, themeMarkup } from '../src/pages/giaodien.js';
import { statusIcon } from '../src/components/icons3d.js';
import { renderNav } from '../src/components/nav.js';
import { kpiMarkup, render as renderDashboard } from '../src/pages/dashboard.js';

afterEach(() => applyTheme('co_dien'));

describe('giao diện do admin chọn', () => {
  it('mặc định Cổ điển, giá trị lạ cũng về Cổ điển; gắn data-theme lên <html>', () => {
    applyTheme('khong-co');
    expect(getTheme()).toBe('co_dien');
    applyTheme('tem');
    expect(document.documentElement.dataset.theme).toBe('tem');
    expect(localStorage.getItem('qldcat.theme')).toBe('tem');
  });
  it('chỉ báo vẽ lại khi admin đổi (notify) và giá trị thật sự khác', () => {
    const fn = vi.fn();
    window.addEventListener(THEME_EVENT, fn);
    applyTheme('tem');
    expect(fn).not.toHaveBeenCalled();
    applyTheme('co_dien', { notify: true });
    expect(fn).toHaveBeenCalledTimes(1);
    applyTheme('co_dien', { notify: true });
    expect(fn).toHaveBeenCalledTimes(1);
    window.removeEventListener(THEME_EVENT, fn);
  });
  it('icon, menu và ô số liệu đổi theo giao diện', () => {
    const o = { tong: 5, dang_dung: 4, khong_dat: 1, hu_hong: 0, chua_tn: 0, don_vi: 1, ty_le_dat: 0.8, da_tn: 5, ty_le_dat_tren_tn: 0.8 };
    expect(statusIcon('ok')).toContain('url(#s-ok)');
    expect(renderNav('dashboard', {})).toContain('class="brand"');
    expect(kpiMarkup(o)).toContain('Tỷ lệ đạt');
    applyTheme('tem');
    expect(statusIcon('ok')).toContain('st-ico');
    expect(statusIcon('ok')).not.toContain('url(#');
    expect(renderNav('dashboard', {})).toContain('nav-ico');
    const tags = kpiMarkup(o, [{ thang: '2026-06', dat: 3, khong_dat: 1, hu_hong: 0 }], '2026-12-26', { rows: [], canh_bao_ngay: 30 });
    expect(tags).toContain('class="kpi-row tags"');
    expect(tags).toContain('Quá hạn thí nghiệm');
    expect(tags).toContain('tháng 6');
  });
  it('Nổi mềm: icon phẳng, ô số liệu thường, cảnh báo hạn đứng đầu Tổng quan', () => {
    const order = () => {
      const el = document.createElement('div');
      renderDashboard(el, {}, { user: { scope: '*' } });
      return [...el.querySelectorAll('[data-alert], [data-stats], [data-rack]')].map((n) => Object.keys(n.dataset)[0]);
    };
    expect(order()).toEqual(['rack', 'alert', 'stats']);
    applyTheme('mem');
    expect(document.documentElement.dataset.theme).toBe('mem');
    expect(order()).toEqual(['alert', 'stats', 'rack']);
    expect(statusIcon('over')).toContain('st-ico');
    expect(renderNav('dashboard', {})).toContain('nav-ico');
    expect(themeMarkup({ value: 'mem', saved: 'mem' })).toContain('value="mem" checked');
  });
  it('form chọn giao diện: đánh dấu đang dùng, lưu gửi đúng khóa', async () => {
    const html = themeMarkup({ value: 'tem', saved: 'co_dien' });
    expect(html).toContain('value="tem" checked');
    expect(html).toMatch(/Cổ điển <em>Đang dùng<\/em>/);
    const el = document.createElement('div');
    document.body.append(el);
    const call = vi.fn(async (action) => (action === 'cauhinh.get' ? { gia_tri: { giao_dien: 'co_dien' } } : {}));
    bindTheme(el, call);
    await vi.waitFor(() => expect(call).toHaveBeenCalledWith('cauhinh.get'));
    el.querySelector('input[value="tem"]').click();
    el.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(call).toHaveBeenCalledWith('cauhinh.save', { gia_tri: { giao_dien: 'tem' } }));
    await vi.waitFor(() => expect(getTheme()).toBe('tem'));
    el.remove();
  });
});
