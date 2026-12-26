import { API_URL } from './config.js';
import { clearIdToken, getIdToken } from './auth.js';

export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

/** Sự kiện phát ra khi máy chủ báo phiên hết hạn: main.js lắng nghe để quay về màn đăng nhập. */
export const AUTH_EXPIRED_EVENT = 'qldcat:auth-expired';

/*
 * Mỗi lần gọi Apps Script tốn thời gian khởi động, xác thực, mở bảng tính. Vì vậy các lệnh call() phát ra
 * cùng lúc (cùng một lượt vẽ trang) được gộp thành MỘT yêu cầu 'batch'; lệnh đọc trùng nhau chỉ gửi một lần.
 * Một lệnh đơn lẻ vẫn gửi như cũ.
 */
const BATCH_MAX = 12;
const SHAREABLE = /^(me|ping)$|\.(get|list|due|data|all|stats)$/;
let queue = null;

const invalid = () => new ApiError('INVALID_RESPONSE', 'Phản hồi máy chủ không hợp lệ.');

async function post(body) {
  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      // text/plain tránh preflight CORS mà Apps Script không hỗ trợ.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
  } catch {
    throw new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  try {
    return await response.json();
  } catch {
    throw invalid();
  }
}

/** Đổi một kết quả { ok, data | error } thành giá trị hoặc ApiError. */
function outcome(result, expired) {
  if (result?.ok === true) return { value: result.data };
  if (result?.ok === false) {
    const code = result.error?.code || 'INTERNAL';
    if (code === 'UNAUTHENTICATED') expired.hit = true;
    return { error: new ApiError(code, result.error?.message || 'Đã xảy ra lỗi.') };
  }
  return { error: invalid() };
}

function deliver(group, out) {
  group.waiters.forEach((w) => (out.error ? w.reject(out.error) : w.resolve(out.value)));
}

async function send(groups, expired) {
  const idToken = getIdToken();
  if (groups.length === 1) {
    const [g] = groups;
    deliver(g, outcome(await post({ action: g.action, payload: g.payload, idToken }), expired));
    return;
  }
  const res = await post({ action: 'batch', calls: groups.map((g) => ({ action: g.action, payload: g.payload })), idToken });
  if (res?.ok === true && Array.isArray(res.data) && res.data.length === groups.length) {
    groups.forEach((g, i) => deliver(g, outcome(res.data[i], expired)));
    return;
  }
  // Máy chủ cũ chưa có 'batch': gửi lần lượt từng lệnh.
  if (res?.ok === false && res.error?.code === 'UNKNOWN_ACTION') {
    await Promise.all(groups.map((g) => send([g], expired).catch((e) => deliver(g, { error: e }))));
    return;
  }
  const out = outcome(res?.ok === true ? { ok: false, error: { code: 'INVALID_RESPONSE', message: invalid().message } } : res, expired);
  groups.forEach((g) => deliver(g, out));
}

async function flush() {
  const items = queue;
  queue = null;
  const groups = [];
  const byKey = new Map();
  items.forEach((it) => {
    const key = SHAREABLE.test(it.action) ? `${it.action}|${JSON.stringify(it.payload ?? null)}` : null;
    if (key && byKey.has(key)) { byKey.get(key).waiters.push(it); return; }
    const g = { action: it.action, payload: it.payload, waiters: [it] };
    if (key) byKey.set(key, g);
    groups.push(g);
  });
  const expired = { hit: false };
  const chunks = [];
  for (let i = 0; i < groups.length; i += BATCH_MAX) chunks.push(groups.slice(i, i + BATCH_MAX));
  await Promise.all(chunks.map((c) => send(c, expired).catch((e) => c.forEach((g) => deliver(g, { error: e })))));
  if (expired.hit) {
    clearIdToken();
    window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
  }
}

export function call(action, payload) {
  return new Promise((resolve, reject) => {
    if (!queue) {
      queue = [];
      setTimeout(flush, 0);
    }
    queue.push({ action, payload, resolve, reject });
  });
}
