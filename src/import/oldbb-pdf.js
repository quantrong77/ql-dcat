// Tách chữ từ PDF bằng pdf.js (để đọc thông tin chung của biên bản cũ). Các dòng ghép theo tọa độ y.
export async function pdfText(pdfjs, bytes, maxPages = 3) {
  const doc = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true }).promise;
  const out = [];
  try {
    for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
      const page = await doc.getPage(i);
      const { items } = await page.getTextContent();
      let line = ''; let y = null;
      items.forEach((it) => {
        const yy = Math.round(it.transform[5]);
        if (y !== null && Math.abs(yy - y) > 2) { out.push(line); line = ''; }
        line += it.str + (it.hasEOL ? '' : '');
        y = yy;
      });
      if (line) out.push(line);
    }
  } finally { await doc.destroy(); }
  return out.join('\n');
}

/** Bản dùng trên trình duyệt: tải pdf.js khi cần. */
export async function readPdfText(bytes) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfText(pdfjs, bytes);
}
