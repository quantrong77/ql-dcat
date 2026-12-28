// Phản hồi chung cho mọi nút phải chờ máy chủ: nút vừa bấm có vòng xoay, đầu màn hình có dòng "Đang lưu…",
// xong thì "Đã xong", lỗi thì hiện lỗi. Trang không phải tự làm gì, chỉ cần gọi API qua hàm đã bọc bởi trackBusy.
// Tải trang (có khung chờ riêng) và tải ngầm không hiện gì, vì không bắt đầu từ một nút.
import { isReadAction } from '../shared.js';

export const SHOW_MS = 250; // chờ ngắn hơn mức này thì không hiện, tránh nháy
export const SLOW_MS = 8000;
const IDLE_MS = 300; // khoảng nghỉ giữa hai lệnh nối tiếp của cùng một nút
const DONE_MS = 2000;
const ERROR_MS = 7000;

let pressed = null; // nút bấm gần nhất kể từ khi mở trang; null = chưa bấm gì
let marked = null;
let running = 0;
let wrote = false;
let error = '';
let shown = false;
let timers = [];
let box = null;

const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };

function show(kind, text) {
  if (!box?.isConnected) return;
  box.dataset.kind = kind;
  box.querySelector('[data-busy-text]').textContent = text;
}
const hide = () => { shown = false; show('', ''); };

function unmark() {
  marked?.classList.remove('is-busy');
  marked?.removeAttribute('aria-busy');
  marked = null;
}

function start(action) {
  const write = !isReadAction(action);
  const fresh = pressed?.isConnected && pressed !== marked; // vừa bấm một nút khác
  if (!running && (fresh || !marked)) { wrote = false; error = ''; }
  running += 1;
  wrote = wrote || write;
  stopTimers();
  if (fresh) {
    unmark();
    marked = pressed;
    marked.classList.add('is-busy');
    marked.setAttribute('aria-busy', 'true');
  }
  const text = wrote ? 'Đang lưu…' : 'Đang tải…';
  const open = () => { shown = true; show('wait', text); };
  if (shown && box?.dataset.kind === 'wait') open(); else later(open, SHOW_MS);
  later(() => show('wait', 'Vẫn đang xử lý, vui lòng chờ…'), SLOW_MS);
}

function stop(action, err) {
  running -= 1;
  // Lỗi khi đọc: trang tự hiện ở chỗ dữ liệu. Hết phiên: app quay về màn đăng nhập.
  if (err && !isReadAction(action) && err.code !== 'UNAUTHENTICATED') error = err.message || 'Chưa thực hiện được.';
  if (running) return;
  stopTimers();
  later(() => {
    unmark();
    if (error) { show('error', error); later(hide, ERROR_MS); } else if (wrote && shown) { show('done', 'Đã xong'); later(hide, DONE_MS); } else hide();
    shown = false;
  }, IDLE_MS);
}

/** Mở trang khác: những lệnh tải trang sau đó không tính cho nút đã bấm ở trang trước. */
export function resetBusy() { pressed = null; }

/** Bọc hàm gọi API của các trang. */
export function trackBusy(call) {
  const wrapped = async (action, payload) => {
    if (!pressed) return call(action, payload);
    start(action);
    try {
      const value = await call(action, payload);
      stop(action);
      return value;
    } catch (err) {
      stop(action, err);
      throw err;
    }
  };
  wrapped.quiet = call; // cho lần tải ngầm (shared.js)
  return wrapped;
}

/** Gắn một lần khi mở app. */
export function initBusy(doc = document) {
  box = doc.createElement('div');
  box.className = 'busy-pill';
  box.setAttribute('role', 'status');
  box.innerHTML = '<span class="busy-ic" aria-hidden="true"></span><span data-busy-text></span>';
  doc.body.append(box);
  const press = (el) => { if (el) pressed = el; };
  doc.addEventListener('click', (e) => press(e.target.closest?.('button, [data-act], [role="button"]')), true);
  doc.addEventListener('submit', (e) => press(e.submitter || e.target.querySelector('[type="submit"]')), true);
  // Chọn tệp hoặc đổi ô chọn rồi app gửi ngay: nút là nhãn "Nạp…" bọc ô tệp.
  doc.addEventListener('change', (e) => press(e.target.closest?.('label.btn') || e.target), true);
}
