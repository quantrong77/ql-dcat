// Hướng dẫn sử dụng hiển thị ngay trong phần mềm: trang #/huong-dan và khung xem nhanh một mục.
// Nội dung lấy từ docs/HUONG_DAN_SU_DUNG.md lúc build (tải riêng khi cần), ảnh lấy từ docs/img.
import { escapeHtml as esc } from '../util/html.js';
import { renderMarkdown, sectionOf, slugify } from '../util/markdown.js';
import SIZES from 'virtual:guide-img-sizes';

export const GUIDE_HASH = '#/huong-dan';

/** Địa chỉ trong app của hướng dẫn, hoặc của một mục (theo tiêu đề trong HUONG_DAN_SU_DUNG.md). */
export const guideLink = (heading) => (heading ? `${GUIDE_HASH}/${encodeURIComponent(slugify(heading))}` : GUIDE_HASH);

const IMAGES = import.meta.glob('../../docs/img/*.png', { eager: true, query: '?url', import: 'default' });

/** Đổi "img/01-dang-nhap.png" thành { src: địa chỉ ảnh sau khi build, width, height }. */
export function guideImg(src) {
  const name = String(src).split('/').pop();
  const [width, height] = SIZES[name] || [];
  return { src: IMAGES[`../../docs/img/${name}`] || src, width, height };
}

let mdPromise = null;
/** Nội dung Markdown của hướng dẫn (tải một lần). */
export function loadGuide() {
  mdPromise ||= import('../../docs/HUONG_DAN_SU_DUNG.md?raw').then((m) => m.default).catch((err) => { mdPromise = null; throw err; });
  return mdPromise;
}

const CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

let dlg = null;
function dialogEl() {
  if (dlg?.isConnected) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'gd-dlg';
  dlg.setAttribute('aria-labelledby', 'gd-dlg-title');
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-gd-close], [data-gd-full]')) dlg.close();
  });
  document.body.append(dlg);
  return dlg;
}

/** Mở khung xem nhanh một mục hướng dẫn, không rời trang đang làm (giữ nguyên dữ liệu đang nhập). */
export async function openGuideSection(heading) {
  const d = dialogEl();
  const title = String(heading).replace(/^[\d.]+\s*/, '');
  d.innerHTML = `<div class="gd-dlg-head"><h2 id="gd-dlg-title">${esc(title)}</h2>
      <button type="button" class="gd-dlg-x" data-gd-close aria-label="Đóng hướng dẫn">${CLOSE}</button></div>
    <div class="gd-dlg-body gd-doc" data-gd-body><p role="status">Đang tải hướng dẫn…</p></div>
    <div class="gd-dlg-foot"><a class="btn btn-secondary" href="${esc(guideLink(heading))}" data-gd-full>Xem toàn bộ hướng dẫn</a>
      <button type="button" class="btn btn-primary" data-gd-close>Đóng</button></div>`;
  if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  const body = d.querySelector('[data-gd-body]');
  try {
    const part = sectionOf(await loadGuide(), heading);
    // Bỏ dòng tiêu đề mục: đã hiện ở đầu khung.
    const rest = part.split('\n').slice(1).join('\n');
    body.innerHTML = part ? renderMarkdown(rest, { img: guideImg, idPrefix: 'gdq-' }).html : '<p>Không tìm thấy mục này trong hướng dẫn.</p>';
  } catch {
    body.innerHTML = '<p role="alert">Không tải được hướng dẫn. Kiểm tra kết nối mạng rồi thử lại.</p>';
  }
  body.scrollTop = 0;
}

let bound = false;
/** Liên kết có data-guide="<tiêu đề>" mở khung xem nhanh thay vì chuyển trang. */
export function initGuideLinks(root = document) {
  if (bound) return;
  bound = true;
  root.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[data-guide]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    a.closest('details')?.removeAttribute('open');
    void openGuideSection(a.dataset.guide);
  });
}
