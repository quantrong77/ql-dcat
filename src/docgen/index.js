// Sinh biên bản từ dữ liệu máy chủ + mẫu đang dùng. Thư viện docx chỉ tải khi cần (import động).
import { buildBienBanData } from './bienban.js';

export function base64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64(bytes) {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}

export function downloadBytes(bytes, name, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Tên file gợi ý: ngày_loại_đơn vị. */
export function docName(bienBan = {}, donVi = {}) {
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '-').trim();
  return [safe(bienBan.ngay_tn), safe(bienBan.loai_bb), safe(donVi.ten || bienBan.don_vi_ql)].filter(Boolean).join('_') || 'bien-ban';
}

/** Lấy dữ liệu biên bản + mẫu đang dùng, trả về file .docx đã điền. */
export async function generateBienBanDocx(call, id) {
  const bb = await call('bienban.get', { id });
  const tpl = await call('template.get', { loai_bb: bb.bienBan.loai_bb });
  const { renderDocx } = await import('./render.js');
  const bytes = renderDocx(tpl.base64, buildBienBanData(bb));
  return { bytes, name: docName(bb.bienBan, bb.donVi) + '.docx', bienBan: bb.bienBan, template: tpl };
}
