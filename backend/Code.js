var API_VERSION = '1.10.0';

/**
 * Bảng định tuyến. auth:false = không cần đăng nhập; perm = quyền tối thiểu (Permissions.js).
 * Dựng trong hàm (không ở mức file) vì Apps Script nạp các file theo thứ tự, hàm ở file khác có thể chưa sẵn sàng.
 */
function getRoutes_() {
  return {
    'ping': { auth: false, fn: handlePing },
    'me': { perm: 'read', fn: handleMe },
    'danhmuc.get': { perm: 'read', fn: handleDanhMuc },
    'users.list': { perm: 'admin', fn: handleUsersList },
    'users.save': { perm: 'admin', fn: handleUsersSave },
    'phancong.list': { perm: 'admin', fn: handlePhanCongList },
    'phancong.save': { perm: 'admin', fn: handlePhanCongSave },
    'admin.sync': { perm: 'admin', fn: handleAdminSync },
    'admin.import': { perm: 'admin', fn: handleAdminImport },
    'admin.stats': { perm: 'admin', fn: handleAdminStats },
    'admin.linkFiles': { perm: 'admin', fn: handleAdminLinkFiles },
    'dungcu.list': { perm: 'read', fn: handleDungCuList },
    'dungcu.detail': { perm: 'read', fn: handleDungCuDetail },
    'dungcu.save': { perm: 'dungcu.write', fn: handleDungCuSave },
    'biendong.list': { perm: 'read', fn: handleBienDongList },
    'biendong.save': { perm: 'biendong.write', fn: handleBienDongSave },
    'danhmuc.all': { perm: 'admin', fn: handleDanhMucAll },
    'donviql.save': { perm: 'admin', fn: handleDonViQLSave },
    'donvitn.save': { perm: 'admin', fn: handleDonViTNSave },
    'loaidc.save': { perm: 'admin', fn: handleLoaiDCSave },
    'template.list': { perm: 'read', fn: handleTemplateList },
    'template.get': { perm: 'read', fn: handleTemplateGet },
    'template.upload': { perm: 'admin', fn: handleTemplateUpload },
    'template.activate': { perm: 'admin', fn: handleTemplateActivate },
    'cauhinh.get': { perm: 'read', fn: handleCauHinhGet },
    'cauhinh.save': { perm: 'admin', fn: handleCauHinhSave },
    'bienban.list': { perm: 'read', fn: handleBienBanList },
    'bienban.get': { perm: 'read', fn: handleBienBanGet },
    'doc.toPdf': { perm: 'bbtn.write', fn: handleDocToPdf },
    'bienban.save': { perm: 'bbtn.write', fn: handleBienBanSave },
    'bienban.delete': { perm: 'bbtn.write', fn: handleBienBanDelete },
    'bienban.issue': { perm: 'bbtn.write', fn: handleBienBanIssue },
    'bienban.pdf': { perm: 'read', fn: handleBienBanPdf },
    'bienban.signed': { perm: 'bbtn.write', fn: handleBienBanSigned },
    'giaycn.issue': { perm: 'cnkd.write', fn: handleGiayCnIssue },
    'dexuat.save': { perm: 'dexuat.write', fn: handleDeXuatSave },
    'dexuat.reply': { perm: 'bbtn.write', fn: handleDeXuatReply },
    'kehoach.due': { perm: 'read', fn: handleKeHoachDue },
    'dot.list': { perm: 'read', fn: handleDotList },
    'dot.save': { perm: 'bbtn.write', fn: handleDotSave },
    'dangky.get': { perm: 'read', fn: handleDangKyGet },
    'dangky.save': { perm: 'dangky.write', fn: handleDangKySave },
    'remind.run': { perm: 'admin', fn: handleRemindRun },
    'bienban.import': { perm: 'bbtn.write', fn: handleBienBanImport },
    'thongke.data': { perm: 'read', fn: handleThongKe }
  };
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  return { ok: false, error: { code: code, message: message } };
}

/** Xử lý một yêu cầu đã parse; tách khỏi doPost để test. */
function dispatch_(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string' || !body.action) {
    return fail_('BAD_REQUEST', 'Yêu cầu không hợp lệ.');
  }
  var routes = getRoutes_();
  var route = Object.prototype.hasOwnProperty.call(routes, body.action) ? routes[body.action] : null;
  if (!route) return fail_('UNKNOWN_ACTION', 'Không hỗ trợ thao tác này.');
  try {
    if (route.auth === false) return { ok: true, data: route.fn(body.payload) };
    var user = loadUser_(verifyIdToken_(body.idToken));
    if (!can(user, route.perm)) return fail_('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
    return { ok: true, data: route.fn(body.payload, user) };
  } catch (error) {
    if (error && error.appCode) return fail_(error.appCode, error.message);
    console.error(error && error.stack ? error.stack : error);
    return fail_('INTERNAL', 'Đã xảy ra lỗi nội bộ.');
  }
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (error) {
    return jsonOutput(fail_('BAD_REQUEST', 'Nội dung JSON không hợp lệ.'));
  }
  return jsonOutput(dispatch_(body));
}

function doGet() {
  return jsonOutput({ ok: true, data: { service: 'ql-dcat', version: API_VERSION } });
}

function handlePing() {
  return { pong: true, time: new Date().toISOString(), version: API_VERSION };
}

if (typeof module !== 'undefined') module.exports = { getRoutes_: getRoutes_, dispatch_: dispatch_, doPost: doPost, doGet: doGet, handlePing: handlePing };
