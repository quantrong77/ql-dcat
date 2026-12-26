// Nút "Về đầu trang": hiện ở góc dưới phải khi đã cuộn xuống, dùng chung cho mọi trang.
const SHOW_AFTER = 400;

export function initBackToTop(win = window) {
  const doc = win.document;
  if (doc.querySelector('[data-btt]')) return doc.querySelector('[data-btt]');
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'btt';
  btn.dataset.btt = '';
  btn.title = 'Về đầu trang';
  btn.setAttribute('aria-label', 'Về đầu trang');
  btn.hidden = true;
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"></path></svg>';
  const update = () => { btn.hidden = (win.scrollY || doc.documentElement.scrollTop || 0) < SHOW_AFTER; };
  btn.addEventListener('click', () => {
    const reduce = win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    win.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    // Đưa tiêu điểm về đầu nội dung cho người dùng bàn phím, trình đọc màn hình.
    const h1 = doc.querySelector('#page-content h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
  });
  win.addEventListener('scroll', update, { passive: true });
  win.addEventListener('hashchange', () => setTimeout(update, 0));
  doc.body.appendChild(btn);
  update();
  return btn;
}
