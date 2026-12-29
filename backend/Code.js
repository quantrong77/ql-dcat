var API_VERSION = '1.43.0';

/**
 * Bảng định tuyến. auth:false = không cần đăng nhập; auth:'token' = chỉ cần đăng nhập Google (chưa cần có trong Users,
 * dùng cho đăng ký tài khoản; hàm nhận claims thay cho user, không chạy trong batch); perm = quyền tối thiểu (Permissions.js).
 * Dựng trong hàm (không ở mức file) vì Apps Script nạp các file theo thứ tự, hàm ở file khác có thể chưa sẵn sàng.
 */
function getRoutes_() {
  return {
    'ping': { auth: false, fn: handlePing },
    'me': { perm: 'read', fn: handleMe },
    'taikhoan.trangthai': { auth: 'token', fn: handleAccountStatus },
    'taikhoan.dangky': { auth: 'token', fn: handleAccountRequest },
    'yeucau.list': { perm: 'admin', fn: handleAccountList },
    'yeucau.tuchoi': { perm: 'admin', fn: handleAccountReject },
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
    'dungcu.doima': { perm: 'dungcu.write', fn: handleDungCuDoiMa },
    'dungcu.nghidoima': { perm: 'read', fn: handleDungCuNghiDoiMa },
    'dungcu.gop.xem': { perm: 'biendong.write', fn: handleDungCuGopXem },
    'dungcu.gop': { perm: 'biendong.write', fn: handleDungCuGop },
    'dungcu.lydo': { perm: 'dungcu.write', fn: handleDungCuLyDo },
    'dungcu.xoa': { perm: 'biendong.write', fn: handleDungCuXoa },
    'biendong.list': { perm: 'read', fn: handleBienDongList },
    'biendong.save': { perm: 'biendong.write', fn: handleBienDongSave },
    'danhmuc.all': { perm: 'admin', fn: handleDanhMucAll },
    'donviql.save': { perm: 'admin', fn: handleDonViQLSave },
    'donvitn.save': { perm: 'admin', fn: handleDonViTNSave },
    'loaidc.save': { perm: 'admin', fn: handleLoaiDCSave },
    'mucthu.save': { perm: 'admin', fn: handleMucThuSave },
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
    'giaycn.list': { perm: 'read', fn: handleGiayCnList },
    'giaycn.issue': { perm: 'cnkd.write', fn: handleGiayCnIssue },
    'giaycn.save': { perm: 'cnkd.write', fn: handleGiayCnSave },
    'giaycn.trangthai': { perm: 'cnkd.write', fn: handleGiayCnTrangThai },
    'giaycn.reissue': { perm: 'cnkd.write', fn: handleGiayCnReissue },
    'giaycn.delete': { perm: 'cnkd.write', fn: handleGiayCnDelete },
    'dexuat.save': { perm: 'dexuat.write', fn: handleDeXuatSave },
    'dexuat.reply': { perm: 'bbtn.write', fn: handleDeXuatReply },
    'kehoach.due': { perm: 'read', fn: handleKeHoachDue },
    'dot.list': { perm: 'read', fn: handleDotList },
    'dot.save': { perm: 'bbtn.write', fn: handleDotSave },
    'dangky.get': { perm: 'read', fn: handleDangKyGet },
    'dangky.save': { perm: 'dangky.write', fn: handleDangKySave },
    'dangky.import': { perm: 'dangky.write', fn: handleDangKyImport },
    'dangkydc.add': { perm: 'dangky.write', fn: handleDangKyDcAdd },
    'dangkydc.remove': { perm: 'dangky.write', fn: handleDangKyDcRemove },
    'remind.run': { perm: 'admin', fn: handleRemindRun },
    'bienban.import': { perm: 'bbtn.write', fn: handleBienBanImport },
    'bienban.dontrung': { perm: 'admin', fn: handleBienBanDonTrung },
    'thongke.data': { perm: 'read', fn: handleThongKe },
    'tieuchuan.list': { perm: 'read', fn: handleStandardList },
    'tieuchuan.file': { perm: 'read', fn: handleStandardFile },
    'tieuchuan.save': { perm: 'admin', fn: handleStandardSave },
    'tieuchuan.delete': { perm: 'admin', fn: handleStandardDelete }
  };
}

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function fail_(code, message) {
  return { ok: false, error: { code: code, message: message } };
}

var BATCH_MAX_ = 12;

function errorResult_(error) {
  if (error && error.appCode) return fail_(error.appCode, error.message);
  console.error(error && error.stack ? error.stack : error);
  return fail_('INTERNAL', 'Đã xảy ra lỗi nội bộ.');
}

function findRoute_(action) {
  var routes = getRoutes_();
  return typeof action === 'string' && Object.prototype.hasOwnProperty.call(routes, action) ? routes[action] : null;
}

/** Chạy một thao tác cho user đã xác thực (dùng chung cho yêu cầu đơn và gộp). */
function runRoute_(route, payload, user) {
  try {
    if (route.auth === false) return { ok: true, data: route.fn(payload) };
    if (!can(user, route.perm)) return fail_('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
    return { ok: true, data: route.fn(payload, user) };
  } catch (error) { return errorResult_(error); }
}

/**
 * Xử lý một yêu cầu đã parse; tách khỏi doPost để test.
 * action 'batch': { calls: [{ action, payload }] } chạy lần lượt nhiều thao tác trong một yêu cầu
 * (xác thực một lần, đọc sheet dùng chung), trả { ok, data: [kết quả từng thao tác] }.
 */
function dispatch_(body) {
  if (typeof dbResetMemo_ === 'function') dbResetMemo_();
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string' || !body.action) {
    return fail_('BAD_REQUEST', 'Yêu cầu không hợp lệ.');
  }
  if (body.action === 'batch') return dispatchBatch_(body);
  var route = findRoute_(body.action);
  if (!route) return fail_('UNKNOWN_ACTION', 'Không hỗ trợ thao tác này.');
  try {
    if (route.auth === false) return { ok: true, data: route.fn(body.payload) };
    if (route.auth === 'token') return { ok: true, data: route.fn(body.payload, verifyIdToken_(body.idToken)) };
    var user = loadUser_(verifyIdToken_(body.idToken));
    return runRoute_(route, body.payload, user);
  } catch (error) {
    return errorResult_(error);
  }
}

function dispatchBatch_(body) {
  var calls = body.calls;
  if (!Array.isArray(calls) || !calls.length || calls.length > BATCH_MAX_) return fail_('BAD_REQUEST', 'Yêu cầu không hợp lệ.');
  var user;
  try { user = loadUser_(verifyIdToken_(body.idToken)); } catch (error) { return errorResult_(error); }
  return {
    ok: true,
    data: calls.map(function (c) {
      if (!c || typeof c !== 'object' || c.action === 'batch') return fail_('BAD_REQUEST', 'Yêu cầu không hợp lệ.');
      var route = findRoute_(c.action);
      if (!route) return fail_('UNKNOWN_ACTION', 'Không hỗ trợ thao tác này.');
      if (route.auth === 'token') return fail_('BAD_REQUEST', 'Thao tác này không gộp được.');
      return runRoute_(route, c.payload, user);
    })
  };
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
