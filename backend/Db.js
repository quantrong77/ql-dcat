/* Tăng tốc đọc:
 * - Trong một yêu cầu: mở bảng tính một lần, mỗi sheet chỉ đọc một lần (ghi xong thì đọc lại).
 * - Giữa các yêu cầu: các sheet nhỏ, ít đổi (người dùng, phân công, danh mục, cấu hình, đợt) được giữ trong
 *   CacheService DB_CACHE_TTL_ giây; ghi qua phần mềm thì xóa ngay. Sửa tay trên Google Sheets thì chậm tối đa
 *   chừng ấy giây mới thấy, hoặc bấm Đồng bộ danh mục (admin.sync) để xóa ngay.
 * Ghi luôn đọc thẳng từ sheet trong khóa, không dùng bản tạm. */
var DB_MEMO_ = { ss: null, sheets: {}, values: {} };
var DB_CACHED_ = { Users: 1, PhanCong: 1, DonViQL: 1, DonViTN: 1, LoaiDC: 1, CauHinh: 1, DotTN: 1 };
var DB_CACHE_TTL_ = 180;
var DB_CACHE_MAX_ = 95000;

/** Gọi đầu mỗi yêu cầu (dispatch_) để không mang dữ liệu cũ sang yêu cầu sau. */
function dbResetMemo_() {
  DB_MEMO_ = { ss: null, sheets: {}, values: {} };
}

function dbSpreadsheet_() {
  if (!DB_MEMO_.ss) {
    var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('Thiếu Script Property SPREADSHEET_ID.');
    DB_MEMO_.ss = SpreadsheetApp.openById(id);
  }
  return DB_MEMO_.ss;
}

function dbSheet_(name) {
  if (!SCHEMA[name]) throw new Error('Sheet không có trong schema: ' + name);
  if (!DB_MEMO_.sheets[name]) {
    var ss = dbSpreadsheet_();
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      // Sheet mới thêm vào schema sau khi đã cài đặt: tự tạo kèm tiêu đề.
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
      sheet.setFrozenRows(1);
    }
    DB_MEMO_.sheets[name] = sheet;
  }
  return DB_MEMO_.sheets[name];
}

/** Ô ngày giữ được kiểu Date khi qua JSON của CacheService. */
function dbPack_(values) {
  return JSON.stringify(values.map(function (row) { return row.map(function (v) { return v instanceof Date ? { $d: v.getTime() } : v; }); }));
}
function dbUnpack_(text) {
  return JSON.parse(text).map(function (row) { return row.map(function (v) { return v && typeof v === 'object' && typeof v.$d === 'number' ? new Date(v.$d) : v; }); });
}
function dbCacheKey_(name) { return 'db1_' + name; }

/** Xóa bản tạm của sheet sau khi ghi (hoặc mọi sheet khi không nêu tên). */
function dbInvalidate_(name) {
  var names = name ? [name] : Object.keys(DB_CACHED_);
  names.forEach(function (n) { delete DB_MEMO_.values[n]; });
  var keys = names.filter(function (n) { return DB_CACHED_[n]; }).map(dbCacheKey_);
  if (keys.length) { try { CacheService.getScriptCache().removeAll(keys); } catch (e) { /* bản tạm tự hết hạn */ } }
}

function dbValues_(name, fresh) {
  if (!fresh && DB_MEMO_.values[name]) return DB_MEMO_.values[name];
  var values = null;
  var cache = !fresh && DB_CACHED_[name] ? CacheService.getScriptCache() : null;
  if (cache) {
    var hit = cache.get(dbCacheKey_(name));
    if (hit) { try { values = dbUnpack_(hit); } catch (e) { values = null; } }
  }
  if (!values) {
    values = dbSheet_(name).getDataRange().getValues();
    if (DB_CACHED_[name]) {
      var packed = dbPack_(values);
      try { if (packed.length < DB_CACHE_MAX_) CacheService.getScriptCache().put(dbCacheKey_(name), packed, DB_CACHE_TTL_); } catch (e) { /* không lưu tạm được thì thôi */ }
    }
  }
  DB_MEMO_.values[name] = values;
  return values;
}

/** forWrite: đọc thẳng từ sheet (trong khóa) và trả kèm sheet để ghi. */
function dbRead_(name, retried, forWrite) {
  var values = dbValues_(name, forWrite || retried);
  var lazySheet = function () { return dbSheet_(name); };
  if (!values.length) return { sheet: forWrite ? lazySheet() : null, headers: SCHEMA[name], rows: [] };
  var headers = values[0].map(String);
  headers.forEach(function (header) { if (SCHEMA[name].indexOf(header) < 0) throw new Error('Cột lạ trong ' + name + ': ' + header); });
  if (SCHEMA[name].some(function (h) { return headers.indexOf(h) < 0; })) {
    if (retried) throw new Error('Không bổ sung được cột cho sheet ' + name);
    // Schema mới có thêm cột: bổ sung tiêu đề rồi đọc lại.
    addMissingColumns_(dbSheet_(name), name);
    dbInvalidate_(name);
    return dbRead_(name, true, forWrite);
  }
  return { sheet: forWrite ? lazySheet() : null, headers: headers, rows: values.slice(1) };
}

function dbValidate_(name, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Dữ liệu phải là object.');
  Object.keys(obj).forEach(function (key) { if (SCHEMA[name].indexOf(key) < 0) throw new Error('Cột không hợp lệ trong ' + name + ': ' + key); });
}

