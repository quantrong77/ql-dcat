/**
 * Giai đoạn 7: lập biên bản nháp, nhập kết quả, đề xuất hiệu chỉnh, ban hành (cấp số, lưu DOCX/PDF trên Drive,
 * cập nhật hạn thí nghiệm dụng cụ) và cấp Giấy chứng nhận cho từng sào đạt.
 * File DOCX do trình duyệt sinh từ mẫu; máy chủ kiểm tra, lưu file, đổi PDF và ghi dữ liệu.
 */
var BB_STATE = { nhap: 'Nháp', ban_hanh: 'Đã ban hành' };
var KQ_FIELDS = ['kiem_tra_ngoai', 'r_truoc', 'r_sau', 'dien_ap_thoi_gian', 'dong_ro', 'nguyen_nhan'];
var BB_TEXT_LIMITS = { ly_do: 200, nguoi_lap: 100, truong: 100, lanh_dao: 100, ghi_chu: 500, ket_luan: 500 };
var DEXUAT_STATE = { moi: 'Chờ xử lý', da_sua: 'Đã sửa', tu_choi: 'Không sửa' };

/** Quyền ghi theo loại biên bản: BBKĐ sào cần Kiểm định viên. */
function bbWritePerm(loaiBb) {
  return loaiBb === 'BBKD_SAO' ? 'bbkd.write' : 'bbtn.write';
}

function isIso_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(str_(v)); }

/** Cộng tháng cho ngày ISO, ngày cuối tháng được kẹp (31/08 + 6 tháng = 28/02). */
function addMonthsIso(iso, months) {
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str_(iso));
  if (!m || !Number(months)) return '';
  var y = Number(m[1]), mo = Number(m[2]) - 1 + Number(months), d = Number(m[3]);
  var last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(d, last))).toISOString().slice(0, 10);
}

function numOrBlank_(v, lo, hi) {
  var s = str_(v).replace(',', '.');
  if (!s) return true;
  var n = Number(s);
  return isFinite(n) && n >= lo && n <= hi;
}

/**
 * Kiểm tra biên bản nháp trước khi lưu (hàm thuần).
 * ctx = { existing, scope, donVi (mã), loaiMap (ma → LoaiDC), dungCu (id → DungCu), perms }.
 */
function validateBienBanDraft(input, ctx) {
  var errors = [];
  var ex = ctx.existing;
  if (ex && str_(ex.trang_thai) !== 'nhap') return ['Biên bản đã ban hành, không sửa được.'];
  var loaiBb = ex ? str_(ex.loai_bb) : str_(input.loai_bb);
  var unit = ex ? str_(ex.don_vi_ql) : str_(input.don_vi_ql);
  if (MAU_BIEN_BAN.indexOf(loaiBb) < 0) errors.push('Chọn loại biên bản.');
  else if ((ctx.perms || []).indexOf(bbWritePerm(loaiBb)) < 0) errors.push('Chỉ Kiểm định viên được lập biên bản kiểm định sào.');
  if (!unit || ctx.donVi.indexOf(unit) < 0) errors.push('Chọn đơn vị quản lý.');
  else if (!inScope(ctx.scope, unit)) errors.push('Đơn vị này ngoài phạm vi của bạn.');
  if (!isIso_(input.ngay_tn)) errors.push('Nhập ngày thí nghiệm.');
  if (!numOrBlank_(input.nhiet_do, -10, 60)) errors.push('Nhiệt độ không hợp lệ.');
  if (!numOrBlank_(input.do_am, 0, 100)) errors.push('Độ ẩm phải từ 0 đến 100.');
  Object.keys(BB_TEXT_LIMITS).forEach(function (k) {
    if (str_(input[k]).length > BB_TEXT_LIMITS[k]) errors.push('Trường ' + k + ' quá dài.');
  });
  var items = input.items;
  if (!Array.isArray(items)) return errors.concat(['Danh sách dụng cụ không hợp lệ.']);
  if (items.length > 300) errors.push('Mỗi biên bản tối đa 300 dụng cụ.');
  var seen = {};
  items.forEach(function (it, i) {
    var id = str_(it && it.dung_cu_id);
    var dc = ctx.dungCu[id];
    var label = 'Dòng ' + (i + 1) + ': ';
    if (!dc) { errors.push(label + 'không tìm thấy dụng cụ.'); return; }
    var ma = str_(dc.ma_hieu);
    if (seen[id]) errors.push(ma + ' bị chọn hai lần.');
    seen[id] = true;
    if (str_(dc.don_vi_ql) !== unit) errors.push(ma + ' không thuộc đơn vị của biên bản.');
    if (str_(dc.trang_thai) === 'da_huy') errors.push(ma + ' đã hủy.');
    var loai = ctx.loaiMap[str_(dc.loai)];
    if (!loai || str_(loai.mau_bien_ban) !== loaiBb) errors.push(ma + ' không thuộc loại biên bản này.');
    var kq = str_(it.ket_qua);
    if (['', 'dat', 'khong_dat'].indexOf(kq) < 0) errors.push(ma + ': kết quả không hợp lệ.');
    KQ_FIELDS.forEach(function (k) { if (str_(it[k]).length > 120) errors.push(ma + ': trường ' + k + ' quá dài.'); });
  });
  return errors;
}

