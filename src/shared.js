// Nhớ dữ liệu đọc trong bộ nhớ của tab trình duyệt để chuyển trang không phải chờ máy chủ (~1,5 giây mỗi lần).
// - Trong FRESH_MS: trả bản đã nhớ, không gọi máy chủ.
// - Từ FRESH_MS tới STALE_MS: trả bản đã nhớ ngay, đồng thời tải lại ngầm; dữ liệu khác thì báo onDataChange.
// - Quá STALE_MS: tải lại như thường.
// Mọi thao tác ghi (lệnh không nằm trong READS/PASS) đều xóa toàn bộ bản nhớ, nên sau khi lưu luôn thấy dữ liệu mới.
// Đăng xuất hoặc hết phiên cũng xóa (clearShared trong main.js). Không ghi gì xuống đĩa.

export const FRESH_MS = 30_000;
export const STALE_MS = 10 * 60_000;

/** Lệnh đọc được nhớ (theo lệnh + tham số). */
const READS = new Set([
  'danhmuc.get', 'danhmuc.all', 'dungcu.list', 'dungcu.nghidoima', 'bienban.list', 'giaycn.list', 'kehoach.due', 'thongke.data', 'dot.list',
  'tieuchuan.list', 'users.list', 'phancong.list', 'yeucau.list', 'cauhinh.get', 'template.list'
]);
/** Lệnh đọc khác: không nhớ, cũng không làm mất bản nhớ. */
const PASS = new Set(['me', 'ping', 'bienban.get', 'dungcu.detail', 'dungcu.gop.xem', 'template.get', 'bienban.pdf', 'doc.toPdf', 'tieuchuan.file', 'admin.stats', 'biendong.list', 'dangky.get', 'taikhoan.trangthai']);
/** Ghi biên bản xong thì header phải đếm lại số "Đang nhập". */
const CHANGES_BIENBAN = /^(bienban\.(save|delete|issue|signed|import|dontrung)|dexuat\.(save|reply)|giaycn\.(issue|trangthai|reissue|save|delete))$/;

const cache = new Map();
const bbListeners = new Set();
const dataListeners = new Set();
let gen = 0;

const keyOf = (action, payload) => `${action}|${payload === undefined ? '' : JSON.stringify(payload)}`;
const clone = (v) => (v === undefined || v === null ? v : structuredClone(v));

export const isCachedRead = (action) => READS.has(action);
export const isReadAction = (action) => READS.has(action) || PASS.has(action);

function emitData(key) {
  dataListeners.forEach((fn) => { try { fn(key); } catch { /* bỏ qua lỗi của người nghe */ } });
}

function load(call, action, payload, key) {
  const g = gen;
  const promise = call(action, payload).then((value) => {
    if (g !== gen) return value; // bản nhớ đã bị xóa trong lúc tải: không ghi lại dữ liệu cũ
    const json = JSON.stringify(value ?? null);
    const prev = cache.get(key);
    cache.set(key, { at: Date.now(), value, json, pending: null });
    if (prev?.json !== undefined && prev.json !== json) emitData(key);
    return value;
  }, (err) => {
    const cur = cache.get(key);
    if (g === gen && cur) { if (cur.json === undefined) cache.delete(key); else cur.pending = null; }
    throw err;
  });
  const cur = cache.get(key);
  if (cur) cur.pending = promise; else cache.set(key, { at: 0, pending: promise });
  return promise;
}

/** Đọc có nhớ. force = bỏ qua bản nhớ. */
export function cachedRead(call, action, payload, { force = false } = {}) {
  const key = keyOf(action, payload);
  const hit = cache.get(key);
  const age = hit?.json !== undefined ? Date.now() - hit.at : Infinity;
  if (!force && age < FRESH_MS) return Promise.resolve(clone(hit.value));
  if (!force && age < STALE_MS) {
    if (!hit.pending) load(call.quiet || call, action, payload, key).catch(() => { /* lỗi tải ngầm: giữ bản cũ */ });
    return Promise.resolve(clone(hit.value));
  }
  if (!force && hit?.pending) return hit.pending.then(clone);
  return load(call, action, payload, key).then(clone);
}

/** Tải trước vào bản nhớ, không báo lỗi (ví dụ tài khoản không có quyền đọc). */
export function prefetch(call, action, payload) {
  const hit = cache.get(keyOf(action, payload));
  if (hit?.pending || (hit?.json !== undefined && Date.now() - hit.at < FRESH_MS)) return;
  cachedRead(call, action, payload).catch(() => {});
}

/** Hàm gọi đã bọc bởi trackingCall có .read (tránh nhớ hai lớp chờ lẫn nhau). */
const readVia = (call, action, force) => (call.read ? call.read(action, undefined, { force }) : cachedRead(call, action, undefined, { force }));
export const getBienBanList = (call, force = false) => readVia(call, 'bienban.list', force);
export const getDanhMuc = (call, force = false) => readVia(call, 'danhmuc.get', force);

export function clearShared() {
  gen += 1;
  cache.clear();
}

/** Báo khi danh sách biên bản đổi (sau khi lưu, xóa, ban hành…). */
export function onBienBanChange(fn) {
  bbListeners.add(fn);
  return () => bbListeners.delete(fn);
}

/** Báo khi tải ngầm thấy dữ liệu khác bản đang hiện; fn nhận khóa "lệnh|tham số". */
export function onDataChange(fn) {
  dataListeners.add(fn);
  return () => dataListeners.delete(fn);
}

/** Bọc hàm gọi API: đọc thì dùng bản nhớ, ghi thì xóa bản nhớ (và báo header nếu là biên bản). */
export function trackingCall(call, { onRead } = {}) {
  const read = (action, payload, opts) => {
    onRead?.(keyOf(action, payload));
    return cachedRead(call, action, payload, opts);
  };
  const wrapped = async (action, payload) => {
    if (READS.has(action)) return read(action, payload);
    if (PASS.has(action)) return call(action, payload);
    try {
      return await call(action, payload);
    } finally {
      clearShared();
      if (CHANGES_BIENBAN.test(action)) bbListeners.forEach((fn) => { try { fn(); } catch { /* bỏ qua */ } });
    }
  };
  wrapped.read = read;
  return wrapped;
}
