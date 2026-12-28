/**
 * Nạp biên bản cũ (GĐ 9): trình duyệt đọc DOCX/PDF, máy chủ lưu file vào Drive "Bien ban cu/<năm>",
 * tạo biên bản (đã ban hành) + kết quả + dụng cụ mới, hoặc gắn file vào biên bản đã có.
 * validateImport là hàm thuần, có test.
 */

var IMPORT_KQ_FIELDS = ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro', 'ket_qua', 'nguyen_nhan'];
var IMPORT_DC_FIELDS = ['ma_hieu', 'loai', 'cap_kv', 'hieu', 'kieu', 'nam_sx', 'so_seri'];
var IMPORT_LOAI_BB = ['BBTN_GUB', 'BBTN_THAM', 'BBTN_GHE', 'BBTN_DAY', 'BBKD_SAO'];
var IMPORT_MAX_FILE = 15 * 1024 * 1024;

/**
 * input: { mode: 'new'|'attach', id, meta: {...}, items: [...] }; ctx: { scope, loaiMap, dungCu: {id: row}, perms }.
 * Trả danh sách lỗi.
 */
function validateImport(input, ctx) {
  var e = [];
  var meta = input.meta || {};
  if (input.mode === 'attach') {
    if (!str_(input.id)) e.push('Thiếu biên bản cần gắn file.');
    return e;
  }
  if (input.mode !== 'new') return ['Cách nạp không hợp lệ.'];
  var unit = str_(meta.don_vi_ql);
  if (!unit) e.push('Chọn đơn vị quản lý.');
  else if (!inScope(ctx.scope, unit)) e.push('Đơn vị ' + unit + ' ngoài phạm vi của bạn.');
  if (IMPORT_LOAI_BB.indexOf(str_(meta.loai_bb)) < 0) e.push('Chọn loại biên bản.');
  else if ((ctx.perms || []).indexOf(bbWritePerm(meta.loai_bb)) < 0) e.push('Bạn không có quyền nạp loại biên bản này.');
  if (!isIso_(meta.ngay_tn)) e.push('Nhập ngày thí nghiệm.');
  if (meta.ngay_ban_hanh && !isIso_(meta.ngay_ban_hanh)) e.push('Ngày ban hành không hợp lệ.');
  if (str_(meta.so_bb).length > 60) e.push('Số biên bản tối đa 60 ký tự.');
  ['ly_do', 'nguoi_lap', 'ghi_chu'].forEach(function (k) { if (str_(meta[k]).length > 300) e.push('Trường ' + k + ' quá dài.'); });
  var items = input.items || [];
  if (items.length > 300) e.push('Một biên bản tối đa 300 dụng cụ.');
  var seen = {};
  items.forEach(function (it, i) {
    var label = 'Dòng ' + (i + 1) + ' (' + (str_(it.ma_hieu) || 'không mã') + ')';
    var id = str_(it.dung_cu_id);
    if (id) {
      var dc = ctx.dungCu[id];
      if (!dc) e.push(label + ': không thấy dụng cụ.');
      else if (str_(dc.don_vi_ql) !== unit) e.push(label + ': dụng cụ thuộc đơn vị khác.');
      if (seen[id]) e.push(label + ': trùng dụng cụ.');
      seen[id] = true;
    } else {
      if (!str_(it.ma_hieu) || str_(it.ma_hieu).length > 60) e.push(label + ': mã hiệu trống hoặc quá dài.');
      if (!ctx.loaiMap[str_(it.loai)]) e.push(label + ': chưa chọn loại dụng cụ.');
      var key = 'ma|' + str_(it.ma_hieu).toUpperCase();
      if (seen[key]) e.push(label + ': trùng mã trong biên bản.');
      seen[key] = true;
    }
    if (['dat', 'khong_dat', ''].indexOf(str_(it.ket_qua)) < 0) e.push(label + ': kết quả không hợp lệ.');
    IMPORT_KQ_FIELDS.forEach(function (k) { if (str_(it[k]).length > 200) e.push(label + ': ' + k + ' quá dài.'); });
  });
  return e;
}

