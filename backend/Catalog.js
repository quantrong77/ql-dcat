/**
 * Giai đoạn 5: dụng cụ (xem/thêm/sửa), lịch sử, biến động (hư hỏng, điều chuyển, hủy, đưa lại sử dụng; cấp mới tự ghi khi thêm),
 * danh mục đơn vị QL/TN và loại dụng cụ (ADMIN). Không xóa cứng: đơn vị/loại dùng active=false, dụng cụ dùng biến động "hủy".
 */
var DC_FIELDS = ['vi_tri', 'ma_hieu', 'loai', 'ten', 'cap_kv', 'hieu', 'kieu', 'nam_sx', 'so_seri'];
var TRANG_THAI = { chua_tn: 'Chưa thí nghiệm', dang_dung: 'Đang sử dụng', khong_dat: 'Không đạt', hu_hong: 'Hư hỏng', da_huy: 'Đã hủy' };
var BIEN_DONG = { cap_moi: 'Cấp mới', hu_hong: 'Hư hỏng', dieu_chuyen: 'Điều chuyển', huy: 'Hủy', khoi_phuc: 'Đưa lại sử dụng', doi_ma: 'Đổi mã hiệu', gop: 'Gộp dụng cụ trùng', sua: 'Sửa thông tin', qua_han: 'Lý do quá hạn' };
var DC_LABEL = { ten: 'Tên', vi_tri: 'Vị trí', loai: 'Loại', cap_kv: 'Cấp kV', hieu: 'Hiệu', kieu: 'Kiểu', nam_sx: 'Năm sản xuất', so_seri: 'Số seri' };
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

/* ---------- Mã cũ của dụng cụ (đọc từ lịch sử Biến động) ---------- */

/** Mã cũ ghi trong một dòng biến động đổi mã, điều chuyển kèm đổi mã, hoặc gộp; không có thì ''. */
function oldCodeOf(r) {
  var note = str_(r.ghi_chu), m = null;
  if (str_(r.loai) === 'gop') m = /^Gộp mã (.+) vào /.exec(note);
  else if (str_(r.loai) === 'doi_ma' || str_(r.loai) === 'dieu_chuyen') m = /^(?:Mã cũ .+?: )?Đổi mã (.+?) → /.exec(note);
  return m ? str_(m[1]) : '';
}

/** Thêm ma_cu (mảng mã cũ, bỏ mã đang dùng) cho các dụng cụ, để nhận ra dụng cụ khi giấy tờ còn ghi mã cũ. */
function withOldCodes(tools, bienDong) {
  var by = {};
  (bienDong || []).forEach(function (r) {
    var ma = oldCodeOf(r), id = str_(r.dung_cu_id);
    if (!ma) return;
    by[id] = by[id] || [];
    if (by[id].indexOf(ma) < 0) by[id].push(ma);
  });
  return (tools || []).map(function (t) {
    t.ma_cu = (by[str_(t.id)] || []).filter(function (m) { return m.toUpperCase() !== str_(t.ma_hieu).toUpperCase(); });
    return t;
  });
}

function dungCuKemMaCu_() { return withOldCodes(dbAll('DungCu').map(plainRow_), dbAll('BienDong')); }

/* ---------- Dụng cụ ---------- */

/**
 * Hàm thuần: gắn ly_do_qua_han, ly_do_ngay cho dụng cụ đang quá hạn, theo lần ghi mới nhất của đợt quá hạn này.
 * Lý do ghi trước ngày hết hạn hiện tại thuộc lần quá hạn cũ (đã thí nghiệm lại) nên bỏ qua. Dòng sau cùng để trống là đã xóa lý do.
 */
function kemLyDo(tools, bienDong, today) {
  var by = {};
  (bienDong || []).forEach(function (r) { if (str_(r.loai) === 'qua_han') (by[str_(r.dung_cu_id)] = by[str_(r.dung_cu_id)] || []).push(r); });
  (tools || []).forEach(function (t) {
    var han = str_(t.ngay_tn_tiep), last = null;
    if (!han || han >= today || str_(t.trang_thai) === 'da_huy') return;
    (by[str_(t.id)] || []).forEach(function (r) { if (str_(r.ngay) > han && (!last || str_(r.ngay) >= str_(last.ngay))) last = r; });
    if (last && str_(last.ghi_chu)) { t.ly_do_qua_han = str_(last.ghi_chu); t.ly_do_ngay = str_(last.ngay); }
  });
  return tools;
}

