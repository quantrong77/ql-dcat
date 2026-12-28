// Kiểm tra bảo mật: chèn công thức vào Sheets, chèn mã HTML/JS vào giao diện, vượt phạm vi qua API.
import { test, expect, openAs, seededSim, USERS } from './helpers.js';

const F = '=HYPERLINK("https://evil.example","x")';
const XSS = '<img src=x onerror="window.__xss=1">';

test('chuỗi "=..." người dùng nhập không thành công thức trong Sheets', () => {
  const sim = seededSim();
  const ok = (r) => { expect(r.ok, JSON.stringify(r.error)).toBe(true); return r.data; };
  ok(sim.call('users.save', { email: 'f@example.com', ho_ten: F, roles: ['QLDCAT'], don_vi_ql: 'ĐZLH', active: true }));
  const dc = ok(sim.call('dungcu.save', { don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: F, vi_tri: F, hieu: F, ghi_chu: F }, USERS.ntn));
  ok(sim.call('biendong.save', { dung_cu_id: dc.dungCu.id, loai: 'hu_hong', ngay: sim.ctx.todayVN_(), ghi_chu: F }, USERS.ntn));
  const bb = ok(sim.call('bienban.save', { loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZLH', ngay_tn: '2026-06-04', ly_do: F, nguoi_lap: F, ghi_chu: F, ket_luan: F,
    items: [{ dung_cu_id: 'DC-E2E-01', ket_qua: 'khong_dat', nguyen_nhan: F, kiem_tra_ngoai: F, dien_ap_thoi_gian: '10/3' }] }, USERS.ntn));
  ok(sim.call('dexuat.save', { bien_ban_id: bb.bienBan.id, noi_dung: F }, USERS.ql));
  ok(sim.call('dot.save', { ten: F, tu_ngay: '2027-06-01', den_ngay: '2027-06-20', han_dang_ky: '2027-05-15', trang_thai: 'mo' }, USERS.ntn));
  ok(sim.call('cauhinh.save', { gia_tri: { ky_truong: F } }));
  expect(sim.formulas).toEqual([]);
  // Chuỗi vẫn giữ nguyên nội dung khi đọc lại.
  expect(sim.rows('Users').find((u) => u.email === 'f@example.com').ho_ten).toBe(F);
  expect(sim.rows('KetQua')[0].dien_ap_thoi_gian).toBe('10/3');
});

test('mã HTML trong dữ liệu không chạy trên các trang', async ({ page }) => {
  const sim = seededSim();
  const r = sim.call('dungcu.save', { don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: XSS, vi_tri: XSS, hieu: XSS }, USERS.ntn);
  expect(r.ok).toBe(true);
  sim.call('users.save', { email: 'x@example.com', ho_ten: XSS, roles: ['QLDCAT'], don_vi_ql: 'ĐZLH', active: true });
  const bb = sim.call('bienban.save', { loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZLH', ngay_tn: '2026-06-04', ly_do: XSS, nguoi_lap: XSS,
    items: [{ dung_cu_id: r.data.dungCu.id, ket_qua: 'khong_dat', nguyen_nhan: XSS }] }, USERS.ntn).data;
  sim.call('dexuat.save', { bien_ban_id: bb.bienBan.id, noi_dung: XSS }, USERS.ql);
  for (const hash of ['#/', '#/thiet-bi', '#/ke-hoach', '#/ban-hanh', `#/ban-hanh/${encodeURIComponent(bb.bienBan.id)}`, '#/quan-tri']) {
    await openAs(page, sim, 'admin', hash);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__xss), hash).toBeUndefined();
    expect(await page.locator('img[src="x"]').count(), hash).toBe(0);
  }
  const p2 = await page.context().newPage();
  await openAs(p2, sim, 'x@example.com', '#/');
  await expect(p2.locator('.tb-name')).toHaveText(XSS); // hiện như chữ thường (header gọn có thể ẩn tên)
  expect(await p2.evaluate(() => window.__xss)).toBeUndefined();
});

test('API chặn thao tác vượt quyền và ngoài phạm vi', () => {
  const sim = seededSim();
  const code = (r) => (r.ok ? 'OK' : r.error.code);
  // Người quản lý DCAT thêm dụng cụ cho đơn vị mình, không cho đơn vị khác; không ghi được biên bản, biến động.
  expect(code(sim.call('dungcu.save', { don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: 'X-1' }, USERS.ql))).toBe('OK');
  expect(code(sim.call('dungcu.save', { don_vi_ql: 'ĐZKN', loai: 'GANG', ma_hieu: 'X-2' }, USERS.ql))).not.toBe('OK');
  expect(code(sim.call('bienban.save', { loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZLH', ngay_tn: '2026-06-04', items: [] }, USERS.ql))).toBe('FORBIDDEN');
  expect(code(sim.call('biendong.save', { dung_cu_id: 'DC-E2E-01', loai: 'huy', ghi_chu: 'x' }, USERS.ql))).toBe('FORBIDDEN');
  // Người thí nghiệm không lập BBKĐ sào, không cấp giấy, không vào quản trị.
  expect(code(sim.call('bienban.save', { loai_bb: 'BBKD_SAO', don_vi_ql: 'ĐZKN', ngay_tn: '2026-06-04', items: [] }, USERS.ntn))).not.toBe('OK');
  expect(code(sim.call('giaycn.issue', { bien_ban_id: 'x', dung_cu_id: 'y' }, USERS.ntn))).toBe('FORBIDDEN');
  expect(code(sim.call('cauhinh.save', { gia_tri: {} }, USERS.kdv))).toBe('FORBIDDEN');
  expect(code(sim.call('template.upload', { loai_bb: 'BBTN_GUB', ten: 'x', base64: 'UEsDBA==' }, USERS.kdv))).toBe('FORBIDDEN');
  // Người quản lý đơn vị khác không xem được dụng cụ, kế hoạch của đơn vị kia.
  expect(code(sim.call('dungcu.detail', { id: 'DC-E2E-01' }, USERS.ql2))).not.toBe('OK');
  const list = sim.call('dungcu.list', {}, USERS.ql2).data;
  expect(list.every((t) => t.don_vi_ql === 'ĐZKN')).toBe(true);
  const due = sim.call('kehoach.due', {}, USERS.ql2).data;
  expect(due.rows.every((t) => t.don_vi_ql === 'ĐZKN')).toBe(true);
  const st = sim.call('thongke.data', {}, USERS.ql2).data;
  expect(st.tools.every((t) => t.don_vi_ql === 'ĐZKN')).toBe(true);
  // Yêu cầu hỏng, thao tác lạ.
  expect(JSON.parse(sim.post('{bad')).error.code).toBe('BAD_REQUEST');
  expect(code(sim.call('__proto__', {}))).toBe('UNKNOWN_ACTION');
  expect(code(sim.call('constructor', {}))).toBe('UNKNOWN_ACTION');
  // File giả dạng DOCX/PDF bị từ chối.
  expect(code(sim.call('template.upload', { loai_bb: 'BBTN_GUB', ten: 'x', base64: Buffer.from('<html>').toString('base64') }))).toBe('VALIDATION');
  // Lỗi nội bộ không lộ chi tiết.
  const bad = sim.call('dungcu.save', null, USERS.ntn);
  expect(bad.ok).toBe(false);
  expect(bad.error.message).not.toMatch(/at |\.js:\d+|TypeError/);
});
