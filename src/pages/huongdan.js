// Trang Hướng dẫn sử dụng: mục lục bên trái (trên điện thoại là danh sách gập), nội dung đầy đủ bên phải.
// #/huong-dan/<neo> mở thẳng tới một mục.
import { escapeHtml as esc } from '../util/html.js';
import { renderMarkdown } from '../util/markdown.js';
import { GUIDE_HASH, guideImg, loadGuide } from '../components/guide.js';

const ID = 'hd-';

function tocHtml(toc) {
  return toc.map((t) => `<li class="gd-toc-${t.level}"><a href="${GUIDE_HASH}/${encodeURIComponent(t.id.slice(ID.length))}" data-gd-to="${esc(t.id)}">${esc(t.text)}</a></li>`).join('');
}

function mark(el, id) {
  el.querySelectorAll('[data-gd-to]').forEach((a) => {
    const on = a.dataset.gdTo === id;
    if (on === a.hasAttribute('aria-current')) return;
    a.toggleAttribute('aria-current', on);
    // Giữ mục đang đọc trong khung mục lục (chỉ cuộn khung mục lục, không cuộn trang).
    const box = a.closest('.gd-toc');
    if (on && box) {
      const r = a.getBoundingClientRect(); const br = box.getBoundingClientRect();
      if (r.top < br.top || r.bottom > br.bottom) box.scrollTop += r.top - br.top - br.height / 3;
    }
  });
}

function goTo(el, id, smooth) {
  const target = id && el.querySelector(`[id="${CSS.escape(id)}"]`);
  if (!target) return false;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: smooth && !calm ? 'smooth' : 'auto', block: 'start' });
  mark(el, id);
  return true;
}

/** Tô mục lục theo tiêu đề đang ở đầu màn hình khi cuộn. */
function spy(el) {
  if (typeof IntersectionObserver === 'undefined') return;
  const heads = [...el.querySelectorAll('.gd-doc h2[id], .gd-doc h3[id]')];
  const io = new IntersectionObserver(() => {
    if (!el.isConnected) { io.disconnect(); return; }
    let cur = heads[0]?.id;
    for (const h of heads) { if (h.getBoundingClientRect().top < 160) cur = h.id; else break; }
    if (cur) mark(el, cur);
  }, { rootMargin: '-120px 0px -55% 0px' });
  heads.forEach((h) => io.observe(h));
}

export async function render(el, params = {}) {
  el.innerHTML = '<div class="gd-page"><p role="status">Đang tải hướng dẫn…</p></div>';
  let md;
  try {
    md = await loadGuide();
  } catch {
    el.innerHTML = '<div class="gd-page"><h1>Hướng dẫn sử dụng</h1><p role="alert">Không tải được hướng dẫn. Kiểm tra kết nối mạng rồi tải lại trang.</p></div>';
    return;
  }
  if (!el.isConnected) return;
  const { html, toc } = renderMarkdown(md, { img: guideImg, idPrefix: ID });
  const list = tocHtml(toc);
  el.innerHTML = `<div class="gd-page">
    <nav class="gd-toc" aria-label="Mục lục hướng dẫn"><p class="gd-toc-title">Mục lục</p><ol>${list}</ol></nav>
    <details class="gd-toc-m"><summary>Mục lục</summary><ol>${list}</ol></details>
    <article class="gd-doc">${html}</article>
  </div>`;
  el.querySelector('.gd-page').addEventListener('click', (e) => {
    const a = e.target.closest('[data-gd-to]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    a.closest('details')?.removeAttribute('open');
    // Đổi địa chỉ mà không vẽ lại trang, để nút Quay lại và liên kết chia sẻ trỏ đúng mục.
    history.replaceState(null, '', a.getAttribute('href'));
    goTo(el, a.dataset.gdTo, true);
  });
  spy(el);
  if (params.muc) requestAnimationFrame(() => goTo(el, ID + params.muc, false));
  else window.scrollTo(0, 0);
}
