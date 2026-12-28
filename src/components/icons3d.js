import { flatIcons } from '../theme.js';

// Icon 3D (vẽ mới) cho menu và tình trạng dụng cụ. Gradient dùng chung trong một <defs> gắn vào trang một lần.
const lg = (id, stops, v = true) => `<linearGradient id="${id}" x1="0" y1="0" x2="${v ? 0 : 1}" y2="${v ? 1 : 0}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"></stop>`).join('')}</linearGradient>`;
const rg = (id, light, base) => `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="${light}"></stop><stop offset="1" stop-color="${base}"></stop></radialGradient>`;

export const DEFS = `<svg id="i3d-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
${lg('i3-blue', [[0, '#62aef7'], [1, '#0b5cad']])}
${lg('i3-navy', [[0, '#2a7fd4'], [1, '#0b3c7a']])}
${lg('i3-paper', [[0, '#ffffff'], [1, '#dbe3ec']])}
${lg('i3-steel', [[0, '#f3f6f9'], [1, '#8592a2']])}
${lg('i3-steelh', [[0, '#7f8b9a'], [0.45, '#f1f4f8'], [1, '#6f7b8a']], false)}
${lg('i3-gold', [[0, '#ffe78c'], [1, '#e3a200']])}
${lg('i3-red', [[0, '#ff7d6d'], [1, '#b8261c']])}
${lg('i3-glove', [[0, '#a86a00'], [0.38, '#ffd65a'], [0.65, '#f2b416'], [1, '#9c6200']], false)}
<radialGradient id="i3-shadow"><stop offset="0" stop-color="#0b2a52" stop-opacity="0.38"></stop><stop offset="1" stop-color="#0b2a52" stop-opacity="0"></stop></radialGradient>
${rg('s-ok', '#5fd894', '#17773f')}${rg('s-soon', '#ffe98a', '#efb300')}${rg('s-over', '#ffb373', '#e8640a')}${rg('s-bad', '#ff8676', '#b8261c')}${rg('s-broken', '#c4554a', '#7f1d1d')}${rg('s-new', '#e3e9ef', '#8796a8')}${rg('s-off', '#f2f5f8', '#b8c2cd')}
</defs></svg>`;

const shadow = (cx = 24, cy = 44.5, rx = 15) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="2.6" fill="url(#i3-shadow)"></ellipse>`;

function gearPath(cx, cy, ro, ri, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = Math.PI / n;
    const p = (r, t) => `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`;
    pts.push(p(ri, a - w * 0.62), p(ro, a - w * 0.36), p(ro, a + w * 0.36), p(ri, a + w * 0.62));
  }
  return `M${pts.join(' L')} Z`;
}

