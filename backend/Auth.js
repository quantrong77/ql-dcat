/** Xác thực Google ID token và nạp user từ sheet Users. */

function appError_(code, message) {
  var e = new Error(message);
  e.appCode = code;
  return e;
}

function getConfig_(key) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  if (v) return v;
  if (typeof LOCAL_CONFIG !== 'undefined' && LOCAL_CONFIG[key]) return LOCAL_CONFIG[key];
  return '';
}

function tokenCacheKey_(idToken) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken);
  return 'tok_' + Utilities.base64EncodeWebSafe(digest).slice(0, 43);
}

/** Trả {email, name, exp}. Token đã được Google xác nhận thì giữ kết quả tới khi token hết hạn (tối đa 1 giờ). */
function verifyIdToken_(idToken) {
  if (!idToken || typeof idToken !== 'string') throw appError_('UNAUTHENTICATED', 'Bạn cần đăng nhập.');
  var cache = CacheService.getScriptCache();
  var key = tokenCacheKey_(idToken);
  var hit = cache.get(key);
  if (hit) {
    var cached = JSON.parse(hit);
    if (cached.exp > Date.now() / 1000) return cached;
  }
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw appError_('UNAUTHENTICATED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.');
  var claims;
  try {
    claims = checkTokenClaims(JSON.parse(res.getContentText()), getConfig_('GOOGLE_CLIENT_ID'), Date.now() / 1000);
  } catch (err) {
    throw appError_('UNAUTHENTICATED', err.message);
  }
  var ttl = Math.min(3600, Math.floor(claims.exp - Date.now() / 1000));
  if (ttl > 0) cache.put(key, JSON.stringify(claims), ttl);
  return claims;
}

function isActive_(v) {
  return v === true || String(v).toUpperCase() === 'TRUE';
}

/** Nạp user đang hoạt động theo email; tính vai trò và phạm vi đơn vị. */
function loadUser_(claims) {
  var row = dbFind('Users', function (u) { return String(u.email).trim().toLowerCase() === claims.email; })[0];
  if (!row || !isActive_(row.active)) {
    throw appError_('FORBIDDEN', 'Tài khoản ' + claims.email + ' chưa được cấp quyền. Hãy liên hệ quản trị viên.');
  }
  var user = {
    email: claims.email,
    ho_ten: row.ho_ten || claims.name,
    roles: parseRoles(row.roles),
    don_vi_tn: String(row.don_vi_tn || ''),
    don_vi_ql: String(row.don_vi_ql || '')
  };
  if (!user.roles.length) throw appError_('FORBIDDEN', 'Tài khoản ' + claims.email + ' chưa được gán vai trò.');
  user.scope = scopeUnits(user, dbAll('PhanCong'));
  return user;
}

if (typeof module !== 'undefined') module.exports = { appError_: appError_, isActive_: isActive_ };
