/**
 * Kế hoạch thí nghiệm định kỳ (GĐ 8): danh sách đến hạn, đợt thí nghiệm, đăng ký số lượng,
 * email nhắc hạn cho từng đơn vị quản lý (chạy bằng trigger hằng ngày: sendDueReminders).
 * Hàm thuần (dueList, dueSummary, suggestDangKy, validateDot, validateDangKy, remindPlan) có test.
 */

var DUE_BAND = { qua_han: 'Quá hạn', gap: 'Gấp đến hạn', con: 'Còn thời gian', chua_co: 'Chưa có ngày thí nghiệm' };
var DOT_STATE = { mo: 'Đang đăng ký', dong: 'Đã khóa đăng ký', xong: 'Đã thí nghiệm xong' };
/** Không lên kế hoạch: đã hủy, hư hỏng, không đạt (phải thay hoặc hủy; giống sheet "Kế hoạch TN lần tới"). */
var PLAN_SKIP = { da_huy: true, hu_hong: true, khong_dat: true };
var PLAN_DEFAULTS = { canh_bao_ngay: 30, nhac_moc: [30, 7, 0], nhac_dang_ky_truoc: [7, 1], nhac_truoc_dot_thang: 2 };

/** Email nhắc hạn bật trừ khi cấu hình nhac_email = 'tat'. */
function emailOn(v) { return str_(v).toLowerCase() !== 'tat'; }

function isoDate_(v) { var s = str_(v); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; }

/** Số ngày từ a đến b (b - a), theo lịch, không lệch múi giờ. */
function daysBetween(a, b) {
  var p = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };
  return Math.round((p(b) - p(a)) / 86400000);
}

/**
 * Danh sách dụng cụ cần thí nghiệm, sắp theo hạn. tools: dòng DungCu; loaiMap: { ma: LoaiDC }.
 * Hạn = ngay_tn_tiep, thiếu thì lấy lần TN gần nhất + chu kỳ. Không có cả hai: mức 'chua_co'.
 */
function dueList(tools, today, loaiMap, warnDays) {
  warnDays = warnDays === undefined ? PLAN_DEFAULTS.canh_bao_ngay : warnDays;
  var rows = [];
  (tools || []).forEach(function (t) {
    if (PLAN_SKIP[str_(t.trang_thai)]) return;
    var loai = (loaiMap || {})[str_(t.loai)] || {};
    var chuKy = Number(loai.chu_ky_thang) || 0;
    var truoc = isoDate_(t.ngay_tn_gan_nhat);
    var tiep = isoDate_(t.ngay_tn_tiep) || (truoc && chuKy ? addMonthsIso(truoc, chuKy) : '');
    var con = tiep ? daysBetween(today, tiep) : null;
    rows.push({
      id: str_(t.id), don_vi_ql: str_(t.don_vi_ql), ma_hieu: str_(t.ma_hieu), loai: str_(t.loai), cap_kv: t.cap_kv === undefined ? '' : t.cap_kv,
      trang_thai: str_(t.trang_thai), ngay_tn_gan_nhat: truoc, ngay_tn_tiep: tiep, chu_ky_thang: chuKy, con_ngay: con,
      muc: con === null ? 'chua_co' : con < 0 ? 'qua_han' : con < warnDays ? 'gap' : 'con'
    });
  });
  return rows.sort(function (a, b) {
    if (a.ngay_tn_tiep === b.ngay_tn_tiep) return a.ma_hieu < b.ma_hieu ? -1 : a.ma_hieu > b.ma_hieu ? 1 : 0;
    if (!a.ngay_tn_tiep) return -1;
    if (!b.ngay_tn_tiep) return 1;
    return a.ngay_tn_tiep < b.ngay_tn_tiep ? -1 : 1;
  });
}

/** Tổng hợp theo đơn vị: số quá hạn/gấp/còn/chưa có, hạn sớm nhất. */
function dueSummary(rows) {
  var by = {};
  (rows || []).forEach(function (r) {
    var s = by[r.don_vi_ql] || (by[r.don_vi_ql] = { don_vi_ql: r.don_vi_ql, tong: 0, qua_han: 0, gap: 0, con: 0, chua_co: 0, som_nhat: '' });
    s.tong++; s[r.muc]++;
    if (r.ngay_tn_tiep && (!s.som_nhat || r.ngay_tn_tiep < s.som_nhat)) s.som_nhat = r.ngay_tn_tiep;
  });
  return Object.keys(by).sort().map(function (k) { return by[k]; });
}

