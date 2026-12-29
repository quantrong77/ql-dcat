// Gộp dụng cụ trùng: mã cũ quá hạn, mã mới đã thí nghiệm lại → còn một dụng cụ, giữ lịch sử, hết cảnh báo.
import { test, expect, openAs, seededSim, USERS } from './helpers.js';

function mergeSim(khac = {}) {
  const sim = seededSim();
  // Ngày theo giờ Việt Nam như trình duyệt kiểm thử, không phụ thuộc múi giờ của máy chạy (GitHub dùng UTC).
  const day = (n) => new Date(Date.now() + 7 * 3600000 + n * 86400000).toISOString().slice(0, 10);
  const row = (id, ma, truoc, tiep, extra) => ({ id, don_vi_ql: 'ĐZLH', vi_tri: 'Kho thử', ma_hieu: ma, loai: 'THAM', cap_kv: 22, trang_thai: 'dang_dung', ngay_tn_gan_nhat: truoc, ngay_tn_tiep: tiep, ...extra });
  sim.insert('DungCu', [
    row('DC-CU', 'T-CU', day(-900), day(-170), { so_seri: '10/3', nam_sx: '11-2019' }),
    row('DC-MOI', 'T-MOI', day(-60), day(670)),
    row('DC-KHAC', 'T-KHAC', day(-60), day(670), { nam_sx: '12-2020' })
  ]);
  sim.insert('BienBan', [
    { id: 'BB-CU', so_bb: '1/BBTN', loai_bb: 'BBTN_THAM', don_vi_ql: 'ĐZLH', ngay_tn: day(-900), trang_thai: 'ban_hanh' },
    { id: 'BB-MOI', so_bb: '2/BBTN', loai_bb: 'BBTN_THAM', don_vi_ql: 'ĐZLH', ngay_tn: day(-60), trang_thai: 'ban_hanh' }
  ]);
  sim.insert('KetQua', [
    { id: 'KQ-1', bien_ban_id: 'BB-CU', dung_cu_id: 'DC-CU', dien_ap_thoi_gian: '10/3', ket_qua: 'dat' },
    { id: 'KQ-2', bien_ban_id: 'BB-MOI', dung_cu_id: 'DC-MOI', dien_ap_thoi_gian: '10/3', dong_ro: 1.2, ket_qua: 'dat' },
    { id: 'KQ-3', bien_ban_id: 'BB-MOI', dung_cu_id: 'DC-KHAC', dien_ap_thoi_gian: '10/3', dong_ro: 1.2, ket_qua: 'dat', ...khac }
  ]);
  return sim;
}

test('Người thí nghiệm gộp mã cũ quá hạn vào mã mới', async ({ page }) => {
  const sim = mergeSim();
  await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZLH/DC-CU');
  const panel = page.locator('[data-detail]');
  await panel.getByRole('button', { name: 'Gộp dụng cụ trùng' }).click();
  const form = panel.locator('[data-form="merge"]');
  const submit = form.getByRole('button', { name: 'Gộp dụng cụ' });
  await expect(submit).toBeDisabled();
  await form.getByLabel('Dụng cụ trùng với T-CU').selectOption('DC-MOI');
  await expect(form.getByRole('radio', { name: 'T-MOI' })).toBeChecked();
  await expect(form.getByRole('status')).toContainText('1 kết quả thí nghiệm');
  await expect(form.getByRole('status')).toContainText('còn 670 ngày');
  expect(sim.rows('DungCu').some((t) => t.id === 'DC-CU')).toBe(true); // xem trước không ghi gì
  if (process.env.GOP_SHOT) await page.screenshot({ path: `${process.env.GOP_SHOT}-${test.info().project.name}.png` });
  await form.getByLabel(/Tôi xác nhận/).check();
  await submit.click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã gộp T-CU vào T-MOI.');
  await expect(panel.getByRole('heading', { name: 'T-MOI' })).toBeVisible();
  await expect(panel).toContainText('1/BBTN');
  await expect(panel).toContainText('2/BBTN');
  await expect(panel).toContainText('Gộp mã T-CU vào T-MOI');

  expect(sim.rows('DungCu').some((t) => t.id === 'DC-CU')).toBe(false);
  // Ô trống lấy từ mã cũ; chữ "10/3", "11-2019" (kể cả dòng không liên quan) không bị đổi thành ngày.
  expect(sim.rows('DungCu').find((t) => t.id === 'DC-MOI')).toMatchObject({ trang_thai: 'dang_dung', so_seri: '10/3', nam_sx: '11-2019' });
  expect(sim.rows('DungCu').find((t) => t.id === 'DC-KHAC').nam_sx).toBe('12-2020');
  expect(sim.rows('KetQua').map((k) => [k.dung_cu_id, k.dien_ap_thoi_gian])).toEqual([['DC-MOI', '10/3'], ['DC-MOI', '10/3'], ['DC-KHAC', '10/3']]);
  expect(sim.rows('NhatKy').find((r) => r.hanh_dong === 'dungcu.gop').chi_tiet).toContain('T-CU');
  const due = sim.call('kehoach.due', {}, USERS.ntn);
  expect(due.ok).toBe(true);
  expect(JSON.stringify(due.data)).not.toContain('T-CU');
});