/** Ghi lý do quá hạn: payload { id, ly_do } (để trống là xóa lý do đang có). Lưu thành một dòng trong Lịch sử thay đổi. */
function handleDungCuLyDo(payload, user) {
  payload = payload || {};
  var id = str_(payload.id), lyDo = str_(payload.ly_do), today = todayVN_();
  var g = handleDungCuDetail({ id: id }, user), dc = g.dungCu;
  if (str_(dc.trang_thai) === 'da_huy') throw vError_(['Dụng cụ đã hủy.']);
  var han = str_(dc.ngay_tn_tiep);
  if (!han) han = str_((planRows_(user.scope, today, 0).filter(function (r) { return r.id === id; })[0] || {}).ngay_tn_tiep);
  if (!han || han >= today) throw vError_(['Dụng cụ không quá hạn thí nghiệm nên không cần ghi lý do.']);
  if (lyDo.length > 300) throw vError_(['Lý do dài quá 300 ký tự.']);
  if (!lyDo && !dc.ly_do_qua_han) throw vError_(['Nhập lý do quá hạn.']);
  if (lyDo === str_(dc.ly_do_qua_han)) return g;
  dbUpsertMany('BienDong', 'id', [{ id: newId_('BD-'), dung_cu_id: id, loai: 'qua_han', tu_don_vi: str_(dc.don_vi_ql), den_don_vi: str_(dc.don_vi_ql),
    ngay: today, ghi_chu: lyDo, nguoi_ghi: user.email }], cell_);
  logAction_(user, 'dungcu.lydo', id, str_(dc.ma_hieu) + ': ' + (lyDo || '(xóa lý do)'));
  return handleDungCuDetail({ id: id }, user);
}

function handleDungCuList(payload, user) {
  return kemLyDo(dungCuKemMaCu_(), dbAll('BienDong').map(plainRow_), todayVN_()).filter(function (d) { return inScope(user.scope, str_(d.don_vi_ql)); });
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
  var ten = {};
  dbAll('Users').forEach(function (u) { ten[str_(u.email).toLowerCase()] = str_(u.ho_ten); });
  // Mới nhất trước; cùng ngày thì dòng ghi sau đứng trước.
  var bienDong = dbFind('BienDong', function (r) { return str_(r.dung_cu_id) === id; }).map(function (r, i) {
    var row = plainRow_(r);
    row.nguoi = ten[str_(r.nguoi_ghi).toLowerCase()] || str_(r.nguoi_ghi);
    return { i: i, row: row };
  }).sort(function (a, b) { return a.row.ngay === b.row.ngay ? b.i - a.i : a.row.ngay < b.row.ngay ? 1 : -1; }).map(function (x) { return x.row; });
  var giayCn = dbFind('GiayCN', function (g) { return str_(g.dung_cu_id) === id; }).map(plainRow_);
  var goc = dbFind('BienDong', function (r) { return str_(r.dung_cu_id) === id; }).map(plainRow_);
  return { dungCu: kemLyDo(withOldCodes([plainRow_(dc)], bienDong), goc, todayVN_())[0], ketQua: ketQua, bienDong: bienDong, giayCn: giayCn };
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
  if (existing) {
    var doiMa = str_(existing.ma_hieu) !== row.ma_hieu;
    var sua = suaRow_(existing, row, doiMa ? '' : payload.ghi_chu, user, todayVN_());
    if (sua) dbUpsertMany('BienDong', 'id', [sua], cell_);
    if (doiMa) ghiDoiMa_(existing, row.ma_hieu, payload.ghi_chu, user);
  }
  if (!existing) {
    dbUpsertMany('BienDong', 'id', [{ id: newId_('BD-'), dung_cu_id: row.id, loai: 'cap_moi', tu_don_vi: '', den_don_vi: row.don_vi_ql,
      ngay: todayVN_(), ghi_chu: str_(payload.ghi_chu), nguoi_ghi: user.email }], cell_);
  }
  logAction_(user, existing ? 'dungcu.update' : 'dungcu.create', row.id, row.ma_hieu);
  return handleDungCuDetail({ id: row.id }, user);
}

/** Ghi lịch sử đổi mã và đổi mã trong danh sách đăng ký thí nghiệm của đơn vị (số lượng không đổi). */
function ghiDoiMa_(dc, moi, note, user) {
  var id = str_(dc.id), unit = str_(dc.don_vi_ql);
  dbUpsertMany('BienDong', 'id', [{ id: newId_('BD-'), dung_cu_id: id, loai: 'doi_ma', tu_don_vi: unit, den_don_vi: unit,
    ngay: todayVN_(), ghi_chu: renameNote(dc.ma_hieu, moi, note), nguoi_ghi: user.email }], cell_);
  var mine = function (r) { return str_(r.dung_cu_id) === id && str_(r.don_vi_ql) === unit; };
  var rows = dbFind('DangKyDC', mine).map(plainRow_);
  if (!rows.length) return;
  dbReplaceWhere('DangKyDC', mine, rows.map(function (r) {
    r.id = str_(r.dot_id) + '|' + unit + '|' + moi.toUpperCase();
    r.ma_hieu = moi;
    var o = {};
    Object.keys(r).forEach(function (k) { o[k] = cell_(k, r[k]); });
    return o;
  }));
}

