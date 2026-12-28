// Khung xem trước biên bản: DOCX đã điền → PDF (máy chủ chuyển, giống lúc hoàn tất) → vẽ từng trang bằng pdf.js.
// Không ghi gì vào biên bản. pdf.js chỉ tải khi cần.
import { escapeHtml as esc } from '../util/html.js';
import { SLOW_MS } from './busy.js';

const CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const PAGE_PX = 1600; // vẽ đủ nét để phóng to mà không phải vẽ lại

let dlg = null;
let turn = 0; // mỗi lần mở/đóng tăng một: kết quả của lần cũ về muộn thì bỏ

function close() {
  turn += 1;
  if (!dlg?.open) return;
  if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
}

function dialogEl() {
  if (dlg?.isConnected) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'gd-dlg dp-dlg';
  dlg.setAttribute('aria-labelledby', 'dp-title');
  dlg.addEventListener('close', () => { turn += 1; dlg.innerHTML = ''; });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-dp-close]')) close(); });
  window.addEventListener('hashchange', close);
  document.body.append(dlg);
  return dlg;
}

/** Vẽ mọi trang PDF vào box. alive() = false thì dừng. Trả về số trang. */
export async function drawPdf(bytes, box, alive = () => true) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // Vẽ chữ bằng nét, không nạp phông vào trang (CSP chỉ cho phông của Google Fonts).
  const doc = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    for (let p = 1; p <= doc.numPages && alive(); p++) {
      const page = await doc.getPage(p);
      const viewport = page.getViewport({ scale: PAGE_PX / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Trang ${p}/${doc.numPages}`);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      if (alive()) box.append(canvas);
    }
    return doc.numPages;
  } finally {
    doc.destroy();
  }
}

/**
 * Mở khung xem trước.
 * make(): Promise<{ pdf: Uint8Array, download: () => Promise<any> }>; note: dòng ghi chú ở chân khung.
 */
export async function openDocPreview({ title, note = '', make, draw = drawPdf }) {
  const d = dialogEl();
  d.innerHTML = `<div class="gd-dlg-head"><h2 id="dp-title">${esc(title)}</h2>
      <button type="button" class="gd-dlg-x" data-dp-close aria-label="Đóng xem trước">${CLOSE}</button></div>
    <div class="gd-dlg-body dp-body" data-dp-body tabindex="0" role="region" aria-label="Các trang biên bản">
      <p role="status" class="dp-status" data-dp-status><span class="busy-ic" aria-hidden="true"></span><span data-dp-text>Đang tạo bản xem trước, khoảng 10–20 giây…</span></p>
      <div class="dp-pages" data-dp-pages></div></div>
    <div class="gd-dlg-foot"><p class="dp-note">${esc(note)}</p>
      <button type="button" class="btn btn-secondary" data-dp-zoom aria-pressed="false" disabled>Phóng to</button>
      <button type="button" class="btn btn-secondary" data-dp-docx disabled>Tải DOCX này</button>
      <button type="button" class="btn btn-primary" data-dp-close>Đóng</button></div>`;
  if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  const my = ++turn;
  const alive = () => my === turn;
  const $ = (s) => d.querySelector(s);
  const status = $('[data-dp-status]');
  const pages = $('[data-dp-pages]');
  const slow = setTimeout(() => { if (alive()) $('[data-dp-text]').textContent = 'Vẫn đang tạo bản xem trước, vui lòng chờ…'; }, SLOW_MS * 2.5);
  const fail = (err) => {
    status.hidden = false;
    status.setAttribute('role', 'alert');
    status.textContent = err?.message || 'Không tạo được bản xem trước.';
  };
  try {
    const out = await make();
    if (!alive()) return;
    const n = await draw(out.pdf, pages, alive);
    if (!alive()) return;
    status.hidden = true;
    $('#dp-title').textContent = `${title} (${n} trang)`;
    const zoom = $('[data-dp-zoom]');
    zoom.disabled = false;
    zoom.addEventListener('click', () => {
      const on = pages.classList.toggle('dp-zoom');
      zoom.setAttribute('aria-pressed', String(on));
      zoom.textContent = on ? 'Vừa khung' : 'Phóng to';
    });
    const dl = $('[data-dp-docx]');
    dl.disabled = false;
    dl.addEventListener('click', async () => {
      dl.disabled = true;
      try { await out.download(); } catch (err) { if (alive()) fail(err); } finally { dl.disabled = false; }
    });
  } catch (err) {
    if (alive()) fail(err);
  } finally {
    clearTimeout(slow);
  }
}