test('Một dụng cụ bị ghi hai lần trong biên bản: đối chiếu, xác nhận riêng rồi gộp', async ({ page }) => {
  const sim = mergeSim();
  await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZLH/DC-MOI');
  const panel = page.locator('[data-detail]');
  await panel.getByRole('button', { name: 'Gộp dụng cụ trùng' }).click();
  const form = panel.locator('[data-form="merge"]');
  await form.getByLabel('Dụng cụ trùng với T-MOI').selectOption('DC-KHAC');
  await expect(form).toContainText('Hai mã cùng có trong biên bản 2/BBTN');
  const dup = form.getByLabel(/một dụng cụ bị ghi hai lần/);
  const submit = form.getByRole('button', { name: 'Gộp dụng cụ' });
  await expect(submit).toBeEnabled();
  if (process.env.GOP_SHOT) await dup.scrollIntoViewIfNeeded().then(() => page.screenshot({ path: `${process.env.GOP_SHOT}-trung-${test.info().project.name}.png` }));
  // Chưa đánh dấu ô riêng thì không gộp được, kể cả gọi thẳng máy chủ.
  await form.getByLabel(/Tôi xác nhận/).check();
  await submit.click();
  await expect(dup).toBeFocused();
  const ids = { giu_id: 'DC-MOI', bo_id: 'DC-KHAC', xac_nhan: true };
  expect(sim.call('dungcu.gop', ids, USERS.ntn).ok).toBe(false);
  expect(sim.rows('KetQua')).toHaveLength(3);
  // Đổi sang mã không trùng biên bản thì ô xác nhận riêng biến mất.
  await form.getByLabel('Dụng cụ trùng với T-MOI').selectOption('DC-CU');
  await expect(form.getByRole('status')).toContainText('1 kết quả thí nghiệm');
  await expect(dup).toHaveCount(0);
  await form.getByLabel('Dụng cụ trùng với T-MOI').selectOption('DC-KHAC');
  await dup.check();
  await form.getByLabel(/Tôi xác nhận/).check();
  await submit.click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã gộp T-KHAC vào T-MOI.');
  await expect(panel).toContainText('Bỏ dòng ghi trùng trong biên bản 2/BBTN');
  expect(sim.rows('KetQua').map((k) => [k.id, k.dung_cu_id])).toEqual([['KQ-1', 'DC-CU'], ['KQ-2', 'DC-MOI']]);
  expect(sim.rows('DungCu').some((t) => t.id === 'DC-KHAC')).toBe(false);
  expect(sim.rows('NhatKy').find((r) => r.hanh_dong === 'dungcu.gop.ghitrung').chi_tiet).toContain('KQ-3');
});