function importFile_(f, year, kind) {
  if (!f || !f.base64) return '';
  var bytes = Utilities.base64Decode(String(f.base64));
  if (bytes.length > IMPORT_MAX_FILE) throw appError_('VALIDATION', 'File ' + f.name + ' lớn hơn 15 MB.');
  var head = String.fromCharCode.apply(null, bytes.slice(0, 4).map(function (b) { return b & 255; }));
  if (kind === 'pdf' && head !== '%PDF') throw appError_('VALIDATION', 'File ' + f.name + ' không phải PDF.');
  if (kind === 'docx' && head.slice(0, 2) !== 'PK') throw appError_('VALIDATION', 'File ' + f.name + ' không phải DOCX.');
  var mime = kind === 'pdf' ? 'application/pdf' : DOCX_MIME;
  return folderPath_(['Bien ban cu', year || 'khong-ro-nam']).createFile(Utilities.newBlob(bytes, mime, safeName_(f.name))).getUrl();
}

/* ---------- Trùng số văn bản ---------- */

/** Số văn bản đủ dạng 20/BBTN-…: bỏ khoảng trắng, chữ hoa. Chưa có số thì ''. */
function soVb_(v) {
  var s = str_(v).replace(/\s+/g, '').toUpperCase();
  return /^\d+\/\S/.test(s) ? s : '';
}

/**
 * Hai biên bản cùng một văn bản: cùng số và cùng đợt đánh số. D-Office đánh lại số từ đầu mỗi năm nên cùng số
 * mà khác năm ban hành là hai văn bản khác nhau; thiếu ngày ban hành thì so ngày thí nghiệm (cách nhau không quá 120 ngày).
 */
function cungSo(a, b) {
  var so = soVb_(a.so_bb);
  if (!so || so !== soVb_(b.so_bb)) return false;
  var x = str_(a.ngay_ban_hanh), y = str_(b.ngay_ban_hanh);
  if (x && y) return x.slice(0, 4) === y.slice(0, 4);
  return Math.abs(Date.parse(str_(a.ngay_tn)) - Date.parse(str_(b.ngay_tn))) <= 120 * 86400000;
}

/** Bản nạp từ file chỉ có thông tin chung, chưa có dụng cụ, giấy nào: xóa không mất dữ liệu. coDl: { id biên bản: true }. */
function laBanRong(b, coDl) { return /^nap_/.test(str_(b.nguon)) && str_(b.trang_thai) === 'ban_hanh' && !coDl[str_(b.id)]; }

/** Biên bản đã có kết quả hoặc giấy chứng nhận. */
function bbCoDuLieu_() {
  var has = {};
  ['KetQua', 'GiayCN'].forEach(function (t) { dbAll(t).forEach(function (r) { has[str_(r.bien_ban_id)] = true; }); });
  return has;
}

function trungSo_(bb, exceptId) {
  if (!soVb_(bb.so_bb)) return [];
  return dbAll('BienBan').map(plainRow_).filter(function (b) { return str_(b.id) !== str_(exceptId) && cungSo(bb, b); });
}

/** Báo lỗi khi số văn bản đã thuộc biên bản khác. */
function chanTrungSo_(bb, exceptId, user) {
  var d = trungSo_(bb, exceptId)[0];
  if (!d) return;
  var where = inScope(user.scope, str_(d.don_vi_ql)) ? ' (' + str_(d.don_vi_ql) + ', thí nghiệm ngày ' + str_(d.ngay_tn).split('-').reverse().join('/') + ')' : ' của đơn vị khác';
  throw appError_('VALIDATION', 'Số ' + soVb_(bb.so_bb) + ' đã có ở một biên bản khác' + where + '. Nạp lại file ở trang Nạp biên bản cũ và chọn "Thay thế biên bản đã có", hoặc kiểm tra lại số.');
}

/**
 * Hàm thuần: ngày, hạn, trạng thái dụng cụ sau khi thay kết quả của một biên bản.
 * cu/moi: kết quả cũ/mới của biên bản ({dung_cu_id, ket_qua}); khac: { dung_cu_id: [{ ngay, ket_qua }] } của các biên bản khác.
 */