/** Kiểm tra trước khi ban hành (hàm thuần). Số biên bản do D-Office cấp khi ký, phần mềm để trống. */
function validateIssue(bb, items, input) {
  var errors = [];
  if (!bb) return ['Không tìm thấy biên bản.'];
  if (str_(bb.trang_thai) !== 'nhap') return ['Biên bản đã ban hành.'];
  if (!items.length) errors.push('Biên bản chưa có dụng cụ nào.');
  var missing = items.filter(function (i) { return !str_(i.ket_qua); }).map(function (i) { return str_(i.ma_hieu); });
  if (missing.length) errors.push('Chưa nhập kết quả: ' + missing.slice(0, 5).join(', ') + (missing.length > 5 ? '…' : '') + '.');
  var ngay = str_(input.ngay_ban_hanh);
  if (!isIso_(ngay)) errors.push('Nhập ngày ban hành.');
  else if (ngay < str_(bb.ngay_tn)) errors.push('Ngày ban hành không được trước ngày thí nghiệm.');
  return errors;
}

/**
 * Thay đổi DungCu khi ban hành (hàm thuần): ngày TN gần nhất, hạn TN tiếp, trạng thái.
 * Không lùi ngày nếu dụng cụ đã có kết quả mới hơn; không đụng dụng cụ đã hủy.
 */
function issuePatches(bb, items, dungCu, loaiMap) {
  var ngay = str_(bb.ngay_tn);
  var out = [];
  items.forEach(function (it) {
    var dc = dungCu[str_(it.dung_cu_id)];
    if (!dc || str_(dc.trang_thai) === 'da_huy') return;
    if (str_(dc.ngay_tn_gan_nhat) && str_(dc.ngay_tn_gan_nhat) > ngay) return;
    var chuKy = Number((loaiMap[str_(dc.loai)] || {}).chu_ky_thang) || 0;
    out.push({
      id: str_(dc.id),
      ngay_tn_gan_nhat: ngay,
      ngay_tn_tiep: chuKy ? addMonthsIso(ngay, chuKy) : '',
      trang_thai: str_(it.ket_qua) === 'dat' ? 'dang_dung' : 'khong_dat'
    });
  });
  return out;
}

/** Mã file Drive trong link (…/d/<id>/… hoặc ?id=<id>). */
function driveIdFromUrl(url) {
  var m = /\/d\/([\w-]{20,})/.exec(str_(url)) || /[?&]id=([\w-]{20,})/.exec(str_(url));
  return m ? m[1] : '';
}

/** Kiểm tra số, ngày lấy từ bản đã ký trên D-Office (hàm thuần). */
function validateSigned(bb, input) {
  if (!bb) return ['Không tìm thấy biên bản.'];
  if (str_(bb.trang_thai) !== 'ban_hanh') return ['Chỉ nạp bản đã ký cho biên bản đã ban hành.'];
  var errors = [];
  var so = str_(input.so_bb);
  if (!/^\d+\s*\/\s*\S+$/.test(so) || so.length > 60) errors.push('Số biên bản dạng 1853/BBTN-SCTNĐ3.');
  var ngay = str_(input.ngay_ban_hanh);
  if (!isIso_(ngay)) errors.push('Nhập ngày ban hành.');
  else if (ngay < str_(bb.ngay_tn)) errors.push('Ngày ban hành không được trước ngày thí nghiệm.');
  return errors;
}