test('Xóa dụng cụ ghi nhầm: cần lý do và xác nhận, dụng cụ thật thì chặn', async ({ page }) => {
  const sim = mergeSim();
  await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZLH/DC-KHAC');
  const panel = page.locator('[data-detail]');
  await panel.getByRole('button', { name: 'Xóa dụng cụ ghi nhầm' }).click();
  const form = panel.locator('[data-form="delete"]');
  await expect(form).toContainText('2/BBTN');
  await form.getByLabel(/Lý do/).fill('Không có trong bản đã ký');
  await form.getByLabel(/Tôi đã đối chiếu/).check();
  if (process.env.GOP_SHOT) await page.screenshot({ path: `${process.env.GOP_SHOT}-xoa.png` });
  const xoa = { id: 'DC-KHAC', ly_do: 'x', xac_nhan: true };
  expect(sim.call('dungcu.xoa', xoa, USERS.ql).ok).toBe(false);
  expect(sim.call('dungcu.xoa', { ...xoa, xac_nhan: false }, USERS.ntn).ok).toBe(false);
  expect(sim.call('dungcu.xoa', { ...xoa, ly_do: ' ' }, USERS.ntn).ok).toBe(false);
  await form.getByRole('button', { name: 'Xóa T-KHAC' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã xóa T-KHAC.');
  await expect(panel).not.toHaveAttribute('data-open', 'true');
  expect(sim.rows('DungCu').some((t) => t.id === 'DC-KHAC')).toBe(false);
  expect(sim.rows('KetQua').map((k) => k.id)).toEqual(['KQ-1', 'KQ-2']);
  expect(sim.rows('NhatKy').filter((r) => /^dungcu\.xoa/.test(r.hanh_dong)).map((r) => r.chi_tiet).join()).toContain('KQ-3');
  // Dụng cụ có trong hai biên bản là dụng cụ thật.
  sim.insert('KetQua', [{ id: 'KQ-4', bien_ban_id: 'BB-CU', dung_cu_id: 'DC-MOI', ket_qua: 'dat' }]);
  const r = sim.call('dungcu.xoa', { ...xoa, id: 'DC-MOI' }, USERS.ntn);
  expect(r.ok).toBe(false);
  expect(JSON.stringify(r)).toContain('2 biên bản');
});

test('Gộp: chặn cùng biên bản, sai quyền, chưa xác nhận; đăng ký trùng tính lại số lượng', async ({ page }) => {
  const sim = mergeSim({ dong_ro: 1.3 });
  await openAs(page, sim, 'ntn', '#/thiet-bi/%C4%90ZLH/DC-MOI');
  await page.getByRole('button', { name: 'Gộp dụng cụ trùng' }).click();
  const form = page.locator('[data-form="merge"]');
  await form.getByLabel('Dụng cụ trùng với T-MOI').selectOption('DC-KHAC');
  await expect(form.getByRole('alert')).toContainText('Hai mã cùng có trong biên bản 2/BBTN với dòng rò khác nhau');
  await expect(form.getByRole('button', { name: 'Gộp dụng cụ' })).toBeDisabled();

  const ids = { giu_id: 'DC-MOI', bo_id: 'DC-CU' };
  expect(sim.call('dungcu.gop', { ...ids, xac_nhan: true }, USERS.ql).ok).toBe(false);
  expect(sim.call('dungcu.gop.xem', ids, USERS.ql).ok).toBe(false);
  expect(sim.call('dungcu.gop', ids, USERS.ntn).ok).toBe(false);
  expect(sim.rows('DungCu').some((t) => t.id === 'DC-CU')).toBe(true);

  const y = new Date().getFullYear() + 1;
  sim.call('dot.save', { ten: `Đợt G.${y}`, tu_ngay: `${y}-06-01`, den_ngay: `${y}-06-20`, han_dang_ky: `${y}-05-15`, trang_thai: 'mo' }, USERS.admin);
  const dot = sim.rows('DotTN')[0].id;
  for (const ma of ['T-CU', 'T-MOI', 'T-KHAC']) expect(sim.call('dangkydc.add', { dot_id: dot, don_vi_ql: 'ĐZLH', item: { loai: 'THAM', ma_hieu: ma } }, USERS.ql).ok).toBe(true);
  const r = sim.call('dungcu.gop', { ...ids, xac_nhan: true }, USERS.ntn);
  expect(r.ok).toBe(true);
  expect(sim.rows('DangKyDC').map((d) => d.ma_hieu)).toEqual(['T-MOI', 'T-KHAC']);
  expect(sim.rows('DangKy').find((d) => d.loai === 'THAM').so_luong).toBe(2);
  // File đăng ký còn ghi mã cũ: nhận đúng dụng cụ đã gộp, báo trùng khi có cả hai mã.
  const imp = (...ma) => sim.call('dangky.import', { dot_id: dot, dry_run: true, rows: ma.map((m) => ({ don_vi_ql: 'ĐZLH', loai: 'THAM', ma_hieu: m })) }, USERS.ql);
  expect(imp('t-cu').data).toMatchObject({ them: 0, so_loi: 0, ma_cu: [{ cu: 't-cu', moi: 'T-MOI' }] });
  expect(imp('T-MOI', 'T-CU').data.errors[0]).toContain('cùng một dụng cụ');
  // Đã gộp rồi thì gộp lại báo lỗi, không hỏng dữ liệu.
  expect(sim.call('dungcu.gop', { ...ids, xac_nhan: true }, USERS.ntn).ok).toBe(false);
});

test('Người quản lý DCAT đổi mã hiệu: giữ hạn, đăng ký đổi theo, mã cũ vẫn tra được', async ({ page }) => {
  const sim = mergeSim();
  const y = new Date().getFullYear() + 1;
  sim.call('dot.save', { ten: `Đợt G.${y}`, tu_ngay: `${y}-06-01`, den_ngay: `${y}-06-20`, han_dang_ky: `${y}-05-15`, trang_thai: 'mo' }, USERS.admin);
  const dot = sim.rows('DotTN')[0].id;
  sim.call('dangkydc.add', { dot_id: dot, don_vi_ql: 'ĐZLH', item: { loai: 'THAM', ma_hieu: 'T-MOI' } }, USERS.ql);
  const before = sim.rows('DungCu').find((t) => t.id === 'DC-MOI');
  await openAs(page, sim, 'ql', '#/thiet-bi/%C4%90ZLH/DC-MOI');
  const panel = page.locator('[data-detail]');
  await expect(panel.getByRole('button', { name: 'Gộp dụng cụ trùng' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Đổi mã hiệu' }).click();
  await panel.getByLabel('Mã hiệu mới').fill('T-KHAC');
  await panel.getByRole('button', { name: 'Lưu mã mới' }).click();
  await expect(panel.getByRole('alert')).toContainText('Đơn vị đã có dụng cụ mã T-KHAC');
  await panel.getByLabel('Mã hiệu mới').fill('T-2027');
  await panel.getByRole('button', { name: 'Lưu mã mới' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã đổi mã T-MOI thành T-2027.');
  await expect(panel.locator('.tool-detail-dl')).toContainText('T-MOI');
  const after = sim.rows('DungCu').find((t) => t.id === 'DC-MOI');
  expect(after).toMatchObject({ ma_hieu: 'T-2027', trang_thai: 'dang_dung', ngay_tn_tiep: before.ngay_tn_tiep });
  expect(sim.rows('DangKyDC')).toMatchObject([{ id: `${dot}|ĐZLH|T-2027`, ma_hieu: 'T-2027', dung_cu_id: 'DC-MOI' }]);
  await panel.getByRole('button', { name: 'Đóng chi tiết' }).click();
  await page.getByLabel('Tìm kiếm').fill('t-moi');
  await expect(page.locator('[data-tool-id="DC-MOI"]')).toBeVisible();
  expect(sim.call('dungcu.doima', { id: 'DC-E2E-05', ma_hieu_moi: 'X' }, USERS.ql).ok).toBe(false);
});

test('Lịch sử thay đổi của dụng cụ: ghi giá trị cũ, mới và người sửa', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ql', '#/thiet-bi/%C4%90ZLH/DC-E2E-01');
  const panel = page.locator('[data-detail]');
  const history = panel.locator('.tool-history');
  await panel.getByRole('button', { name: 'Sửa thông tin' }).click();
  await panel.getByLabel('Số seri').fill('A15');
  await panel.getByLabel('Vị trí').fill('Tủ số 2');
  await panel.getByLabel('Ghi chú').fill('Kiểm kê');
  await panel.getByRole('button', { name: 'Lưu' }).click();
  await expect(history.locator('li')).toHaveCount(1);
  await expect(history).toContainText('Vị trí: Kho thử → Tủ số 2; Số seri: (trống) → A15. Kiểm kê');
  await expect(history).toContainText('Người ghi: Quản Lý Lâm Hà');
  // Đổi mã sau đó: đứng trên cùng.
  await panel.getByRole('button', { name: 'Đổi mã hiệu' }).click();
  await panel.getByLabel('Mã hiệu mới').fill('G-MA-MOI');
  await panel.getByRole('button', { name: 'Lưu mã mới' }).click();
  await expect(history.locator('li')).toHaveCount(2);
  await expect(history.locator('li').first()).toContainText('Đổi mã G26.5-E2E-01 → G-MA-MOI');
  // Lưu mà không đổi gì thì không thêm dòng.
  await panel.getByRole('button', { name: 'Sửa thông tin' }).click();
  await panel.getByRole('button', { name: 'Lưu' }).click();
  await expect(panel.locator('[data-form="tool"]')).toHaveCount(0);
  await expect(history.locator('li')).toHaveCount(2);
});
