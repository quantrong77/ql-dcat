// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { initBackToTop } from '../src/components/backtotop.js';

describe('nút về đầu trang', () => {
  it('ẩn ở đầu trang, hiện khi cuộn xuống, bấm thì cuộn lên và đưa tiêu điểm về tiêu đề', () => {
    document.body.innerHTML = '<section id="page-content"><h1>Thiết bị</h1></section>';
    window.scrollTo = vi.fn();
    const btn = initBackToTop(window);
    expect(btn.getAttribute('aria-label')).toBe('Về đầu trang');
    expect(btn.hidden).toBe(true);
    Object.defineProperty(window, 'scrollY', { value: 900, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    expect(btn.hidden).toBe(false);
    btn.click();
    expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
    expect(document.activeElement.tagName).toBe('H1');
    expect(initBackToTop(window)).toBe(btn);
    expect(document.querySelectorAll('[data-btt]')).toHaveLength(1);
  });
});
