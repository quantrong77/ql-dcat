function dbSheet_(name) {
  if (!SCHEMA[name]) throw new Error('Sheet không có trong schema: ' + name);
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Thiếu Script Property SPREADSHEET_ID.');
  var sheet = SpreadsheetApp.openById(id).getSheetByName(name);
  if (!sheet) throw new Error('Chưa tạo sheet: ' + name);
  return sheet;
}

function dbRead_(name, retried) {
  var sheet = dbSheet_(name);
  var values = sheet.getDataRange().getValues();
  if (!values.length) return { sheet: sheet, headers: SCHEMA[name], rows: [] };
  var headers = values[0].map(String);
  headers.forEach(function (header) { if (SCHEMA[name].indexOf(header) < 0) throw new Error('Cột lạ trong ' + name + ': ' + header); });
  if (SCHEMA[name].some(function (h) { return headers.indexOf(h) < 0; })) {
    if (retried) throw new Error('Không bổ sung được cột cho sheet ' + name);
    // Schema mới có thêm cột: bổ sung tiêu đề rồi đọc lại.
    addMissingColumns_(sheet, name);
    return dbRead_(name, true);
  }
  return { sheet: sheet, headers: headers, rows: values.slice(1) };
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

function dbWithLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function dbInsert(name, obj) {
  return dbWithLock_(function () {
  dbValidate_(name, obj);
  var data = dbRead_(name);
  data.sheet.appendRow(data.headers.map(function (header) { return Object.prototype.hasOwnProperty.call(obj, header) ? obj[header] : ''; }));
  return obj;
  });
}

function dbUpdate(name, idField, id, patch) {
  return dbWithLock_(function () {
  dbValidate_(name, patch);
  if (SCHEMA[name].indexOf(idField) < 0) throw new Error('Cột định danh không hợp lệ: ' + idField);
  var data = dbRead_(name);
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
  });
}

/** Xóa các dòng thỏa pred rồi thêm newRows (dùng cho bảng nhỏ như PhanCong). */
function dbReplaceWhere(name, pred, newRows) {
  (newRows || []).forEach(function (r) { dbValidate_(name, r); });
  return dbWithLock_(function () {
    var data = dbRead_(name);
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
  });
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
    var data = dbRead_(name);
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
  });
}

function dbFind(name, pred) {
  return dbAll(name).filter(pred);
}

if (typeof module !== 'undefined') module.exports = { dbUpsertMany: dbUpsertMany, dbReplaceWhere: dbReplaceWhere, dbAll: dbAll, dbInsert: dbInsert, dbUpdate: dbUpdate, dbFind: dbFind };
