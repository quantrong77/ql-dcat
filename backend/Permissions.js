/**
 * Phân quyền QL DCAT — logic thuần (không gọi dịch vụ Google) để test được bằng Node.
 *
 * Cấp bậc cộng dồn: ADMIN > KDV (Kiểm định viên) > NTN (Người thí nghiệm) > QLDCAT (Người quản lý DCAT).
 * Vai trò cao hơn có mọi quyền của vai trò thấp hơn. Một user có thể giữ nhiều vai trò; dùng bậc cao nhất.
 */
var ROLES = {
  QLDCAT: { rank: 1, ten: 'Người quản lý DCAT' },
  NTN: { rank: 2, ten: 'Người thí nghiệm' },
  KDV: { rank: 3, ten: 'Kiểm định viên' },
  ADMIN: { rank: 4, ten: 'Quản trị' }
};

// Quyền → bậc tối thiểu.
var PERM_MIN = {
  'read': 1,            // xem danh mục, dụng cụ, biên bản (kể cả nháp) trong phạm vi
  'dangky.write': 1,    // đăng ký danh mục TN, bổ sung, hủy
  'dexuat.write': 1,    // đề xuất hiệu chỉnh BBTN nháp
  'dungcu.write': 1,    // thêm, sửa thông tin dụng cụ an toàn (trong phạm vi đơn vị)
  'biendong.write': 2,  // hư hỏng, điều chuyển, cấp mới, gộp dụng cụ trùng
  'bbtn.write': 2,      // CRUD BBTN (găng, ủng, bút, thảm, ghế, dây)
  'bbkd.write': 3,      // CRUD BBKĐ sào
  'cnkd.write': 3,      // ban hành giấy CNKĐ
  'admin': 4            // users, đơn vị, phân công, cấu hình, template
};

function parseRoles(value) {
  var list = Array.isArray(value) ? value : String(value || '').split(/[,;\s]+/);
  var out = [];
  list.forEach(function (r) {
    var key = String(r || '').trim().toUpperCase();
    if (ROLES[key] && out.indexOf(key) < 0) out.push(key);
  });
  return out;
}

function userRank(roles) {
  return parseRoles(roles).reduce(function (max, r) { return Math.max(max, ROLES[r].rank); }, 0);
}

function can(user, perm) {
  if (!user || !PERM_MIN[perm]) return false;
  return userRank(user.roles) >= PERM_MIN[perm];
}

function permsOf(user) {
  return Object.keys(PERM_MIN).filter(function (p) { return can(user, p); });
}

/**
 * Phạm vi đơn vị quản lý mà user được thao tác.
 * ADMIN: '*'. KDV/NTN: các đơn vị QL được phân công cho đơn vị TN của họ.
 * QLDCAT: đơn vị QL của chính họ. Nhiều vai trò: hợp các phạm vi.
 */
function scopeUnits(user, phanCongRows) {
  var roles = parseRoles(user && user.roles);
  if (roles.indexOf('ADMIN') >= 0) return '*';
  var units = [];
  var add = function (u) { u = String(u || '').trim(); if (u && units.indexOf(u) < 0) units.push(u); };
  if (roles.indexOf('KDV') >= 0 || roles.indexOf('NTN') >= 0) {
    (phanCongRows || []).forEach(function (row) {
      if (String(row.don_vi_tn) === String(user.don_vi_tn)) add(row.don_vi_ql);
    });
  }
  if (roles.indexOf('QLDCAT') >= 0) add(user.don_vi_ql);
  return units;
}

function inScope(scope, donViQl) {
  return scope === '*' || (Array.isArray(scope) && scope.indexOf(String(donViQl)) >= 0);
}

/** Kiểm tra dữ liệu user trước khi lưu. Trả mảng thông báo lỗi (rỗng = hợp lệ). */
function validateUserInput(input, known) {
  var errors = [];
  var email = String(input.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email không hợp lệ.');
  var roles = parseRoles(input.roles);
  if (!roles.length) errors.push('Chọn ít nhất một vai trò.');
  var isAdmin = roles.indexOf('ADMIN') >= 0;
  if (!isAdmin && (roles.indexOf('KDV') >= 0 || roles.indexOf('NTN') >= 0) && !input.don_vi_tn) {
    errors.push('Kiểm định viên và Người thí nghiệm cần chọn đơn vị thí nghiệm.');
  }
  if (!isAdmin && roles.indexOf('QLDCAT') >= 0 && !input.don_vi_ql) {
    errors.push('Người quản lý DCAT cần chọn đơn vị quản lý.');
  }
  if (input.don_vi_tn && known && known.donViTn.indexOf(String(input.don_vi_tn)) < 0) errors.push('Đơn vị thí nghiệm không tồn tại.');
  if (input.don_vi_ql && known && known.donViQl.indexOf(String(input.don_vi_ql)) < 0) errors.push('Đơn vị quản lý không tồn tại.');
  return errors;
}

/** Kiểm tra claim của Google ID token (đã lấy từ tokeninfo). Ném lỗi nếu không hợp lệ. */
function checkTokenClaims(info, clientId, nowSec) {
  if (!clientId) throw new Error('Máy chủ chưa cấu hình GOOGLE_CLIENT_ID.');
  if (!info || info.aud !== clientId) throw new Error('Token không dành cho ứng dụng này.');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(info.iss) < 0) throw new Error('Token không do Google cấp.');
  if (!(Number(info.exp) > nowSec)) throw new Error('Phiên đăng nhập đã hết hạn.');
  if (!(info.email_verified === true || info.email_verified === 'true')) throw new Error('Email Google chưa được xác minh.');
  return { email: String(info.email).toLowerCase(), name: info.name || '', exp: Number(info.exp) };
}

if (typeof module !== 'undefined') {
  module.exports = {
    ROLES: ROLES, PERM_MIN: PERM_MIN, parseRoles: parseRoles, userRank: userRank, can: can, permsOf: permsOf,
    scopeUnits: scopeUnits, inScope: inScope, validateUserInput: validateUserInput, checkTokenClaims: checkTokenClaims
  };
}