/** Gợi ý số lượng đăng ký cho một đợt: dụng cụ có hạn trước hoặc trong đợt (hoặc chưa có ngày), theo đơn vị × loại. */
function suggestDangKy(rows, dot) {
  var den = isoDate_(dot && dot.den_ngay);
  var out = {};
  (rows || []).forEach(function (r) {
    if (r.ngay_tn_tiep && den && r.ngay_tn_tiep > den) return;
    var k = r.don_vi_ql + '|' + r.loai;
    out[k] = (out[k] || 0) + 1;
  });
  return out;
}

function validateDot(input, others) {
  var e = [];
  var ten = str_(input.ten);
  if (!ten) e.push('Nhập tên đợt.');
  if (ten.length > 60) e.push('Tên đợt tối đa 60 ký tự.');
  var tu = isoDate_(input.tu_ngay), den = isoDate_(input.den_ngay), han = isoDate_(input.han_dang_ky);
  if (!tu || !den) e.push('Nhập ngày bắt đầu và kết thúc đợt.');
  else if (den < tu) e.push('Ngày kết thúc phải sau ngày bắt đầu.');
  if (!han) e.push('Nhập hạn đăng ký.');
  else if (tu && han > tu) e.push('Hạn đăng ký phải trước hoặc bằng ngày bắt đầu đợt.');
  if (input.trang_thai && !DOT_STATE[input.trang_thai]) e.push('Trạng thái đợt không hợp lệ.');
  var id = str_(input.id);
  (others || []).forEach(function (d) {
    if (str_(d.id) !== id && str_(d.ten).toLowerCase() === ten.toLowerCase()) e.push('Đã có đợt tên "' + ten + '".');
  });
  return e;
}

/** Đăng ký mở khi đợt đang 'mo' và chưa qua hạn; người thí nghiệm (bbtn.write) sửa được bất cứ lúc nào. */
function dangKyOpen(dot, today, perms) {
  if ((perms || []).indexOf('bbtn.write') >= 0) return true;
  return str_(dot.trang_thai) === 'mo' && today <= isoDate_(dot.han_dang_ky);
}

/** rows: [{ loai, so_luong, bo_sung, huy, ghi_chu }]; trả lỗi + dòng đã chuẩn hóa. */
function validateDangKy(rows, loaiMap) {
  var e = [], out = [], seen = {};
  (rows || []).forEach(function (r) {
    var loai = str_(r.loai);
    if (!loaiMap[loai]) { e.push('Loại dụng cụ không hợp lệ: ' + loai + '.'); return; }
    if (seen[loai]) { e.push('Trùng loại ' + loai + '.'); return; }
    seen[loai] = true;
    var n = {};
    ['so_luong', 'bo_sung', 'huy'].forEach(function (k) {
      var v = r[k] === '' || r[k] === undefined || r[k] === null ? 0 : Number(r[k]);
      if (!(v >= 0 && v <= 9999 && Math.floor(v) === v)) e.push((loaiMap[loai].ten || loai) + ': số lượng phải là số nguyên từ 0.');
      n[k] = v;
    });
    var gc = str_(r.ghi_chu);
    if (gc.length > 300) e.push('Ghi chú tối đa 300 ký tự.');
    out.push({ loai: loai, so_luong: n.so_luong, bo_sung: n.bo_sung, huy: n.huy, ghi_chu: gc });
  });
  return { errors: e, rows: out };
}

/**
 * Nội dung nhắc cho từng đơn vị hôm nay. Gửi khi có dụng cụ chạm mốc (30, 7, 0 ngày),
 * hoặc vào thứ Hai nếu còn dụng cụ quá hạn. Đơn vị chưa đăng ký đợt đang mở được nhắc khi còn 2 tháng đến ngày
 * bắt đầu đợt, và 7 ngày, 1 ngày trước hạn đăng ký.
 * units: DonViQL (có emails); dots: DotTN; registered: { dot_id|don_vi_ql: true }.
 */
