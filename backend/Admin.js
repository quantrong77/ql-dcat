/** Thao tác dành cho ADMIN: người dùng, phân công, đồng bộ danh mục. Danh mục đọc chung cho mọi user. */

function handleMe(payload, user) {
  return {
    email: user.email, ho_ten: user.ho_ten, roles: user.roles,
    don_vi_tn: user.don_vi_tn, don_vi_ql: user.don_vi_ql,
    scope: user.scope, perms: permsOf(user),
    giao_dien: giaoDien_()
  };
}

function handleDanhMuc(payload, user) {
  var activeOnly = function (r) { return isActive_(r.active); };
  var donViQl = dbAll('DonViQL').filter(activeOnly).map(function (d) {
    return { ma: d.ma, ten: d.ten, ten_viet_tat: d.ten_viet_tat, truc_thuoc: d.truc_thuoc };
  });
  if (user.scope !== '*') donViQl = donViQl.filter(function (d) { return inScope(user.scope, d.ma); });
  return {
    donViQl: donViQl,
    // Mọi đơn vị đang hoạt động (chỉ mã, tên) để chọn đơn vị nhận khi điều chuyển.
    donViQlTatCa: dbAll('DonViQL').filter(activeOnly).map(function (d) { return { ma: d.ma, ten: d.ten }; }),
    donViTn: dbAll('DonViTN').filter(activeOnly).map(function (d) { return { ma: d.ma, ten: d.ten }; }),
    loaiDc: dbAll('LoaiDC').filter(activeOnly).map(function (d) { return { ma: d.ma, ten: d.ten, chu_ky_thang: Number(d.chu_ky_thang), mau_bien_ban: String(d.mau_bien_ban || '') }; }),
    roles: Object.keys(ROLES).map(function (k) { return { ma: k, ten: ROLES[k].ten }; }),
    mucThu: mucThuList_()
  };
}

function handleUsersList() {
  return dbAll('Users').map(function (u) {
    return {
      email: String(u.email).trim().toLowerCase(), ho_ten: u.ho_ten, roles: parseRoles(u.roles),
      don_vi_tn: u.don_vi_tn || '', don_vi_ql: u.don_vi_ql || '', active: isActive_(u.active)
    };
  });
}

function handleUsersSave(payload, user) {
  payload = payload || {};
  var known = {
    donViTn: dbAll('DonViTN').map(function (d) { return String(d.ma); }),
    donViQl: dbAll('DonViQL').map(function (d) { return String(d.ma); })
  };
  var errors = validateUserInput(payload, known);
  if (errors.length) throw appError_('VALIDATION', errors.join(' '));
  var email = String(payload.email).trim().toLowerCase();
  var roles = parseRoles(payload.roles);
  var active = payload.active !== false;
  if (email === user.email && (roles.indexOf('ADMIN') < 0 || !active)) {
    throw appError_('VALIDATION', 'Không thể tự gỡ quyền quản trị hoặc khóa tài khoản của chính bạn.');
  }
  var record = {
    email: email, ho_ten: String(payload.ho_ten || '').trim(), roles: roles.join(','),
    don_vi_tn: payload.don_vi_tn || '', don_vi_ql: payload.don_vi_ql || '', active: active
  };
  var existing = dbFind('Users', function (u) { return String(u.email).trim().toLowerCase() === email; })[0];
  // Chuỗi ghi qua cell_ (thêm dấu ') để Sheets không hiểu "=..." là công thức.
  var safe = {};
  Object.keys(record).forEach(function (k) { safe[k] = cell_(k, record[k]); });
  if (existing) dbUpdate('Users', 'email', existing.email, safe);
  else { safe.created_at = new Date(); dbInsert('Users', safe); }
  logAction_(user, existing ? 'users.update' : 'users.create', email, record.roles);
  if (active && typeof accountApproved_ === 'function') accountApproved_(email, user, record.roles);
  return handleUsersList();
}

function handlePhanCongList() {
  return dbAll('PhanCong').map(function (r) { return { don_vi_tn: String(r.don_vi_tn), don_vi_ql: String(r.don_vi_ql) }; });
}

/** Thay toàn bộ danh sách đơn vị QL được phân công cho một đơn vị TN. */
function handlePhanCongSave(payload, user) {
  payload = payload || {};
  var tn = String(payload.don_vi_tn || '');
  var tnList = dbAll('DonViTN').map(function (d) { return String(d.ma); });
  if (tnList.indexOf(tn) < 0) throw appError_('VALIDATION', 'Đơn vị thí nghiệm không tồn tại.');
  var qlList = dbAll('DonViQL').map(function (d) { return String(d.ma); });
  var units = (payload.don_vi_ql || []).map(String).filter(function (u, i, a) { return a.indexOf(u) === i; });
  var bad = units.filter(function (u) { return qlList.indexOf(u) < 0; });
  if (bad.length) throw appError_('VALIDATION', 'Đơn vị quản lý không tồn tại: ' + bad.join(', '));
  dbReplaceWhere('PhanCong', function (r) { return String(r.don_vi_tn) === tn; },
    units.map(function (u) { return { don_vi_tn: tn, don_vi_ql: u }; }));
  logAction_(user, 'phancong.save', tn, units.join(','));
  return handlePhanCongList();
}

/** Tạo bảng còn thiếu, nạp danh mục gốc và phân công mặc định (chạy lại an toàn). */
function handleAdminSync(payload, user) {
  dbInvalidate_();
  setupSchema();
  var added = seedMasterData_(null);
  added.PhanCong = seedDefaultPhanCong_();
  logAction_(user, 'admin.sync', 'danh_muc', JSON.stringify(added));
  return added;
}

/** Mặc định: SCTNĐ Lâm Đồng phụ trách đơn vị thuộc TTĐ Lâm Đồng, TNĐ Khánh Hòa phụ trách TTĐ Khánh Hòa. */
function seedDefaultPhanCong_() {
  var map = { 'TTĐLĐ': 'SCTNĐLĐ', 'TTĐKH': 'TNĐKH' };
  // Chỉ giao các đơn vị QL chưa được đơn vị TN nào phụ trách (đơn vị mới thêm), không đụng phân công đã có.
  var assigned = {};
  dbAll('PhanCong').forEach(function (r) { assigned[String(r.don_vi_ql)] = true; });
  var n = 0;
  dbAll('DonViQL').forEach(function (d) {
    var tn = map[String(d.truc_thuoc)];
    if (tn && !assigned[String(d.ma)]) { dbInsert('PhanCong', { don_vi_tn: tn, don_vi_ql: d.ma }); n++; }
  });
  return n;
}

function logAction_(user, action, target, detail) {
  try {
    var text = function (v) { return cell_('', v === null || v === undefined ? '' : String(v).slice(0, 500)); };
    dbInsert('NhatKy', { thoi_gian: new Date(), email: text(user ? user.email : ''), hanh_dong: text(action), doi_tuong: text(target), chi_tiet: text(detail) });
  } catch (err) {
    console.error('Không ghi được nhật ký: ' + err);
  }
}
