/* Tăng tốc đọc:
 * - Trong một yêu cầu: mở bảng tính một lần, mỗi sheet chỉ đọc một lần (ghi xong thì đọc lại).
 * - Giữa các yêu cầu: các sheet trong DB_CACHED_ được giữ trong CacheService (số giây ghi kèm). Sheet lớn
 *   (dụng cụ, biên bản…) được chia thành nhiều mẩu vì mỗi mục CacheService tối đa 100 KB.
 *   Ghi qua phần mềm thì xóa ngay. Sửa tay trên Google Sheets thì chậm tối đa chừng ấy giây mới thấy,
 *   hoặc bấm Đồng bộ danh mục (admin.sync) để xóa ngay.
 * - Mỗi sheet có số "thế hệ" trong bộ nhớ tạm: xóa bản tạm thì đổi thế hệ; yêu cầu đọc sheet trước khi có
 *   thao tác ghi sẽ không lưu đè bản cũ vào bộ nhớ tạm.
 * Ghi luôn đọc thẳng từ sheet trong khóa, không dùng bản tạm. */
var DB_MEMO_ = { ss: null, sheets: {}, values: {}, gens: {} };
var DB_CACHED_ = {
  Users: 180, PhanCong: 180, DonViQL: 180, DonViTN: 180, LoaiDC: 180, MucThu: 180, CauHinh: 180, DotTN: 180,
  DungCu: 600, BienBan: 600, KetQua: 600, GiayCN: 600, DangKy: 600, DangKyDC: 600, BienDong: 600, DeXuat: 600, TieuChuan: 600, Template: 600
};
/** Ký tự mỗi mẩu: chữ tiếng Việt tới 3 byte, 30 000 ký tự vẫn dưới giới hạn 100 KB. */
var DB_CHUNK_ = 30000;
var DB_CHUNKS_MAX_ = 60;

