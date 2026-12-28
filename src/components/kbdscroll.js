// Vùng cuộn dùng được bằng bàn phím: bảng rộng, khung hướng dẫn chỉ nhận Tab khi thật sự phải cuộn
// và bên trong không có gì để Tab tới (WCAG 2.1.1). Khung chỉ có chữ thì mũi tên không cuộn được nếu thiếu bước này.
const AREAS = '.admin-table-wrap, .gd-table, .gd-dlg-body';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Tên đọc cho trình đọc màn hình: theo tiêu đề của phần chứa vùng cuộn. */
function areaName(box) {
  if (box.matches('.gd-dlg-body')) return 'Nội dung hướng dẫn';
  const h = box.closest('section, .kh-dkt, details')?.querySelector('h2, h3, h4, summary');
  const text = h?.textContent.trim();
  return text ? `Bảng ${text}` : 'Bảng dữ liệu';
}

export function markScrollAreas(root = document) {
  root.querySelectorAll(AREAS).forEach((box) => {
    const scrolls = box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1;
    const need = scrolls && !box.querySelector(FOCUSABLE);
    const marked = box.hasAttribute('data-kbd-scroll');
    if (need && !marked) {
      box.setAttribute('data-kbd-scroll', '');
      box.setAttribute('tabindex', '0');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', areaName(box));
    } else if (!need && marked && box !== document.activeElement) {
      ['data-kbd-scroll', 'tabindex', 'role', 'aria-label'].forEach((a) => box.removeAttribute(a));
    }
  });
}

let started = false;
/** Theo dõi trang vẽ lại, khung mở ra và đổi cỡ màn hình; gộp nhiều thay đổi vào một lần tính. */
export function initScrollAreas() {
  if (started) return;
  started = true;
  let queued = 0;
  const queue = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; markScrollAreas(); }); };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] });
  window.addEventListener('resize', queue);
  queue();
}
