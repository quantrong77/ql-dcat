import { API_URL } from './config.js';
import { getIdToken } from './auth.js';

export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export async function call(action, payload) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload, idToken: getIdToken() })
  });
  const result = await response.json();
  if (result?.ok === true) return result.data;
  if (result?.ok === false) {
    throw new ApiError(result.error?.code || 'INTERNAL', result.error?.message || 'Đã xảy ra lỗi.');
  }
  throw new ApiError('INVALID_RESPONSE', 'Phản hồi máy chủ không hợp lệ.');
}
