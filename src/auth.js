import { GOOGLE_CLIENT_ID } from './config.js';

// ID token Google sống ~1 giờ; giữ trong sessionStorage (mất khi đóng tab), không dùng localStorage.
const KEY = 'qldcat.idToken';
const SKEW_MS = 60_000;
const GSI_SRC = 'https://accounts.google.com/gsi/client';

/** Giải mã phần payload của JWT (không kiểm chữ ký — máy chủ mới là nơi xác thực). */
export function decodeJwt(token) {
  try {
    const part = token.split('.')[1];
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function getIdToken() {
  const token = sessionStorage.getItem(KEY);
  if (!token) return null;
  const claims = decodeJwt(token);
  if (!claims || !claims.exp || claims.exp * 1000 < Date.now() + SKEW_MS) {
    sessionStorage.removeItem(KEY);
    return null;
  }
  return token;
}

export function setIdToken(token) {
  sessionStorage.setItem(KEY, token);
}

export function clearIdToken() {
  sessionStorage.removeItem(KEY);
}

let gsiPromise;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  gsiPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gsiPromise = null; reject(new Error('Không tải được dịch vụ đăng nhập Google.')); };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

/** Vẽ nút "Đăng nhập bằng Google" vào el; gọi onSignedIn() khi có token. */
export async function renderSignInButton(el, onSignedIn) {
  if (!GOOGLE_CLIENT_ID) throw new Error('Ứng dụng chưa cấu hình Google Client ID.');
  await loadGsi();
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (response) => {
      if (response?.credential) {
        setIdToken(response.credential);
        onSignedIn();
      }
    },
    auto_select: true,
    cancel_on_tap_outside: false,
    use_fedcm_for_prompt: true
  });
  window.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', locale: 'vi', width: 280 });
  window.google.accounts.id.prompt();
}

export function signOut() {
  clearIdToken();
  window.google?.accounts?.id?.disableAutoSelect();
}