/* ---------- Drive ---------- */

function folderPath_(names) {
  var f = rootFolder_();
  names.forEach(function (n) {
    var it = f.getFoldersByName(n);
    f = it.hasNext() ? it.next() : f.createFolder(n);
  });
  return f;
}

function safeName_(s) { return str_(s).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 120); }

/** DOCX (mảng byte) → PDF (mảng byte) qua Google Docs; file tạm bị xóa ngay. */
function docxToPdfBytes_(bytes, ten) {
  var boundary = 'qldcat' + Date.now();
  var body = buildMultipart_(boundary, { name: '_tmp ' + ten, mimeType: 'application/vnd.google-apps.document', parents: [subFolder_('_tam').getId()] },
    DOCX_MIME, bytes, function (s) { return Utilities.newBlob(s).getBytes(); });
  var created = JSON.parse(driveFetch_('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true', {
    method: 'post', contentType: 'multipart/related; boundary=' + boundary, payload: body
  }).getContentText());
  try {
    return driveFetch_('https://www.googleapis.com/drive/v3/files/' + created.id + '/export?mimeType=application/pdf').getBlob().getBytes();
  } finally {
    try { DriveApp.getFileById(created.id).setTrashed(true); } catch (e) { console.error(e); }
  }
}

function decodeDocx_(b64) {
  var bytes = [];
  try { bytes = Utilities.base64Decode(String(b64 || '')); } catch (e) { bytes = []; }
  var head = bytes.length >= 2 ? String.fromCharCode(bytes[0] & 255, bytes[1] & 255) : '';
  if (!bytes.length || bytes.length > MAX_DOCX_BYTES * 2 || head !== 'PK') throw appError_('VALIDATION', 'File DOCX không hợp lệ.');
  return bytes;
}

/** Lưu DOCX + PDF vào thư mục; trả link hai file. */
function saveDocPair_(folderNames, name, bytes) {
  var folder = folderPath_(folderNames);
  var docx = folder.createFile(Utilities.newBlob(bytes, DOCX_MIME, name + '.docx'));
  var pdf = folder.createFile(Utilities.newBlob(docxToPdfBytes_(bytes, name), 'application/pdf', name + '.pdf'));
  return { file_docx: docx.getUrl(), file_pdf: pdf.getUrl() };
}

/* ---------- Đọc dữ liệu ---------- */

function loaiMap_() {
  var m = {};
  dbAll('LoaiDC').forEach(function (l) { m[str_(l.ma)] = plainRow_(l); });
  return m;
}

function dungCuMap_() {
  var m = {};
  dbAll('DungCu').forEach(function (d) { m[str_(d.id)] = plainRow_(d); });
  return m;
}

function findBb_(id, user) {
  var bb = dbFind('BienBan', function (b) { return str_(b.id) === str_(id); })[0];
  if (!bb || !inScope(user.scope, str_(bb.don_vi_ql))) throw appError_('VALIDATION', 'Không tìm thấy biên bản trong phạm vi của bạn.');
  return plainRow_(bb);
}