/** Hàm thuần: kiểm tra đổi mã hiệu; trả mảng lỗi. */
function validateDoiMa(dc, moi, note, all, scope) {
  if (!dc || !inScope(scope, str_(dc.don_vi_ql))) return ['Không tìm thấy dụng cụ trong phạm vi của bạn.'];
  if (str_(dc.trang_thai) === 'da_huy') return ['Dụng cụ đã hủy, không đổi mã được.'];
  var errors = [];
  if (!moi) errors.push('Nhập mã hiệu mới.');
  else if (moi.length > 60) errors.push('Mã hiệu quá dài.');
  else if (moi === str_(dc.ma_hieu)) errors.push('Mã mới giống mã đang dùng.');
  else if (codeInUse(all, dc.don_vi_ql, moi, dc.id)) errors.push('Đơn vị đã có dụng cụ mã ' + moi + '. Nếu đó chính là dụng cụ này, người thí nghiệm dùng "Gộp dụng cụ trùng".');
  if (note.length > 400) errors.push('Lý do quá dài.');
  return errors;
}

/** Đổi mã hiệu: payload { id, ma_hieu_moi, ghi_chu }. Lịch sử và hạn thí nghiệm giữ nguyên, mã cũ vẫn tra được. */
function handleDungCuDoiMa(payload, user) {
  payload = payload || {};
  var id = str_(payload.id), moi = str_(payload.ma_hieu_moi), note = str_(payload.ghi_chu);
  var all = dbAll('DungCu');
  var dc = all.filter(function (d) { return str_(d.id) === id; })[0];
  var errors = validateDoiMa(dc, moi, note, all, user.scope);
  if (errors.length) throw vError_(errors);
  dbUpsertMany('DungCu', 'id', [{ id: id, ma_hieu: moi, updated_at: new Date() }], cell_);
  ghiDoiMa_(dc, moi, note, user);
  logAction_(user, 'dungcu.doima', id, str_(dc.ma_hieu) + ' → ' + moi);
  return handleDungCuDetail({ id: id }, user);
}

/** Hàm thuần: mô tả các thông tin đã đổi, dạng "Số seri: A → B; Vị trí: (trống) → Kho" (mã hiệu ghi riêng). Không đổi gì thì ''. */
function changeNote(cu, moi) {
  return Object.keys(DC_LABEL).filter(function (k) { return moi[k] !== undefined && str_(cu[k]) !== str_(moi[k]); })
    .map(function (k) { return DC_LABEL[k] + ': ' + (str_(cu[k]) || '(trống)') + ' → ' + (str_(moi[k]) || '(trống)'); }).join('; ');
}

