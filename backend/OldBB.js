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
 * 'add': thêm dụng cụ còn thiếu (kèm file) vào biên bản cũ đã nạp.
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
  }
  var errors = validateImport(check, { scope: user.scope, loaiMap: loaiMap, dungCu: dungCu, perms: perms });
  if (errors.length) throw vError_(errors.slice(0, 10));

  if (payload.mode === 'attach') {
    var bb = findBb_(payload.id, user);
    requirePerm_(user, bbWritePerm(bb.loai_bb));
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
  if (target) {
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

if (typeof module !== 'undefined') module.exports = { validateImport: validateImport };
