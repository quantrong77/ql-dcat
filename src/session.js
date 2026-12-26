import { call } from './api.js';
import { getIdToken } from './auth.js';

/** Người dùng hiện tại (kết quả action 'me'), dùng chung cho mọi trang. */
let current = null;

// Giữ kết quả 'me' trong sessionStorage một lúc (gắn với token đang dùng) để tải lại trang không phải chờ máy chủ.
// Quyền thật vẫn do máy chủ kiểm ở mỗi yêu cầu.
const ME_KEY = 'qldcat.me';
const ME_TTL_MS = 10 * 60_000;
const tokenTag = (t) => (t ? t.slice(-24) : '');

function cachedMe() {
  try {
    const hit = JSON.parse(sessionStorage.getItem(ME_KEY) || 'null');
    if (hit && hit.tag === tokenTag(getIdToken()) && Date.now() - hit.at < ME_TTL_MS) return hit.user;
  } catch { /* bỏ qua bản lưu hỏng */ }
  return null;
}

export function getUser() {
  return current;
}

export function hasPerm(perm) {
  return Boolean(current?.perms?.includes(perm));
}

export async function loadUser() {
  current = cachedMe() || await call('me');
  try { sessionStorage.setItem(ME_KEY, JSON.stringify({ tag: tokenTag(getIdToken()), at: Date.now(), user: current })); } catch { /* không lưu được thì thôi */ }
  return current;
}

/** Sửa vài trường của người dùng hiện tại (vd. giao diện admin vừa đổi) và bản lưu tạm. */
export function patchUser(patch = {}) {
  if (!current) return;
  current = { ...current, ...patch };
  try { sessionStorage.setItem(ME_KEY, JSON.stringify({ tag: tokenTag(getIdToken()), at: Date.now(), user: current })); } catch { /* không lưu được thì thôi */ }
}

export function clearUser() {
  current = null;
  try { sessionStorage.removeItem(ME_KEY); } catch { /* không có sessionStorage */ }
}

export const ROLE_LABELS = {
  ADMIN: 'Quản trị',
  KDV: 'Kiểm định viên',
  NTN: 'Người thí nghiệm',
  QLDCAT: 'Người quản lý DCAT'
};

export function roleText(roles = []) {
  return roles.map((r) => ROLE_LABELS[r] || r).join(', ');
}
