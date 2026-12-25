var ROUTES = { ping: handlePing };

function jsonOutput(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string' || !body.action) {
      return jsonOutput({ ok: false, error: { code: 'BAD_REQUEST', message: 'Yêu cầu không hợp lệ.' } });
    }
    var handler = ROUTES[body.action];
    if (!handler) return jsonOutput({ ok: false, error: { code: 'UNKNOWN_ACTION', message: 'Không hỗ trợ thao tác này.' } });
    return jsonOutput({ ok: true, data: handler(body.payload) });
  } catch (error) {
    var badRequest = error instanceof SyntaxError;
    if (!badRequest) console.error(error && error.stack ? error.stack : error);
    return jsonOutput({ ok: false, error: { code: badRequest ? 'BAD_REQUEST' : 'INTERNAL', message: badRequest ? 'Nội dung JSON không hợp lệ.' : 'Đã xảy ra lỗi nội bộ.' } });
  }
}

function doGet() {
  return jsonOutput({ ok: true, data: { service: 'ql-dcat', version: '1.0.0' } });
}

function handlePing() {
  return { pong: true, time: new Date().toISOString() };
}

if (typeof module !== 'undefined') module.exports = { ROUTES: ROUTES, doPost: doPost, doGet: doGet, handlePing: handlePing };
