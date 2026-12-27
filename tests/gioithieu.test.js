// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { FEATURES, render } from '../src/pages/gioithieu.js';
import { COMPANY, renderFooter } from '../src/components/footer.js';
import { parseRoute } from '../src/router.js';
import pkg from '../package.json';

describe('giới thiệu và chân trang', () => {
  it('route #/gioi-thieu', () => {
    expect(parseRoute('#/gioi-thieu')).toEqual({ name: 'gioithieu', params: {} });
  });
  it('trang Giới thiệu liệt kê đủ tính năng theo menu, có liên kết', () => {
    const el = document.createElement('div'); render(el);
    expect(el.querySelector('h1').textContent).toBe('Quản lý, đăng ký thí nghiệm định kỳ DCAT');
    const items = el.querySelectorAll('.about-feat li a');
    expect(items).toHaveLength(FEATURES.length);
    expect([...items].map((a) => a.getAttribute('href'))).toContain('#/ke-hoach');
    expect(el.textContent).toContain(COMPANY);
    expect(el.textContent).toContain(`Phiên bản ${pkg.version}`);
  });
  it('footer hiện Công ty Truyền tải điện 3, Giới thiệu, phiên bản', () => {
    const box = document.createElement('div'); box.innerHTML = renderFooter({ year: 2026 });
    expect(box.textContent).toContain('© 2026 Công ty Truyền tải điện 3');
    expect(box.querySelector('a[href="#/gioi-thieu"]').textContent).toBe('Giới thiệu');
    expect(box.textContent).toContain(`Phiên bản ${pkg.version}`);
    box.innerHTML = renderFooter({ withAbout: false });
    expect(box.querySelector('a')).toBeNull();
  });
});
