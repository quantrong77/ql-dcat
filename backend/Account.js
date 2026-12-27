/* Đăng ký tài khoản: người có email Google tự gửi yêu cầu; Quản trị duyệt (thêm vào Users, phân quyền) hoặc từ chối.
 * Yêu cầu không cấp quyền gì cho tới khi được duyệt. Mỗi email chỉ có một yêu cầu (gửi lại thì cập nhật). */

var ACCOUNT_ROLES = ['QLDCAT', 'NTN', 'KDV'];
var ACCOUNT_LIMITS = { ho_ten: 80, dien_thoai: 20, ghi_chu: 300 };
var ACCOUNT_MAX_PENDING = 200;

/** Kiểm tra form đăng ký (thuần). known = { donViQl: [mã], donViTn: [mã] }. */
function validateAccountRequest(input, known) {
  var p = input || {};
  var errors = [];
  var ten = String(p.ho_ten || '').trim();
  if (!ten) errors.push('Nhập họ tên.');
  if (ten.length > ACCOUNT_LIMITS.ho_ten) errors.push('Họ tên dài quá ' + ACCOUNT_LIMITS.ho_ten + ' ký tự.');
  var role = String(p.vai_tro || '');
  if (ACCOUNT_ROLES.indexOf(role) < 0) errors.push('Chọn vai trò đề nghị.');
  if (role === 'QLDCAT' && (known.donViQl || []).indexOf(String(p.don_vi_ql || '')) < 0) errors.push('Chọn đơn vị quản lý của bạn.');
  if ((role === 'NTN' || role === 'KDV') && (known.donViTn || []).indexOf(String(p.don_vi_tn || '')) < 0) errors.push('Chọn đơn vị thí nghiệm của bạn.');
  var dt = String(p.dien_thoai || '').trim();
  if (dt && !/^[0-9+().\s-]{6,20}$/.test(dt)) errors.push('Số điện thoại không hợp lệ.');
  if (String(p.ghi_chu || '').length > ACCOUNT_LIMITS.ghi_chu) errors.push('Ghi chú dài quá ' + ACCOUNT_LIMITS.ghi_chu + ' ký tự.');
  return errors;
}

/** Dòng yêu cầu gọn để trả về (thuần). */
function accountRow_(r) {
  var d = function (v) { return v instanceof Date ? v.toISOString() : str_(v).replace(/^'/, ''); };
  return {
    email: str_(r.email).toLowerCase(), ho_ten: d(r.ho_ten), vai_tro: str_(r.vai_tro), don_vi_ql: d(r.don_vi_ql), don_vi_tn: d(r.don_vi_tn),
    dien_thoai: d(r.dien_thoai), ghi_chu: d(r.ghi_chu), trang_thai: str_(r.trang_thai) || 'cho_duyet', ngay_gui: d(r.ngay_gui),
    nguoi_duyet: d(r.nguoi_duyet), ngay_duyet: d(r.ngay_duyet), ly_do: d(r.ly_do)
  };
}

function accountFind_(email) {
  return dbFind('YeuCauTK', function (r) { return str_(r.email).toLowerCase() === email; })[0] || null;
}

function accountUnits_() {
  var on = function (r) { return isActive_(r.active); };
  return {
    donViQl: dbAll('DonViQL').filter(on).map(function (d) { return { ma: str_(d.ma), ten: str_(d.ten), truc_thuoc: str_(d.truc_thuoc) }; }),
    donViTn: dbAll('DonViTN').filter(on).map(function (d) { return { ma: str_(d.ma), ten: str_(d.ten) }; })
  };
}

function accountMail_(to, subject, lines) {
  try {
    var url = (typeof planConfig_ === 'function' ? planConfig_().app_url : '') || '';
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var html = lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + (url ? '<p><a href="' + esc(url) + '">Mở phần mềm</a></p>' : '');
    MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, name: 'Quản lý, đăng ký thí nghiệm định kỳ DCAT' });
  } catch (err) {
    console.error('Không gửi được email đăng ký tài khoản: ' + err);
  }
}

function accountAdmins_() {
  return dbAll('Users').filter(function (u) { return isActive_(u.active) && parseRoles(u.roles).indexOf('ADMIN') >= 0; })
    .map(function (u) { return str_(u.email).toLowerCase(); }).filter(Boolean);
}

/** Người đã đăng nhập Google (chưa cần có trong Users): trạng thái yêu cầu và danh sách đơn vị để chọn. */
function handleAccountStatus(payload, claims) {
  var u = dbFind('Users', function (r) { return str_(r.email).toLowerCase() === claims.email; })[0];
  var req = accountFind_(claims.email);
  return {
    email: claims.email, name: claims.name || '',
    registered: !!(u && isActive_(u.active) && parseRoles(u.roles).length), locked: !!(u && !isActive_(u.active)),
    no_role: !!(u && isActive_(u.active) && !parseRoles(u.roles).length),
    request: req ? accountRow_(req) : null,
    units: accountUnits_()
  };
}

