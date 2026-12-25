// Điền dữ liệu vào mẫu DOCX ({{...}}) bằng docxtemplater, chạy được cả trình duyệt lẫn Node.
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';

export const DELIMITERS = { start: '{{', end: '}}' };

function toUint8(buf) {
  if (buf instanceof Uint8Array) return buf;
  if (buf instanceof ArrayBuffer) return new Uint8Array(buf);
  if (typeof buf === 'string') return Uint8Array.from(atob(buf), (c) => c.charCodeAt(0));
  throw new Error('Mẫu không hợp lệ');
}

/** Thay ảnh giữ chỗ có tên (docPr name) bằng ảnh PNG khác. */
export function replaceNamedImage(zip, name, png) {
  const docPath = 'word/document.xml';
  const xml = zip.file(docPath)?.asText() || '';
  const at = xml.search(new RegExp(`<wp:docPr\\b[^>]*\\bname="${name}"`));
  if (at < 0) return false;
  const embed = /r:embed="([^"]+)"/.exec(xml.slice(at));
  if (!embed) return false;
  const rels = zip.file('word/_rels/document.xml.rels')?.asText() || '';
  const rel = new RegExp(`<Relationship\\b[^>]*Id="${embed[1]}"[^>]*>`).exec(rels);
  const target = rel && /Target="([^"]+)"/.exec(rel[0]);
  if (!target) return false;
  zip.file('word/' + target[1].replace(/^\.?\//, ''), png);
  return true;
}

/** Liệt kê các trường {{...}} có trong mẫu (để kiểm tra mẫu tải lên). */
export function listTags(template) {
  const zip = new PizZip(toUint8(template));
  const tags = new Set();
  const text = Object.keys(zip.files)
    .filter((f) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(f))
    .map((f) => zip.file(f).asText().replace(/<[^>]+>/g, ''))
    .join('\n');
  for (const m of text.matchAll(/\{\{\s*[#/^]?([\w.]+)\s*\}\}/g)) tags.add(m[1]);
  return [...tags].sort();
}

/**
 * @param {ArrayBuffer|Uint8Array|string} template  file .docx (hoặc base64)
 * @param {object} data
 * @param {{images?: Record<string, Uint8Array>}} [opts]
 * @returns {Uint8Array} file .docx đã điền
 */
export function renderDocx(template, data, opts = {}) {
  const zip = new PizZip(toUint8(template));
  let doc;
  try {
    // Mẫu được biên dịch ngay trong constructor: lỗi cú pháp {{...}} nổ ở đây.
    doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      delimiters: DELIMITERS,
      nullGetter: () => ''
    });
    doc.render(data);
  } catch (err) {
    const errs = err?.properties?.errors;
    if (errs?.length) {
      const msg = errs.map((e) => e.properties?.explanation || e.message).join('; ');
      throw new Error('Mẫu lỗi: ' + msg);
    }
    throw err;
  }
  const out = doc.getZip();
  for (const [name, png] of Object.entries(opts.images || {})) {
    if (png) replaceNamedImage(out, name, png);
  }
  return out.generate({ type: 'uint8array', compression: 'DEFLATE' });
}
