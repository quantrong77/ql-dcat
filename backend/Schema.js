var SCHEMA = {
  Users: ['email', 'ho_ten', 'roles', 'don_vi_tn', 'don_vi_ql', 'active', 'created_at'],
  DonViQL: ['ma', 'ten', 'ten_viet_tat', 'truc_thuoc', 'emails', 'active'],
  DonViTN: ['ma', 'ten', 'active'],
  PhanCong: ['don_vi_tn', 'don_vi_ql'],
  LoaiDC: ['ma', 'ten', 'chu_ky_thang', 'mau_bien_ban', 'active'],
  // Mức thử theo loại và cấp điện áp (cap_kv trống = mọi cấp): điện áp/thời gian điền sẵn, dòng rò tối đa để tự đánh giá.
  MucThu: ['loai', 'cap_kv', 'dien_ap_thoi_gian', 'dong_ro_max', 'ghi_chu'],
  DungCu: ['id', 'don_vi_ql', 'vi_tri', 'ma_hieu', 'loai', 'cap_kv', 'hieu', 'kieu', 'nam_sx', 'so_seri', 'trang_thai', 'ngay_tn_gan_nhat', 'ngay_tn_tiep', 'created_at', 'updated_at', 'ten'],
  DotTN: ['id', 'ten', 'tu_ngay', 'den_ngay', 'han_dang_ky', 'trang_thai'],
  DangKy: ['id', 'dot_id', 'don_vi_ql', 'loai', 'so_luong', 'bo_sung', 'huy', 'ghi_chu', 'nguoi_dk', 'ngay_dk'],
  DangKyDC: ['id', 'dot_id', 'don_vi_ql', 'dung_cu_id', 'loai', 'ma_hieu', 'ten', 'hieu_kieu', 'nam_sx', 'so_seri', 'ngay_dk', 'ghi_chu', 'nguoi_nap', 'ngay_nap'],
  BienBan: ['id', 'so_bb', 'loai_bb', 'don_vi_ql', 'dot_id', 'ngay_tn', 'ngay_ban_hanh', 'trang_thai', 'nhiet_do', 'do_am', 'ly_do', 'nguoi_lap', 'file_docx', 'file_pdf', 'nguon', 'ghi_chu', 'ket_luan', 'truong', 'lanh_dao', 'updated_at'],
  KetQua: ['id', 'bien_ban_id', 'dung_cu_id', 'kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro', 'ket_qua', 'nguyen_nhan'],
  GiayCN: ['id', 'dung_cu_id', 'bien_ban_id', 'so_giay', 'hieu_luc_den', 'file_docx', 'file_pdf', 'trang_thai'],
  BienDong: ['id', 'dung_cu_id', 'loai', 'tu_don_vi', 'den_don_vi', 'ngay', 'ghi_chu', 'nguoi_ghi'],
  DeXuat: ['id', 'bien_ban_id', 'nguoi_de_xuat', 'noi_dung', 'trang_thai', 'tra_loi', 'ngay'],
  Template: ['id', 'loai_bb', 'ten', 'file_id', 'active', 'ngay_nap'],
  TieuChuan: ['id', 'ten', 'so_hieu', 'loai', 'ghi_chu', 'file_id', 'file_ten', 'mime', 'kich_thuoc', 'nguoi_nap', 'ngay_nap'],
  YeuCauTK: ['email', 'ho_ten', 'vai_tro', 'don_vi_ql', 'don_vi_tn', 'dien_thoai', 'ghi_chu', 'trang_thai', 'ngay_gui', 'nguoi_duyet', 'ngay_duyet', 'ly_do'],
  CauHinh: ['khoa', 'gia_tri'],
  NhatKy: ['thoi_gian', 'email', 'hanh_dong', 'doi_tuong', 'chi_tiet']
};

function setupSchema() {
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Thiếu Script Property SPREADSHEET_ID.');
  var spreadsheet = SpreadsheetApp.openById(id);
  if (spreadsheet.getSpreadsheetTimeZone() !== 'Asia/Ho_Chi_Minh') spreadsheet.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
  Object.keys(SCHEMA).forEach(function (name) {
    var sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
    if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
    else addMissingColumns_(sheet, name);
    sheet.setFrozenRows(1);
  });
  return 'Schema đã sẵn sàng.';
}

/** Thêm vào cuối hàng tiêu đề các cột có trong SCHEMA nhưng sheet chưa có (nâng cấp schema không mất dữ liệu). */
function addMissingColumns_(sheet, name) {
  var width = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, width).getValues()[0].map(String);
  var missing = SCHEMA[name].filter(function (h) { return headers.indexOf(h) < 0; });
  if (missing.length) sheet.getRange(1, sheet.getLastColumn() + 1, 1, missing.length).setValues([missing]);
  return missing;
}

if (typeof module !== 'undefined') module.exports = { SCHEMA: SCHEMA, setupSchema: setupSchema };