const NAV = {
  dashboard: `${shadow(24, 45, 13)}
<path d="M20.5 34h7l2 8h-11z" fill="url(#i3-steelh)"></path><rect x="14.5" y="41" width="19" height="3" rx="1.5" fill="#6f7b8a"></rect>
<rect x="3.5" y="8.5" width="41" height="27.5" rx="4" fill="#082c58"></rect>
<rect x="3.5" y="5.5" width="41" height="27.5" rx="4" fill="url(#i3-blue)"></rect>
<rect x="7" y="9" width="34" height="20.5" rx="2" fill="#0a3466" opacity="0.6"></rect>
<rect x="10" y="20.5" width="4.2" height="7" rx="0.8" fill="#86e3ad"></rect><rect x="16.2" y="16" width="4.2" height="11.5" rx="0.8" fill="#ffd65a"></rect><rect x="22.4" y="12" width="4.2" height="15.5" rx="0.8" fill="#ffffff"></rect>
<path d="M29 24.5 32.3 19.5 35.4 21.5 38.6 13.5" fill="none" stroke="#ffb06b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
<path d="M7.5 5.5h33a4 4 0 0 1 4 4v3.5C31 11 17 14.5 3.5 18V9.5a4 4 0 0 1 4-4z" fill="#ffffff" opacity="0.16"></path>`,
  thietbi: `${shadow(24, 45.5, 12)}
<g transform="scale(0.75)"><path d="M21 61 L20 40 C19 36 17.5 33.5 15 31 L9.5 25.5 C7.5 23.5 9.5 20.5 12.5 21.5 L19 26 L19 12 C19 8.8 23.2 8.8 23.4 12 L24.2 24 L25 7.5 C25.2 4.4 29.4 4.4 29.5 7.5 L29.8 23 L31 6.8 C31.3 3.8 35.4 3.9 35.4 7 L34.8 24 L37 10.8 C37.5 7.9 41.5 8.4 41.1 11.4 L40 30 L41.8 40 L43.5 61 Z" fill="url(#i3-glove)" stroke="#8a5600" stroke-width="1.1" stroke-linejoin="round"></path>
<path d="M20.6 50 C27 51.6 37 51.6 42.6 50 L43.5 61 L21 61 Z" fill="url(#i3-navy)"></path>
<path d="M24.5 12 L25 22 M30.2 9 L30.3 21 M35.2 10 L34.6 20" stroke="#fff3c4" stroke-width="1.4" stroke-linecap="round" opacity="0.75"></path>
<path d="M26 54.5h11" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.8"></path></g>`,
  kehoach: `${shadow(24, 45, 16)}
<rect x="7" y="10.5" width="36" height="32" rx="4" fill="#aebccb"></rect>
<rect x="5" y="8" width="36" height="32.5" rx="4" fill="url(#i3-paper)" stroke="#c3cfdb" stroke-width="0.8"></rect>
<path d="M9 8h28a4 4 0 0 1 4 4v5.5H5V12a4 4 0 0 1 4-4z" fill="url(#i3-navy)"></path>
<rect x="11.5" y="3.5" width="3.6" height="9" rx="1.8" fill="url(#i3-steelh)" stroke="#5b6b7d" stroke-width="0.6"></rect><rect x="30.9" y="3.5" width="3.6" height="9" rx="1.8" fill="url(#i3-steelh)" stroke="#5b6b7d" stroke-width="0.6"></rect>
<rect x="9.5" y="21.5" width="6" height="5" rx="1" fill="#d6dfe9"></rect><rect x="18" y="21.5" width="6" height="5" rx="1" fill="url(#i3-gold)"></rect><rect x="26.5" y="21.5" width="6" height="5" rx="1" fill="#d6dfe9"></rect>
<rect x="9.5" y="29.5" width="6" height="5" rx="1" fill="#d6dfe9"></rect><rect x="18" y="29.5" width="6" height="5" rx="1" fill="#d6dfe9"></rect>
<circle cx="36.5" cy="37" r="8" fill="#ffffff"></circle><circle cx="36.5" cy="37" r="6.6" fill="url(#i3-blue)"></circle>
<path d="m33.3 37.2 2.3 2.3 4.2-4.6" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>`,
  banhanh: `${shadow(24, 45, 15)}
<path d="M11 6.5h18l9 9v28H11z" fill="#aebccb"></path>
<path d="M9 4h18l9 9v28.5a1.5 1.5 0 0 1-1.5 1.5h-24A1.5 1.5 0 0 1 9 41.5z" fill="url(#i3-paper)" stroke="#c3cfdb" stroke-width="0.8"></path>
<path d="M27 4v7.5a1.5 1.5 0 0 0 1.5 1.5H36z" fill="#c6d2df"></path>
<path d="M14 12h9" stroke="#0b5cad" stroke-width="2.4" stroke-linecap="round"></path>
<path d="M14 18.5h15M14 23.5h17M14 28.5h9" stroke="#9aabbd" stroke-width="2" stroke-linecap="round"></path>
<ellipse cx="32.5" cy="40.5" rx="8" ry="1.8" fill="#0b2a52" opacity="0.18"></ellipse>
<circle cx="32" cy="34.5" r="8.6" fill="url(#i3-red)"></circle><circle cx="32" cy="34.5" r="6.2" fill="none" stroke="#ffd3cc" stroke-width="1.1"></circle>
<path d="M32 30.2 33.3 32.9 36.2 33.2 34 35.1 34.7 38 32 36.5 29.3 38 30 35.1 27.8 33.2 30.7 32.9Z" fill="#ffffff"></path>
<path d="M26 30.5a8.6 8.6 0 0 1 9-4.2" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.4" stroke-linecap="round"></path>`,
  hientruong: `${shadow(22, 45, 15)}
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M12 43 L20.5 7 M33 43 L24.5 7" stroke="#4a5868" stroke-width="2.4"></path>
<path d="M20.5 7 L22.5 2.5 L24.5 7 Z" stroke="#4a5868" stroke-width="1.6" fill="#8592a2"></path>
<path d="M8 12.5 H37 M11 20.5 H34" stroke="#5b6b7d" stroke-width="2.2"></path>
<path d="M19.3 12.5 L29.6 24.5 M25.7 12.5 L16.4 24.5 M16.4 24.5 L32.2 40 M29.6 24.5 L12.6 40" stroke="#7f8b9a" stroke-width="1.3"></path>
<path d="M8.5 12.5v3.4M36.5 12.5v3.4M11.5 20.5v3.4M33.5 20.5v3.4" stroke="#0b5cad" stroke-width="1.8"></path>
<path d="M12.8 6 20.8 6" stroke="#c3cfdb" stroke-width="1"></path></g>
<ellipse cx="36" cy="45" rx="5" ry="1.4" fill="#0b2a52" opacity="0.28"></ellipse>
<path d="M36 21.5c-5.2 0-8.8 3.8-8.8 8.6 0 6.2 8.8 14.4 8.8 14.4s8.8-8.2 8.8-14.4c0-4.8-3.6-8.6-8.8-8.6z" fill="url(#i3-blue)" stroke="#ffffff" stroke-width="1.4"></path>
<circle cx="36" cy="30" r="3.2" fill="#ffffff"></circle>
<path d="M30.4 26.5a6.6 6.6 0 0 1 4.4-3.1" fill="none" stroke="#ffffff" stroke-width="1.3" opacity="0.5" stroke-linecap="round"></path>`,
  tieuchuan: `${shadow(24, 45, 15)}
<rect x="10" y="7" width="31" height="36.5" rx="2.5" fill="#082c58"></rect>
<rect x="11.5" y="8.5" width="28" height="33.5" rx="1.5" fill="#f4f7fa" stroke="#c3cfdb" stroke-width="0.8"></rect>
<path d="M38.2 11v28M36.6 11v29" stroke="#c9d3de" stroke-width="0.7"></path>
<path d="M8 4.5h26a2 2 0 0 1 2 2v32a2 2 0 0 1-2 2H8z" fill="url(#i3-blue)"></path>
<rect x="8" y="4.5" width="4.5" height="36" fill="#0b3c7a" opacity="0.55"></rect>
<path d="M23.5 11.5l7 2.6v5.2c0 4.8-3 8-7 10-4-2-7-5.2-7-10v-5.2z" fill="url(#i3-gold)" stroke="#fff2c2" stroke-width="0.8"></path>
<path d="m20.4 19.6 2.2 2.2 4-4.3" fill="none" stroke="#6b4600" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
<path d="M17 33.5h13" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.7"></path>
<path d="M29 39v7.5l2.3-1.9 2.3 1.9V39z" fill="url(#i3-red)"></path>
<path d="M10 6h24a2 2 0 0 1 2 2v3C26 10 17 12 10 15z" fill="#ffffff" opacity="0.14"></path>`,
  quantri: `${shadow(24, 45, 15)}
<path d="${gearPath(24, 25, 19, 15, 8)}" fill="#4d5966"></path>
<path d="${gearPath(24, 22.5, 19, 15, 8)}" fill="url(#i3-steel)" stroke="#6f7b8a" stroke-width="0.8" stroke-linejoin="round"></path>
<circle cx="24" cy="22.5" r="9.5" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.6"></circle>
<circle cx="24" cy="22.5" r="7" fill="url(#i3-blue)" stroke="#ffffff" stroke-width="1.5"></circle>
<circle cx="24" cy="22.5" r="2.6" fill="#0b3c7a"></circle>
<path d="M19.5 19.5a5.5 5.5 0 0 1 4-2.6" fill="none" stroke="#ffffff" stroke-width="1.3" opacity="0.55" stroke-linecap="round"></path>`
};

