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

export async function call(action, payload) {
  let response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      // text/plain tránh preflight CORS mà Apps Script không hỗ trợ.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload, idToken: getIdToken() })
    });
  } catch {
    throw new ApiError('NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError('INVALID_RESPONSE', 'Phản hồi máy chủ không hợp lệ.');
  }
  if (result?.ok === true) return result.data;
  if (result?.ok === false) {
    const code = result.error?.code || 'INTERNAL';
    if (code === 'UNAUTHENTICATED') {
      clearIdToken();
      window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(code, result.error?.message || 'Đã xảy ra lỗi.');
  }
  throw new ApiError('INVALID_RESPONSE', 'Phản hồi máy chủ không hợp lệ.');
}
