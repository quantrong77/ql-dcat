// Sinh backend/Seed.js từ seed/don_vi.json (Apps Script không đọc được file JSON trong repo).
import { readFileSync, writeFileSync } from 'node:fs';
const seed = JSON.parse(readFileSync(new URL('../seed/don_vi.json', import.meta.url), 'utf8'));
const out = `// File sinh tự động bởi scripts/gen-seed.mjs — không sửa tay.\nvar SEED = ${JSON.stringify(seed, null, 2)};\n\nif (typeof module !== 'undefined') module.exports = { SEED: SEED };\n`;
writeFileSync(new URL('../backend/Seed.js', import.meta.url), out);
console.log('backend/Seed.js:', seed.don_vi_ql.length, 'đơn vị QL,', seed.loai_dc.length, 'loại DC');