/** Dòng lịch sử sửa thông tin của một dụng cụ; không đổi gì thì null. */
function suaRow_(dc, moi, note, user, ngay) {
  var text = changeNote(dc, moi);
  if (!text) return null;
  return { id: newId_('BD-'), dung_cu_id: str_(dc.id), loai: 'sua', tu_don_vi: str_(dc.don_vi_ql), den_don_vi: str_(dc.don_vi_ql),
    ngay: ngay, ghi_chu: text + (str_(note) ? '. ' + str_(note) : ''), nguoi_ghi: user.email };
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

/* ---------- Gộp dụng cụ trùng ---------- */

/**
 * Hàm thuần: kế hoạch gộp dụng cụ `bo` vào `giu` (cùng một dụng cụ ngoài thực tế, có hai mã do đổi mã hiệu).
 * ctx = { scope, ketQua, giayCn, bienDong, dangKyDc, bienBan } (dòng đã qua plainRow_).
 * Trả { errors, canh_bao, patch (thay đổi của giu), sau (giu sau khi gộp), ketQua, giayCn, bienDong (dòng cần sửa),
 *       dangKy (dòng DangKyDC mới thay cho dòng của bo), dangKyTrung (dòng bỏ vì giu đã đăng ký cùng đợt),
 *       trungBb (một dụng cụ bị ghi hai lần trong cùng biên bản: [{ so_bb, bo: dòng KetQua bỏ, sua: ô trống bù cho dòng giữ }]) }.
 */
function planGop(giu, bo, ctx) {
  if (!giu || !bo || !inScope(ctx.scope, str_(giu.don_vi_ql)) || !inScope(ctx.scope, str_(bo.don_vi_ql))) return { errors: ['Không tìm thấy dụng cụ trong phạm vi của bạn.'] };
  var giuId = str_(giu.id), boId = str_(bo.id);
  if (giuId === boId) return { errors: ['Chọn hai dụng cụ khác nhau.'] };
  var errors = [];
  if (str_(giu.don_vi_ql) !== str_(bo.don_vi_ql)) errors.push('Hai dụng cụ thuộc hai đơn vị khác nhau. Điều chuyển về cùng đơn vị trước khi gộp.');
  if (str_(giu.loai) !== str_(bo.loai)) errors.push('Hai dụng cụ khác loại nên không gộp được.');
  if (str_(giu.trang_thai) === 'da_huy') errors.push('Dụng cụ ' + str_(giu.ma_hieu) + ' đã hủy. Chọn giữ mã còn lại.');
  var of = function (id) { return function (r) { return str_(r.dung_cu_id) === id; }; };
  var bb = {};
  (ctx.bienBan || []).forEach(function (b) { bb[str_(b.id)] = b; });
  var kqGiu = (ctx.ketQua || []).filter(of(giuId)), kqBo = (ctx.ketQua || []).filter(of(boId));
  var inGiu = {};
  kqGiu.forEach(function (k) { inGiu[str_(k.bien_ban_id)] = k; });
  var canhBao = [], trungBb = [];
  kqBo.forEach(function (k) {
    var g = inGiu[str_(k.bien_ban_id)];
    if (!g) return;
    var t = trungTrongBb_(g, k, bb[str_(k.bien_ban_id)] || {}, ctx.giayCn || []);
    if (t.loi) errors.push(t.loi);
    canhBao = canhBao.concat(t.canh_bao);
    trungBb.push({ so_bb: t.ten, bo: k, sua: t.sua });
  });
  if (errors.length) return { errors: errors };

  [['so_seri', 'Số seri'], ['nam_sx', 'Năm sản xuất'], ['cap_kv', 'Cấp điện áp'], ['hieu', 'Hiệu'], ['kieu', 'Kiểu']].forEach(function (f) {
    var x = str_(giu[f[0]]), y = str_(bo[f[0]]);
    if (x && y && x.toUpperCase() !== y.toUpperCase()) canhBao.push(f[1] + ' khác nhau: ' + str_(giu.ma_hieu) + ' là ' + x + ', ' + str_(bo.ma_hieu) + ' là ' + y + '.');
  });

  // Thông tin: theo dụng cụ giữ, ô trống lấy của dụng cụ kia.
  var patch = {};
  DC_FIELDS.forEach(function (k) { if (k !== 'ma_hieu' && k !== 'loai' && !str_(giu[k]) && str_(bo[k])) patch[k] = bo[k]; });
  // Lần thí nghiệm, hạn và trạng thái: theo dụng cụ có lần thí nghiệm mới hơn. Đang hư hỏng thì giữ hư hỏng.
  var ngayGiu = str_(giu.ngay_tn_gan_nhat), ngayBo = str_(bo.ngay_tn_gan_nhat), ttBo = str_(bo.trang_thai);
  if (ngayBo > ngayGiu) {
    patch.ngay_tn_gan_nhat = ngayBo;
    patch.ngay_tn_tiep = str_(bo.ngay_tn_tiep);
    if (str_(giu.trang_thai) !== 'hu_hong') {
      if (ttBo === 'da_huy') {
        var cuoi = kqBo.concat(kqGiu).filter(function (k) {
          var r = bb[str_(k.bien_ban_id)];
          return r && str_(r.trang_thai) !== 'nhap' && str_(r.ngay_tn) === ngayBo;
        })[0];
        ttBo = cuoi && str_(cuoi.ket_qua) === 'khong_dat' ? 'khong_dat' : 'dang_dung';
      }
      patch.trang_thai = ttBo;
    }
  } else if (!ngayGiu && ttBo === 'hu_hong') {
    patch.trang_thai = 'hu_hong';
  }
  var sau = {};
  Object.keys(giu).forEach(function (k) { sau[k] = giu[k]; });
  Object.keys(patch).forEach(function (k) { sau[k] = patch[k]; });

  var move = function (r) { return { id: str_(r.id), dung_cu_id: giuId }; };
  var dk = (ctx.dangKyDc || []).filter(of(boId));
  var daDk = {};
  (ctx.dangKyDc || []).filter(of(giuId)).forEach(function (r) { daDk[str_(r.dot_id) + '|' + str_(r.don_vi_ql)] = true; });
  var trung = function (r) { return daDk[str_(r.dot_id) + '|' + str_(r.don_vi_ql)] === true; };
  return {
    errors: [], canh_bao: canhBao, patch: patch, sau: sau,
    ketQua: kqBo.filter(function (k) { return !inGiu[str_(k.bien_ban_id)]; }).map(move),
    trungBb: trungBb,
    giayCn: (ctx.giayCn || []).filter(of(boId)).map(move),
    bienDong: (ctx.bienDong || []).filter(of(boId)).map(function (r) {
      var m = move(r);
      m.ghi_chu = 'Mã cũ ' + str_(bo.ma_hieu) + (str_(r.ghi_chu) ? ': ' + str_(r.ghi_chu) : '');
      return m;
    }),
    dangKy: dk.filter(function (r) { return !trung(r); }).map(function (r) {
      var o = {};
      Object.keys(r).forEach(function (k) { o[k] = r[k]; });
      o.id = str_(r.dot_id) + '|' + str_(r.don_vi_ql) + '|' + str_(giu.ma_hieu).toUpperCase();
      o.dung_cu_id = giuId;
      o.ma_hieu = str_(giu.ma_hieu);
      return o;
    }),
    dangKyTrung: dk.filter(trung)
  };
}

/**
 * Hai mã cùng có trong một biên bản: chỉ coi là một dụng cụ bị ghi hai lần khi biên bản nạp từ ngoài vào, không dòng nào mâu thuẫn
 * số đo, kết luận và không phải cả hai đã có giấy chứng nhận. giu, bo: hai dòng KetQua. Người dùng vẫn phải xác nhận riêng.
 */
function trungTrongBb_(giu, bo, bb, giayCn) {
  var ten = 'biên bản ' + (str_(bb.so_bb) || 'ngày ' + str_(bb.ngay_tn).split('-').reverse().join('/'));
  var dau = 'Hai mã cùng có trong ' + ten, cuoi = ' nên là hai dụng cụ khác nhau, không gộp được.';
  var out = { ten: ten, loi: '', canh_bao: [], sua: null };
  if (str_(bb.trang_thai) === 'nhap') { out.loi = dau + ' đang soạn. Bỏ một dòng khỏi biên bản nháp rồi gộp.'; return out; }
  if (str_(bb.nguon) === 'app') { out.loi = dau + ' lập trong phần mềm' + cuoi; return out; }
  var coGiay = function (id) { return giayCn.some(function (g) { return str_(g.bien_ban_id) === str_(bo.bien_ban_id) && str_(g.dung_cu_id) === id; }); };
  if (coGiay(str_(giu.dung_cu_id)) && coGiay(str_(bo.dung_cu_id))) { out.loi = dau + ' và mỗi mã đã có một giấy chứng nhận' + cuoi; return out; }
  var gon = function (v) { var s = str_(v).replace(/\s+/g, '').toUpperCase(); return s === '-' ? '' : s; };
  var so = function (v) { return gon(v).replace(/,/g, '.').replace(/\.(?=\d{3}(\D|$))/g, ''); };
  var khac = function (f) { var x = f[2](giu[f[0]]), y = f[2](bo[f[0]]); return x && y && x !== y && !(Number(x) === Number(y)); };
  var ten1 = function (f) { return f[1]; };
  var lech = [['ket_qua', 'kết luận', gon], ['dong_ro', 'dòng rò', function (v) { return gon(v).replace(',', '.'); }], ['r_truoc', 'R trước', so], ['r_sau', 'R sau', so]].filter(khac).map(ten1);
  if (lech.length) { out.loi = dau + ' với ' + lech.join(', ') + ' khác nhau' + cuoi; return out; }
  var nhe = [['kiem_tra_ngoai', 'kiểm tra ngoài', gon], ['dien_ap_thoi_gian', 'điện áp/thời gian', gon], ['nguyen_nhan', 'nguyên nhân', gon]].filter(khac).map(ten1);
  if (nhe.length) out.canh_bao.push('Hai dòng trong ' + ten + ' khác nhau ở: ' + nhe.join(', ') + '. Phần mềm giữ dòng của mã giữ lại.');
  ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro', 'ket_qua', 'nguyen_nhan'].forEach(function (k) {
    if (!gon(giu[k]) && gon(bo[k])) (out.sua = out.sua || { id: str_(giu.id) })[k] = bo[k];
  });
  return out;
}

