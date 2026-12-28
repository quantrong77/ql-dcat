// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

let mod; let btn; let pill; let resolve; let reject;
const net = vi.fn(() => new Promise((a, b) => { resolve = a; reject = b; }));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  document.body.innerHTML = '<button class="btn">Lưu</button>';
  mod = await import('../src/components/busy.js');
  mod.initBusy();
  btn = document.querySelector('button');
  pill = document.querySelector('.busy-pill');
});
const wait = (ms) => vi.advanceTimersByTimeAsync(ms);

describe('phản hồi khi chờ máy chủ', () => {
  it('bấm nút lưu: nút xoay, hiện Đang lưu, chờ lâu, rồi Đã xong', async () => {
    const call = mod.trackBusy(net);
    btn.click();
    const p = call('bienban.save', {});
    expect(btn.classList.contains('is-busy')).toBe(true);
    expect(pill.textContent).toBe('');
    await wait(300);
    expect(pill.textContent).toBe('Đang lưu…');
    await wait(8000);
    expect(pill.textContent).toContain('Vẫn đang xử lý');
    resolve('ok');
    expect(await p).toBe('ok');
    await wait(300);
    expect(btn.classList.contains('is-busy')).toBe(false);
    expect(pill.textContent).toBe('Đã xong');
    await wait(2000);
    expect(pill.textContent).toBe('');
  });

  it('lưu lỗi thì hiện lý do và lỗi vẫn tới trang', async () => {
    const call = mod.trackBusy(net);
    btn.click();
    const p = call('dungcu.save', {});
    reject(new Error('Mã hiệu đã có.'));
    await expect(p).rejects.toThrow('Mã hiệu đã có.');
    await wait(300);
    expect(pill.dataset.kind).toBe('error');
    expect(pill.textContent).toBe('Mã hiệu đã có.');
  });

  it('đọc dữ liệu thì không báo Đã xong; tải trang và tải ngầm không hiện gì', async () => {
    const call = mod.trackBusy(net);
    btn.click();
    const p = call('dungcu.list');
    await wait(300);
    expect(pill.textContent).toBe('Đang tải…');
    resolve([]); await p; await wait(300);
    expect(pill.textContent).toBe('');
    mod.resetBusy();
    call('dungcu.list');
    await wait(1000);
    expect(pill.textContent).toBe('');
    expect(call.quiet).toBe(net);
  });

  it('bấm ngay nút khác khi nút trước vừa xong: nút mới xoay, nút cũ thôi', async () => {
    const call = mod.trackBusy(net);
    btn.click();
    const a = call('bienban.save', {}); resolve({}); await a;
    btn.insertAdjacentHTML('afterend', '<button class="btn" id="b2">Xóa</button>');
    const b2 = document.querySelector('#b2');
    b2.click();
    call('bienban.delete', {});
    expect(b2.classList.contains('is-busy')).toBe(true);
    expect(btn.classList.contains('is-busy')).toBe(false);
    await wait(300);
    expect(pill.textContent).toBe('Đang lưu…');
  });

  it('nhiều lệnh nối tiếp của một nút là một lần chờ', async () => {
    const call = mod.trackBusy(net);
    btn.click();
    const a = call('template.get', {}); await wait(300);
    resolve({}); await a;
    const b = call('bienban.issue', {});
    expect(btn.classList.contains('is-busy')).toBe(true);
    expect(pill.textContent).toBe('Đang lưu…');
    resolve({}); await b; await wait(300);
    expect(pill.textContent).toBe('Đã xong');
  });
});
