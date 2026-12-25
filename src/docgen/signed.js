// Đọc số và ngày ban hành do D-Office đóng vào PDF đã ký (ô chữ ký số tên SO và NGAY).
// Chữ nằm trong hình hiển thị của ô chữ ký, không nằm trong lớp chữ thường, nên phải đọc qua pdf.js.

/** 'Số: 1853/BBTN-SCTNĐ3' → '1853/BBTN-SCTNĐ3' (bỏ chữ "Số:"); không có số → ''. */
export function parseSoText(text) {
  const m = /(\d+\s*\/\s*[\p{L}\d.-]+(?:-[\p{L}\d.]+)*)/u.exec(String(text || '').replace(/\s+/g, ' '));
  return m ? m[1].replace(/\s+/g, '') : '';
}

/** 'Khánh Hòa, ngày 14 tháng 12 năm 2026' hoặc '14/12/2026' → '2026-12-14'; không đọc được → ''. */
export function parseNgayText(text) {
  const t = String(text || '').replace(/\s+/g, ' ');
  let m = /ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/iu.exec(t) || /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Lấy chữ hiển thị trong ô SO, NGAY ở trang 1 (pdfjs: module pdf.js đã nạp).
 * Trả { so, ngay, soText, ngayText, signed } — signed = có ô chữ ký số.
 */
export async function extractSignedFields(pdfjs, bytes) {
  const doc = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const out = { soText: '', ngayText: '', signed: false };
    for (let p = 1; p <= Math.min(doc.numPages, 2); p++) {
      const page = await doc.getPage(p);
      const annots = await page.getAnnotations();
      const want = {};
      annots.forEach((a) => {
        if (a.fieldType === 'Sig') out.signed = true;
        if (a.fieldName === 'SO' || a.fieldName === 'NGAY') want[a.id] = a.fieldName;
      });
      if (!Object.keys(want).length) continue;
      const ops = await page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.ENABLE_FORMS });
      const O = pdfjs.OPS;
      let cur = null;
      const text = {};
      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        if (fn === O.beginAnnotation) cur = want[ops.argsArray[i][0]] || null;
        else if (fn === O.endAnnotation) cur = null;
        else if (cur && fn === O.showText) {
          text[cur] = (text[cur] || '') + ops.argsArray[i][0]
            .map((g) => (g && typeof g === 'object' ? g.unicode || '' : g < -200 ? ' ' : '')).join('');
        }
      }
      if (text.SO && !out.soText) out.soText = text.SO.trim();
      if (text.NGAY && !out.ngayText) out.ngayText = text.NGAY.trim();
    }
    return { ...out, so: parseSoText(out.soText), ngay: parseNgayText(out.ngayText) };
  } finally {
    doc.destroy();
  }
}

/** Đọc PDF đã ký trong trình duyệt (pdf.js chỉ tải khi cần). */
export async function readSignedPdf(bytes) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return extractSignedFields(pdfjs, bytes);
}
