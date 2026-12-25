import { call } from './api.js';

/** Người dùng hiện tại (kết quả action 'me'), dùng chung cho mọi trang. */
let current = null;

export function getUser() {
  return current;
}

export function hasPerm(perm) {
  return Boolean(current?.perms?.includes(perm));
}

export async function loadUser() {
  current = await call('me');
  return current;
}

export function clearUser() {
  current = null;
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
