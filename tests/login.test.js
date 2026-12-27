// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/auth.js', () => ({ renderSignInButton: vi.fn(() => Promise.resolve()) }));
const { frame, GEAR, renderForbidden, renderLogin } = await import('../src/pages/login.js');
const { SLOGAN, sloganBar } = await import('../src/components/slogan.js');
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
    expect(el.querySelector('.auth-worker img').getAttribute('alt')).toContain('Công nhân điện');
    expect(el.querySelector('.auth-head [data-slogan]')).not.toBeNull();
    expect(el.querySelector('h1').textContent).toBe('Quản lý, đăng ký thí nghiệm định kỳ DCAT');
    expect(el.querySelector('[data-footer]').textContent).toContain('Công ty Truyền tải điện 3');
  });
  it('hướng dẫn người chưa có tài khoản', () => {
    const el = document.createElement('div');
    renderLogin(el, () => {});
    expect(el.querySelector('#gsi-button')).not.toBeNull();
    expect(el.querySelector('.auth-foot').textContent).toContain('Vẫn bấm Đăng nhập bằng Google');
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

describe('tên đơn vị trên màn đăng nhập', () => {
  it('ghi Trung tâm Sửa chữa, thí nghiệm điện 3', () => {
    const el = document.createElement('div');
    el.innerHTML = frame('');
    expect(el.querySelector('.auth-org').textContent).toBe('Trung tâm Sửa chữa, thí nghiệm điện 3');
  });
});
