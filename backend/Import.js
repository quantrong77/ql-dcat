/**
 * Nạp dữ liệu cũ (file JSON do scripts/migrate_excel.py sinh ra) và thống kê đối soát.
 * Nạp theo id: dòng đã có thì cập nhật, chưa có thì thêm, nên chạy lại cùng một file không sinh trùng.
 */
var IMPORT_TABLES = ['DungCu', 'BienBan', 'KetQua', 'GiayCN'];
var IMPORT_MAX_ROWS = 5000;
var DATE_COLUMN_RE = /^(ngay|hieu_luc_den$|created_at$|updated_at$)/;
var ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Kiểm tra payload nạp; trả về { tables } đã lọc hoặc ném lỗi VALIDATION. known = { donVi, loai } (mảng mã). */
function prepareImport(payload, known) {
  var errors = [];
  var tables = payload && payload.tables;
  if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
    throw importError_(['Thiếu dữ liệu bảng (tables).']);
  }
  var out = {};
  var total = 0;
  Object.keys(tables).forEach(function (name) {
    if (IMPORT_TABLES.indexOf(name) < 0) { errors.push('Không được nạp bảng ' + name + '.'); return; }
    var rows = tables[name];
    if (!Array.isArray(rows)) { errors.push('Bảng ' + name + ' phải là danh sách.'); return; }
    total += rows.length;
    var seen = {};
    rows.forEach(function (row, i) {
      var where = name + ' dòng ' + (i + 1);
      if (!row || typeof row !== 'object' || Array.isArray(row)) { errors.push(where + ': không phải object.'); return; }
      Object.keys(row).forEach(function (k) {
        if (SCHEMA[name].indexOf(k) < 0) errors.push(where + ': cột lạ ' + k + '.');
      });
      var id = row.id;
      if (typeof id !== 'string' || !id.trim()) { errors.push(where + ': thiếu id.'); return; }
      if (seen[id]) errors.push(where + ': trùng id ' + id + '.');
      seen[id] = true;
      if (name === 'DungCu') {
        if (known.donVi.indexOf(String(row.don_vi_ql)) < 0) errors.push(where + ': đơn vị ' + row.don_vi_ql + ' không có trong danh mục.');
        if (known.loai.indexOf(String(row.loai)) < 0) errors.push(where + ': loại ' + row.loai + ' không có trong danh mục.');
      }
    });
    out[name] = rows;
  });
  if (total > IMPORT_MAX_ROWS) errors.push('Quá ' + IMPORT_MAX_ROWS + ' dòng trong một lần nạp.');
  if (!total && !errors.length) errors.push('Không có dòng nào để nạp.');
  if (errors.length) throw importError_(errors);
  return { tables: out };
}

function importError_(errors) {
  var shown = errors.slice(0, 10);
  if (errors.length > 10) shown.push('… và ' + (errors.length - 10) + ' lỗi khác.');
  var err = new Error(shown.join(' '));
  err.appCode = 'VALIDATION';
  return err;
}

/** Giá trị ghi vào ô: ngày ISO ở cột ngày → Date; chuỗi khác thêm dấu ' để Sheets không tự đổi "10/3" thành ngày. */
function toCellValue_(column, value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') {
    if (value === '') return '';
    var m = DATE_COLUMN_RE.test(column) && ISO_DATE_RE.exec(value);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return "'" + value;
  }
  return value;
}

/** Thống kê đối soát; scripts/migrate_excel.py compute_stats tính cùng công thức. */
function computeStats(tables) {
  var count = function (rows, key) {
    var c = {};
    rows.forEach(function (r) { var k = String(r[key] === undefined || r[key] === '' ? '' : r[key]); c[k] = (c[k] || 0) + 1; });
    return c;
  };
  var dc = tables.DungCu || [];
  var kq = tables.KetQua || [];
  var tested = {};
  kq.forEach(function (r) { tested[String(r.dung_cu_id)] = true; });
  var kqCount = count(kq, 'ket_qua');
  var bang = {};
  IMPORT_TABLES.forEach(function (name) { bang[name] = (tables[name] || []).length; });
  return {
    bang: bang,
    loai: count(dc, 'loai'),
    don_vi: count(dc, 'don_vi_ql'),
    ket_qua: {
      dat: kqCount.dat || 0,
      khong_dat: kqCount.khong_dat || 0,
      chua_tn: dc.filter(function (r) { return !tested[String(r.id)]; }).length
    }
  };
}

function handleAdminImport(payload, user) {
  var known = {
    donVi: dbAll('DonViQL').map(function (d) { return String(d.ma); }),
    loai: dbAll('LoaiDC').map(function (d) { return String(d.ma); })
  };
  var prepared = prepareImport(payload, known);
  var now = new Date();
  var result = {};
  IMPORT_TABLES.forEach(function (name) {
    var rows = prepared.tables[name];
    if (!rows) return;
    if (name === 'DungCu') rows = rows.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k]; }); o.updated_at = now; return o; });
    result[name] = dbUpsertMany(name, 'id', rows, function (column, value) { return toCellValue_(column, value); },
      name === 'DungCu' ? { created_at: now } : null);
  });
  logAction_(user, 'admin.import', String((payload && payload.nguon) || 'json'), JSON.stringify(result));
  return { ket_qua: result, thong_ke: handleAdminStats() };
}

function handleAdminStats() {
  var tables = {};
  IMPORT_TABLES.forEach(function (name) { tables[name] = dbAll(name); });
  return computeStats(tables);
}

if (typeof module !== 'undefined') {
  module.exports = { prepareImport: prepareImport, toCellValue_: toCellValue_, computeStats: computeStats, IMPORT_TABLES: IMPORT_TABLES };
}
