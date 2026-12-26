// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/auth.js', () => ({ renderSignInButton: vi.fn(() => Promise.resolve()) }));
const { frame, GEAR, renderForbidden, renderLogin } = await import('../src/pages/login.js');
const { SLOGAN, sloganBar } = await import('../src/components/slogan.js');
const { workerSvg } = await import('../src/components/worker.js');
const { renderTopbar } = await import('../src/components/topbar.js');

describe('câu khẩu hiệu chạy', () => {
  it('chỉ một dòng chạy, trình đọc màn hình đọc một lần', () => {
    const el = document.createElement('div');
    el.innerHTML = sloganBar('tb-mq');
    const bar = el.querySelector('[data-slogan]');
    expect(bar.className).toBe('mq tb-mq');
    expect(bar.querySelector('.mq-track').textContent).toBe(SLOGAN);
    expect(bar.querySelector('.mq-track').getAttribute('aria-hidden')).toBe('true');
    expect(bar.querySelector('.sr-only').textContent).toBe(SLOGAN);
    expect(bar.textContent.split(SLOGAN).length - 1).toBe(2);
  });
  it('có trên header mọi trang', () => {
    expect(renderTopbar('thietbi', { email: 'a@example.com', roles: ['KDV'], scope: '*' })).toContain('data-slogan');
  });
});

describe('màn đăng nhập', () => {
  it('có hình công nhân, khẩu hiệu và danh sách trang bị', () => {
    const el = document.createElement('div');
    el.innerHTML = frame('<p>x</p>');
    expect(el.querySelector('.auth-slogan').textContent).toBe(SLOGAN);
    expect(el.querySelectorAll('.auth-gear li')).toHaveLength(GEAR.length);
    expect(el.querySelector('.auth-worker svg').getAttribute('role')).toBe('img');
    expect(el.querySelector('.auth-head [data-slogan]')).not.toBeNull();
    expect(el.querySelector('h1').textContent).toBe('Quản lý dụng cụ an toàn');
  });
  it('mỗi hình công nhân có mã gradient riêng', () => {
    const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    const a = ids(workerSvg()); const b = ids(workerSvg());
    expect(a.length).toBeGreaterThan(5);
    expect(a.some((id) => b.includes(id))).toBe(false);
  });
  it('hướng dẫn người chưa có tài khoản', () => {
    const el = document.createElement('div');
    renderLogin(el, () => {});
    expect(el.querySelector('#gsi-button')).not.toBeNull();
    expect(el.querySelector('.auth-foot').textContent).toContain('quản trị viên');
  });
  it('màn chưa được cấp quyền giữ nút đăng nhập tài khoản khác', () => {
    const el = document.createElement('div');
    const out = vi.fn();
    renderForbidden(el, 'Chưa được cấp quyền', out);
    el.querySelector('#btn-signout').click();
    expect(out).toHaveBeenCalled();
    expect(el.querySelector('.auth-worker')).not.toBeNull();
  });
});