/** Gọi đầu mỗi yêu cầu (dispatch_) để không mang dữ liệu cũ sang yêu cầu sau. */
function dbResetMemo_() {
  DB_MEMO_ = { ss: null, sheets: {}, values: {}, gens: {} };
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
function dbCacheKey_(name) { return 'db2_' + name; }
function dbGenKey_(name) { return 'db2g_' + name; }
function dbToken_() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

/** Đọc bản tạm: mục chính { t, n } trỏ tới n mẩu khóa db2_<sheet>_<t>_<i>. Thiếu mẩu nào thì coi như không có. */
function dbCacheGet_(cache, name) {
  var meta = cache.get(dbCacheKey_(name));
  if (!meta) return null;
  try {
    var m = JSON.parse(meta);
    var keys = [];
    for (var i = 0; i < m.n; i++) keys.push(dbCacheKey_(name) + '_' + m.t + '_' + i);
    var got = cache.getAll(keys);
    var parts = [];
    for (var j = 0; j < keys.length; j++) { if (typeof got[keys[j]] !== 'string') return null; parts.push(got[keys[j]]); }
    return dbUnpack_(parts.join(''));
  } catch (e) { return null; }
}

/** Lưu bản tạm theo mẩu; ghi mục chính sau cùng nên người đọc không thấy bản lưu dở. */
function dbCachePut_(cache, name, values, gen) {
  var packed = dbPack_(values);
  var n = Math.ceil(packed.length / DB_CHUNK_) || 1;
  if (n > DB_CHUNKS_MAX_) return false;
  // Có thao tác ghi trong lúc đọc sheet (thế hệ đã đổi): không lưu dữ liệu có thể đã cũ.
  if ((cache.get(dbGenKey_(name)) || '') !== gen) return false;
  var t = dbToken_();
  var ttl = DB_CACHED_[name];
  var items = {};
  for (var i = 0; i < n; i++) items[dbCacheKey_(name) + '_' + t + '_' + i] = packed.slice(i * DB_CHUNK_, (i + 1) * DB_CHUNK_);
  cache.putAll(items, ttl + 60);
  cache.put(dbCacheKey_(name), JSON.stringify({ t: t, n: n }), ttl);
  return true;
}

/** Xóa bản tạm của sheet sau khi ghi (hoặc mọi sheet khi không nêu tên). */
function dbInvalidate_(name) {
  var names = name ? [name] : Object.keys(DB_CACHED_);
  names.forEach(function (n) { delete DB_MEMO_.values[n]; });
  var cachedNames = names.filter(function (n) { return DB_CACHED_[n]; });
  if (!cachedNames.length) return;
  try {
    var cache = CacheService.getScriptCache();
    cache.removeAll(cachedNames.map(dbCacheKey_));
    var gens = {};
    cachedNames.forEach(function (n) { gens[dbGenKey_(n)] = dbToken_(); });
    cache.putAll(gens, 21600);
  } catch (e) { /* bản tạm tự hết hạn */ }
}

function dbValues_(name, fresh) {
  if (!fresh && DB_MEMO_.values[name]) return DB_MEMO_.values[name];
  var values = null;
  var cache = null;
  var gen = '';
  if (DB_CACHED_[name]) {
    try { cache = CacheService.getScriptCache(); } catch (e) { cache = null; }
  }
  if (cache && !fresh) values = dbCacheGet_(cache, name);
  if (!values) {
    // Đọc để ghi (fresh) thì không lưu tạm: ghi xong bản tạm cũng bị xóa.
    if (cache && fresh) cache = null;
    if (cache) { try { gen = cache.get(dbGenKey_(name)) || ''; } catch (e) { cache = null; } }
    values = dbSheet_(name).getDataRange().getValues();
    if (cache) { try { dbCachePut_(cache, name, values, gen); } catch (e) { /* không lưu tạm được thì thôi */ } }
  }
  DB_MEMO_.values[name] = values;
  return values;
}

/* Các cột chữ từng bị Sheets đổi thành ngày ("20/3" → 20-03, "7.8" → 07-08; ghi trước bản 1.32.0): dấu nối để đổi ngược lại.
 * Đổi lúc đọc nên mọi nơi thấy đúng ngay; lần ghi sau vào sheet lưu lại thành chữ. */
var DB_TEXT_FIX_ = {
  KetQua: { dien_ap_thoi_gian: '/', r_truoc: '.', r_sau: '.', dong_ro: '.' },
  MucThu: { dien_ap_thoi_gian: '/' }
};

function dbFixText_(name, headers, rows) {
  var fix = DB_TEXT_FIX_[name];
  if (!fix) return rows;
  return rows.map(function (row) {
    return row.map(function (v, i) {
      var sep = fix[headers[i]];
      if (!sep) return v;
      // Trang mở từ trước đã lưu ngày thành chữ: "2026-03-10" → "10/3".
      var iso = typeof v === 'string' && /^\d{4}-(\d{2})-(\d{2})$/.exec(v.trim());
      if (iso) return Number(iso[2]) + sep + Number(iso[1]);
      if (!(v instanceof Date)) return v;
      var t = new Date(v.getTime() + 7 * 3600 * 1000); // giờ Việt Nam
      return t.getUTCDate() + sep + (t.getUTCMonth() + 1);
    });
  });
}

/** forWrite: đọc thẳng từ sheet (trong khóa) và trả kèm sheet để ghi. */
function dbRead_(name, retried, forWrite) {
  var values = dbValues_(name, forWrite || retried);
  var lazySheet = function () { return dbSheet_(name); };
  if (!values.length) return { sheet: forWrite ? lazySheet() : null, headers: SCHEMA[name], rows: [] };
  var headers = values[0].map(String);
  if (SCHEMA[name].some(function (h) { return headers.indexOf(h) < 0; })) {
    // Vừa thiếu cột vừa có cột lạ: có thể ai đó đổi tên tiêu đề, thêm cột trống sẽ che mất dữ liệu nên dừng lại.
    // Chỉ có cột lạ (do phiên bản mới hơn thêm vào) thì bỏ qua, để quay lại bản cũ vẫn chạy được.
    headers.forEach(function (header) { if (SCHEMA[name].indexOf(header) < 0) throw new Error('Cột lạ trong ' + name + ': ' + header); });
    if (retried) throw new Error('Không bổ sung được cột cho sheet ' + name);
    // Schema mới có thêm cột: bổ sung tiêu đề rồi đọc lại.
    // Đọc thường thì phải khóa: hai yêu cầu cùng lúc sẽ thêm trùng cột. Đọc để ghi (forWrite) đã ở trong khóa.
    var lock = forWrite ? null : LockService.getScriptLock();
    if (lock) lock.waitLock(20000);
    try {
      addMissingColumns_(dbSheet_(name), name);
      if (typeof SpreadsheetApp.flush === 'function') SpreadsheetApp.flush();
    } finally { if (lock) lock.releaseLock(); }
    dbInvalidate_(name);
    return dbRead_(name, true, forWrite);
  }
  return { sheet: forWrite ? lazySheet() : null, headers: headers, rows: dbFixText_(name, headers, values.slice(1)) };
}

function dbValidate_(name, obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('Dữ liệu phải là object.');
  Object.keys(obj).forEach(function (key) { if (SCHEMA[name].indexOf(key) < 0) throw new Error('Cột không hợp lệ trong ' + name + ': ' + key); });
}

function dbAll(name) {
  var data = dbRead_(name);
  return data.rows.filter(function (row) { return row.some(function (value) { return value !== '' && value !== null; }); }).map(function (row) {
    var item = {};
    data.headers.forEach(function (header, index) { if (SCHEMA[name].indexOf(header) >= 0) item[header] = row[index]; });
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

/** Lưới của sheet phải đủ dòng trước khi ghi: ghi quá số dòng đang có thì Sheets báo lỗi. */
function dbRoom_(sheet, rows) {
  if (typeof sheet.getMaxRows !== 'function') return;
  var max = sheet.getMaxRows();
  if (rows > max) sheet.insertRowsAfter(max, rows - max + 100);
}

/** Thêm nhiều dòng vào cuối sheet bằng một lần ghi (nhật ký của thao tác hàng loạt). */
function dbInsertMany(name, rows) {
  if (!rows.length) return 0;
  rows.forEach(function (r) { dbValidate_(name, r); });
  return dbWithLock_(function () {
    var data = dbRead_(name, false, true);
    dbRoom_(data.sheet, data.sheet.getLastRow() + rows.length);
    data.sheet.getRange(data.sheet.getLastRow() + 1, 1, rows.length, data.headers.length).setValues(rows.map(function (o) {
      return data.headers.map(function (h) { return Object.prototype.hasOwnProperty.call(o, h) ? o[h] : ''; });
    }));
    return rows.length;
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

/**
 * Sửa vài cột của các dòng đang có, trong một lần khóa; không bao giờ thêm dòng. patches: [{ <key>, cột: giá trị đã qua cell_ }].
 * guard(dòng hiện tại hoặc null, patch) chạy cho mọi dòng trước khi ghi: báo lỗi thì không dòng nào bị đổi.
 */
function dbPatchMany(name, key, patches, guard) {
  patches.forEach(function (p) { dbValidate_(name, p); });
  return dbWithLock_(function () {
    var data = dbRead_(name, false, true);
    var keyIndex = data.headers.indexOf(key);
    var at = {};
    data.rows.forEach(function (row, i) { if (row[keyIndex] !== '') at[String(row[keyIndex])] = i; });
    var found = patches.map(function (p) {
      var i = Object.prototype.hasOwnProperty.call(at, String(p[key])) ? at[String(p[key])] : -1;
      var item = null;
      if (i >= 0) { item = {}; data.headers.forEach(function (h, c) { item[h] = data.rows[i][c]; }); }
      if (guard) guard(item, p);
      return i;
    });
    var n = 0;
    patches.forEach(function (p, k) {
      if (found[k] < 0) return;
      Object.keys(p).forEach(function (c) { if (c !== key) data.sheet.getRange(found[k] + 2, data.headers.indexOf(c) + 1).setValue(p[c]); });
      n++;
    });
    return n;
  }, name);
}

/** Chữ của dòng giữ nguyên phải có dấu ' khi ghi lại, nếu không Sheets đổi "10/3" hay "11-2019" thành ngày. */
function dbKeepText_(v) { return typeof v === 'string' && v !== '' ? "'" + v : v; }

/** Xóa các dòng thỏa pred rồi thêm newRows (newRows đã qua cell_). */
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
    var body = keep.map(function (row) { return row.map(dbKeepText_); }).concat(added);
    dbRoom_(data.sheet, body.length + 1);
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
    dbRoom_(data.sheet, out.length + 1);
    var last = data.sheet.getLastRow();
    if (last > 1) data.sheet.getRange(2, 1, last - 1, data.headers.length).clearContent();
    if (out.length) data.sheet.getRange(2, 1, out.length, data.headers.length).setValues(out);
    return { them: added, cap_nhat: updated, tong: out.length };
  }, name);
}

function dbFind(name, pred) {
  return dbAll(name).filter(pred);
}

if (typeof module !== 'undefined') module.exports = { dbCacheGet_: dbCacheGet_, dbCachePut_: dbCachePut_, dbInvalidate_: dbInvalidate_, dbValues_: dbValues_, DB_CACHED_: DB_CACHED_, dbResetMemo_: dbResetMemo_, dbUpsertMany: dbUpsertMany, dbReplaceWhere: dbReplaceWhere, dbAll: dbAll, dbInsert: dbInsert, dbInsertMany: dbInsertMany, dbUpdate: dbUpdate, dbFind: dbFind };
