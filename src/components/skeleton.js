// Khung chờ khi đang tải (đợt D): khối xám giữ chỗ đúng hình dạng nội dung sắp hiện, thay cho dòng "Đang tải…".
// Trình đọc màn hình vẫn nghe câu thông báo (sr-only, role=status); các khối xám aria-hidden.
import { escapeHtml as esc } from '../util/html.js';

const bar = (w, cls = '') => `<span class="skel-bar${cls ? ' ' + cls : ''}" style="width:${w}"></span>`;
const WIDTHS = ['92%', '78%', '85%', '70%', '88%', '74%', '81%', '66%'];

const SHAPES = {
  /** Bảng: dòng tiêu đề + n dòng. */
  table: (n = 6) => `<div class="skel-table">${bar('100%', 'skel-head')}${Array.from({ length: n }, (_, i) => `<div class="skel-row">${bar('8%')}${bar(Math.round(parseFloat(WIDTHS[i % 8]) * 0.45) + '%')}${bar('18%')}${bar('14%')}</div>`).join('')}</div>`,
  /** Ô số liệu (Tổng quan, Thiết bị). */
  tiles: (n = 4) => `<div class="skel-tiles">${Array.from({ length: n }, () => `<div class="skel-tile">${bar('46%')}${bar('30%', 'skel-big')}</div>`).join('')}</div>`,
  /** Danh sách thẻ. */
  cards: (n = 4) => `<div class="skel-cards">${Array.from({ length: n }, (_, i) => `<div class="skel-card"><span class="skel-dot"></span><span class="skel-lines">${bar(WIDTHS[i % 8])}${bar('48%', 'skel-thin')}</span></div>`).join('')}</div>`,
  /** Đoạn văn / khối nhỏ. */
  lines: (n = 3) => `<div class="skel-lines-block">${Array.from({ length: n }, (_, i) => bar(WIDTHS[i % 8])).join('')}</div>`,
  /** Biểu đồ / giá nón. */
  chart: () => '<div class="skel-chart"><span class="skel-block"></span></div>'
};

/**
 * skeleton('table', 'Đang tải danh sách dụng cụ…', 8) hoặc skeleton(['tiles:4', 'table'], …, 6)
 * Giữ nguyên câu thông báo cho trình đọc màn hình và cho test (textContent chứa label).
 */
export function skeleton(shape = 'lines', label = 'Đang tải…', n) {
  const shapes = Array.isArray(shape) ? shape : [shape];
  // 'tiles:5' = hình tiles với 5 khối; không ghi số thì dùng n.
  const body = shapes.map((s) => {
    const [name, k] = String(s).split(':');
    return (SHAPES[name] || SHAPES.lines)(k ? Number(k) : n);
  }).join('');
  return `<div class="skel" role="status" aria-busy="true"><span class="sr-only">${esc(label)}</span><div class="skel-body" aria-hidden="true">${body}</div></div>`;
}

/** Tiêu đề trang + khung chờ. */
export const pageSkeleton = (title, shape, label, n) => `<section class="page"><h1>${esc(title)}</h1>${skeleton(shape, label, n)}</section>`;