function replacePatches(ngayCu, ngayMoi, cu, moi, khac, dungCu, loaiMap) {
  var mapOf = function (rows) { var m = {}; rows.forEach(function (r) { if (str_(r.ket_qua)) m[str_(r.dung_cu_id)] = str_(r.ket_qua); }); return m; };
  var a = mapOf(cu), b = mapOf(moi), ids = {}, out = [];
  Object.keys(a).concat(Object.keys(b)).forEach(function (id) { ids[id] = true; });
  Object.keys(ids).forEach(function (id) {
    var dc = dungCu[id];
    if (!dc || str_(dc.trang_thai) === 'da_huy') return;
    var cur = str_(dc.ngay_tn_gan_nhat);
    var tuBbNay = Boolean(a[id]) && cur === ngayCu;
    var best = b[id] ? { ngay: ngayMoi, ket_qua: b[id] } : null;
    (khac[id] || []).forEach(function (k) { if (!best || k.ngay > best.ngay) best = k; });
    var hong = str_(dc.trang_thai) === 'hu_hong';
    if (!best) {
      if (tuBbNay) out.push({ id: id, ngay_tn_gan_nhat: '', ngay_tn_tiep: '', trang_thai: hong ? 'hu_hong' : 'chua_tn' });
      return;
    }
    if (best.ngay < cur && !tuBbNay) return;
    if (best.ngay === cur && a[id] === best.ket_qua) return;
    var chuKy = Number((loaiMap[str_(dc.loai)] || {}).chu_ky_thang) || 0;
    out.push({
      id: id, ngay_tn_gan_nhat: best.ngay, ngay_tn_tiep: chuKy ? addMonthsIso(best.ngay, chuKy) : '',
      trang_thai: hong && best.ngay <= cur ? 'hu_hong' : best.ket_qua === 'khong_dat' ? 'khong_dat' : 'dang_dung'
    });
  });
  return out;
}

/**
 * Thay biên bản đã có bằng bản đã ký: giữ nguyên mã biên bản (giấy chứng nhận, mã QR vẫn đúng), ghi đè số, ngày, file và kết quả.
 * Biên bản lập trong app: kết quả đã khóa khi hoàn tất, chỉ nhận số, ngày ban hành và PDF đã ký.
 */