/** Số seri dùng để so: bỏ khoảng trắng, không phân biệt hoa thường; ghi "-", "không có" thì coi như trống. */
function seriKey_(v) { var s = str_(v).replace(/\s+/g, '').toUpperCase(); return /\d/.test(s) ? s : ''; }
function soCuoi_(ma) { var m = /(\d+)\D*$/.exec(str_(ma)); return m ? String(Number(m[1])) : ''; }

/**
 * Hàm thuần: với mỗi dụng cụ quá hạn (ids), tìm mã có thể là chính nó sau khi đổi mã hiệu.
 * Mã ứng viên: cùng đơn vị, cùng loại, chưa hủy, thí nghiệm sau lần cuối của mã cũ, không cùng biên bản với mã cũ,
 * số seri không mâu thuẫn, và chưa từng thí nghiệm khi mã cũ còn dùng (trừ khi trùng số seri).
 * Trả [{ id, ung_vien: [{ id, trung_seri, giong: [nhãn], khac: [nhãn] }] }], ứng viên giống nhất đứng trước.
 */
function suspectRecodes(ids, tools, ketQua, bienBan) {
  var bb = {}, lan = {}, dau = {}, by = {}, nhom = {};
  (bienBan || []).forEach(function (b) { bb[str_(b.id)] = b; });
  (ketQua || []).forEach(function (k) {
    var id = str_(k.dung_cu_id), b = bb[str_(k.bien_ban_id)];
    (lan[id] = lan[id] || {})[str_(k.bien_ban_id)] = true;
    var ngay = b && str_(b.trang_thai) !== 'nhap' ? str_(b.ngay_tn) : '';
    if (ngay && (!dau[id] || ngay < dau[id])) dau[id] = ngay;
  });
  (tools || []).forEach(function (t) {
    by[str_(t.id)] = t;
    if (str_(t.trang_thai) === 'da_huy') return;
    var k = str_(t.don_vi_ql) + '|' + str_(t.loai);
    (nhom[k] = nhom[k] || []).push(t);
  });
  var FIELDS = [['nam_sx', 'năm sản xuất', 4], ['hieu', 'hiệu', 2], ['kieu', 'kiểu', 2], ['cap_kv', 'cấp điện áp', 1]];
  return (ids || []).filter(function (id) { return by[id]; }).map(function (id) {
    var cu = by[id], cuoi = str_(cu.ngay_tn_gan_nhat), seri = seriKey_(cu.so_seri);
    var list = (nhom[str_(cu.don_vi_ql) + '|' + str_(cu.loai)] || []).map(function (t) {
      var tid = str_(t.id), s = seriKey_(t.so_seri), trung = Boolean(seri && s === seri);
      if (tid === id || !(str_(t.ngay_tn_gan_nhat) > cuoi) || (seri && s && !trung)) return null;
      if (Object.keys(lan[tid] || {}).some(function (b) { return (lan[id] || {})[b]; })) return null;
      if (!trung && dau[tid] && dau[tid] <= cuoi) return null;
      var u = { id: tid, trung_seri: trung, giong: trung ? ['số seri'] : [], khac: [] }, diem = trung ? 100 : 0;
      FIELDS.forEach(function (f) {
        var x = str_(cu[f[0]]).toUpperCase(), y = str_(t[f[0]]).toUpperCase();
        if (!x || !y) return;
        if (x === y) { u.giong.push(f[1]); diem += f[2]; } else { u.khac.push(f[1]); diem -= 2 * f[2]; }
      });
      if (soCuoi_(cu.ma_hieu) && soCuoi_(cu.ma_hieu) === soCuoi_(t.ma_hieu)) { u.giong.push('số cuối của mã'); diem += 3; }
      return { diem: diem, ma: str_(t.ma_hieu), u: u };
    }).filter(Boolean).sort(function (a, b) { return b.diem - a.diem || (a.ma < b.ma ? -1 : a.ma > b.ma ? 1 : 0); });
    return { id: id, ung_vien: list.map(function (x) { return x.u; }) };
  });
}

