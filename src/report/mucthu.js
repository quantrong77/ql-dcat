// Mức thử theo loại dụng cụ và cấp điện áp (Quản trị → Chu kỳ thí nghiệm → Mức thử):
// điện áp/thời gian điền sẵn vào biên bản, dòng rò tối đa để tự đánh giá Đạt/Không đạt.
// Cùng với: ngày thí nghiệm lần sau và kết luận soạn sẵn của biên bản.
import { addMonths } from '../docgen/bienban.js';

/** Dùng khi Quản trị chưa lưu bảng mức thử. Dòng rò tối đa để trống: Quản trị điền theo tiêu chuẩn. */
export const DEFAULT_MUC_THU = [
  { loai: 'GANG', cap_kv: '1', dien_ap_thoi_gian: '5/3', dong_ro_max: '', ghi_chu: '' },
  { loai: 'GANG', cap_kv: '26.5', dien_ap_thoi_gian: '10/3', dong_ro_max: '', ghi_chu: '' },
  { loai: 'UNG', cap_kv: '', dien_ap_thoi_gian: '20/3', dong_ro_max: '', ghi_chu: '' },
  { loai: 'THAM', cap_kv: '', dien_ap_thoi_gian: '20/3', dong_ro_max: '', ghi_chu: '' }
];

/** "6,2" hoặc "6.2" → 6.2; trống hoặc không phải số → NaN. */
export function toNum(v) {
  const s = String(v ?? '').trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

/** Bảng mức thử đang dùng: bảng Quản trị đã lưu, chưa lưu thì bảng mặc định. */
export const rulesOf = (danhMuc = {}) => (Array.isArray(danhMuc.mucThu) && danhMuc.mucThu.length ? danhMuc.mucThu : DEFAULT_MUC_THU);

/** Mức thử của một dụng cụ: đúng loại và cấp kV trước, không có thì dòng cùng loại để trống cấp kV. */
export function mucFor(rules = [], loai, capKv) {
  const cap = toNum(capKv);
  const same = rules.filter((r) => r.loai === loai);
  return same.find((r) => String(r.cap_kv ?? '').trim() !== '' && toNum(r.cap_kv) === cap)
    || same.find((r) => String(r.cap_kv ?? '').trim() === '') || null;
}

const CODE_LETTER = { GANG: 'G', UNG: 'U' };

/** Cấp kV ghi trong mã găng, ủng: "G1-01" → '1', "YOTSUGI U26.5-THU-01" → '26.5'; mã không ghi thì ''. */
export function capFromCode(loai, maHieu) {
  const m = /(?:^|\s)([GU])\s?(\d+(?:[.,]\d+)?)(?=[-\s]|$)/i.exec(String(maHieu ?? ''));
  return m && m[1].toUpperCase() === CODE_LETTER[loai] ? m[2].replace(',', '.') : '';
}

/** Mức thử của dụng cụ: theo ô cấp điện áp; ô trống (hoặc không phải số) thì theo cấp ghi trong mã. */
export function mucOf(rules = [], tool = {}) {
  return mucFor(rules, tool.loai, toNum(tool.cap_kv) > 0 ? tool.cap_kv : capFromCode(tool.loai, tool.ma_hieu));
}

/** Điện áp/thời gian điền sẵn cho dụng cụ mới thêm vào biên bản. */
export const defaultDienAp = (rules, tool = {}) => mucOf(rules, tool)?.dien_ap_thoi_gian || '';

const BINH_THUONG = new Set(['', '-', 'bình thường', 'binh thuong', 'tốt', 'đạt']);
const AUTO_REASON = /^Dòng rò [\d.,]+ mA vượt mức [\d.,]+ mA$/;

/**
 * Đánh giá theo dòng rò vừa nhập. Trả về { ket_qua, nguyen_nhan, max } để ghi vào dòng, hoặc null nếu không tự đánh giá
 * (chưa có mức tối đa, ô trống hoặc không phải số). Kiểm tra bên ngoài không bình thường thì không tự chuyển sang Đạt.
 */
export function judgeLeak(item = {}, rules = []) {
  const rule = mucOf(rules, item);
  const max = toNum(rule?.dong_ro_max);
  const v = toNum(item.dong_ro);
  if (!(max > 0) || Number.isNaN(v)) return null;
  const reason = String(item.nguyen_nhan || '');
  if (v > max) {
    return { ket_qua: 'khong_dat', max, nguyen_nhan: reason.trim() && !AUTO_REASON.test(reason) ? reason : `Dòng rò ${String(item.dong_ro).trim()} mA vượt mức ${rule.dong_ro_max} mA` };
  }
  if (!BINH_THUONG.has(String(item.kiem_tra_ngoai ?? '').trim().toLowerCase())) return null;
  return { ket_qua: 'dat', max, nguyen_nhan: AUTO_REASON.test(reason) ? '' : reason };
}

/** Mức tối đa để hiện gợi ý cạnh ô dòng rò (vd "≤ 9 mA"), hoặc ''. */
export function leakHint(item = {}, rules = []) {
  const max = mucOf(rules, item)?.dong_ro_max;
  return toNum(max) > 0 ? `≤ ${String(max).replace('.', ',')} mA` : '';
}

/**
 * Ngày thí nghiệm lần sau của biên bản = ngày thí nghiệm + chu kỳ của loại dụng cụ.
 * Các loại khác chu kỳ trong cùng biên bản: lấy chu kỳ ngắn nhất, kèm danh sách để cảnh báo.
 * → { date: 'yyyy-mm-dd' | '', months, mixed: [{ loai, ten, months }] }
 */
export function nextTestDate(ngayTn, items = [], loaiDc = []) {
  const byMa = Object.fromEntries(loaiDc.map((l) => [l.ma, l]));
  const seen = new Map();
  items.forEach((i) => {
    const l = byMa[i.loai];
    const m = Number(l?.chu_ky_thang) || 0;
    if (m && !seen.has(i.loai)) seen.set(i.loai, { loai: i.loai, ten: l.ten || i.loai, months: m });
  });
  const list = [...seen.values()];
  if (!list.length) return { date: '', months: 0, mixed: [] };
  const months = Math.min(...list.map((x) => x.months));
  const mixed = new Set(list.map((x) => x.months)).size > 1 ? list : [];
  return { date: addMonths(ngayTn, months), months, mixed };
}

const VAT = { BBKD_SAO: 'Các sào cách điện', BBTN_GHE: 'Các ghế cách điện' };

/** Kết luận soạn sẵn: [nhãn nút, nội dung]. */
export function ketLuanOptions(loaiBb, items = []) {
  const vat = VAT[loaiBb] || 'Các dụng cụ an toàn';
  const fails = items.filter((i) => i.ket_qua === 'khong_dat').length;
  const out = [['Đạt yêu cầu', `${vat} đạt yêu cầu kỹ thuật./.`]];
  out.push(['Có dụng cụ không đạt', `Có ${fails || 'n'}/${items.length} dụng cụ không đạt yêu cầu kỹ thuật, không được sử dụng./.`]);
  return out;
}

/** Kết luận ghi "đạt" trong khi có dụng cụ không đạt (để cảnh báo trước khi hoàn tất). */
export function ketLuanMismatch(ketLuan, items = []) {
  const k = String(ketLuan || '').toLowerCase();
  const fails = items.filter((i) => i.ket_qua === 'khong_dat').length;
  return Boolean(k.trim()) && fails > 0 && /đạt yêu cầu/.test(k) && !/không đạt/.test(k);
}