function importReplace_(bb, meta, items, newTools, files, dungCu, loaiMap, user, now) {
  var id = str_(bb.id);
  var app = str_(bb.nguon) === 'app';
  var sau = { so_bb: soVb_(meta.so_bb) ? str_(meta.so_bb).replace(/\s+/g, '') : str_(bb.so_bb), ngay_tn: app ? str_(bb.ngay_tn) : meta.ngay_tn, ngay_ban_hanh: isIso_(meta.ngay_ban_hanh) ? meta.ngay_ban_hanh : str_(bb.ngay_ban_hanh) };
  if (app && meta.ngay_tn !== str_(bb.ngay_tn)) throw appError_('VALIDATION', 'Ngày thí nghiệm trong file khác biên bản đã lập trong phần mềm. Kiểm tra lại có đúng biên bản không.');
  var coDl = bbCoDuLieu_();
  var trung = trungSo_(sau, id);
  var bo = trung.filter(function (b) { return laBanRong(b, coDl) && str_(b.don_vi_ql) === str_(bb.don_vi_ql) && str_(b.loai_bb) === str_(bb.loai_bb) && str_(b.ngay_tn) === sau.ngay_tn; });
  if (trung.length > bo.length) chanTrungSo_(sau, id, user);

  var all = dbAll('KetQua').map(plainRow_);
  var cu = all.filter(function (k) { return str_(k.bien_ban_id) === id; });
  var ghiKq = !app && items.length > 0;
  var moi = ghiKq ? items : cu;
  var con = {};
  moi.forEach(function (r) { con[str_(r.dung_cu_id)] = true; });
  var giay = dbFind('GiayCN', function (g) { return str_(g.bien_ban_id) === id; });
  if (giay.length && sau.ngay_tn !== str_(bb.ngay_tn)) throw appError_('VALIDATION', 'Biên bản đã cấp giấy chứng nhận nên không đổi được ngày thí nghiệm.');
  var mat = giay.filter(function (g) { return !con[str_(g.dung_cu_id)]; })[0];
  if (mat) throw appError_('VALIDATION', 'Dụng cụ ' + str_((dungCu[str_(mat.dung_cu_id)] || {}).ma_hieu) + ' đã có giấy chứng nhận theo biên bản này nhưng không có trong file. Kiểm tra lại file.');

  var ngayBb = {};
  dbAll('BienBan').map(plainRow_).forEach(function (b) { if (str_(b.trang_thai) === 'ban_hanh' && str_(b.id) !== id) ngayBb[str_(b.id)] = str_(b.ngay_tn); });
  var khac = {};
  all.forEach(function (k) {
    var ngay = ngayBb[str_(k.bien_ban_id)];
    if (ngay && str_(k.ket_qua)) (khac[str_(k.dung_cu_id)] = khac[str_(k.dung_cu_id)] || []).push({ ngay: ngay, ket_qua: str_(k.ket_qua) });
  });
  var patches = app ? [] : replacePatches(str_(bb.ngay_tn), sau.ngay_tn, cu, moi, khac, dungCu, loaiMap);

  var year = sau.ngay_tn.slice(0, 4);
  var row = { id: id, so_bb: sau.so_bb, ngay_tn: sau.ngay_tn, ngay_ban_hanh: sau.ngay_ban_hanh, updated_at: now };
  if (!app) {
    ['nhiet_do', 'do_am', 'ly_do', 'nguoi_lap'].forEach(function (k) { if (str_(meta[k])) row[k] = meta[k]; });
    var d = importFile_(files.docx, year, 'docx');
    if (d) row.file_docx = d;
  }
  var p = importFile_(files.pdf, year, 'pdf');
  if (p) row.file_pdf = p;

  // File, link cũ và mã các bản trùng bị xóa ghi vào nhật ký để tìm lại được; file trên Drive không xóa.
  logAction_(user, 'bienban.replace', id, sau.so_bb + ': ' + cu.length + ' → ' + moi.length + ' dụng cụ, ' + newTools.length + ' mới; cũ: ' + [str_(bb.so_bb), str_(bb.ngay_tn), str_(bb.file_pdf), str_(bb.file_docx)].join(' | '));
  if (newTools.length) dbUpsertMany('DungCu', 'id', newTools, cell_);
  if (ghiKq) {
    dbReplaceWhere('KetQua', function (k) { return str_(k.bien_ban_id) === id; }, items.map(function (r, i) {
      var o = { id: id + '-' + ('00' + (i + 1)).slice(-3), bien_ban_id: id };
      Object.keys(r).forEach(function (k) { o[k] = cell_(k, r[k]); });
      return o;
    }));
  }
  dbUpsertMany('BienBan', 'id', [row], cell_);
  if (patches.length) dbUpsertMany('DungCu', 'id', patches.map(function (x) { x.updated_at = now; return x; }), cell_);
  if (bo.length) xoaBanRong_(bo, user);
  return { id: id, mode: 'replace', so_dc: moi.length, dc_moi: newTools.length, giu_ket_qua: !ghiKq, don_trung: bo.length };
}

function xoaBanRong_(rows, user) {
  var ids = {};
  rows.forEach(function (b) { ids[str_(b.id)] = true; });
  // Ghi nhật ký trước khi xóa; không ghi được thì dừng, vì đây là chỗ duy nhất còn giữ link file của bản bị xóa.
  dbInsertMany('NhatKy', rows.map(function (b) {
    return {
      thoi_gian: new Date(), email: cell_('', str_(user.email)), hanh_dong: cell_('', 'bienban.dontrung'), doi_tuong: cell_('', str_(b.id)),
      chi_tiet: cell_('', [str_(b.so_bb), str_(b.don_vi_ql), str_(b.loai_bb), str_(b.ngay_tn), str_(b.file_pdf), str_(b.file_docx)].join(' | '))
    };
  }));
  dbReplaceWhere('BienBan', function (b) { return ids[str_(b.id)] === true; }, []);
}

