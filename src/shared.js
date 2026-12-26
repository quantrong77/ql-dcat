// Dữ liệu đọc chung cho thanh header và các trang (danh sách biên bản, danh mục),
// giữ tạm trong bộ nhớ một lúc để chuyển trang không phải gọi lại máy chủ.
const TTL_MS = 60_000;
const cache = new Map();
const listeners = new Set();

/** Ghi biên bản xong thì danh sách biên bản (và số "Đang nhập") phải tải lại. */
const CHANGES_BIENBAN = /^(bienban\.(save|delete|issue|signed|import)|dexuat\.(save|reply)|giaycn\.issue)$/;

function cached(key, load, force = false) {
  const hit = cache.get(key);
  if (!force && hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = load().catch((e) => { cache.delete(key); throw e; });
  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export const getBienBanList = (call, force = false) => cached('bienban.list', () => call('bienban.list'), force);
export const getDanhMuc = (call, force = false) => cached('danhmuc.get', () => call('danhmuc.get'), force);

export function clearShared() {
  cache.clear();
}

/** Báo khi danh sách biên bản đổi (sau khi lưu, xóa, ban hành…). */
export function onBienBanChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Bọc hàm gọi API: thao tác ghi biên bản xong thì bỏ bản tạm và báo cho header. */
export function trackingCall(call) {
  return async (action, payload) => {
    const out = await call(action, payload);
    if (CHANGES_BIENBAN.test(action)) {
      cache.delete('bienban.list');
      listeners.forEach((fn) => { try { fn(); } catch { /* bỏ qua lỗi của người nghe */ } });
    }
    return out;
  };
}
