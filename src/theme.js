// Giao diện do admin chọn cho mọi người dùng (Quản trị → Giao diện): 'co_dien', 'tem' ("Tem kiểm định") hoặc 'mem' ("Nổi mềm").
// Giá trị đến từ máy chủ trong kết quả 'me'; lưu localStorage để lần mở sau vẽ đúng ngay, không nháy giao diện.
export const THEMES = {
  co_dien: { ten: 'Cổ điển', mo_ta: 'Menu bên trái, ô số liệu có icon, giá treo mũ đứng đầu Tổng quan.' },
  tem: { ten: 'Tem kiểm định', mo_ta: 'Header xanh có tab ngang, số liệu tổng hợp dạng tem kiểm định có dải 12 tháng, icon phẳng.' },
  mem: { ten: 'Nổi mềm', mo_ta: 'Nền xám dịu, thẻ và menu nổi nhẹ, ô nhập lõm, icon phẳng. Cảnh báo quá hạn đứng đầu Tổng quan.' }
};
export const DEFAULT_THEME = 'co_dien';
export const THEME_EVENT = 'qldcat:theme';
const KEY = 'qldcat.theme';

const valid = (t) => (Object.prototype.hasOwnProperty.call(THEMES, t) ? t : DEFAULT_THEME);
let current = DEFAULT_THEME;
try { current = valid(localStorage.getItem(KEY)); } catch { /* không có localStorage */ }

export const getTheme = () => current;
export const isTem = () => current === 'tem';
export const isMem = () => current === 'mem';
/** Giao diện dùng icon phẳng (menu nét 2px, nút tình trạng một màu) thay cho icon nổi 3D. */
export const flatIcons = () => current !== 'co_dien';

/** Đặt giao diện cho trang. notify: báo cho khung app vẽ lại (khi admin vừa đổi). Trả về true nếu có đổi. */
export function applyTheme(t, { notify = false, doc = typeof document !== 'undefined' ? document : null } = {}) {
  const next = valid(t);
  const changed = next !== current;
  current = next;
  try { localStorage.setItem(KEY, next); } catch { /* bỏ qua */ }
  if (doc) doc.documentElement.dataset.theme = next;
  if (changed && notify && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
  return changed;
}
