// Chuyển Markdown của Hướng dẫn sử dụng sang HTML. Chỉ hỗ trợ phần tài liệu dùng:
// tiêu đề #..###, đoạn văn, danh sách (lồng một cấp), bảng, ảnh, **đậm**, *nghiêng*, `mã`.
// Mọi chữ đều được escape trước, nên nội dung không chèn được HTML.
import { escapeHtml as esc } from './html.js';

/** Neo của một tiêu đề (giống GitHub): chữ thường, bỏ dấu câu, khoảng trắng thành "-". */
export function slugify(heading) {
  return String(heading).trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
}

export function inline(text) {
  return esc(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
}

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/;

/**
 * Trả về { html, toc }. toc: [{ level, text, id }] cho tiêu đề cấp 2 và 3.
 * opts.img(src) trả về đường dẫn ảnh, hoặc { src, width, height }; opts.idPrefix thêm vào trước id của tiêu đề.
 */
export function renderMarkdown(md, { img = (s) => s, idPrefix = '' } = {}) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  const toc = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m = line.match(/^(#{1,4})\s+(.*)$/);
    if (m) {
      const level = m[1].length;
      const text = m[2].trim();
      const id = idPrefix + slugify(text);
      if (level === 2 || level === 3) toc.push({ level, text, id });
      out.push(`<h${level} id="${esc(id)}">${inline(text)}</h${level}>`);
      i++; continue;
    }
    m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
    if (m) {
      const r = img(m[2]);
      const { src, width, height } = typeof r === 'string' ? { src: r } : r;
      const size = width && height ? ` width="${Number(width)}" height="${Number(height)}"` : '';
      out.push(`<figure class="gd-fig"><img src="${esc(src)}"${size} alt="${esc(m[1])}" loading="lazy" decoding="async"><figcaption>${inline(m[1])}</figcaption></figure>`);
      i++; continue;
    }
    if (/^\s*\|/.test(line) && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] || '')) {
      const head = cells(line);
      i += 2;
      const body = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) body.push(cells(lines[i++]));
      out.push(`<div class="gd-table"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${
        body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (LIST.test(line)) {
      const parse = (indent) => {
        const first = lines[i].match(LIST);
        const tag = /\d/.test(first[2]) ? 'ol' : 'ul';
        const items = [];
        while (i < lines.length) {
          const lm = lines[i].match(LIST);
          if (!lm || lm[1].length < indent) break;
          if (lm[1].length > indent) { items[items.length - 1] += parse(lm[1].length); continue; }
          items.push(inline(lm[3]));
          i++;
          // Dòng tiếp nối không có dấu đầu dòng thuộc mục trước.
          while (i < lines.length && lines[i].trim() && !LIST.test(lines[i]) && /^\s+/.test(lines[i])) items[items.length - 1] += ' ' + inline(lines[i++].trim());
        }
        return `<${tag}>${items.map((t) => `<li>${t}</li>`).join('')}</${tag}>`;
      };
      out.push(parse(line.match(LIST)[1].length));
      continue;
    }
    const para = [line.trim()];
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|!\[|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return { html: out.join('\n'), toc };
}

/** Phần Markdown của một mục: từ tiêu đề có chữ `heading` đến tiêu đề cùng cấp hoặc cao hơn kế tiếp. */
export function sectionOf(md, heading) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');
  const want = slugify(heading);
  const start = lines.findIndex((l) => { const m = l.match(/^(#{1,4})\s+(.*)$/); return m && slugify(m[2]) === want; });
  if (start < 0) return '';
  const level = lines[start].match(/^#+/)[0].length;
  let end = start + 1;
  while (end < lines.length) {
    const m = lines[end].match(/^(#{1,4})\s/);
    if (m && m[1].length <= level) break;
    end++;
  }
  return lines.slice(start, end).join('\n');
}
