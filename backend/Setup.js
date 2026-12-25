/**
 * Chạy MỘT LẦN trong trình soạn Apps Script (chọn hàm setupProject → Run).
 * Đọc cấu hình máy từ LOCAL_CONFIG (backend/Local.js, không commit lên GitHub).
 * Chạy lại an toàn: không ghi trùng dữ liệu đã có.
 */
function setupProject() {
  var cfg = (typeof LOCAL_CONFIG !== 'undefined') ? LOCAL_CONFIG : {};
  var props = PropertiesService.getScriptProperties();
  var ssId = cfg.SPREADSHEET_ID || SpreadsheetApp.getActive().getId();
  props.setProperty('SPREADSHEET_ID', ssId);
  if (cfg.DRIVE_ROOT_ID) {
    DriveApp.getFolderById(cfg.DRIVE_ROOT_ID); // kiểm tra quyền truy cập thư mục
    props.setProperty('DRIVE_ROOT_ID', cfg.DRIVE_ROOT_ID);
  }
  if (cfg.GOOGLE_CLIENT_ID) props.setProperty('GOOGLE_CLIENT_ID', cfg.GOOGLE_CLIENT_ID);
  setupSchema();
  var n = seedMasterData_(cfg.ADMIN_EMAIL);
  var msg = 'Đã cấu hình. Nạp mới: ' + JSON.stringify(n);
  console.log(msg);
  return msg;
}

function seedMasterData_(adminEmail) {
  var added = { DonViQL: 0, DonViTN: 0, LoaiDC: 0, Users: 0 };
  var existing = function (sheet, key) {
    return dbAll(sheet).map(function (r) { return String(r[key]); });
  };
  var ql = existing('DonViQL', 'ma');
  SEED.don_vi_ql.forEach(function (d) {
    if (ql.indexOf(d.ten_viet_tat) >= 0) return;
    dbInsert('DonViQL', { ma: d.ten_viet_tat, ten: d.ten, ten_viet_tat: d.ten_viet_tat, truc_thuoc: d.truc_thuoc, emails: '', active: true });
    added.DonViQL++;
  });
  var tn = existing('DonViTN', 'ma');
  SEED.don_vi_tn.forEach(function (d) {
    if (tn.indexOf(d.ma) >= 0) return;
    dbInsert('DonViTN', { ma: d.ma, ten: d.ten, active: true });
    added.DonViTN++;
  });
  var loai = existing('LoaiDC', 'ma');
  SEED.loai_dc.forEach(function (d) {
    if (loai.indexOf(d.ma) >= 0) return;
    dbInsert('LoaiDC', { ma: d.ma, ten: d.ten, chu_ky_thang: d.chu_ky_thang, mau_bien_ban: d.mau_bien_ban, active: true });
    added.LoaiDC++;
  });
  if (adminEmail) {
    var users = existing('Users', 'email').map(function (e) { return e.toLowerCase(); });
    if (users.indexOf(adminEmail.toLowerCase()) < 0) {
      dbInsert('Users', { email: adminEmail, ho_ten: 'Quản trị hệ thống', roles: 'ADMIN', don_vi_tn: '', active: true, created_at: new Date() });
      added.Users++;
    }
  }
  return added;
}

if (typeof module !== 'undefined') module.exports = { setupProject: setupProject };
