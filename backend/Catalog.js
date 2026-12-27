/**
 * Giai đoạn 5: dụng cụ (xem/thêm/sửa), lịch sử, biến động (hư hỏng, điều chuyển, hủy, đưa lại sử dụng; cấp mới tự ghi khi thêm),
 * danh mục đơn vị QL/TN và loại dụng cụ (ADMIN). Không xóa cứng: đơn vị/loại dùng active=false, dụng cụ dùng biến động "hủy".
 */
var DC_FIELDS = ['vi_tri', 'ma_hieu', 'loai', 'ten', 'cap_kv', 'hieu', 'kieu', 'nam_sx', 'so_seri'];
var TRANG_THAI = { chua_tn: 'Chưa thí nghiệm', dang_dung: 'Đang sử dụng', khong_dat: 'Không đạt', hu_hong: 'Hư hỏng', da_huy: 'Đã hủy' };
var BIEN_DONG = { cap_moi: 'Cấp mới', hu_hong: 'Hư hỏng', dieu_chuyen: 'Điều chuyển', huy: 'Hủy', khoi_phuc: 'Đưa lại sử dụng', doi_ma: 'Đổi mã hiệu' };
var MAU_BIEN_BAN = ['BBTN_GUB', 'BBTN_THAM', 'BBTN_GHE', 'BBTN_DAY', 'BBKD_SAO'];
var TRUC_THUOC = ['TTĐLĐ', 'TTĐKH'];
var MA_RE = /^[A-Za-z0-9ĐđÀ-ỹ_-]{2,20}$/;
var EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
var ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày giờ Việt Nam (UTC+7) dạng yyyy-MM-dd, không phụ thuộc múi giờ máy chạy. */
function vnDate_(d) {
  var t = new Date(d.getTime() + 7 * 3600 * 1000);
  return t.getUTCFullYear() + '-' + ('0' + (t.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + t.getUTCDate()).slice(-2);
}

/** Đổi Date trong một dòng sheet thành chuỗi: cột ngày → yyyy-MM-dd, created_at/updated_at → ISO. */
function plainRow_(row) {
  var out = {};
  Object.keys(row).forEach(function (k) {
    var v = row[k];
    if (v instanceof Date) v = /^(created_at|updated_at|thoi_gian)$/.test(k) ? v.toISOString() : vnDate_(v);
    out[k] = v;
  });
  return out;
}

function str_(v) { return v === null || v === undefined ? '' : String(v).trim(); }

function newId_(prefix) {
  var raw = (typeof Utilities !== 'undefined') ? Utilities.getUuid() : (Date.now().toString(16) + Math.random().toString(16).slice(2));
  return prefix + raw.replace(/-/g, '').slice(0, 10);
}

function cell_(column, value) { return toCellValue_(column, value); }

/* ---------- Kiểm tra dữ liệu (hàm thuần, có test) ---------- */

/** Mã đã có ở dụng cụ khác (chưa hủy) của đơn vị? Dụng cụ đã hủy nhường mã cho dụng cụ thay thế. */
function codeInUse(all, unit, ma, exceptId) {
  return (all || []).some(function (d) {
    return str_(d.don_vi_ql) === str_(unit) && str_(d.ma_hieu).toUpperCase() === str_(ma).toUpperCase() &&
      str_(d.trang_thai) !== 'da_huy' && str_(d.id) !== str_(exceptId);
  });
}

/** ctx = { existing (dòng cũ hoặc null), all (mọi dụng cụ), donVi, loai (mảng mã), scope } → mảng lỗi. */
function validateDungCu(input, ctx) {
  var errors = [];
  var unit = ctx.existing ? str_(ctx.existing.don_vi_ql) : str_(input.don_vi_ql);
  if (!unit) errors.push('Chọn đơn vị quản lý.');
  else if (ctx.donVi.indexOf(unit) < 0) errors.push('Đơn vị quản lý không tồn tại.');
  else if (!inScope(ctx.scope, unit)) errors.push('Đơn vị này ngoài phạm vi của bạn.');
  if (ctx.existing && input.don_vi_ql !== undefined && str_(input.don_vi_ql) !== unit) {
    errors.push('Muốn đổi đơn vị quản lý, dùng biến động "Điều chuyển".');
  }
  if (ctx.existing && str_(ctx.existing.trang_thai) === 'da_huy') errors.push('Dụng cụ đã hủy, không sửa được.');
  var ma = str_(input.ma_hieu);
  if (!ma) errors.push('Nhập mã hiệu.');
  else if (ma.length > 60) errors.push('Mã hiệu quá dài.');
  var loai = str_(input.loai);
  if (ctx.loai.indexOf(loai) < 0) errors.push('Chọn loại dụng cụ.');
  if (ma && unit && codeInUse(ctx.all, unit, ma, ctx.existing && ctx.existing.id)) errors.push('Đơn vị đã có dụng cụ mã ' + ma + '.');
  var nam = str_(input.nam_sx);
  if (nam && !/^(19|20)\d{2}$/.test(nam) && !/^\d{1,2}[-/](19|20)\d{2}$/.test(nam)) errors.push('Năm sản xuất dạng 2022 hoặc 11-2019.');
  ['vi_tri', 'ten', 'hieu', 'kieu', 'so_seri'].forEach(function (k) { if (str_(input[k]).length > 120) errors.push('Trường ' + k + ' quá dài.'); });
  return errors;
}

/** Áp biến động lên dụng cụ. Trả { errors, patch (thay đổi dụng cụ), record (dòng BienDong) }. today = yyyy-MM-dd. */
function applyBienDong(input, dc, ctx) {
  var errors = [];
  var loai = str_(input.loai);
  var status = str_(dc && dc.trang_thai);
  if (!dc) return { errors: ['Không tìm thấy dụng cụ.'] };
  if (!inScope(ctx.scope, str_(dc.don_vi_ql))) return { errors: ['Dụng cụ ngoài phạm vi của bạn.'] };
  if (['hu_hong', 'dieu_chuyen', 'huy', 'khoi_phuc'].indexOf(loai) < 0) errors.push('Loại biến động không hợp lệ.');
  if (status === 'da_huy') errors.push('Dụng cụ đã hủy.');
  var ngay = str_(input.ngay);
  if (!ISO_RE.test(ngay)) errors.push('Nhập ngày biến động.');
  else if (ngay > ctx.today) errors.push('Ngày biến động không được sau hôm nay.');
  var patch = {};
  var den = '';
  if (loai === 'hu_hong') {
    if (status === 'hu_hong') errors.push('Dụng cụ đang ở trạng thái hư hỏng.');
    patch.trang_thai = 'hu_hong';
  } else if (loai === 'huy') {
    patch.trang_thai = 'da_huy';
  } else if (loai === 'khoi_phuc') {
    if (status !== 'hu_hong') errors.push('Chỉ đưa lại sử dụng dụng cụ đang hư hỏng.');
    var conHan = str_(dc.ngay_tn_tiep) && str_(dc.ngay_tn_tiep) >= ctx.today;
    patch.trang_thai = conHan ? 'dang_dung' : 'chua_tn';
  } else if (loai === 'dieu_chuyen') {
    den = str_(input.den_don_vi);
    if (!den) errors.push('Chọn đơn vị nhận.');
    else if (ctx.donVi.indexOf(den) < 0) errors.push('Đơn vị nhận không tồn tại.');
    else if (den === str_(dc.don_vi_ql)) errors.push('Đơn vị nhận trùng đơn vị hiện tại.');
    patch.don_vi_ql = den;
    var moi = str_(input.ma_hieu_moi);
    if (moi.length > 60) errors.push('Mã hiệu mới quá dài.');
    var maNhan = moi || str_(dc.ma_hieu);
    if (den && ctx.all && codeInUse(ctx.all, den, maNhan, dc.id)) {
      errors.push('Đơn vị nhận đã có dụng cụ mã ' + maNhan + (moi ? '.' : ', hãy đặt mã hiệu mới.'));
    }
    if (moi && moi !== str_(dc.ma_hieu)) patch.ma_hieu = moi;
  }
  var ghiChu = str_(input.ghi_chu);
  if (ghiChu.length > 500) errors.push('Ghi chú quá dài.');
  if (patch.ma_hieu) ghiChu = renameNote(dc.ma_hieu, patch.ma_hieu, ghiChu);
  if ((loai === 'hu_hong' || loai === 'huy') && !ghiChu) errors.push('Ghi rõ lý do.');
  if (errors.length) return { errors: errors };
  return {
    errors: [],
    patch: patch,
    record: { dung_cu_id: str_(dc.id), loai: loai, tu_don_vi: str_(dc.don_vi_ql), den_don_vi: den, ngay: ngay, ghi_chu: ghiChu }
  };
}

function renameNote(oldMa, newMa, note) {
  return 'Đổi mã ' + str_(oldMa) + ' → ' + str_(newMa) + (str_(note) ? '. ' + str_(note) : '');
}

function validateDonViQL(input, isNew) {
  var errors = [];
  if (isNew && !MA_RE.test(str_(input.ma))) errors.push('Mã đơn vị 2–20 ký tự, không dấu cách.');
  if (!str_(input.ten)) errors.push('Nhập tên đơn vị.');
  if (TRUC_THUOC.indexOf(str_(input.truc_thuoc)) < 0) errors.push('Chọn đơn vị trực thuộc.');
  parseEmails(input.emails).bad.forEach(function (e) { errors.push('Email không hợp lệ: ' + e); });
  return errors;
}

function validateDonViTN(input, isNew) {
  var errors = [];
  if (isNew && !MA_RE.test(str_(input.ma))) errors.push('Mã đơn vị 2–20 ký tự, không dấu cách.');
  if (!str_(input.ten)) errors.push('Nhập tên đơn vị.');
  return errors;
}

function validateLoaiDC(input, isNew) {
  var errors = [];
  if (isNew && !/^[A-Z0-9_]{2,20}$/.test(str_(input.ma))) errors.push('Mã loại viết HOA không dấu, vd DAY_AT.');
  if (!str_(input.ten)) errors.push('Nhập tên loại.');
  var ck = Number(input.chu_ky_thang);
  if (!(ck >= 1 && ck <= 120 && Math.floor(ck) === ck)) errors.push('Chu kỳ là số tháng từ 1 đến 120.');
  if (MAU_BIEN_BAN.indexOf(str_(input.mau_bien_ban)) < 0) errors.push('Chọn mẫu biên bản.');
  return errors;
}

/** "a@x.vn; b@y.vn, c" → { ok:['a@x.vn','b@y.vn'], bad:['c'] } */
function parseEmails(value) {
  var list = (Array.isArray(value) ? value : String(value || '').split(/[,;\s]+/)).map(str_).filter(Boolean);
  var ok = [], bad = [];
  list.forEach(function (e) {
    var low = e.toLowerCase();
    if (!EMAIL_RE.test(low)) bad.push(e);
    else if (ok.indexOf(low) < 0) ok.push(low);
  });
  return { ok: ok, bad: bad };
}

function vError_(errors) { var e = new Error(errors.join(' ')); e.appCode = 'VALIDATION'; return e; }
function codes_(sheet) { return dbAll(sheet).map(function (r) { return str_(r.ma); }); }
function todayVN_() { return vnDate_(new Date()); }

/* ---------- Dụng cụ ---------- */

function handleDungCuList(payload, user) {
  return dbAll('DungCu').filter(function (d) { return inScope(user.scope, str_(d.don_vi_ql)); }).map(plainRow_);
}

function handleDungCuDetail(payload, user) {
  var id = str_(payload && payload.id);
  var dc = dbFind('DungCu', function (d) { return str_(d.id) === id; })[0];
  if (!dc || !inScope(user.scope, str_(dc.don_vi_ql))) throw appError_('VALIDATION', 'Không tìm thấy dụng cụ trong phạm vi của bạn.');
  var bb = {};
  dbAll('BienBan').forEach(function (b) { bb[str_(b.id)] = b; });
  var ketQua = dbFind('KetQua', function (k) { return str_(k.dung_cu_id) === id; }).map(function (k) {
    var b = bb[str_(k.bien_ban_id)] || {};
    var row = plainRow_(k);
    row.bien_ban = plainRow_({ id: b.id || '', so_bb: b.so_bb || '', loai_bb: b.loai_bb || '', ngay_tn: b.ngay_tn || '', trang_thai: b.trang_thai || '', file_pdf: b.file_pdf || '' });
    return row;
  }).sort(function (a, b) { return a.bien_ban.ngay_tn < b.bien_ban.ngay_tn ? 1 : -1; });
  var bienDong = dbFind('BienDong', function (r) { return str_(r.dung_cu_id) === id; }).map(plainRow_)
    .sort(function (a, b) { return a.ngay < b.ngay ? 1 : -1; });
  var giayCn = dbFind('GiayCN', function (g) { return str_(g.dung_cu_id) === id; }).map(plainRow_);
  return { dungCu: plainRow_(dc), ketQua: ketQua, bienDong: bienDong, giayCn: giayCn };
}

function handleDungCuSave(payload, user) {
  payload = payload || {};
  var all = dbAll('DungCu');
  var id = str_(payload.id);
  var existing = id ? all.filter(function (d) { return str_(d.id) === id; })[0] : null;
  if (id && !existing) throw appError_('VALIDATION', 'Không tìm thấy dụng cụ.');
  var errors = validateDungCu(payload, { existing: existing, all: all, donVi: codes_('DonViQL'), loai: codes_('LoaiDC'), scope: user.scope });
  if (errors.length) throw vError_(errors);
  var now = new Date();
  var row = { id: existing ? str_(existing.id) : newId_('DC-'), updated_at: now };
  DC_FIELDS.forEach(function (k) { row[k] = k === 'cap_kv' && str_(payload[k]) !== '' && !isNaN(Number(payload[k])) ? Number(payload[k]) : str_(payload[k]); });
  if (!existing) {
    row.don_vi_ql = str_(payload.don_vi_ql);
    row.trang_thai = 'chua_tn';
  }
  dbUpsertMany('DungCu', 'id', [row], cell_, { created_at: now });
  if (existing && str_(existing.ma_hieu) !== row.ma_hieu) {
    dbUpsertMany('BienDong', 'id', [{ id: newId_('BD-'), dung_cu_id: row.id, loai: 'doi_ma', tu_don_vi: str_(existing.don_vi_ql), den_don_vi: str_(existing.don_vi_ql),
      ngay: todayVN_(), ghi_chu: renameNote(existing.ma_hieu, row.ma_hieu, payload.ghi_chu), nguoi_ghi: user.email }], cell_);
  }
  if (!existing) {
    dbUpsertMany('BienDong', 'id', [{ id: newId_('BD-'), dung_cu_id: row.id, loai: 'cap_moi', tu_don_vi: '', den_don_vi: row.don_vi_ql,
      ngay: todayVN_(), ghi_chu: str_(payload.ghi_chu), nguoi_ghi: user.email }], cell_);
  }
  logAction_(user, existing ? 'dungcu.update' : 'dungcu.create', row.id, row.ma_hieu);
  return handleDungCuDetail({ id: row.id }, user);
}

/* ---------- Biến động ---------- */

function handleBienDongSave(payload, user) {
  payload = payload || {};
  var id = str_(payload.dung_cu_id);
  var dc = dbFind('DungCu', function (d) { return str_(d.id) === id; })[0];
  var r = applyBienDong(payload, dc ? plainRow_(dc) : null, { scope: user.scope, donVi: codes_('DonViQL'), today: todayVN_(), all: dbAll('DungCu') });
  if (r.errors.length) throw vError_(r.errors);
  var patch = r.patch;
  patch.id = id;
  patch.updated_at = new Date();
  dbUpsertMany('DungCu', 'id', [patch], cell_);
  var rec = r.record;
  rec.id = newId_('BD-');
  rec.nguoi_ghi = user.email;
  dbUpsertMany('BienDong', 'id', [rec], cell_);
  logAction_(user, 'biendong.' + rec.loai, id, JSON.stringify(rec));
  return handleDungCuDetail({ id: id }, { scope: '*' });
}

function handleBienDongList(payload, user) {
  var dc = {};
  dbAll('DungCu').forEach(function (d) { dc[str_(d.id)] = d; });
  return dbAll('BienDong').filter(function (r) {
    return inScope(user.scope, str_(r.tu_don_vi)) || inScope(user.scope, str_(r.den_don_vi));
  }).map(function (r) {
    var row = plainRow_(r);
    var d = dc[str_(r.dung_cu_id)] || {};
    row.ma_hieu = str_(d.ma_hieu);
    row.loai_dc = str_(d.loai);
    return row;
  }).sort(function (a, b) { return a.ngay < b.ngay ? 1 : -1; }).slice(0, 1000);
}

/* ---------- Danh mục (ADMIN) ---------- */

function handleDanhMucAll() {
  var bool = function (r) { var o = plainRow_(r); o.active = isActive_(r.active); return o; };
  return {
    donViQl: dbAll('DonViQL').map(bool),
    donViTn: dbAll('DonViTN').map(bool),
    loaiDc: (function () {
      var n = {};
      dbAll('DungCu').forEach(function (d) { if (str_(d.trang_thai) !== 'da_huy') n[str_(d.loai)] = (n[str_(d.loai)] || 0) + 1; });
      return dbAll('LoaiDC').map(function (r) { var o = bool(r); o.chu_ky_thang = Number(r.chu_ky_thang); o.so_dc = n[str_(r.ma)] || 0; return o; });
    })(),
    mauBienBan: MAU_BIEN_BAN,
    trucThuoc: TRUC_THUOC,
    mucThu: mucThuList_()
  };
}

function saveCatalog_(sheet, payload, user, validate, build) {
  payload = payload || {};
  var ma = str_(payload.ma);
  var existing = dbFind(sheet, function (r) { return str_(r.ma) === ma; })[0];
  var isNew = !existing || payload.isNew === true;
  if (payload.isNew === true && existing) throw vError_(['Mã ' + ma + ' đã có.']);
  var errors = validate(payload, isNew);
  if (errors.length) throw vError_(errors);
  var row = build(payload);
  row.ma = ma;
  row.active = payload.active !== false;
  dbUpsertMany(sheet, 'ma', [row], cell_);
  logAction_(user, sheet + (isNew ? '.create' : '.update'), ma, JSON.stringify(row));
  return isNew;
}

/** Mã đơn vị đã dùng (không phân biệt hoa thường, bỏ qua mã `except`): trả dòng trùng hoặc null. */
function unitCodeTaken(units, ma, except) {
  var k = str_(ma).toUpperCase();
  var ex = str_(except).toUpperCase();
  return (units || []).filter(function (u) { var m = str_(u.ma).toUpperCase(); return m === k && m !== ex; })[0] || null;
}

/** Các bảng và cột lưu mã đơn vị quản lý (đổi mã thì cập nhật theo). Khóa dòng: id/email. */
var UNIT_REFS = [
  { sheet: 'DungCu', key: 'id', cols: ['don_vi_ql'] },
  { sheet: 'BienBan', key: 'id', cols: ['don_vi_ql'] },
  { sheet: 'DangKy', key: 'id', cols: ['don_vi_ql'] },
  { sheet: 'DangKyDC', key: 'id', cols: ['don_vi_ql'] },
  { sheet: 'BienDong', key: 'id', cols: ['tu_don_vi', 'den_don_vi'] },
  { sheet: 'Users', key: 'email', cols: ['don_vi_ql'] }
];

/** Hàm thuần: các dòng cần sửa khi đổi mã cũ sang mã mới. rows: chỉ khóa + cột đổi. */
function unitRenamePatches(rows, ref, oldMa, newMa) {
  var out = [];
  (rows || []).forEach(function (r) {
    var patch = null;
    ref.cols.forEach(function (c) { if (str_(r[c]) === oldMa) { patch = patch || {}; patch[c] = newMa; } });
    if (patch) { patch[ref.key] = r[ref.key]; out.push(patch); }
  });
  return out;
}

/**
 * Đổi mã đơn vị quản lý. Sửa các bảng tham chiếu trước, danh mục sau cùng:
 * lỗi giữa chừng thì lưu lại lần nữa (vẫn mã cũ → mã mới) để làm tiếp phần còn lại.
 */
function renameDonViQL_(oldMa, newMa, user) {
  var n = 0;
  UNIT_REFS.forEach(function (ref) {
    var patches = unitRenamePatches(dbAll(ref.sheet), ref, oldMa, newMa);
    if (patches.length) { dbUpsertMany(ref.sheet, ref.key, patches, cell_); n += patches.length; }
  });
  var pc = dbAll('PhanCong');
  var moved = pc.filter(function (r) { return str_(r.don_vi_ql) === oldMa; });
  if (moved.length) {
    dbReplaceWhere('PhanCong', function (r) { return str_(r.don_vi_ql) === oldMa; },
      moved.map(function (r) { return { don_vi_tn: cell_('don_vi_tn', str_(r.don_vi_tn)), don_vi_ql: cell_('don_vi_ql', newMa) }; }));
    n += moved.length;
  }
  var units = dbAll('DonViQL').map(function (r) {
    var o = {};
    SCHEMA.DonViQL.forEach(function (h) { o[h] = cell_(h, str_(r.ma) === oldMa && h === 'ma' ? newMa : str_(r.ma) === oldMa && h === 'ten_viet_tat' ? newMa : r[h]); });
    return o;
  });
  dbReplaceWhere('DonViQL', function () { return true; }, units);
  logAction_(user, 'DonViQL.rename', oldMa, oldMa + ' → ' + newMa + ' (' + n + ' dòng tham chiếu)');
  return n;
}

function handleDonViQLSave(payload, user) {
  payload = payload || {};
  var ma = str_(payload.ma);
  var cu = str_(payload.ma_cu);
  var units = dbAll('DonViQL');
  var renamed = 0;
  if (cu && cu !== ma) {
    if (!units.some(function (u) { return str_(u.ma) === cu; })) throw vError_(['Không tìm thấy đơn vị mã ' + cu + '.']);
    if (!MA_RE.test(ma)) throw vError_(['Mã đơn vị 2–20 ký tự, không dấu cách.']);
    var taken = unitCodeTaken(units, ma, cu);
    if (taken) throw vError_(['Mã ' + ma + ' đã có (' + str_(taken.ten) + '). Chọn mã khác.']);
    var errors = validateDonViQL(payload, false);
    if (errors.length) throw vError_(errors);
    renamed = renameDonViQL_(cu, ma, user);
    payload.isNew = false;
  } else if (payload.isNew === true) {
    var dup = unitCodeTaken(units, ma, '');
    if (dup) throw vError_(['Mã ' + ma + ' đã có (' + str_(dup.ten) + '). Chọn mã khác.']);
  }
  var isNew = saveCatalog_('DonViQL', payload, user, validateDonViQL, function (p) {
    return { ten: str_(p.ten), ten_viet_tat: str_(p.ma), truc_thuoc: str_(p.truc_thuoc), emails: parseEmails(p.emails).ok.join(', ') };
  });
  if (isNew) seedDefaultPhanCong_();
  var out = handleDanhMucAll();
  if (cu && cu !== ma) out.doi_ma = { tu: cu, den: ma, so_dong: renamed };
  return out;
}

function handleDonViTNSave(payload, user) {
  saveCatalog_('DonViTN', payload, user, validateDonViTN, function (p) { return { ten: str_(p.ten) }; });
  return handleDanhMucAll();
}

/**
 * Hạn thí nghiệm tiếp theo tính lại theo chu kỳ mới (hàm thuần): lần TN gần nhất + chu kỳ.
 * Bỏ qua dụng cụ đã hủy, chưa có lần TN gần nhất, hoặc hạn không đổi. Trả [{ id, ngay_tn_tiep }].
 */
function recomputeDue(tools, loai, months) {
  var out = [];
  (tools || []).forEach(function (d) {
    if (str_(d.loai) !== loai || str_(d.trang_thai) === 'da_huy') return;
    var truoc = isoDate_(d.ngay_tn_gan_nhat);
    if (!truoc) return;
    var tiep = addMonthsIso(truoc, months);
    if (tiep !== isoDate_(d.ngay_tn_tiep)) out.push({ id: str_(d.id), ngay_tn_tiep: tiep });
  });
  return out;
}

/** payload.ap_dung_lai = true: tính lại hạn TN tiếp của mọi dụng cụ thuộc loại này theo chu kỳ mới. */
/** Số dạng "26,5" hoặc "26.5"; trống hoặc sai trả về NaN. */
function num_(v) {
  var s = str_(v).replace(',', '.');
  return s && /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

function mucThuList_() {
  return dbAll('MucThu').map(function (r) {
    return { loai: str_(r.loai), cap_kv: str_(r.cap_kv), dien_ap_thoi_gian: str_(r.dien_ap_thoi_gian), dong_ro_max: str_(r.dong_ro_max), ghi_chu: str_(r.ghi_chu) };
  }).filter(function (r) { return r.loai; });
}

/** Kiểm tra bảng mức thử; trả về [danh sách lỗi, các dòng đã chuẩn hóa]. */
function validateMucThu(rows, loaiMa) {
  var errors = [];
  var seen = {};
  var out = [];
  if (!Array.isArray(rows)) return [['Thiếu bảng mức thử.'], []];
  if (rows.length > 100) errors.push('Tối đa 100 dòng mức thử.');
  rows.forEach(function (r, i) {
    var n = 'Dòng ' + (i + 1) + ': ';
    var loai = str_(r && r.loai);
    var cap = str_(r && r.cap_kv).replace(',', '.');
    var da = str_(r && r.dien_ap_thoi_gian);
    var max = str_(r && r.dong_ro_max).replace(',', '.');
    var note = str_(r && r.ghi_chu);
    if (!loai && !cap && !da && !max && !note) return;
    if (loaiMa.indexOf(loai) < 0) errors.push(n + 'chọn loại dụng cụ.');
    if (cap && !(num_(cap) > 0)) errors.push(n + 'cấp điện áp là số kV, ví dụ 26.5; để trống nếu áp dụng mọi cấp.');
    if (da.length > 20) errors.push(n + 'điện áp/thời gian tối đa 20 ký tự, ví dụ 10/3.');
    if (max && !(num_(max) > 0 && num_(max) < 1000)) errors.push(n + 'dòng rò tối đa là số mA lớn hơn 0.');
    if (note.length > 100) errors.push(n + 'ghi chú tối đa 100 ký tự.');
    var key = loai + '|' + (cap ? String(num_(cap)) : '');
    if (seen[key]) errors.push(n + 'trùng loại và cấp điện áp với dòng ' + seen[key] + '.');
    seen[key] = i + 1;
    out.push({ loai: loai, cap_kv: cap ? String(num_(cap)) : '', dien_ap_thoi_gian: da, dong_ro_max: max ? String(num_(max)) : '', ghi_chu: note });
  });
  return [errors, out];
}

function handleMucThuSave(payload, user) {
  var loaiMa = dbAll('LoaiDC').map(function (r) { return str_(r.ma); });
  var res = validateMucThu(payload && payload.rows, loaiMa);
  if (res[0].length) throw vError_(res[0]);
  // Ghi cả bảng dạng chữ để Sheets không đổi "10/3" thành ngày.
  dbReplaceWhere('MucThu', function () { return true; }, res[1].map(function (r) {
    var o = {};
    Object.keys(r).forEach(function (k) { o[k] = cell_(k, r[k]); });
    return o;
  }));
  logAction_(user, 'mucthu.save', res[1].length + ' dòng', '');
  return { mucThu: mucThuList_() };
}

function handleLoaiDCSave(payload, user) {
  saveCatalog_('LoaiDC', payload, user, validateLoaiDC, function (p) {
    return { ten: str_(p.ten), chu_ky_thang: Number(p.chu_ky_thang), mau_bien_ban: str_(p.mau_bien_ban) };
  });
  var updated = 0;
  if (payload && payload.ap_dung_lai === true) {
    var ma = str_(payload.ma);
    var patches = recomputeDue(dbAll('DungCu').map(plainRow_), ma, Number(payload.chu_ky_thang));
    if (patches.length) {
      var now = new Date();
      patches.forEach(function (p) { p.updated_at = now; });
      dbUpsertMany('DungCu', 'id', patches, cell_);
    }
    updated = patches.length;
    logAction_(user, 'loaidc.recompute', ma, updated + ' dụng cụ, chu kỳ ' + Number(payload.chu_ky_thang) + ' tháng');
  }
  var out = handleDanhMucAll();
  out.cap_nhat_han = updated;
  return out;
}

if (typeof module !== 'undefined') {
  module.exports = {
    vnDate_: vnDate_, plainRow_: plainRow_, validateDungCu: validateDungCu, applyBienDong: applyBienDong, codeInUse: codeInUse,
    validateDonViQL: validateDonViQL, validateDonViTN: validateDonViTN, validateLoaiDC: validateLoaiDC, validateMucThu: validateMucThu, parseEmails: parseEmails,
    TRANG_THAI: TRANG_THAI, BIEN_DONG: BIEN_DONG, recomputeDue: recomputeDue,
    unitCodeTaken: unitCodeTaken, unitRenamePatches: unitRenamePatches, UNIT_REFS: UNIT_REFS
  };
}
