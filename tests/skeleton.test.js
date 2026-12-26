// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { pageSkeleton, skeleton } from '../src/components/skeleton.js';

describe('khung chờ', () => {
  it('giữ câu thông báo cho trình đọc màn hình, khối xám ẩn', () => {
    const box = document.createElement('div');
    box.innerHTML = skeleton('table', 'Đang tải <danh sách>…', 3);
    const st = box.querySelector('[role="status"]');
    expect(st.getAttribute('aria-busy')).toBe('true');
    expect(st.querySelector('.sr-only').textContent).toBe('Đang tải <danh sách>…');
    expect(st.querySelector('.skel-body').getAttribute('aria-hidden')).toBe('true');
    expect(box.querySelectorAll('.skel-row')).toHaveLength(3);
  });
  it('ghép nhiều hình và có tiêu đề trang', () => {
    const box = document.createElement('div');
    box.innerHTML = pageSkeleton('Thiết bị', ['tiles', 'table'], 'Đang tải…', 2);
    expect(box.querySelector('h1').textContent).toBe('Thiết bị');
    expect(box.querySelectorAll('.skel-tile')).toHaveLength(2);
    expect(box.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(skeleton('khong-co')).toContain('skel-lines-block');
    box.innerHTML = skeleton(['tiles:3', 'table'], 'x', 5);
    expect(box.querySelectorAll('.skel-tile')).toHaveLength(3);
    expect(box.querySelectorAll('.skel-row')).toHaveLength(5);
  });
});