function remindPlan(rows, units, dots, registered, today, opts) {
  opts = opts || {};
  var moc = opts.nhac_moc || PLAN_DEFAULTS.nhac_moc;
  var mocDk = opts.nhac_dang_ky_truoc || PLAN_DEFAULTS.nhac_dang_ky_truoc;
  var truocDot = opts.nhac_truoc_dot_thang || PLAN_DEFAULTS.nhac_truoc_dot_thang;
  var warn = opts.canh_bao_ngay || PLAN_DEFAULTS.canh_bao_ngay;
  var monday = new Date(today + 'T00:00:00Z').getUTCDay() === 1;
  var byUnit = {};
  (rows || []).forEach(function (r) { (byUnit[r.don_vi_ql] = byUnit[r.don_vi_ql] || []).push(r); });
  var out = [];
  (units || []).forEach(function (u) {
    var emails = parseEmails(u.emails).ok;
    if (!emails.length || u.active === false || str_(u.active).toLowerCase() === 'false') return;
    var list = (byUnit[str_(u.ma)] || []).filter(function (r) { return r.muc === 'qua_han' || r.muc === 'gap'; });
    var hit = list.filter(function (r) { return moc.indexOf(r.con_ngay) >= 0; });
    var overdue = list.filter(function (r) { return r.muc === 'qua_han'; });
    var dk = (dots || []).filter(function (d) {
      if (str_(d.trang_thai) !== 'mo' || registered[str_(d.id) + '|' + str_(u.ma)]) return false;
      var han = isoDate_(d.han_dang_ky);
      if (han && today > han) return false;
      return addMonthsIso(isoDate_(d.tu_ngay), -truocDot) === today || mocDk.indexOf(daysBetween(today, han)) >= 0;
    });
    if (!hit.length && !(monday && overdue.length) && !dk.length) return;
    var gap = list.length - overdue.length;
    var subject = '[TN định kỳ DCAT] ' + str_(u.ten) + ': ' + [overdue.length ? overdue.length + ' dụng cụ quá hạn' : '', gap ? gap + ' dụng cụ đến hạn trong ' + warn + ' ngày' : '', dk.length ? 'nhắc đăng ký đợt thí nghiệm' : ''].filter(Boolean).join(', ');
    out.push({ don_vi_ql: str_(u.ma), ten: str_(u.ten), to: emails, subject: subject, tools: list, dots: dk });
  });
  return out;
}

/* ---------- Đọc dữ liệu ---------- */

function planConfig_() {
  var cfg = {};
  dbAll('CauHinh').forEach(function (r) { cfg[str_(r.khoa)] = str_(r.gia_tri); });
  var n = Number(cfg.canh_bao_ngay);
  return { canh_bao_ngay: n > 0 && n <= 365 ? n : PLAN_DEFAULTS.canh_bao_ngay, app_url: cfg.app_url || '', email_bat: emailOn(cfg.nhac_email) };
}

function loaiMap_() {
  var m = {};
  dbAll('LoaiDC').forEach(function (l) { m[str_(l.ma)] = plainRow_(l); });
  return m;
}

function planRows_(scope, today, warn) {
  var tools = dbAll('DungCu').filter(function (d) { return scope === '*' || inScope(scope, str_(d.don_vi_ql)); }).map(plainRow_);
  return dueList(tools, today, loaiMap_(), warn);
}

function todayVn_() { return vnDate_(new Date()); }

/* ---------- API ---------- */

function handleKeHoachDue(payload, user) {
  var cfg = planConfig_();
  var today = todayVn_();
  var rows = planRows_(user.scope, today, cfg.canh_bao_ngay);
  return { today: today, canh_bao_ngay: cfg.canh_bao_ngay, rows: rows, summary: dueSummary(rows) };
}