/** Icon menu (dashboard, thietbi, kehoach, banhanh, hientruong, tieuchuan, quantri). */
export const navIcon = (k, size = 24) => (NAV[k] ? `<svg class="i3d" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${NAV[k].replace(/\n/g, "")}</svg>` : '');

const GLYPH = {
  ok: ['#ffffff', '<path d="m7.6 12.4 3 3 5.8-6.3"></path>'],
  soon: ['#4a3500', '<path d="M12 7v5.3l3.3 2"></path>'],
  over: ['#ffffff', '<path d="M12 6.6v6.4"></path><path d="M12 16.8v.2"></path>'],
  bad: ['#ffffff', '<path d="m8.6 8.6 6.8 6.8M15.4 8.6l-6.8 6.8"></path>'],
  broken: ['#ffffff', '<path d="M13.8 7.4a3.2 3.2 0 0 0 3.6 4.2L11 18a1.6 1.6 0 0 1-2.3-2.3l6.3-6.4"></path>'],
  new: ['#ffffff', '<circle cx="12" cy="12" r="4.4" stroke-dasharray="2.2 2"></circle>'],
  off: ['#5b6b7d', '<path d="m8 8 8 8"></path>']
};
// Viền đáy (Cổ điển, nổi 3D) và màu phẳng (Tem kiểm định, Nổi mềm: không bóng, không gradient) của nút tình trạng.
const RIM = { ok: '#0d4d28', soon: '#a37a00', over: '#9a4000', bad: '#781209', broken: '#480c0c', new: '#5b6b7d', off: '#8796a8' };
const BASE = { ok: '#17773f', soon: '#efb300', over: '#e8640a', bad: '#b8261c', broken: '#7f1d1d', new: '#8796a8', off: '#b8c2cd' };

