// Đọc PDF biên bản cũ bằng pdf.js: chữ (thông tin chung) và các bảng kẻ ô (kết quả từng dụng cụ).
import { joinText, pageTables, pageTexts } from './pdftable.js';

/** → { text, tables } như docxContent. PDF chụp/scan không có lớp chữ: text rỗng. */
export async function pdfContent(pdfjs, bytes) {
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
  const text = []; const tables = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const texts = await pageTexts(page);
      text.push(joinText(texts));
      tables.push(...await pageTables(pdfjs, page, texts));
    }
  } finally { await doc.destroy(); }
  return { text: text.join('\n'), tables };
}

/** Bản dùng trên trình duyệt: tải pdf.js khi cần. */
export async function readPdfContent(bytes) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfContent(pdfjs, bytes);
}
