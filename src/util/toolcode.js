/** Dụng cụ đang mang mã `ma` như mã cũ (đã đổi mã hoặc gộp). Chỉ nhận khi có đúng một dụng cụ chưa hủy khớp. */
export function byOldCode(tools = [], unit, ma, loai = '') {
  const key = String(ma || '').trim().toUpperCase();
  if (!key) return null;
  const hits = tools.filter((t) => t.don_vi_ql === unit && t.trang_thai !== 'da_huy' && (!loai || t.loai === loai)
    && (t.ma_cu || []).some((m) => String(m).toUpperCase() === key));
  return hits.length === 1 ? hits[0] : null;
}