/** Nút tình trạng (Cổ điển: nổi 3D; hai giao diện kia: tròn phẳng): ok, soon, over, bad, broken, new, off. */
export const statusIcon = (k, size = 16) => {
  if (!GLYPH[k]) return '';
  const [c, g] = GLYPH[k];
  if (flatIcons()) return `<svg class="i3d st-ico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10.4" fill="${BASE[k]}"></circle><g fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
  return `<svg class="i3d" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12.9" r="10.4" fill="${RIM[k]}"></circle><circle cx="12" cy="12" r="10.4" fill="url(#s-${k})"></circle><ellipse cx="11" cy="6.6" rx="6.4" ry="3" fill="#ffffff" opacity="0.38"></ellipse><g fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
};
export const NAV_KEYS = Object.keys(NAV);
export const STATUS_KEYS = Object.keys(GLYPH);

/** Nhãn tình trạng có icon (màu theo lớp st-<key> trong CSS). */
export const statusChip = (k, label, extra = '') => `<span class="st-chip st-${k}">${statusIcon(k, 15)}<span>${label}</span></span>${extra}`;

/** Gắn bộ gradient vào trang một lần (gọi khi khởi động). */
export function ensureIconDefs(doc = document) {
  if (!doc?.body || doc.getElementById('i3d-defs')) return;
  doc.body.insertAdjacentHTML('afterbegin', DEFS);
}