function dotRow_(d) {
  var r = plainRow_(d);
  ['tu_ngay', 'den_ngay', 'han_dang_ky'].forEach(function (k) { r[k] = isoDate_(r[k]) || str_(r[k]).replace(/^'/, ''); });
  return r;
}

function handleDotList(payload, user) {
  var dk = dbAll('DangKy');
  return dbAll('DotTN').map(dotRow_).map(function (d) {
    var units = {};
    dk.forEach(function (r) { if (str_(r.dot_id) === d.id && (user.scope === '*' || inScope(user.scope, str_(r.don_vi_ql)))) units[str_(r.don_vi_ql)] = true; });
    d.so_don_vi_dk = Object.keys(units).length;
    return d;
  }).sort(function (a, b) { return a.tu_ngay < b.tu_ngay ? 1 : -1; });
}

function handleDotSave(payload, user) {
  payload = payload || {};
  var all = dbAll('DotTN').map(dotRow_);
  var id = str_(payload.id);
  if (id && !all.some(function (d) { return d.id === id; })) throw appError_('VALIDATION', 'Không tìm thấy đợt.');
  var errors = validateDot(payload, all);
  if (errors.length) throw vError_(errors);
  var row = {
    id: id || newId_('DOT-'), ten: str_(payload.ten), tu_ngay: isoDate_(payload.tu_ngay), den_ngay: isoDate_(payload.den_ngay),
    han_dang_ky: isoDate_(payload.han_dang_ky), trang_thai: str_(payload.trang_thai) || 'mo'
  };
  dbUpsertMany('DotTN', 'id', [row], cell_);
  logAction_(user, 'dot.save', row.id, row.ten);
  return handleDotList({}, user);
}

function findDot_(id) {
  var d = dbFind('DotTN', function (r) { return str_(r.id) === str_(id); })[0];
  if (!d) throw appError_('VALIDATION', 'Không tìm thấy đợt.');
  return dotRow_(d);
}

/** Đăng ký của một đợt trong phạm vi người dùng, kèm gợi ý số lượng theo hạn thí nghiệm. */
function handleDangKyGet(payload, user) {
  var dot = findDot_(payload && payload.dot_id);
  var today = todayVn_();
  var rows = planRows_(user.scope, today, planConfig_().canh_bao_ngay);
  var dk = dbFind('DangKy', function (r) {
    return str_(r.dot_id) === dot.id && (user.scope === '*' || inScope(user.scope, str_(r.don_vi_ql)));
  }).map(plainRow_);
  return { dot: dot, today: today, mo: dangKyOpen(dot, today, permsOf(user)), dangKy: dk, goiY: suggestDangKy(rows, dot) };
}

/** payload: { dot_id, don_vi_ql, rows: [{ loai, so_luong, bo_sung, huy, ghi_chu }] } — thay toàn bộ đăng ký của đơn vị trong đợt. */
function handleDangKySave(payload, user) {
  payload = payload || {};
  var dot = findDot_(payload.dot_id);
  var unit = str_(payload.don_vi_ql);
  if (!inScope(user.scope, unit)) throw appError_('FORBIDDEN', 'Đơn vị ngoài phạm vi của bạn.');
  var today = todayVn_();
  if (!dangKyOpen(dot, today, permsOf(user))) throw appError_('VALIDATION', 'Đợt đã hết hạn hoặc đã khóa đăng ký. Liên hệ người thí nghiệm để bổ sung.');
  var v = validateDangKy(payload.rows, loaiMap_());
  if (v.errors.length) throw vError_(v.errors);
  var who = str_(user.ho_ten) || str_(user.email);
  var rows = v.rows.filter(function (r) { return r.so_luong || r.bo_sung || r.huy || r.ghi_chu; }).map(function (r) {
    return { id: dot.id + '|' + unit + '|' + r.loai, dot_id: dot.id, don_vi_ql: unit, loai: r.loai, so_luong: r.so_luong, bo_sung: r.bo_sung, huy: r.huy, ghi_chu: r.ghi_chu, nguoi_dk: who, ngay_dk: today };
  });
  dbReplaceWhere('DangKy', function (r) { return str_(r.dot_id) === dot.id && str_(r.don_vi_ql) === unit; }, rows.map(function (r) {
    var o = {}; Object.keys(r).forEach(function (k) { o[k] = cell_(k, r[k]); }); return o;
  }));
  logAction_(user, 'dangky.save', dot.id, unit + ': ' + rows.length + ' loại');
  return handleDangKyGet({ dot_id: dot.id }, user);
}

/* ---------- Email nhắc hạn ---------- */

function reminderHtml_(m, loaiMap, today, appUrl) {
  var e = function (s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var vn = function (iso) { var p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  var rows = m.tools.map(function (r) {
    var color = r.muc === 'qua_han' ? '#a63c00' : '#6b4e00'; // cam: quá hạn; vàng đậm: sắp đến hạn (màu tình trạng thống nhất)
    return '<tr><td>' + e(r.ma_hieu) + '</td><td>' + e((loaiMap[r.loai] || {}).ten || r.loai) + '</td><td>' + vn(r.ngay_tn_gan_nhat) + '</td><td>' + vn(r.ngay_tn_tiep) +
      '</td><td style="color:' + color + '">' + (r.con_ngay < 0 ? 'Quá ' + (-r.con_ngay) + ' ngày' : 'Còn ' + r.con_ngay + ' ngày') + '</td></tr>';
  }).join('');
  var dk = m.dots.map(function (d) { return '<li>' + e(d.ten) + ' (' + vn(d.tu_ngay) + ' – ' + vn(d.den_ngay) + '): hạn đăng ký ' + vn(d.han_dang_ky) + '</li>'; }).join('');
  return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#10243d">' +
    '<p>Kính gửi ' + e(m.ten) + ',</p>' +
    (rows ? '<p>Các dụng cụ an toàn sau đã quá hạn hoặc sắp đến hạn thí nghiệm, kiểm định (tính đến ' + vn(today) + '):</p>' +
      '<table cellpadding="6" style="border-collapse:collapse" border="1"><tr style="background:#f3f6fa"><th>Mã hiệu</th><th>Loại</th><th>TN gần nhất</th><th>Hạn TN</th><th>Tình trạng</th></tr>' + rows + '</table>' : '') +
    (dk ? '<p>Đơn vị chưa đăng ký số lượng dụng cụ cho đợt thí nghiệm:</p><ul>' + dk + '</ul>' : '') +
    (appUrl ? '<p>Xem chi tiết và đăng ký trên phần mềm: <a href="' + e(appUrl) + '#/ke-hoach">' + e(appUrl) + '</a></p>' : '') +
    '<p style="color:#5b6b7f">Email tự động từ phần mềm Quản lý đăng ký thí nghiệm định kỳ DCAT. Đổi danh sách nhận tại Quản trị → Danh mục → Đơn vị quản lý.</p></div>';
}

function buildReminders_(today) {
  var cfg = planConfig_();
  var rows = planRows_('*', today, cfg.canh_bao_ngay);
  var registered = {};
  dbAll('DangKy').forEach(function (r) { registered[str_(r.dot_id) + '|' + str_(r.don_vi_ql)] = true; });
  var list = remindPlan(rows, dbAll('DonViQL').map(plainRow_), dbAll('DotTN').map(dotRow_), registered, today, cfg);
  return { cfg: cfg, list: list };
}

/** Chạy bằng trigger hằng ngày (cài trong Apps Script: Trình kích hoạt → sendDueReminders → Theo ngày). */
function sendDueReminders() {
  var today = todayVn_();
  var b = buildReminders_(today);
  if (!b.cfg.email_bat) { logAction_({ email: 'trigger' }, 'remind.off', today, 'Email nhắc hạn đang tắt'); return 0; }
  var loai = loaiMap_();
  var sent = 0;
  b.list.forEach(function (m) {
    MailApp.sendEmail({ to: m.to.join(','), subject: m.subject, htmlBody: reminderHtml_(m, loai, today, b.cfg.app_url), name: 'Quản lý đăng ký thí nghiệm định kỳ DCAT' });
    sent++;
  });
  logAction_({ email: 'trigger' }, 'remind.send', today, sent + ' email');
  return sent;
}

/** Admin xem trước (send=false) hoặc gửi ngay (send=true) email nhắc hạn của hôm nay. */
function handleRemindRun(payload, user) {
  var today = todayVn_();
  if (payload && payload.send) {
    if (!planConfig_().email_bat) throw appError_('VALIDATION', 'Email nhắc hạn đang tắt. Bật lại trong phần Cài đặt nhắc hạn rồi gửi.');
    var n = sendDueReminders();
    logAction_(user, 'remind.run', today, n + ' email');
    return { today: today, sent: n, quota: MailApp.getRemainingDailyQuota() };
  }
  var b = buildReminders_(today);
  return {
    today: today, quota: MailApp.getRemainingDailyQuota(), email_bat: b.cfg.email_bat,
    list: b.list.map(function (m) { return { don_vi_ql: m.don_vi_ql, ten: m.ten, to: m.to, subject: m.subject, so_dc: m.tools.length, so_dot: m.dots.length }; })
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    daysBetween: daysBetween, dueList: dueList, dueSummary: dueSummary, suggestDangKy: suggestDangKy,
    validateDot: validateDot, emailOn: emailOn, dangKyOpen: dangKyOpen, validateDangKy: validateDangKy, remindPlan: remindPlan,
    DUE_BAND: DUE_BAND, DOT_STATE: DOT_STATE
  };
}