/** Dọn bản nạp trùng: payload { ids }. Chỉ xóa bản không có dụng cụ mà cùng số đó còn một biên bản có dụng cụ. */
function handleBienBanDonTrung(payload, user) {
  var ids = (payload && payload.ids) || [];
  if (!Array.isArray(ids) || !ids.length || ids.length > 300) throw appError_('VALIDATION', 'Chọn biên bản trùng cần xóa.');
  var all = dbAll('BienBan').map(plainRow_);
  var coDl = bbCoDuLieu_();
  var bo = [], link = {};
  ids.map(str_).forEach(function (id) {
    var b = all.filter(function (x) { return str_(x.id) === id; })[0];
    if (!b) throw appError_('VALIDATION', 'Không tìm thấy biên bản ' + id + '. Tải lại trang rồi thử lại.');
    if (!laBanRong(b, coDl)) throw appError_('VALIDATION', 'Biên bản số ' + str_(b.so_bb) + ' đã có dụng cụ hoặc giấy chứng nhận, không xóa được.');
    var giu = all.filter(function (x) { return str_(x.id) !== id && coDl[str_(x.id)] && cungSo(b, x); })[0];
    if (!giu) throw appError_('VALIDATION', 'Số ' + str_(b.so_bb) + ' không còn biên bản nào khác có dụng cụ, không xóa.');
    if (str_(giu.ngay_tn) === str_(b.ngay_tn) && !/^https:/.test(str_(giu.file_pdf)) && /^https:/.test(str_(b.file_pdf))) link[str_(giu.id)] = str_(b.file_pdf);
    if (bo.indexOf(b) < 0) bo.push(b);
  });
  var patches = Object.keys(link).map(function (id) { return { id: id, file_pdf: link[id], updated_at: new Date().toISOString() }; });
  if (patches.length) dbUpsertMany('BienBan', 'id', patches, cell_);
  xoaBanRong_(bo, user);
  return { da_xoa: bo.length };
}

/** Phần cập nhật khi gắn file vào biên bản đã có: link file, và số, ngày ban hành nếu còn trống. */
function importAttach_(bb, meta, files) {
  var year = str_(bb.ngay_tn).slice(0, 4);
  var patch = { id: bb.id, updated_at: new Date().toISOString() };
  var d = importFile_(files.docx, year, 'docx');
  var p = importFile_(files.pdf, year, 'pdf');
  if (d) patch.file_docx = d;
  if (p) patch.file_pdf = p;
  if (!str_(bb.so_bb) && /^\d+\s*\/\s*\S+$/.test(str_(meta.so_bb))) patch.so_bb = str_(meta.so_bb).replace(/\s+/g, '');
  if (!str_(bb.ngay_ban_hanh) && isIso_(meta.ngay_ban_hanh)) patch.ngay_ban_hanh = meta.ngay_ban_hanh;
  return patch;
}

/** Ghi kết quả (đánh số tiếp sau lastNo) và cập nhật ngày, hạn thí nghiệm của dụng cụ. */
function importResults_(bb, items, lastNo, dungCu, loaiMap, now) {
  dbUpsertMany('KetQua', 'id', items.map(function (r, i) {
    var o = { id: bb.id + '-' + ('00' + (lastNo + i + 1)).slice(-3), bien_ban_id: bb.id };
    Object.keys(r).forEach(function (k) { o[k] = r[k]; });
    return o;
  }), cell_);
  var withResult = items.filter(function (r) { return str_(r.ket_qua); });
  var patches = issuePatches(bb, withResult, dungCu, loaiMap).map(function (pp) { pp.updated_at = now; return pp; });
  if (patches.length) dbUpsertMany('DungCu', 'id', patches, cell_);
}

