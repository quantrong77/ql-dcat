/**
 * Giai đoạn 6: mẫu biên bản (.docx có trường {{...}}), cấu hình người ký, dữ liệu để sinh biên bản,
 * và chuyển DOCX → PDF bằng Google Drive (tải lên dạng Google Docs rồi xuất PDF).
 * Việc điền mẫu chạy ở trình duyệt (docxtemplater); máy chủ chỉ lưu mẫu và chuyển PDF.
 */
var TEMPLATE_LOAI = { BBTN_GUB: 'BBTN găng, ủng, bút', BBTN_THAM: 'BBTN thảm', BBTN_GHE: 'BBTN ghế', BBTN_DAY: 'BBTN dây an toàn, khóa chống ngã, hộp chống rơi', BBKD_SAO: 'BBKĐ sào', GCN_SAO: 'Giấy CN kiểm định sào' };
var CAU_HINH_KEYS = { ky_truong: 'Đội trưởng/Tổ trưởng ký', ky_lanh_dao: 'Lãnh đạo ký (TL. Giám đốc)', canh_bao_ngay: 'Cảnh báo trước hạn (ngày)', app_url: 'Địa chỉ phần mềm (gắn vào email)', nhac_email: 'Gửi email nhắc hạn (bat/tat)', giao_dien: 'Giao diện (co_dien/tem)' };
var GIAO_DIEN = ['co_dien', 'tem', 'mem'];
var DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
var MAX_DOCX_BYTES = 5 * 1024 * 1024;
var TEMPLATE_FOLDER = 'Mau bien ban';

/** Kiểm tra yêu cầu nạp mẫu (hàm thuần). bytesLen = số byte sau giải mã, head = 2 byte đầu. */
function validateTemplateUpload(payload, bytesLen, head) {
  var errors = [];
  var loai = str_(payload && payload.loai_bb);
  if (!Object.prototype.hasOwnProperty.call(TEMPLATE_LOAI, loai)) errors.push('Chọn loại mẫu.');
  var ten = str_(payload && payload.ten);
  if (!/\.docx$/i.test(ten)) errors.push('Chỉ nhận file .docx.');
  if (ten.length > 150) errors.push('Tên file quá dài.');
  if (!bytesLen) errors.push('File rỗng.');
  else if (bytesLen > MAX_DOCX_BYTES) errors.push('File lớn hơn 5 MB.');
  else if (head !== 'PK') errors.push('File không phải .docx hợp lệ.');
  var tags = payload && payload.tags;
  if (tags !== undefined && (!Array.isArray(tags) || !tags.length)) errors.push('Mẫu chưa có trường {{...}} nào.');
  return errors;
}

/** Ghép thân multipart/related cho Drive API (metadata JSON + nội dung file). bytes: mảng byte. */
function buildMultipart_(boundary, meta, mime, bytes, encode) {
  var head = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
    '\r\n--' + boundary + '\r\nContent-Type: ' + mime + '\r\n\r\n';
  var tail = '\r\n--' + boundary + '--';
  return encode(head).concat(bytes, encode(tail));
}

function rootFolder_() {
  var id = PropertiesService.getScriptProperties().getProperty('DRIVE_ROOT_ID');
  if (!id) throw appError_('VALIDATION', 'Chưa cấu hình thư mục Drive gốc (DRIVE_ROOT_ID).');
  return DriveApp.getFolderById(id);
}

function subFolder_(name) {
  var root = rootFolder_();
  var it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}

function templateRows_() {
  return dbAll('Template').map(plainRow_).map(function (t) {
    t.active = t.active === true || String(t.active).toUpperCase() === 'TRUE';
    return t;
  });
}

function handleTemplateList() {
  var rows = templateRows_().sort(function (a, b) { return String(b.ngay_nap) < String(a.ngay_nap) ? -1 : 1; });
  return { loai: TEMPLATE_LOAI, mau: rows };
}

function handleTemplateUpload(payload, user) {
  payload = payload || {};
  var bytes = [];
  try { bytes = Utilities.base64Decode(String(payload.base64 || '')); } catch (e) { bytes = []; }
  var head = bytes.length >= 2 ? String.fromCharCode(bytes[0] & 255, bytes[1] & 255) : '';
  var errors = validateTemplateUpload(payload, bytes.length, head);
  if (errors.length) throw vError_(errors);
  var loai = str_(payload.loai_bb);
  var file = subFolder_(TEMPLATE_FOLDER).createFile(Utilities.newBlob(bytes, DOCX_MIME, loai + ' - ' + str_(payload.ten)));
  var now = new Date();
  var patches = templateRows_().filter(function (t) { return t.loai_bb === loai && t.active; })
    .map(function (t) { return { id: t.id, active: false }; });
  patches.push({ id: newId_('TPL-'), loai_bb: loai, ten: str_(payload.ten), file_id: file.getId(), active: true, ngay_nap: now });
  dbUpsertMany('Template', 'id', patches, cell_);
  logAction_(user, 'template.upload', loai, str_(payload.ten));
  return handleTemplateList();
}