function dbAll(name) {
  var data = dbRead_(name);
  return data.rows.filter(function (row) { return row.some(function (value) { return value !== '' && value !== null; }); }).map(function (row) {
    var item = {};
    data.headers.forEach(function (header, index) { item[header] = row[index]; });
    return item;
  });
}

/** Ghi trong khóa; ghi xong (kể cả lỗi giữa chừng) thì bỏ bản tạm của sheet đó. */
function dbWithLock_(fn, name) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally {
    if (name) dbInvalidate_(name);
    lock.releaseLock();
  }
}

function dbInsert(name, obj) {
  return dbWithLock_(function () {
  dbValidate_(name, obj);
  var data = dbRead_(name, false, true);
  data.sheet.appendRow(data.headers.map(function (header) { return Object.prototype.hasOwnProperty.call(obj, header) ? obj[header] : ''; }));
  return obj;
  }, name);
}

function dbUpdate(name, idField, id, patch) {
  return dbWithLock_(function () {
  dbValidate_(name, patch);
  if (SCHEMA[name].indexOf(idField) < 0) throw new Error('Cột định danh không hợp lệ: ' + idField);
  var data = dbRead_(name, false, true);
  var idIndex = data.headers.indexOf(idField);
  for (var i = 0; i < data.rows.length; i++) {
    if (String(data.rows[i][idIndex]) === String(id)) {
      Object.keys(patch).forEach(function (key) { data.sheet.getRange(i + 2, data.headers.indexOf(key) + 1).setValue(patch[key]); });
      var updated = {};
      data.headers.forEach(function (header, index) { updated[header] = Object.prototype.hasOwnProperty.call(patch, header) ? patch[header] : data.rows[i][index]; });
      return updated;
    }
  }
  return null;
  }, name);
}

/** Xóa các dòng thỏa pred rồi thêm newRows (dùng cho bảng nhỏ như PhanCong). */
function dbReplaceWhere(name, pred, newRows) {
  (newRows || []).forEach(function (r) { dbValidate_(name, r); });
  return dbWithLock_(function () {
    var data = dbRead_(name, false, true);
    var keep = data.rows.filter(function (row) {
      var item = {};
      data.headers.forEach(function (h, i) { item[h] = row[i]; });
      return !pred(item) && row.some(function (v) { return v !== '' && v !== null; });
    });
    var added = (newRows || []).map(function (obj) {
      return data.headers.map(function (h) { return Object.prototype.hasOwnProperty.call(obj, h) ? obj[h] : ''; });
    });
    var body = keep.concat(added);
    var last = data.sheet.getLastRow();
    if (last > 1) data.sheet.getRange(2, 1, last - 1, data.headers.length).clearContent();
    if (body.length) data.sheet.getRange(2, 1, body.length, data.headers.length).setValues(body);
    return body.length;
  }, name);
}

/**
 * Thêm/cập nhật nhiều dòng theo cột khóa, ghi cả bảng bằng một lần setValues (nhanh hơn appendRow từng dòng).
 * convert(column, value) đổi giá trị trước khi ghi (áp dụng cho mọi ô, kể cả dòng cũ, để ghi lại không đổi kiểu).
 * insertDefaults: giá trị chỉ đặt cho dòng mới (vd created_at).
 */
function dbUpsertMany(name, key, rows, convert, insertDefaults) {
  rows.forEach(function (r) { dbValidate_(name, r); });
  if (SCHEMA[name].indexOf(key) < 0) throw new Error('Cột khóa không hợp lệ: ' + key);
  return dbWithLock_(function () {
    var data = dbRead_(name, false, true);
    var keyIndex = data.headers.indexOf(key);
    var body = data.rows.filter(function (row) { return row.some(function (v) { return v !== '' && v !== null; }); });
    var index = {};
    body.forEach(function (row, i) { index[String(row[keyIndex])] = i; });
    var added = 0, updated = 0;
    rows.forEach(function (obj) {
      var id = String(obj[key]);
      var pos = Object.prototype.hasOwnProperty.call(index, id) ? index[id] : -1;
      var base = pos >= 0 ? body[pos] : data.headers.map(function (h) {
        return insertDefaults && Object.prototype.hasOwnProperty.call(insertDefaults, h) ? insertDefaults[h] : '';
      });
      var row = data.headers.map(function (h, i) { return Object.prototype.hasOwnProperty.call(obj, h) ? obj[h] : base[i]; });
      if (pos >= 0) { body[pos] = row; updated++; } else { index[id] = body.length; body.push(row); added++; }
    });
    var out = body.map(function (row) {
      return row.map(function (v, i) { return convert ? convert(data.headers[i], v) : v; });
    });
    var last = data.sheet.getLastRow();
    if (last > 1) data.sheet.getRange(2, 1, last - 1, data.headers.length).clearContent();
    if (out.length) data.sheet.getRange(2, 1, out.length, data.headers.length).setValues(out);
    return { them: added, cap_nhat: updated, tong: out.length };
  }, name);
}

function dbFind(name, pred) {
  return dbAll(name).filter(pred);
}

if (typeof module !== 'undefined') module.exports = { dbResetMemo_: dbResetMemo_, dbUpsertMany: dbUpsertMany, dbReplaceWhere: dbReplaceWhere, dbAll: dbAll, dbInsert: dbInsert, dbUpdate: dbUpdate, dbFind: dbFind };