/** Dụng cụ đang báo quá hạn trong phạm vi của người dùng, kèm các mã nghi là mã mới của nó. Chỉ đọc. */
function handleDungCuNghiDoiMa(payload, user) {
  var ids = planRows_(user.scope, todayVN_(), 0).filter(function (r) { return r.muc === 'qua_han'; }).map(function (r) { return r.id; });
  var rows = function (name) { return dbAll(name).map(plainRow_); };
  return suspectRecodes(ids, rows('DungCu'), rows('KetQua'), rows('BienBan'));
}

function loadGop_(payload, user) {
  payload = payload || {};
  var pick = function (id) { var d = id ? dbFind('DungCu', function (r) { return str_(r.id) === id; })[0] : null; return d ? plainRow_(d) : null; };
  var giu = pick(str_(payload.giu_id)), bo = pick(str_(payload.bo_id));
  var rows = function (name) { return dbAll(name).map(plainRow_); };
  var ctx = { scope: user.scope, ketQua: rows('KetQua'), giayCn: rows('GiayCN'), bienDong: rows('BienDong'), dangKyDc: rows('DangKyDC'), bienBan: rows('BienBan') };
  var plan = planGop(giu, bo, ctx);
  if (plan.errors.length) throw vError_(plan.errors);
  return { giu: giu, bo: bo, ctx: ctx, plan: plan };
}

/** Xem trước (không ghi gì): payload { giu_id, bo_id }. */
function handleDungCuGopXem(payload, user) {
  var p = loadGop_(payload, user).plan;
  return {
    sau: p.sau, canh_bao: p.canh_bao, so_ket_qua: p.ketQua.length, so_giay: p.giayCn.length, so_bien_dong: p.bienDong.length,
    so_dang_ky: p.dangKy.length, so_dang_ky_trung: p.dangKyTrung.length,
    trung_bb: p.trungBb.map(function (t) { return t.so_bb; })
  };
}

/**
 * Gộp: payload { giu_id, bo_id, xac_nhan: true, ghi_hai_lan: true khi hai mã cùng có trong một biên bản }. Chuyển mọi dòng tham chiếu trước, xóa dòng dụng cụ trùng sau cùng:
 * lỗi giữa chừng thì gộp lại lần nữa để làm tiếp phần còn lại. Dữ liệu cũ của dụng cụ bị gộp ghi vào NhatKy.
 */
