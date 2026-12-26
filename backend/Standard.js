/**
 * Tra cứu tiêu chuẩn theo loại dụng cụ. File (PDF, DOCX) lưu trong thư mục Drive "Tieu chuan";
 * sheet TieuChuan giữ thông tin và các loại dụng cụ áp dụng (mã loại, cách nhau bằng dấu phẩy).
 * Mọi người dùng xem được; chỉ Quản trị nạp, sửa, xóa.
 */
var STANDARD_FOLDER = 'Tieu chuan';
var STANDARD_MAX_BYTES = 15 * 1024 * 1024;
var STANDARD_TYPES = {
  pdf: { mime: 'application/pdf', head: '%PDF' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', head: 'PK' }
};

function standardLoai_(value) {
  var list = Array.isArray(value) ? value : String(value || '').split(/[,;\s]+/);
  var seen = {};
  return list.map(str_).filter(function (x) { if (!x || seen[x]) return false; seen[x] = true; return true; });
}

/** Kiểm tra thông tin tiêu chuẩn (hàm thuần). knownLoai: các mã loại dụng cụ có trong danh mục. */
function validateStandard(input, knownLoai) {
  var errors = [];
  var ten = str_(input && input.ten);
  if (!ten) errors.push('Nhập tên tiêu chuẩn.');
  else if (ten.length > 200) errors.push('Tên tiêu chuẩn quá dài (tối đa 200 ký tự).');
  if (str_(input && input.so_hieu).length > 80) errors.push('Số hiệu quá dài (tối đa 80 ký tự).');
  if (str_(input && input.ghi_chu).length > 500) errors.push('Ghi chú quá dài (tối đa 500 ký tự).');
  var loai = standardLoai_(input && input.loai);
  if (!loai.length) errors.push('Chọn ít nhất một loại dụng cụ áp dụng.');
  var bad = loai.filter(function (l) { return knownLoai.indexOf(l) < 0; });
  if (bad.length) errors.push('Loại dụng cụ không có trong danh mục: ' + bad.join(', ') + '.');
  return errors;
}

/** Kiểm tra file nạp lên (hàm thuần): đuôi .pdf/.docx, dung lượng, chữ ký đầu file. */
function validateStandardFile(name, bytesLen, head) {
  var errors = [];
  var m = /\.(pdf|docx)$/i.exec(str_(name));
  if (!m) { errors.push('Chỉ nhận file .pdf hoặc .docx.'); return errors; }
  if (str_(name).length > 150) errors.push('Tên file quá dài.');
  if (!bytesLen) errors.push('File rỗng.');
  else if (bytesLen > STANDARD_MAX_BYTES) errors.push('File lớn hơn 15 MB.');
  else if (head.indexOf(STANDARD_TYPES[m[1].toLowerCase()].head) !== 0) errors.push('Nội dung file không đúng định dạng ' + m[1].toLowerCase() + '.');
  return errors;
}

function standardRow_(r) {
  var o = plainRow_(r);
  o.loai = standardLoai_(o.loai);
  o.kich_thuoc = Number(o.kich_thuoc) || 0;
  delete o.file_id;
  return o;
}

function knownLoai_() { return dbAll('LoaiDC').map(function (l) { return str_(l.ma); }); }

function findStandard_(id) {
  var r = dbFind('TieuChuan', function (x) { return str_(x.id) === str_(id); })[0];
  if (!r) throw appError_('VALIDATION', 'Không tìm thấy tiêu chuẩn.');
  return r;
}

function handleStandardList() {
  return dbAll('TieuChuan').map(standardRow_).sort(function (a, b) { return a.ten.localeCompare(b.ten, 'vi'); });
}

function handleStandardFile(payload) {
  var r = findStandard_(payload && payload.id);
  var bytes = DriveApp.getFileById(str_(r.file_id)).getBlob().getBytes();
  return { id: str_(r.id), file_ten: str_(r.file_ten), mime: str_(r.mime), base64: Utilities.base64Encode(bytes) };
}

/** payload: { id?, ten, so_hieu, loai[], ghi_chu, file_ten?, base64? } — chưa có id thì bắt buộc kèm file. */
function handleStandardSave(payload, user) {
  payload = payload || {};
  var errors = validateStandard(payload, knownLoai_());
  var id = str_(payload.id);
  var existing = id ? findStandard_(id) : null;
  var bytes = [];
  if (payload.base64 || !existing) {
    try { bytes = Utilities.base64Decode(String(payload.base64 || '')); } catch (e) { bytes = []; }
    var head = bytes.slice(0, 4).map(function (b) { return String.fromCharCode(b & 255); }).join('');
    errors = errors.concat(validateStandardFile(payload.file_ten, bytes.length, head));
  }
  if (errors.length) throw vError_(errors);
  var row = {
    id: existing ? str_(existing.id) : newId_('TC-'), ten: str_(payload.ten), so_hieu: str_(payload.so_hieu),
    loai: standardLoai_(payload.loai).join(','), ghi_chu: str_(payload.ghi_chu)
  };
  if (bytes.length) {
    var ext = /\.pdf$/i.test(str_(payload.file_ten)) ? 'pdf' : 'docx';
    var file = subFolder_(STANDARD_FOLDER).createFile(Utilities.newBlob(bytes, STANDARD_TYPES[ext].mime, str_(payload.file_ten)));
    if (existing && str_(existing.file_id)) { try { DriveApp.getFileById(str_(existing.file_id)).setTrashed(true); } catch (e) { /* file cũ đã mất */ } }
    row.file_id = file.getId();
    row.file_ten = str_(payload.file_ten);
    row.mime = STANDARD_TYPES[ext].mime;
    row.kich_thuoc = bytes.length;
    row.nguoi_nap = str_(user.ho_ten) || str_(user.email);
    row.ngay_nap = new Date().toISOString();
  }
  dbUpsertMany('TieuChuan', 'id', [row], cell_);
  logAction_(user, existing ? 'tieuchuan.update' : 'tieuchuan.create', row.id, row.ten);
  return handleStandardList();
}

function handleStandardDelete(payload, user) {
  var r = findStandard_(payload && payload.id);
  if (str_(r.file_id)) { try { DriveApp.getFileById(str_(r.file_id)).setTrashed(true); } catch (e) { /* file đã mất */ } }
  dbReplaceWhere('TieuChuan', function (x) { return str_(x.id) === str_(r.id); }, []);
  logAction_(user, 'tieuchuan.delete', str_(r.id), str_(r.ten));
  return handleStandardList();
}

if (typeof module !== 'undefined') module.exports = { validateStandard: validateStandard, validateStandardFile: validateStandardFile, standardLoai_: standardLoai_ };