/**
 * payload: { mode, id, meta, items, files: { docx: {name, base64}, pdf: {name, base64} } }.
 * mode 'new': tạo biên bản mới; 'attach': gắn file (và số, ngày ban hành nếu còn trống) vào biên bản đã có;
 * 'add': thêm dụng cụ còn thiếu (kèm file) vào biên bản cũ đã nạp; 'replace': thay biên bản đã có bằng bản trong file.
 * Số văn bản đã có thì không tạo biên bản thứ hai.
 */
function handleBienBanImport(payload, user) {
  payload = payload || {};
  var files = payload.files || {};
  var meta = payload.meta || {};
  var perms = permsOf(user);
  var loaiMap = {};
  dbAll('LoaiDC').forEach(function (l) { loaiMap[str_(l.ma)] = plainRow_(l); });
  var allDc = dbAll('DungCu').map(plainRow_);
  var dungCu = {};
  allDc.forEach(function (d) { dungCu[str_(d.id)] = d; });
  // Bổ sung dụng cụ vào biên bản cũ đã nạp: đơn vị, loại, ngày lấy theo biên bản đó, không theo dữ liệu gửi lên.
  var target = null;
  var check = payload;
  if (payload.mode === 'add') {
    target = findBb_(payload.id, user);
    requirePerm_(user, bbWritePerm(target.loai_bb));
    if (str_(target.trang_thai) !== 'ban_hanh' || str_(target.nguon) === 'app') throw appError_('VALIDATION', 'Chỉ bổ sung dụng cụ cho biên bản cũ nạp từ file.');
    if (!(payload.items || []).length) throw appError_('VALIDATION', 'Không có dụng cụ để bổ sung.');
    check = { mode: 'new', items: payload.items, meta: { don_vi_ql: target.don_vi_ql, loai_bb: target.loai_bb, ngay_tn: target.ngay_tn } };
  } else if (payload.mode === 'replace') {
    target = findBb_(payload.id, user);
    requirePerm_(user, bbWritePerm(target.loai_bb));
    if (str_(target.trang_thai) !== 'ban_hanh') throw appError_('VALIDATION', 'Biên bản này đang là bản nháp. Hoàn tất hoặc xóa bản nháp trước.');
    if (str_(target.nguon) === 'app') payload.items = [];
    check = { mode: 'new', items: payload.items || [], meta: {} };
    Object.keys(meta).forEach(function (k) { check.meta[k] = meta[k]; });
    check.meta.don_vi_ql = target.don_vi_ql;
    check.meta.loai_bb = target.loai_bb;
  }
  var errors = validateImport(check, { scope: user.scope, loaiMap: loaiMap, dungCu: dungCu, perms: perms });
  if (errors.length) throw vError_(errors.slice(0, 10));
  if (payload.mode === 'new') chanTrungSo_(meta, '', user);

  if (payload.mode === 'attach') {
    var bb = findBb_(payload.id, user);
    requirePerm_(user, bbWritePerm(bb.loai_bb));
    if (!str_(bb.so_bb)) chanTrungSo_({ so_bb: meta.so_bb, ngay_ban_hanh: meta.ngay_ban_hanh, ngay_tn: bb.ngay_tn }, bb.id, user);
    var patch = importAttach_(bb, meta, files);
    dbUpsertMany('BienBan', 'id', [patch], cell_);
    logAction_(user, 'bienban.import', bb.id, 'gắn file' + (patch.file_docx ? ' DOCX' : '') + (patch.file_pdf ? ' PDF' : ''));
    return { id: bb.id, mode: 'attach', file_docx: patch.file_docx || '', file_pdf: patch.file_pdf || '' };
  }

  var unit = str_((target || meta).don_vi_ql);
  var bbId = target ? str_(target.id) : newId_('BB-');
  var now = new Date().toISOString();
  var newTools = [];
  var items = (payload.items || []).map(function (it) {
    var id = str_(it.dung_cu_id);
    if (!id) {
      var same = allDc.filter(function (x) { return str_(x.don_vi_ql) === unit && str_(x.trang_thai) !== 'da_huy' && str_(x.ma_hieu).toUpperCase() === str_(it.ma_hieu).toUpperCase(); })[0];
      if (same) id = str_(same.id);
      else {
        var nt = { id: newId_('DC-'), don_vi_ql: unit, vi_tri: '', trang_thai: 'chua_tn', ngay_tn_gan_nhat: '', ngay_tn_tiep: '', created_at: now, updated_at: now };
        IMPORT_DC_FIELDS.forEach(function (k) { nt[k] = it[k] === undefined || it[k] === null ? '' : it[k]; });
        nt.ma_hieu = str_(nt.ma_hieu);
        newTools.push(nt); allDc.push(nt); dungCu[nt.id] = nt;
        id = nt.id;
      }
    }
    var row = { dung_cu_id: id };
    IMPORT_KQ_FIELDS.forEach(function (k) { row[k] = it[k] === undefined || it[k] === null ? '' : it[k]; });
    return row;
  });
  if (payload.mode === 'replace') return importReplace_(target, meta, items, newTools, files, dungCu, loaiMap, user, now);
  if (target) {
    if (!str_(target.so_bb)) chanTrungSo_({ so_bb: meta.so_bb, ngay_ban_hanh: meta.ngay_ban_hanh, ngay_tn: target.ngay_tn }, bbId, user);
    var old = dbFind('KetQua', function (k) { return str_(k.bien_ban_id) === bbId; });
    var have = {};
    var lastNo = 0;
    old.forEach(function (k) { have[str_(k.dung_cu_id)] = true; lastNo = Math.max(lastNo, Number((/-(\d+)$/.exec(str_(k.id)) || [])[1]) || 0); });
    items = items.filter(function (r) { var dup = have[r.dung_cu_id]; have[r.dung_cu_id] = true; return !dup; });
    if (!items.length) throw appError_('VALIDATION', 'Biên bản đã có đủ các dụng cụ này.');
    var add = importAttach_(target, meta, files);
    if (newTools.length) dbUpsertMany('DungCu', 'id', newTools, cell_);
    importResults_(target, items, lastNo, dungCu, loaiMap, now);
    dbUpsertMany('BienBan', 'id', [add], cell_);
    logAction_(user, 'bienban.import', bbId, 'bổ sung ' + items.length + ' dụng cụ, ' + newTools.length + ' mới');
    return { id: bbId, mode: 'add', so_dc: items.length, dc_moi: newTools.length };
  }
  var year = str_(meta.ngay_tn).slice(0, 4);
  var fileDocx = importFile_(files.docx, year, 'docx');
  var filePdf = importFile_(files.pdf, year, 'pdf');
  var bbRow = {
    id: bbId, so_bb: str_(meta.so_bb).replace(/\s+/g, ''), loai_bb: str_(meta.loai_bb), don_vi_ql: unit, dot_id: '',
    ngay_tn: meta.ngay_tn, ngay_ban_hanh: isIso_(meta.ngay_ban_hanh) ? meta.ngay_ban_hanh : '', trang_thai: 'ban_hanh',
    nhiet_do: meta.nhiet_do === undefined ? '' : meta.nhiet_do, do_am: meta.do_am === undefined ? '' : meta.do_am,
    ly_do: str_(meta.ly_do), nguoi_lap: str_(meta.nguoi_lap), file_docx: fileDocx, file_pdf: filePdf,
    nguon: files.docx ? 'nap_docx' : 'nap_pdf', ghi_chu: str_(meta.ghi_chu), updated_at: now
  };
  if (newTools.length) dbUpsertMany('DungCu', 'id', newTools, cell_);
  dbUpsertMany('BienBan', 'id', [bbRow], cell_);
  if (items.length) importResults_(bbRow, items, 0, dungCu, loaiMap, now);
  logAction_(user, 'bienban.import', bbId, unit + ' ' + bbRow.loai_bb + ' ' + bbRow.ngay_tn + ': ' + items.length + ' dụng cụ, ' + newTools.length + ' mới');
  return { id: bbId, mode: 'new', so_dc: items.length, dc_moi: newTools.length, file_docx: fileDocx, file_pdf: filePdf };
}

if (typeof module !== 'undefined') module.exports = { validateImport: validateImport, cungSo: cungSo, laBanRong: laBanRong, replacePatches: replacePatches };