function requirePerm_(user, perm) {
  if (!can(user, perm)) throw appError_('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
}

/* ---------- Handlers ---------- */

/** Tạo/sửa biên bản nháp kèm toàn bộ kết quả (ghi đè KetQua của biên bản). */
function handleBienBanSave(payload, user) {
  payload = payload || {};
  var id = str_(payload.id);
  var existing = id ? findBb_(id, user) : null;
  var dungCu = dungCuMap_();
  var errors = validateBienBanDraft(payload, {
    existing: existing, scope: user.scope, donVi: codes_('DonViQL'), loaiMap: loaiMap_(), dungCu: dungCu, perms: permsOf(user)
  });
  if (errors.length) throw vError_(errors);
  var now = new Date();
  var row = {
    id: existing ? existing.id : newId_('BB-'),
    ngay_tn: str_(payload.ngay_tn),
    nhiet_do: str_(payload.nhiet_do).replace(',', '.'),
    do_am: str_(payload.do_am).replace(',', '.'),
    updated_at: now.toISOString()
  };
  Object.keys(BB_TEXT_LIMITS).forEach(function (k) { if (payload[k] !== undefined) row[k] = str_(payload[k]); });
  if (!existing) {
    row.loai_bb = str_(payload.loai_bb);
    row.don_vi_ql = str_(payload.don_vi_ql);
    row.trang_thai = 'nhap';
    row.nguon = 'app';
    if (!row.nguoi_lap) row.nguoi_lap = str_(user.ho_ten) || str_(user.email);
  }
  ['nhiet_do', 'do_am'].forEach(function (k) { if (row[k] !== '') row[k] = Number(row[k]); });
  dbUpsertMany('BienBan', 'id', [row], cell_);
  var ketQua = payload.items.map(function (it, i) {
    var kq = { id: row.id + '-' + ('00' + (i + 1)).slice(-3), bien_ban_id: row.id, dung_cu_id: str_(it.dung_cu_id), ket_qua: str_(it.ket_qua) };
    KQ_FIELDS.forEach(function (k) { kq[k] = str_(it[k]); });
    return kq;
  });
  dbReplaceWhere('KetQua', function (k) { return str_(k.bien_ban_id) === row.id; }, ketQua.map(function (k) {
    var out = {};
    Object.keys(k).forEach(function (f) { out[f] = cell_(f, k[f]); });
    return out;
  }));
  logAction_(user, existing ? 'bienban.update' : 'bienban.create', row.id, ketQua.length + ' dụng cụ');
  return handleBienBanGet({ id: row.id }, user);
}

/** Xóa biên bản nháp (cùng kết quả và đề xuất của nó). */
function handleBienBanDelete(payload, user) {
  var bb = findBb_(payload && payload.id, user);
  requirePerm_(user, bbWritePerm(bb.loai_bb));
  if (bb.trang_thai !== 'nhap') throw appError_('VALIDATION', 'Chỉ xóa được biên bản nháp.');
  var mine = function (r) { return str_(r.bien_ban_id) === bb.id; };
  dbReplaceWhere('KetQua', mine, []);
  dbReplaceWhere('DeXuat', mine, []);
  dbReplaceWhere('BienBan', function (r) { return str_(r.id) === bb.id; }, []);
  logAction_(user, 'bienban.delete', bb.id, bb.loai_bb + ' ' + bb.don_vi_ql);
  return { id: bb.id, deleted: true };
}

/** Ban hành: payload { id, ngay_ban_hanh, base64 (DOCX đã điền) }. */
function handleBienBanIssue(payload, user) {
  payload = payload || {};
  var bb = findBb_(payload.id, user);
  requirePerm_(user, bbWritePerm(bb.loai_bb));
  var items = joinBienBanItems(bb.id, dbAll('KetQua'), dbAll('DungCu'));
  var errors = validateIssue(bb, items, payload);
  if (errors.length) throw vError_(errors);
  var bytes = decodeDocx_(payload.base64);
  var ngay = str_(payload.ngay_ban_hanh);
  var donVi = dbFind('DonViQL', function (d) { return str_(d.ma) === bb.don_vi_ql; })[0] || {};
  var name = safeName_(bb.ngay_tn + ' ' + bb.loai_bb + ' ' + (donVi.ten_viet_tat || bb.don_vi_ql) + ' ' + bb.id);
  var files = saveDocPair_(['Bien ban', ngay.slice(0, 4)], name, bytes);
  dbUpsertMany('BienBan', 'id', [{
    id: bb.id, ngay_ban_hanh: ngay, trang_thai: 'ban_hanh',
    file_docx: files.file_docx, file_pdf: files.file_pdf, updated_at: new Date().toISOString()
  }], cell_);
  var patches = issuePatches(bb, items, dungCuMap_(), loaiMap_());
  if (patches.length) {
    patches.forEach(function (p) { p.updated_at = new Date(); });
    dbUpsertMany('DungCu', 'id', patches, cell_);
  }
  logAction_(user, 'bienban.issue', bb.id, ngay + ' · ' + items.length + ' dụng cụ');
  return handleBienBanGet({ id: bb.id }, user);
}

/** Tải PDF đang lưu của biên bản (để trình duyệt đọc số, ngày D-Office). */
function handleBienBanPdf(payload, user) {
  var bb = findBb_(payload && payload.id, user);
  var id = driveIdFromUrl(bb.file_pdf);
  if (!id) throw appError_('VALIDATION', 'Biên bản chưa có file PDF trên Drive.');
  var bytes = DriveApp.getFileById(id).getBlob().getBytes();
  if (bytes.length > 15 * 1024 * 1024) throw appError_('VALIDATION', 'File PDF lớn hơn 15 MB.');
  return { id: bb.id, base64: Utilities.base64Encode(bytes) };
}

/**
 * Ghi số, ngày D-Office của biên bản đã ban hành: payload { id, so_bb, ngay_ban_hanh, base64? (PDF đã ký) }.
 * Có base64 thì lưu PDF đã ký lên Drive và thay link PDF của biên bản.
 */
function handleBienBanSigned(payload, user) {
  payload = payload || {};
  var bb = findBb_(payload.id, user);
  requirePerm_(user, bbWritePerm(bb.loai_bb));
  var errors = validateSigned(bb, payload);
  if (errors.length) throw vError_(errors);
  var so = str_(payload.so_bb).replace(/\s+/g, '');
  var ngay = str_(payload.ngay_ban_hanh);
  chanTrungSo_({ so_bb: so, ngay_ban_hanh: ngay, ngay_tn: bb.ngay_tn }, bb.id, user);
  var patch = { id: bb.id, so_bb: so, ngay_ban_hanh: ngay, updated_at: new Date().toISOString() };
  if (payload.base64) {
    var bytes = [];
    try { bytes = Utilities.base64Decode(String(payload.base64)); } catch (e) { bytes = []; }
    var head = bytes.length >= 4 ? String.fromCharCode(bytes[0] & 255, bytes[1] & 255, bytes[2] & 255, bytes[3] & 255) : '';
    if (head !== '%PDF' || bytes.length > 15 * 1024 * 1024) throw appError_('VALIDATION', 'File PDF đã ký không hợp lệ (tối đa 15 MB).');
    var donVi = dbFind('DonViQL', function (d) { return str_(d.ma) === bb.don_vi_ql; })[0] || {};
    var name = safeName_(so.split('/')[0] + ' ' + bb.loai_bb + ' ' + (donVi.ten_viet_tat || bb.don_vi_ql) + ' ' + bb.ngay_tn + ' da ky') + '.pdf';
    patch.file_pdf = folderPath_(['Bien ban', ngay.slice(0, 4)]).createFile(Utilities.newBlob(bytes, 'application/pdf', name)).getUrl();
  }
  dbUpsertMany('BienBan', 'id', [patch], cell_);
  logAction_(user, 'bienban.signed', bb.id, so + ' · ' + ngay + (payload.base64 ? ' · PDF đã ký' : ''));
  return handleBienBanGet({ id: bb.id }, user);
}

/** Cấp Giấy CN cho một sào đạt: payload { bien_ban_id, dung_cu_id, hieu_luc_den, base64 }. Số giấy do D-Office cấp. */
function handleGiayCnIssue(payload, user) {
  payload = payload || {};
  var bb = findBb_(payload.bien_ban_id, user);
  if (bb.loai_bb !== 'BBKD_SAO' || bb.trang_thai !== 'ban_hanh') throw appError_('VALIDATION', 'Chỉ cấp giấy cho biên bản kiểm định sào đã ban hành.');
  if (!str_(bb.so_bb)) throw appError_('VALIDATION', 'Biên bản chưa có số D-Office: nạp bản đã ký trước khi cấp giấy.');
  var dcId = str_(payload.dung_cu_id);
  var item = joinBienBanItems(bb.id, dbAll('KetQua'), dbAll('DungCu')).filter(function (i) { return str_(i.dung_cu_id) === dcId; })[0];
  if (!item || item.ket_qua !== 'dat') throw appError_('VALIDATION', 'Sào này không đạt hoặc không có trong biên bản.');
  var giay = dbAll('GiayCN').map(plainRow_);
  if (giay.some(function (g) { return str_(g.bien_ban_id) === bb.id && str_(g.dung_cu_id) === dcId; })) {
    throw appError_('VALIDATION', 'Sào ' + item.ma_hieu + ' đã có giấy chứng nhận.');
  }
  var year = str_(bb.ngay_ban_hanh).slice(0, 4);
  var hieuLuc = str_(payload.hieu_luc_den);
  if (!isIso_(hieuLuc)) throw appError_('VALIDATION', 'Thiếu ngày hiệu lực.');
  var bytes = decodeDocx_(payload.base64);
  var name = safeName_('GCN ' + item.ma_hieu + ' ' + str_(bb.ngay_ban_hanh));
  var files = saveDocPair_(['Giay CN', year], name, bytes);
  var row = { id: newId_('GCN-'), dung_cu_id: dcId, bien_ban_id: bb.id, so_giay: '', hieu_luc_den: hieuLuc, file_docx: files.file_docx, file_pdf: files.file_pdf };
  dbUpsertMany('GiayCN', 'id', [row], cell_);
  logAction_(user, 'giaycn.issue', row.id, item.ma_hieu);
  return row;
}

function handleDeXuatSave(payload, user) {
  var bb = findBb_(payload && payload.bien_ban_id, user);
  if (bb.trang_thai !== 'nhap') throw appError_('VALIDATION', 'Chỉ đề xuất hiệu chỉnh cho biên bản nháp.');
  var nd = str_(payload.noi_dung);
  if (!nd) throw appError_('VALIDATION', 'Nhập nội dung đề xuất.');
  if (nd.length > 1000) throw appError_('VALIDATION', 'Nội dung tối đa 1000 ký tự.');
  var row = { id: newId_('DX-'), bien_ban_id: bb.id, nguoi_de_xuat: str_(user.ho_ten) || str_(user.email), noi_dung: nd, trang_thai: 'moi', tra_loi: '', ngay: new Date().toISOString() };
  dbUpsertMany('DeXuat', 'id', [row], cell_);
  logAction_(user, 'dexuat.save', bb.id, nd.slice(0, 80));
  return handleBienBanGet({ id: bb.id }, user);
}

function handleDeXuatReply(payload, user) {
  var id = str_(payload && payload.id);
  var dx = dbFind('DeXuat', function (d) { return str_(d.id) === id; })[0];
  if (!dx) throw appError_('VALIDATION', 'Không tìm thấy đề xuất.');
  var bb = findBb_(dx.bien_ban_id, user);
  requirePerm_(user, bbWritePerm(bb.loai_bb));
  var tt = str_(payload.trang_thai);
  if (['da_sua', 'tu_choi'].indexOf(tt) < 0) throw appError_('VALIDATION', 'Chọn Đã sửa hoặc Không sửa.');
  var tl = str_(payload.tra_loi);
  if (tt === 'tu_choi' && !tl) throw appError_('VALIDATION', 'Nêu lý do không sửa.');
  if (tl.length > 1000) throw appError_('VALIDATION', 'Trả lời tối đa 1000 ký tự.');
  dbUpsertMany('DeXuat', 'id', [{ id: id, trang_thai: tt, tra_loi: tl }], cell_);
  logAction_(user, 'dexuat.reply', id, tt);
  return handleBienBanGet({ id: bb.id }, user);
}

if (typeof module !== 'undefined') {
  module.exports = {
    bbWritePerm: bbWritePerm, addMonthsIso: addMonthsIso,
    validateBienBanDraft: validateBienBanDraft, validateIssue: validateIssue, issuePatches: issuePatches,
    validateSigned: validateSigned, driveIdFromUrl: driveIdFromUrl,
    BB_STATE: BB_STATE, DEXUAT_STATE: DEXUAT_STATE
  };
}
