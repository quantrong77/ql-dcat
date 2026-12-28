// Tải trước dữ liệu của các trang: lúc rảnh sau khi đăng nhập, và khi rê chuột/chạm vào liên kết trang.
import { parseRoute } from './router.js';
import { prefetch } from './shared.js';

/** Lệnh đọc mỗi trang gọi khi mở (giữ khớp với render của từng trang). */
export const ROUTE_DATA = {
  dashboard: ['danhmuc.get', 'kehoach.due', 'thongke.data', 'bienban.list', 'dot.list'],
  thietbi: ['danhmuc.get', 'dungcu.list'],
  kehoach: ['danhmuc.get', 'kehoach.due', 'dot.list'],
  banhanh: ['danhmuc.get', 'bienban.list', 'dungcu.list'],
  giaycn: ['danhmuc.get', 'giaycn.list', 'bienban.list'],
  tieuchuan: ['danhmuc.get', 'tieuchuan.list'],
  quantri: ['danhmuc.get', 'users.list', 'phancong.list', 'yeucau.list']
};
/** Trang tải trước lúc rảnh (hay mở nhất). */
const IDLE_ROUTES = ['dashboard', 'thietbi', 'kehoach', 'banhanh'];

export function prefetchRoute(call, name, canOpen = () => true) {
  if (!ROUTE_DATA[name] || !canOpen(name)) return;
  ROUTE_DATA[name].forEach((a) => prefetch(call, a));
}

export function prefetchIdle(call, canOpen, win = window) {
  const run = () => IDLE_ROUTES.forEach((n) => prefetchRoute(call, n, canOpen));
  if (win.requestIdleCallback) win.requestIdleCallback(run, { timeout: 4000 });
  else win.setTimeout(run, 1500);
}

/** Rê chuột, đưa phím Tab tới, hoặc chạm vào liên kết "#/…" thì tải trước trang đó. */
export function bindPrefetchLinks(root, call, canOpen) {
  const onIntent = (e) => {
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a) return;
    prefetchRoute(call, parseRoute(a.getAttribute('href')).name, canOpen);
  };
  root.addEventListener('pointerover', onIntent);
  root.addEventListener('focusin', onIntent);
  root.addEventListener('touchstart', onIntent, { passive: true });
}
