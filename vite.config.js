import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';

/** Content-Security-Policy cho bản build: chỉ cho chạy script của app và Google đăng nhập, chỉ gọi tới máy chủ API. */
export function cspFor(apiUrl = '') {
  let api = '';
  try { api = apiUrl ? new URL(apiUrl).origin : ''; } catch { api = ''; }
  return [
    "default-src 'self'",
    "script-src 'self' https://accounts.google.com/gsi/client",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    `connect-src 'self' ${api} https://script.google.com https://script.googleusercontent.com https://accounts.google.com/gsi/`.replace(/\s+/g, ' '),
    'frame-src https://accounts.google.com/gsi/',
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'"
  ].join('; ');
}

/** Kích thước ảnh minh họa của Hướng dẫn (đọc từ đầu file PNG), để trang giữ chỗ cho ảnh trước khi ảnh tải xong. */
export function guideImgSizes(dir = resolve('docs/img')) {
  const out = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.png'))) {
    const b = readFileSync(resolve(dir, f)).subarray(0, 24);
    out[f] = [b.readUInt32BE(16), b.readUInt32BE(20)];
  }
  return out;
}

const SIZES_ID = 'virtual:guide-img-sizes';
const guideSizesPlugin = {
  name: 'qldcat-guide-img-sizes',
  resolveId: (id) => (id === SIZES_ID ? '\0' + SIZES_ID : null),
  load: (id) => (id === '\0' + SIZES_ID ? `export default ${JSON.stringify(guideImgSizes())};` : null)
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: './',
    plugins: [guideSizesPlugin, {
      name: 'qldcat-csp',
      apply: 'build',
      transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${cspFor(process.env.VITE_API_URL || env.VITE_API_URL)}" />\n    <meta name="referrer" content="strict-origin-when-cross-origin" />`)
    }],
    test: { environment: 'jsdom', exclude: ['node_modules/**', 'e2e/**', 'dist/**', '_harness/**'] }
  };
});
