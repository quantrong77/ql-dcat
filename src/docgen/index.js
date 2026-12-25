// Sinh biên bản từ dữ liệu máy chủ + mẫu đang dùng. Thư viện docx chỉ tải khi cần (import động).
import { addMonths, buildBienBanData, buildGiayCnData } from './bienban.js';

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

/**
 * Hỏi nơi lưu (hộp thoại "Lưu thành" của trình duyệt) trước khi sinh file, vì trình duyệt chỉ
 * mở hộp thoại ngay sau cú bấm. Trả về { name, write(bytes) }, hoặc null nếu người dùng bấm Hủy.
 * Trình duyệt không hỗ trợ (điện thoại, Firefox, Safari): tải về thư mục Tải xuống như cũ.
 */
export async function pickSaveTarget(name, mime, description = 'Tài liệu') {
  const fallback = { name, picked: false, write: async (bytes) => downloadBytes(bytes, name, mime) };
  if (typeof globalThis.showSaveFilePicker !== 'function') return fallback;
  const ext = (name.match(/\.[^.]+$/) || [''])[0];
  try {
    const h = await globalThis.showSaveFilePicker({ suggestedName: name, types: ext ? [{ description, accept: { [mime]: [ext] } }] : undefined });
    return {
      name: h.name, picked: true,
      write: async (bytes) => { const w = await h.createWritable(); await w.write(bytes); await w.close(); }
    };
  } catch (e) {
    if (e?.name === 'AbortError') return null;
    return fallback;
  }
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Tên file gợi ý: ngày_loại_đơn vị. */
export function docName(bienBan = {}, donVi = {}) {
  const safe = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, '-').trim();
  return [safe(bienBan.ngay_tn), safe(bienBan.loai_bb), safe(donVi.ten || bienBan.don_vi_ql)].filter(Boolean).join('_') || 'bien-ban';
}

/**
 * Lấy dữ liệu biên bản + mẫu đang dùng, trả về file .docx đã điền.
 * override: { ngay_ban_hanh } dùng khi ban hành. bb: dữ liệu bienban.get đã có.
 */
export async function generateBienBanDocx(call, id, override = {}, bb = null) {
  const data = bb || await call('bienban.get', { id });
  const tpl = await call('template.get', { loai_bb: data.bienBan.loai_bb });
  const { renderDocx } = await import('./render.js');
  const filled = { ...data, bienBan: { ...data.bienBan, ...override } };
  const bytes = renderDocx(tpl.base64, buildBienBanData(filled));
  return { bytes, name: docName(filled.bienBan, data.donVi) + '.docx', bienBan: filled.bienBan, template: tpl };
}

/** Sào đạt trong biên bản kiểm định nhưng chưa có giấy chứng nhận. */
export function polesNeedingCert(bb) {
  if (!bb || bb.bienBan?.loai_bb !== 'BBKD_SAO' || bb.bienBan?.trang_thai !== 'ban_hanh') return [];
  const done = new Set((bb.giayCn || []).map((g) => g.dung_cu_id));
  return (bb.items || []).filter((i) => i.ket_qua === 'dat' && !done.has(i.dung_cu_id));
}

/** Hạn hiệu lực giấy: ngày thí nghiệm + chu kỳ loại dụng cụ (mặc định 12 tháng). */
export function certValidUntil(bb, item) {
  const months = Number(bb.loaiMap?.[item.loai]?.chu_ky_thang) || 12;
  return addMonths(bb.bienBan.ngay_tn, months);
}

/** Sinh Giấy CN (.docx) cho một sào; mã QR trỏ tới file PDF biên bản kiểm định. tpl: mẫu GCN_SAO đã tải. */
export async function generateGiayCnDocx(bb, item, giay, tpl) {
  const [{ renderDocx }, QR] = await Promise.all([import('./render.js'), import('qrcode')]);
  const link = bb.bienBan.file_pdf || '';
  const images = {};
  if (link) {
    const url = await QR.toDataURL(link, { margin: 1, width: 300 });
    images.QR = base64ToBytes(url.split(',')[1]);
  }
  const data = buildGiayCnData({ ...bb, item, giay, linkBb: link });
  return renderDocx(tpl.base64, data, { images });
}

/** Tên file Giấy CN: GCN_<mã hiệu>_<ngày TN>.docx */
export function giayCnName(bb, item) {
  const safe = (x) => String(x || '').replace(/[\\/:*?"<>|]+/g, '-').trim();
  return ['GCN', safe(item.ma_hieu), safe(bb.bienBan?.ngay_tn)].filter(Boolean).join('_') + '.docx';
}

/** Gói nhiều file vào một .zip. files: [{ name, bytes }]. Trùng tên thì thêm (2), (3)… */
export async function zipFiles(files) {
  const { default: PizZip } = await import('pizzip');
  const zip = new PizZip();
  const used = new Set();
  for (const f of files) {
    let name = f.name;
    for (let k = 2; used.has(name); k++) name = f.name.replace(/(\.[^.]+)?$/, ` (${k})$1`);
    used.add(name);
    zip.file(name, f.bytes);
  }
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' });
}

/** Ảnh PNG mã QR (data URL) cho một đường dẫn. */
export async function qrDataUrl(link) {
  const QR = await import('qrcode');
  return QR.toDataURL(link, { margin: 1, width: 360 });
}
