/* Thống kê cho Dashboard (giai đoạn 10).
 * Backend chỉ lọc theo phạm vi và gửi dữ liệu gọn; mọi phép đếm nằm ở frontend (src/report/stats.js)
 * để lọc theo thời gian/đơn vị không phải gọi lại máy chủ. */

/** Gom dữ liệu thống kê đã lọc theo phạm vi. Thuần, không đụng Sheets. */
function statsData(src, scope) {
  var ok = function (u) { return scope === '*' || inScope(scope, str_(u)); };
  var day = function (v) { var s = str_(v).replace(/^'/, ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : ''; };
  var tools = (src.tools || []).filter(function (d) { return ok(d.don_vi_ql); }).map(function (d) {
    return { id: str_(d.id), ma_hieu: str_(d.ma_hieu), don_vi_ql: str_(d.don_vi_ql), loai: str_(d.loai), trang_thai: str_(d.trang_thai) || 'chua_tn' };
  });
  var bbs = {};
  (src.bienBan || []).forEach(function (b) {
    if (str_(b.trang_thai) !== 'ban_hanh' || !ok(b.don_vi_ql)) return;
    bbs[str_(b.id)] = { ngay_tn: day(b.ngay_tn), don_vi_ql: str_(b.don_vi_ql), loai_bb: str_(b.loai_bb) };
  });
  var results = [];
  (src.ketQua || []).forEach(function (k) {
    var bb = bbs[str_(k.bien_ban_id)];
    var kq = str_(k.ket_qua);
    if (!bb || (kq !== 'dat' && kq !== 'khong_dat')) return;
    results.push({
      dung_cu_id: str_(k.dung_cu_id), bien_ban_id: str_(k.bien_ban_id), ngay: bb.ngay_tn, don_vi_ql: bb.don_vi_ql,
      ket_qua: kq, nguyen_nhan: str_(k.nguyen_nhan), kiem_tra_ngoai: str_(k.kiem_tra_ngoai)
    });
  });
  var events = (src.bienDong || []).filter(function (e) {
    return str_(e.loai) === 'hu_hong' && ok(e.tu_don_vi);
  }).map(function (e) {
    return { dung_cu_id: str_(e.dung_cu_id), ngay: day(e.ngay), don_vi_ql: str_(e.tu_don_vi), ghi_chu: str_(e.ghi_chu) };
  });
  return { tools: tools, results: results, events: events };
}

function handleThongKe(payload, user) {
  var data = statsData({
    tools: dbAll('DungCu').map(plainRow_),
    bienBan: dbAll('BienBan').map(plainRow_),
    ketQua: dbAll('KetQua').map(plainRow_),
    bienDong: dbAll('BienDong').map(plainRow_)
  }, user.scope);
  data.today = vnDate_(new Date());
  return data;
}

if (typeof module !== 'undefined') module.exports = { statsData: statsData };