function handleDungCuGop(payload, user) {
  if (!payload || payload.xac_nhan !== true) throw vError_(['Hãy xác nhận gộp hai dụng cụ.']);
  var g = loadGop_(payload, user);
  var p = g.plan, giuId = str_(g.giu.id), boId = str_(g.bo.id), today = todayVN_();
  var tenBb = p.trungBb.map(function (t) { return t.so_bb; }).join(', ');
  if (tenBb && payload.ghi_hai_lan !== true) throw vError_(['Hai mã cùng có trong ' + tenBb + '. Hãy xác nhận đã đối chiếu bản đã ký và đây là một dụng cụ bị ghi hai lần.']);
  var cu = {};
  ['id', 'ma_hieu', 'so_seri', 'hieu', 'kieu', 'nam_sx', 'cap_kv', 'vi_tri', 'ten', 'trang_thai', 'ngay_tn_gan_nhat', 'ngay_tn_tiep'].forEach(function (k) { if (str_(g.bo[k])) cu[k] = g.bo[k]; });
  logAction_(user, 'dungcu.gop', giuId, JSON.stringify(cu));
  logAction_(user, 'dungcu.gop.ketqua', giuId, p.ketQua.map(function (k) { return k.id; }).join(', '));
  if (tenBb) {
    var boKq = {};
    p.trungBb.forEach(function (t) { boKq[str_(t.bo.id)] = true; logAction_(user, 'dungcu.gop.ghitrung', giuId, t.so_bb + ': ' + JSON.stringify(t.bo)); });
    var bu = p.trungBb.map(function (t) { return t.sua; }).filter(Boolean);
    if (bu.length) dbUpsertMany('KetQua', 'id', bu, cell_);
    dbReplaceWhere('KetQua', function (k) { return str_(k.dung_cu_id) === boId && boKq[str_(k.id)] === true; }, []);
  }
  if (p.ketQua.length) dbUpsertMany('KetQua', 'id', p.ketQua, cell_);
  if (p.giayCn.length) dbUpsertMany('GiayCN', 'id', p.giayCn, cell_);
  if (p.bienDong.length) dbUpsertMany('BienDong', 'id', p.bienDong, cell_);
  gopDangKy_(g, boId, user, today);
  var boSung = changeNote(g.giu, p.patch);
  p.patch.id = giuId;
  p.patch.updated_at = new Date();
  dbUpsertMany('DungCu', 'id', [p.patch], cell_);
  dbUpsertMany('BienDong', 'id', [{ id: 'BD-gop-' + boId, dung_cu_id: giuId, loai: 'gop', tu_don_vi: str_(g.giu.don_vi_ql), den_don_vi: str_(g.giu.don_vi_ql),
    ngay: today, ghi_chu: 'Gộp mã ' + str_(g.bo.ma_hieu) + ' vào ' + str_(g.giu.ma_hieu) + (tenBb ? '. Bỏ dòng ghi trùng trong ' + tenBb : '') + (boSung ? '. ' + boSung : ''), nguoi_ghi: user.email }], cell_);
  dbReplaceWhere('DungCu', function (d) { return str_(d.id) === boId; }, []);
  var out = handleDungCuDetail({ id: giuId }, user);
  out.gop = { bo_id: boId, ma_cu: str_(g.bo.ma_hieu) };
  return out;
}

/** Danh sách đăng ký theo đợt: đổi sang mã giữ lại; đợt đã có cả hai mã thì bỏ dòng trùng và tính lại số lượng. */
function gopDangKy_(g, boId, user, today) {
  var p = g.plan;
  if (!p.dangKy.length && !p.dangKyTrung.length) return;
  var cells = function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k] = cell_(k, r[k]); }); return o; };
  p.dangKyTrung.forEach(function (d) {
    var dot = str_(d.dot_id), unit = str_(d.don_vi_ql), mine = unitOf_(dot, unit);
    var con = g.ctx.dangKyDc.filter(function (r) { return mine(r) && str_(r.dung_cu_id) !== boId; });
    var rows = syncDangKyCounts(dbFind('DangKy', mine).map(plainRow_), con, [str_(d.loai)], dot, unit, str_(user.ho_ten) || str_(user.email), today);
    dbReplaceWhere('DangKy', mine, rows.map(cells));
  });
  dbReplaceWhere('DangKyDC', function (r) { return str_(r.dung_cu_id) === boId; }, p.dangKy.map(cells));
}

/* ---------- Xóa dụng cụ ghi nhầm ---------- */

/**
 * Hàm thuần: lý do không được xóa hẳn dụng cụ dc ('' là được xóa). Chỉ xóa dòng do đọc hoặc gõ nhầm: nằm trong nhiều nhất
 * một biên bản nạp từ ngoài, chưa có giấy chứng nhận, đăng ký thí nghiệm hay biến động nào chứng tỏ là dụng cụ thật.
 * ctx = { ketQua, giayCn, bienDong, dangKyDc, bienBan } (dòng đã qua plainRow_).
 */