/** Bật lại một mẫu cũ (mỗi loại chỉ một mẫu đang dùng). */
function handleTemplateActivate(payload, user) {
  var id = str_(payload && payload.id);
  var rows = templateRows_();
  var t = rows.filter(function (r) { return r.id === id; })[0];
  if (!t) throw appError_('VALIDATION', 'Không tìm thấy mẫu.');
  var patches = rows.filter(function (r) { return r.loai_bb === t.loai_bb; })
    .map(function (r) { return { id: r.id, active: r.id === id }; });
  dbUpsertMany('Template', 'id', patches, cell_);
  logAction_(user, 'template.activate', t.loai_bb, t.ten);
  return handleTemplateList();
}

function handleTemplateGet(payload) {
  var loai = str_(payload && payload.loai_bb);
  var id = str_(payload && payload.id);
  var t = templateRows_().filter(function (r) { return id ? r.id === id : (r.loai_bb === loai && r.active); })[0];
  if (!t) throw appError_('VALIDATION', 'Chưa nạp mẫu cho loại biên bản này (Quản trị → Mẫu biên bản).');
  var blob = DriveApp.getFileById(t.file_id).getBlob();
  return { id: t.id, loai_bb: t.loai_bb, ten: t.ten, base64: Utilities.base64Encode(blob.getBytes()) };
}

function cauHinhMap_() {
  var out = {};
  dbAll('CauHinh').forEach(function (r) { out[str_(r.khoa)] = str_(r.gia_tri); });
  return out;
}

/** Giao diện admin đã chọn cho mọi người dùng; chưa chọn thì là giao diện cổ điển. */
function giaoDien_() {
  var v = cauHinhMap_().giao_dien;
  return GIAO_DIEN.indexOf(v) >= 0 ? v : 'co_dien';
}

function handleCauHinhGet() {
  var all = cauHinhMap_();
  var out = {};
  Object.keys(CAU_HINH_KEYS).forEach(function (k) { out[k] = all[k] || ''; });
  return { nhan: CAU_HINH_KEYS, gia_tri: out };
}

function handleCauHinhSave(payload, user) {
  var values = (payload && payload.gia_tri) || {};
  var rows = [];
  Object.keys(values).forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(CAU_HINH_KEYS, k)) throw appError_('VALIDATION', 'Khóa cấu hình không hợp lệ: ' + k);
    var v = str_(values[k]);
    if (v.length > 100) throw appError_('VALIDATION', 'Giá trị quá dài: ' + CAU_HINH_KEYS[k]);
    if (k === 'canh_bao_ngay' && v && !(/^\d+$/.test(v) && +v >= 1 && +v <= 365)) throw appError_('VALIDATION', 'Số ngày cảnh báo phải từ 1 đến 365.');
    if (k === 'nhac_email' && v && v !== 'bat' && v !== 'tat') throw appError_('VALIDATION', 'Gửi email nhắc hạn chỉ nhận "bat" hoặc "tat".');
    if (k === 'giao_dien' && v && GIAO_DIEN.indexOf(v) < 0) throw appError_('VALIDATION', 'Giao diện chỉ nhận "co_dien", "tem" hoặc "mem".');
    if (k === 'app_url' && v && !/^https:\/\/[^\s"<>]+$/.test(v)) throw appError_('VALIDATION', 'Địa chỉ phần mềm phải bắt đầu bằng https://');
    rows.push({ khoa: k, gia_tri: v });
  });
  if (rows.length) dbUpsertMany('CauHinh', 'khoa', rows, cell_);
  logAction_(user, 'cauhinh.save', rows.map(function (r) { return r.khoa; }).join(','), '');
  return handleCauHinhGet();
}

