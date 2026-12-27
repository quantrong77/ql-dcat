import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inline, renderMarkdown, sectionOf, slugify } from '../src/util/markdown.js';

const GUIDE = readFileSync(resolve('docs/HUONG_DAN_SU_DUNG.md'), 'utf8');

describe('markdown', () => {
  it('slugify giống neo GitHub', () => {
    expect(slugify('6.8. Nạp biên bản cũ')).toBe('68-nạp-biên-bản-cũ');
    expect(slugify('7. Hiện trường (điện thoại)')).toBe('7-hiện-trường-điện-thoại');
  });

  it('escape HTML và định dạng trong dòng', () => {
    expect(inline('<b>x</b> **đậm** *nghiêng* `a<b>`')).toBe('&lt;b&gt;x&lt;/b&gt; <strong>đậm</strong> <em>nghiêng</em> <code>a&lt;b&gt;</code>');
  });

  it('tiêu đề, bảng, danh sách lồng, ảnh', () => {
    const md = '# Tựa\n\n## 1. Mục\n\nĐoạn một\ndòng hai.\n\n| A | B |\n|---|---|\n| x | **y** |\n\n1. Bước\n   - con một\n   - con hai\n2. Bước hai\n\n![Ảnh](img/a.png)\n\n### 1.1. Con';
    const { html, toc } = renderMarkdown(md, { img: (s) => `/x/${s}`, idPrefix: 'hd-' });
    expect(html).toContain('<h1 id="hd-tựa">Tựa</h1>');
    expect(html).toContain('<p>Đoạn một dòng hai.</p>');
    expect(html).toContain('<th scope="col">A</th>');
    expect(html).toContain('<td><strong>y</strong></td>');
    expect(html).toContain('<ol><li>Bước<ul><li>con một</li><li>con hai</li></ul></li><li>Bước hai</li></ol>');
    expect(html).toContain('<img src="/x/img/a.png" alt="Ảnh" loading="lazy"');
    expect(toc).toEqual([{ level: 2, text: '1. Mục', id: 'hd-1-mục' }, { level: 3, text: '1.1. Con', id: 'hd-11-con' }]);
  });

  it('sectionOf lấy đến tiêu đề cùng cấp kế tiếp', () => {
    const s = sectionOf(GUIDE, '6. Ban hành biên bản');
    expect(s.startsWith('## 6. Ban hành biên bản')).toBe(true);
    expect(s).toContain('### 6.8. Nạp biên bản cũ');
    expect(s).not.toContain('## 7.');
    expect(sectionOf(GUIDE, 'Không có')).toBe('');
  });

  it('mọi mục hướng dẫn mà app trỏ tới đều có trong tài liệu', () => {
    const src = readFileSync(resolve('src/components/topbar.js'), 'utf8');
    const heads = [...src.matchAll(/\['(\d[\d.]*\.\s[^']+)'/g)].map((m) => m[1]).concat(['6. Ban hành biên bản', '10. Câu hỏi thường gặp', '7. Hiện trường (điện thoại)']);
    expect(heads.length).toBeGreaterThan(8);
    for (const h of heads) expect(sectionOf(GUIDE, h), h).not.toBe('');
  });

  it('tài liệu thật: mọi ảnh có trong docs/img, không còn cú pháp Markdown sót lại', () => {
    const { html, toc } = renderMarkdown(GUIDE);
    expect(toc.filter((t) => t.level === 2)).toHaveLength(10);
    for (const m of GUIDE.matchAll(/!\[[^\]]*\]\((img\/[^)]+)\)/g)) expect(() => readFileSync(resolve(`docs/${m[1]}`))).not.toThrow();
    expect(html).not.toMatch(/\*\*|^#|\|---/m);
  });
});

describe('ảnh có kích thước', () => {
  it('ghi width/height khi biết kích thước ảnh', () => {
    const { html } = renderMarkdown('![A](img/a.png)', { img: () => ({ src: 'u.png', width: 1280, height: 720 }) });
    expect(html).toContain('<img src="u.png" width="1280" height="720" alt="A"');
  });
});