function loiXoaNham(dc, ctx) {
  var id = str_(dc.id), of = function (r) { return str_(r.dung_cu_id) === id; };
  var huy = ' Nếu dụng cụ không còn dùng, chọn Hủy dụng cụ.';
  var bbIds = {};
  ctx.ketQua.filter(of).forEach(function (k) { bbIds[str_(k.bien_ban_id)] = true; });
  var bbs = ctx.bienBan.filter(function (b) { return bbIds[str_(b.id)]; });
  if (bbs.some(function (b) { return str_(b.trang_thai) === 'nhap'; })) return 'Dụng cụ đang có trong biên bản nháp. Bỏ khỏi biên bản nháp trước khi xóa.';
  if (bbs.some(function (b) { return str_(b.nguon) === 'app'; })) return 'Dụng cụ có kết quả trong biên bản lập trong phần mềm nên không phải do đọc nhầm, không xóa được.' + huy;
  if (Object.keys(bbIds).length > 1) return 'Dụng cụ có trong ' + Object.keys(bbIds).length + ' biên bản nên không phải do đọc nhầm, không xóa được.' + huy;
  if (ctx.giayCn.some(of)) return 'Dụng cụ đã có giấy chứng nhận nên không xóa được.' + huy;
  if (ctx.dangKyDc.some(of)) return 'Dụng cụ đang có trong danh sách đăng ký thí nghiệm. Bỏ khỏi danh sách đăng ký trước khi xóa.';
  if (ctx.bienDong.some(function (r) { return of(r) && ['cap_moi', 'sua', 'doi_ma', 'qua_han'].indexOf(str_(r.loai)) < 0; })) return 'Dụng cụ đã có điều chuyển, hư hỏng, hủy hoặc gộp trong Lịch sử thay đổi nên không xóa được.' + huy;
  return '';
}

/** Xóa hẳn dụng cụ ghi nhầm cùng kết quả ghi nhầm: payload { id, ly_do, xac_nhan: true }. Toàn bộ dòng bị xóa ghi vào NhatKy trước. */
function handleDungCuXoa(payload, user) {
  payload = payload || {};
  var id = str_(payload.id), lyDo = str_(payload.ly_do).slice(0, 400);
  var dc = id ? dbFind('DungCu', function (d) { return str_(d.id) === id; })[0] : null;
  if (!dc || !inScope(user.scope, str_(dc.don_vi_ql))) throw appError_('VALIDATION', 'Không tìm thấy dụng cụ trong phạm vi của bạn.');
  if (payload.xac_nhan !== true) throw vError_(['Hãy xác nhận xóa dụng cụ ghi nhầm.']);
  if (!lyDo) throw vError_(['Nhập lý do xóa.']);
  dc = plainRow_(dc);
  var rows = function (name) { return dbAll(name).map(plainRow_); };
  var ctx = { ketQua: rows('KetQua'), giayCn: rows('GiayCN'), bienDong: rows('BienDong'), dangKyDc: rows('DangKyDC'), bienBan: rows('BienBan') };
  var loi = loiXoaNham(dc, ctx);
  if (loi) throw vError_([loi]);
  var of = function (r) { return str_(r.dung_cu_id) === id; };
  var kq = ctx.ketQua.filter(of), bd = ctx.bienDong.filter(of);
  logAction_(user, 'dungcu.xoa', id, str_(dc.ma_hieu) + ': ' + lyDo + ' | ' + JSON.stringify(dc));
  kq.forEach(function (k) { logAction_(user, 'dungcu.xoa.ketqua', id, JSON.stringify(k)); });
  bd.forEach(function (r) { logAction_(user, 'dungcu.xoa.biendong', id, JSON.stringify(r)); });
  // Dòng dụng cụ xóa sau cùng: lỗi giữa chừng thì bấm xóa lại để làm tiếp.
  if (kq.length) dbReplaceWhere('KetQua', of, []);
  if (bd.length) dbReplaceWhere('BienDong', of, []);
  dbReplaceWhere('DungCu', function (d) { return str_(d.id) === id; }, []);
  return { id: id, ma_hieu: str_(dc.ma_hieu), so_ket_qua: kq.length };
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
    vnDate_: vnDate_, plainRow_: plainRow_, validateDungCu: validateDungCu, applyBienDong: applyBienDong, planGop: planGop, loiXoaNham: loiXoaNham, kemLyDo: kemLyDo, suspectRecodes: suspectRecodes, changeNote: changeNote, oldCodeOf: oldCodeOf, withOldCodes: withOldCodes, validateDoiMa: validateDoiMa, codeInUse: codeInUse,
    validateDonViQL: validateDonViQL, validateDonViTN: validateDonViTN, validateLoaiDC: validateLoaiDC, validateMucThu: validateMucThu, parseEmails: parseEmails,
    TRANG_THAI: TRANG_THAI, BIEN_DONG: BIEN_DONG, recomputeDue: recomputeDue,
    unitCodeTaken: unitCodeTaken, unitRenamePatches: unitRenamePatches, UNIT_REFS: UNIT_REFS
  };
}
