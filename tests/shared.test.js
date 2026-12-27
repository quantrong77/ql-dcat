import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cachedRead, clearShared, FRESH_MS, getDanhMuc, onDataChange, prefetch, STALE_MS, trackingCall } from '../src/shared.js';
import { bindPrefetchLinks, prefetchRoute, ROUTE_DATA } from '../src/prefetch.js';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('nhớ dữ liệu đọc (shared.js)', () => {
  beforeEach(() => { clearShared(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-27T08:00:00Z')); });
  afterEach(() => vi.useRealTimers());

  it('trong thời gian còn mới thì không gọi lại máy chủ', async () => {
    const call = vi.fn(async () => ({ n: 1 }));
    const pc = trackingCall(call);
    expect(await pc('dungcu.list')).toEqual({ n: 1 });
    vi.setSystemTime(Date.now() + FRESH_MS - 1);
    expect(await pc('dungcu.list')).toEqual({ n: 1 });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('nhớ theo tham số', async () => {
    const call = vi.fn(async (a, p) => p);
    const pc = trackingCall(call);
    await pc('kehoach.due', { y: 1 }); await pc('kehoach.due', { y: 2 }); await pc('kehoach.due', { y: 1 });
    expect(call).toHaveBeenCalledTimes(2);
  });

  it('trả bản sao: trang sửa dữ liệu không làm hỏng bản nhớ', async () => {
    const pc = trackingCall(async () => ({ rows: [1, 2] }));
    const a = await pc('dungcu.list'); a.rows.push(3);
    expect((await pc('dungcu.list')).rows).toEqual([1, 2]);
  });

  it('cũ hơn FRESH_MS: trả bản nhớ ngay, tải ngầm, báo khi dữ liệu khác', async () => {
    let v = 1;
    const call = vi.fn(async () => ({ v }));
    const seen = [];
    const off = onDataChange((k) => seen.push(k));
    const pc = trackingCall(call);
    await pc('bienban.list');
    vi.setSystemTime(Date.now() + FRESH_MS + 1);
    v = 2;
    expect(await pc('bienban.list')).toEqual({ v: 1 });
    await flush();
    expect(call).toHaveBeenCalledTimes(2);
    expect(seen).toEqual(['bienban.list|']);
    expect(await pc('bienban.list')).toEqual({ v: 2 });
    off();
  });

  it('tải ngầm ra dữ liệu như cũ thì không báo', async () => {
    const seen = [];
    const off = onDataChange((k) => seen.push(k));
    const pc = trackingCall(async () => ({ v: 1 }));
    await pc('dot.list');
    vi.setSystemTime(Date.now() + FRESH_MS + 1);
    await pc('dot.list'); await flush();
    expect(seen).toEqual([]);
    off();
  });

  it('quá STALE_MS thì chờ tải mới', async () => {
    let v = 1;
    const pc = trackingCall(async () => ({ v }));
    await pc('dot.list');
    vi.setSystemTime(Date.now() + STALE_MS + 1);
    v = 2;
    expect(await pc('dot.list')).toEqual({ v: 2 });
  });

  it('thao tác ghi xóa bản nhớ (kể cả khi ghi lỗi)', async () => {
    let v = 1;
    const call = vi.fn(async (a) => { if (a === 'dungcu.save') throw new Error('x'); return { v }; });
    const pc = trackingCall(call);
    await pc('dungcu.list');
    v = 2;
    await expect(pc('dungcu.save', {})).rejects.toThrow('x');
    expect(await pc('dungcu.list')).toEqual({ v: 2 });
  });

  it('lệnh đọc khác (chi tiết, PDF) không xóa bản nhớ', async () => {
    const call = vi.fn(async () => ({}));
    const pc = trackingCall(call);
    await pc('dungcu.list'); await pc('dungcu.detail', { id: 'x' }); await pc('dungcu.list');
    expect(call.mock.calls.filter(([a]) => a === 'dungcu.list')).toHaveLength(1);
  });

  it('đang tải mà bị xóa bản nhớ thì không ghi lại dữ liệu cũ', async () => {
    let release;
    const call = vi.fn((a) => (a === 'dungcu.list' && !release ? new Promise((r) => { release = () => r({ v: 'cũ' }); }) : Promise.resolve({ v: 'mới' })));
    const p = cachedRead(call, 'dungcu.list');
    clearShared();
    release(); await p;
    expect(await cachedRead(call, 'dungcu.list')).toEqual({ v: 'mới' });
  });

  it('lỗi không được nhớ', async () => {
    let fail = true;
    const pc = trackingCall(async () => { if (fail) throw new Error('mạng'); return 1; });
    await expect(pc('danhmuc.get')).rejects.toThrow('mạng');
    fail = false;
    expect(await pc('danhmuc.get')).toBe(1);
  });

  it('getDanhMuc qua hàm đã bọc không tự chờ chính nó, và ghi nhận lệnh trang dùng', async () => {
    const keys = [];
    const call = vi.fn(async () => ({ donViQl: [] }));
    const pc = trackingCall(call, { onRead: (k) => keys.push(k) });
    expect(await getDanhMuc(pc)).toEqual({ donViQl: [] });
    expect(await pc('danhmuc.get')).toEqual({ donViQl: [] });
    expect(call).toHaveBeenCalledTimes(1);
    expect(keys).toEqual(['danhmuc.get|', 'danhmuc.get|']);
  });

  it('tải trước không báo lỗi và không gọi lại khi còn mới', async () => {
    const call = vi.fn(async (a) => { if (a === 'users.list') throw new Error('FORBIDDEN'); return 1; });
    prefetch(call, 'users.list'); prefetch(call, 'dot.list'); await flush();
    prefetch(call, 'dot.list'); await flush();
    expect(call.mock.calls.filter(([a]) => a === 'dot.list')).toHaveLength(1);
  });
});

describe('tải trước theo trang (prefetch.js)', () => {
  beforeEach(() => clearShared());

  it('chỉ tải trang được phép mở', async () => {
    const call = vi.fn(async () => 1);
    prefetchRoute(call, 'quantri', () => false);
    prefetchRoute(call, 'thietbi', () => true);
    await flush();
    expect(call.mock.calls.map(([a]) => a).sort()).toEqual([...ROUTE_DATA.thietbi].sort());
  });

  it('rê chuột vào liên kết trang thì tải trước', async () => {
    const call = vi.fn(async () => 1);
    const root = document.createElement('div');
    root.innerHTML = '<a href="#/ke-hoach">Kế hoạch</a>';
    bindPrefetchLinks(root, call, () => true);
    root.querySelector('a').dispatchEvent(new Event('pointerover', { bubbles: true }));
    await flush();
    expect(call.mock.calls.map(([a]) => a).sort()).toEqual([...ROUTE_DATA.kehoach].sort());
  });
});