/** Danh sách biên bản trong phạm vi, kèm số dụng cụ, số đã nhập kết quả, số không đạt và số đề xuất chờ xử lý. */
function handleBienBanList(payload, user) {
  var ql = str_(payload && payload.don_vi_ql);
  var count = {};
  var bump = function (id, k) { id = str_(id); count[id] = count[id] || { so_dc: 0, da_nhap: 0, khong_dat: 0, de_xuat: 0, thieu_giay: 0 }; count[id][k]++; };
  var coGiay = {};
  dbAll('GiayCN').forEach(function (g) { coGiay[str_(g.bien_ban_id) + '|' + str_(g.dung_cu_id)] = true; });
  dbAll('KetQua').forEach(function (k) {
    var kq = str_(k.ket_qua);
    bump(k.bien_ban_id, 'so_dc');
    if (kq === 'dat' || kq === 'khong_dat') bump(k.bien_ban_id, 'da_nhap');
    if (kq === 'khong_dat') bump(k.bien_ban_id, 'khong_dat');
    if (kq === 'dat' && !coGiay[str_(k.bien_ban_id) + '|' + str_(k.dung_cu_id)]) bump(k.bien_ban_id, 'thieu_giay');
  });
  dbAll('DeXuat').forEach(function (d) { if (str_(d.trang_thai) === 'moi') bump(d.bien_ban_id, 'de_xuat'); });
  return dbAll('BienBan').filter(function (b) {
    var u = str_(b.don_vi_ql);
    return inScope(user.scope, u) && (!ql || u === ql);
  }).map(function (b) {
    var r = plainRow_(b);
    var c = count[str_(r.id)] || { so_dc: 0, da_nhap: 0, khong_dat: 0, de_xuat: 0, thieu_giay: 0 };
    return { id: r.id, so_bb: r.so_bb, loai_bb: r.loai_bb, don_vi_ql: r.don_vi_ql, ngay_tn: r.ngay_tn, ngay_ban_hanh: r.ngay_ban_hanh,
      trang_thai: r.trang_thai, file_pdf: r.file_pdf, file_docx: r.file_docx, nguon: r.nguon, nguoi_lap: r.nguoi_lap, updated_at: r.updated_at,
      so_dc: c.so_dc, da_nhap: c.da_nhap, khong_dat: c.khong_dat, de_xuat: c.de_xuat,
      thieu_giay: r.loai_bb === 'BBKD_SAO' && r.trang_thai === 'ban_hanh' ? c.thieu_giay : 0 };
  }).sort(function (a, b) { return String(a.ngay_tn) < String(b.ngay_tn) ? 1 : -1; });
}

/** Ghép KetQua của biên bản với DungCu (hàm thuần). Giữ thứ tự dòng như trong sheet. */
function joinBienBanItems(bienBanId, ketQua, dungCu) {
  var dc = {};
  dungCu.forEach(function (d) { dc[str_(d.id)] = d; });
  return ketQua.filter(function (k) { return str_(k.bien_ban_id) === bienBanId; }).map(function (k) {
    var d = dc[str_(k.dung_cu_id)] || {};
    var out = {};
    ['ma_hieu', 'loai', 'cap_kv', 'hieu', 'kieu', 'nam_sx', 'so_seri', 'vi_tri', 'ngay_tn_tiep', 'don_vi_ql'].forEach(function (f) { out[f] = d[f] === undefined ? '' : d[f]; });
    Object.keys(k).forEach(function (f) { out[f] = k[f]; });
    return plainRow_(out);
  });
}

function handleBienBanGet(payload, user) {
  var id = str_(payload && payload.id);
  var bb = dbFind('BienBan', function (b) { return str_(b.id) === id; })[0];
  if (!bb || !inScope(user.scope, str_(bb.don_vi_ql))) throw appError_('VALIDATION', 'Không tìm thấy biên bản trong phạm vi của bạn.');
  var donVi = dbFind('DonViQL', function (d) { return str_(d.ma) === str_(bb.don_vi_ql); })[0] || {};
  var loaiMap = {};
  dbAll('LoaiDC').forEach(function (l) { loaiMap[str_(l.ma)] = plainRow_(l); });
  return {
    bienBan: plainRow_(bb),
    items: joinBienBanItems(id, dbAll('KetQua'), dbAll('DungCu')),
    donVi: plainRow_(donVi),
    loaiMap: loaiMap,
    cauHinh: handleCauHinhGet().gia_tri,
    deXuat: dbFind('DeXuat', function (d) { return str_(d.bien_ban_id) === id; }).map(plainRow_),
    giayCn: dbFind('GiayCN', function (g) { return str_(g.bien_ban_id) === id; }).map(plainRow_)
  };
}

function driveFetch_(url, opts) {
  opts = opts || {};
  opts.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  opts.muteHttpExceptions = true;
  var res = UrlFetchApp.fetch(url, opts);
  var code = res.getResponseCode();
  if (code >= 300) {
    console.error('Drive API ' + code + ': ' + res.getContentText().slice(0, 500));
    throw appError_('INTERNAL', 'Google Drive không chuyển được file (mã ' + code + ').');
  }
  return res;
}

/** DOCX (base64) → PDF (base64) qua Google Docs. File tạm bị xóa ngay sau khi xuất. */
function handleDocToPdf(payload, user) {
  payload = payload || {};
  var bytes = [];
  try { bytes = Utilities.base64Decode(String(payload.base64 || '')); } catch (e) { bytes = []; }
  if (!bytes.length || bytes.length > MAX_DOCX_BYTES * 2) throw appError_('VALIDATION', 'File DOCX không hợp lệ.');
  var ten = str_(payload.ten).replace(/\.docx$/i, '') || 'bien-ban';
  var pdf = docxToPdfBytes_(bytes, ten);
  logAction_(user, 'doc.toPdf', ten, pdf.length + ' byte');
  return { ten: ten + '.pdf', base64: Utilities.base64Encode(pdf) };
}

if (typeof module !== 'undefined') {
  module.exports = { validateTemplateUpload: validateTemplateUpload, buildMultipart_: buildMultipart_, joinBienBanItems: joinBienBanItems, TEMPLATE_LOAI: TEMPLATE_LOAI, CAU_HINH_KEYS: CAU_HINH_KEYS };
}