/** Gửi (hoặc sửa) yêu cầu đăng ký. Quản trị nhận email khi có yêu cầu mới hoặc gửi lại sau khi bị từ chối. */
function handleAccountRequest(payload, claims) {
  payload = payload || {};
  var email = claims.email;
  var u = dbFind('Users', function (r) { return str_(r.email).toLowerCase() === email; })[0];
  if (u) throw appError_('VALIDATION', isActive_(u.active) ? 'Tài khoản đã được cấp quyền. Hãy tải lại trang.' : 'Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.');
  var units = accountUnits_();
  var known = { donViQl: units.donViQl.map(function (d) { return d.ma; }), donViTn: units.donViTn.map(function (d) { return d.ma; }) };
  var errors = validateAccountRequest(payload, known);
  if (errors.length) throw appError_('VALIDATION', errors.join(' '));
  var role = String(payload.vai_tro);
  var old = accountFind_(email);
  if (!old && dbAll('YeuCauTK').filter(function (r) { return str_(r.trang_thai) === 'cho_duyet'; }).length >= ACCOUNT_MAX_PENDING) {
    throw appError_('VALIDATION', 'Đang có quá nhiều yêu cầu chờ duyệt. Hãy liên hệ trực tiếp quản trị viên.');
  }
  var record = {
    email: email, ho_ten: String(payload.ho_ten).trim(), vai_tro: role,
    don_vi_ql: role === 'QLDCAT' ? String(payload.don_vi_ql) : '', don_vi_tn: role === 'QLDCAT' ? '' : String(payload.don_vi_tn),
    dien_thoai: String(payload.dien_thoai || '').trim(), ghi_chu: String(payload.ghi_chu || '').trim(),
    trang_thai: 'cho_duyet', ngay_gui: new Date(), nguoi_duyet: '', ngay_duyet: '', ly_do: ''
  };
  var safe = {};
  Object.keys(record).forEach(function (k) { safe[k] = record[k] instanceof Date ? record[k] : cell_(k, record[k]); });
  var wasPending = old && str_(old.trang_thai) === 'cho_duyet';
  if (old) dbUpdate('YeuCauTK', 'email', old.email, safe); else dbInsert('YeuCauTK', safe);
  logAction_({ email: email }, old ? 'taikhoan.update' : 'taikhoan.request', email, role);
  if (!wasPending) {
    var admins = accountAdmins_();
    var unit = role === 'QLDCAT' ? record.don_vi_ql : record.don_vi_tn;
    if (admins.length) {
      accountMail_(admins.join(','), '[DCAT] Yêu cầu đăng ký tài khoản: ' + record.ho_ten, [
        record.ho_ten + ' (' + email + ') đề nghị cấp quyền ' + ROLES[role].ten + ', đơn vị ' + unit + '.',
        record.dien_thoai ? 'Điện thoại: ' + record.dien_thoai : '',
        record.ghi_chu ? 'Ghi chú: ' + record.ghi_chu : '',
        'Vào Quản trị → Người dùng → Yêu cầu đăng ký để duyệt và phân quyền.'
      ].filter(Boolean));
    }
  }
  return handleAccountStatus({}, claims);
}

function handleAccountList() {
  var order = { cho_duyet: 0, tu_choi: 1, da_duyet: 2 };
  return dbAll('YeuCauTK').map(accountRow_).sort(function (a, b) {
    return (order[a.trang_thai] || 0) - (order[b.trang_thai] || 0) || (a.ngay_gui < b.ngay_gui ? 1 : -1);
  });
}

/** Quản trị từ chối yêu cầu (kèm lý do); người gửi nhận email. */
function handleAccountReject(payload, user) {
  payload = payload || {};
  var email = str_(payload.email).toLowerCase();
  var old = accountFind_(email);
  if (!old) throw appError_('VALIDATION', 'Không tìm thấy yêu cầu đăng ký.');
  if (str_(old.trang_thai) !== 'cho_duyet') throw appError_('VALIDATION', 'Yêu cầu này đã được xử lý.');
  var lyDo = String(payload.ly_do || '').trim().slice(0, 300);
  dbUpdate('YeuCauTK', 'email', old.email, { trang_thai: 'tu_choi', nguoi_duyet: cell_('', user.email), ngay_duyet: new Date(), ly_do: cell_('', lyDo) });
  logAction_(user, 'taikhoan.reject', email, lyDo);
  accountMail_(email, '[DCAT] Yêu cầu đăng ký tài khoản chưa được chấp nhận', [
    'Yêu cầu đăng ký tài khoản của bạn chưa được chấp nhận.', lyDo ? 'Lý do: ' + lyDo : '',
    'Bạn có thể đăng nhập lại để sửa thông tin và gửi lại yêu cầu.'
  ].filter(Boolean));
  return handleAccountList();
}

/** Gọi sau khi Quản trị lưu người dùng: yêu cầu đang chờ của email đó thành "đã duyệt", người gửi nhận email. */
function accountApproved_(email, user, roles) {
  var old = accountFind_(email);
  if (!old || str_(old.trang_thai) !== 'cho_duyet') return false;
  dbUpdate('YeuCauTK', 'email', old.email, { trang_thai: 'da_duyet', nguoi_duyet: cell_('', user.email), ngay_duyet: new Date() });
  logAction_(user, 'taikhoan.approve', email, roles);
  accountMail_(email, '[DCAT] Tài khoản đã được duyệt', [
    'Tài khoản ' + email + ' đã được cấp quyền sử dụng phần mềm Quản lý, đăng ký thí nghiệm định kỳ DCAT.',
    'Mở phần mềm, bấm Đăng nhập bằng Google và chọn đúng email này.'
  ]);
  return true;
}

if (typeof module !== 'undefined') module.exports = { validateAccountRequest: validateAccountRequest, ACCOUNT_ROLES: ACCOUNT_ROLES };
