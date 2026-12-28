// Dụng cụ (thêm, báo hư hỏng), kế hoạch (đợt, đăng ký theo phạm vi), Tổng quan và xuất Excel.
import PizZip from 'pizzip';
import { test, expect, openAs, seededSim, USERS } from './helpers.js';

test('thêm dụng cụ: hiện sẵn đơn vị đang chọn, chưa chọn thì phải chọn', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ntn', '#/thiet-bi');
  const add = page.getByRole('button', { name: 'Thêm dụng cụ' });
  const unit = page.locator('[data-form="tool"] select[name="don_vi_ql"]');
  await add.click();
  await expect(unit).toHaveValue('');
  await page.locator('.tool-filters select[name="donVi"]').selectOption('ĐZKN');
  await add.click();
  await expect(unit).toHaveValue('ĐZKN');
  const f = page.locator('[data-form="tool"]');
  await f.getByLabel('Loại').selectOption('UNG');
  await f.getByLabel('Mã hiệu').fill('U-KN-SAN');
  await f.getByRole('button', { name: 'Lưu' }).click();
  await expect.poll(() => sim.rows('DungCu').find((t) => t.ma_hieu === 'U-KN-SAN')?.don_vi_ql).toBe('ĐZKN');
});

test('thêm dụng cụ và báo hư hỏng', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ntn', '#/thiet-bi');
  await page.getByRole('button', { name: 'Thêm dụng cụ' }).click();
  const f = page.locator('[data-form="tool"]');
  await f.getByLabel('Đơn vị').selectOption('ĐZKN');
  await f.getByLabel('Loại').selectOption('UNG');
  await f.getByLabel('Mã hiệu').fill('U26.5-KN-09');
  await f.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByRole('heading', { name: 'U26.5-KN-09' })).toBeVisible();
  // Trùng mã trong cùng đơn vị bị từ chối.
  expect(sim.call('dungcu.save', { don_vi_ql: 'ĐZKN', loai: 'UNG', ma_hieu: 'u26.5-kn-09' }, USERS.ntn).ok).toBe(false);

  await page.getByRole('button', { name: 'Báo hư hỏng' }).click();
  const c = page.locator('[data-form="change"]');
  await c.getByLabel(/Ghi chú/).fill('Rách cổ ủng');
  await c.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Đã ghi biến động.')).toBeVisible();
  const t = sim.rows('DungCu').find((x) => x.ma_hieu === 'U26.5-KN-09');
  expect(t.trang_thai).toBe('hu_hong');
  expect(sim.rows('BienDong').filter((b) => b.dung_cu_id === t.id).map((b) => b.loai).sort()).toEqual(['cap_moi', 'hu_hong']);

  await page.goto('/#/');
  await expect(page.locator('.kpi-broken .kpi-value')).toHaveText('1');

  // Bấm mã dụng cụ trong thẻ "Hạn thí nghiệm" mở thẳng chi tiết dụng cụ; nút X đóng lại.
  const first = page.locator('.dash-due a').first();
  const ma = (await first.textContent()).trim();
  await first.click();
  await expect(page.getByRole('heading', { name: ma, level: 2 })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng chi tiết' }).click();
  await expect(page.locator('[data-detail]')).not.toHaveAttribute('data-open', 'true');
});

test('lập đợt thí nghiệm, đơn vị đăng ký trong phạm vi của mình', async ({ browser }) => {
  const sim = seededSim();
  const ntn = await (await browser.newContext()).newPage();
  await openAs(ntn, sim, 'ntn', '#/ke-hoach');
  // Dụng cụ đến hạn: găng hạn 04/12/2026 đã quá hạn.
  await expect(ntn.getByText('G26.5-E2E-01').first()).toBeVisible();
  await ntn.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await ntn.getByRole('button', { name: 'Thêm đợt thí nghiệm' }).click();
  const year = new Date().getFullYear() + 1;
  const d = ntn.locator('[data-form="dot"]');
  await d.getByLabel('Tên đợt').fill(`Đợt E2E.${year}`);
  await d.getByLabel('Bắt đầu', { exact: true }).fill(`${year}-06-01`);
  await d.getByLabel('Kết thúc').fill(`${year}-06-20`);
  await d.locator('[name="han_dang_ky"]').fill(`${year}-05-15`);
  await d.getByRole('button', { name: 'Lưu đợt' }).click();
  await expect(ntn.getByRole('cell', { name: `Đợt E2E.${year}` })).toBeVisible();
  const dot = sim.rows('DotTN')[0];
  await ntn.close();

  const ql = await (await browser.newContext()).newPage();
  await openAs(ql, sim, 'ql', '#/ke-hoach');
  await ql.getByRole('tab', { name: 'Đợt thí nghiệm và đăng ký' }).click();
  await ql.getByRole('button', { name: 'Đăng ký' }).click();
  const forms = ql.locator('[data-form="dangky"]');
  await expect(forms).toHaveCount(1); // chỉ đơn vị của mình
  await forms.getByLabel('Găng cách điện: số lượng thí nghiệm').fill('2');
  await forms.getByLabel('Găng cách điện: bổ sung mới').fill('1');
  await forms.getByRole('button', { name: /Lưu đăng ký/ }).click();
  await expect(ql.locator('.kh-dk').getByText(/Đã đăng ký: Quản Lý Lâm Hà/)).toBeVisible();
  const dk = sim.rows('DangKy').filter((r) => r.dot_id === dot.id);
  // Ủng, bút được điền sẵn theo số dụng cụ đến hạn; găng theo số người dùng nhập.
  expect(dk.every((r) => r.don_vi_ql === 'ĐZLH')).toBe(true);
  expect(dk.find((r) => r.loai === 'GANG')).toMatchObject({ so_luong: 2, bo_sung: 1 });
  // Đăng ký thay đơn vị khác bị chặn ở máy chủ.
  expect(sim.call('dangky.save', { dot_id: dot.id, don_vi_ql: 'ĐZKN', rows: [{ loai: 'GANG', so_luong: 5 }] }, USERS.ql).ok).toBe(false);
  await ql.close();
});

test('Tổng quan lọc theo đơn vị và xuất Excel', async ({ page }) => {
  const sim = seededSim();
  // Thay hộp "Lưu thành" bằng bản giả giữ lại các byte được ghi.
  await page.addInitScript(() => {
    window.__saved = [];
    window.showSaveFilePicker = async (o) => ({
      name: o.suggestedName,
      createWritable: async () => ({ write: async (b) => { window.__saved.push({ name: o.suggestedName, bytes: Array.from(new Uint8Array(b)) }); }, close: async () => {} })
    });
  });
  await openAs(page, sim, 'admin', '#/');
  await expect(page.locator('.kpi-total .kpi-value')).toHaveText('6');
  // Thanh giá treo mũ: mỗi đơn vị có dụng cụ là một chiếc mũ, bấm vào mở thiết bị của đơn vị.
  await expect(page.locator('.rack-unit')).toHaveCount(2);
  await expect(page.locator('.rack-unit').first()).toHaveAttribute('href', /#\/thiet-bi\//);
  // Header: tài khoản và hướng dẫn.
  await page.getByRole('button', { name: /^Tài khoản/ }).click();
  await expect(page.locator('#tb-pop-user')).toContainText('admin@example.com');
  await page.getByRole('button', { name: 'Hướng dẫn sử dụng' }).click();
  await expect(page.locator('#tb-pop-user')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Hướng dẫn sử dụng đầy đủ' })).toHaveAttribute('href', '#/huong-dan');
  // Hướng dẫn của trang đang mở hiện ngay trong app, không rời trang.
  await page.locator('#tb-pop-help .tb-link-ctx').click();
  await expect(page.locator('.gd-dlg')).toBeVisible();
  await expect(page.locator('.gd-dlg h2')).toHaveText('Tổng quan và thống kê');
  await expect(page.locator('.gd-dlg img').first()).toBeVisible();
  await page.locator('.gd-dlg').getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.locator('.gd-dlg')).toBeHidden();
  await expect(page.locator('.kpi-total .kpi-value')).toHaveText('6');
  await page.keyboard.press('Escape');
  await page.locator('select[name="donVi"]').selectOption('ĐZKN');
  await expect(page.locator('.kpi-total .kpi-value')).toHaveText('2');
  await page.getByRole('button', { name: 'Xuất Excel' }).click();
  await expect.poll(() => page.evaluate(() => window.__saved.length)).toBe(1);
  const saved = await page.evaluate(() => window.__saved[0]);
  expect(saved.name).toMatch(/^Thong_ke_DCAT_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const zip = new PizZip(Buffer.from(saved.bytes));
  const wb = zip.file('xl/workbook.xml').asText();
  expect(wb).toContain('Tổng quan');
  expect(wb).toContain('Danh sách không đạt');
  expect(zip.file('xl/worksheets/sheet1.xml').asText()).toContain('Đội QLVH ĐZ Krông Nô');
});

test('đổi mã đơn vị quản lý: trùng thì chặn, đổi được thì cập nhật mọi dữ liệu liên quan', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'admin', '#/quan-tri');
  await page.getByRole('tab', { name: 'Danh mục' }).click();
  const row = page.locator('.catalog-table tr', { has: page.getByRole('cell', { name: 'ĐZLH', exact: true }) });
  await row.getByRole('button', { name: 'Sửa' }).click();
  const form = page.locator('[data-form="catalog"]');
  const ma = form.getByLabel('Mã', { exact: true });
  await expect(ma).toBeEditable();
  // Trùng mã đơn vị khác (không phân biệt hoa thường): cảnh báo, không cho lưu.
  await ma.fill('đzkn');
  await expect(form.locator('[data-ma-note]')).toContainText('Mã ĐZKN đã có');
  await expect(form.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  await ma.fill('LH01');
  await expect(form.locator('[data-ma-note]')).toContainText('Sẽ đổi mã ĐZLH thành LH01');
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.locator('.catalog-notice')).toContainText('Đã đổi mã đơn vị ĐZLH thành LH01');
  expect(sim.rows('DonViQL').map((u) => u.ma)).toContain('LH01');
  expect(sim.rows('DonViQL').map((u) => u.ma)).not.toContain('ĐZLH');
  expect(sim.rows('DungCu').filter((d) => d.don_vi_ql === 'LH01')).toHaveLength(4);
  expect(sim.rows('DungCu').some((d) => d.don_vi_ql === 'ĐZLH')).toBe(false);
  expect(sim.rows('PhanCong').some((r) => r.don_vi_ql === 'LH01')).toBe(true);
  expect(sim.rows('Users').find((u) => u.email === 'ql@example.com').don_vi_ql).toBe('LH01');
  // Thêm mới trùng mã: chặn ngay khi gõ, máy chủ cũng từ chối.
  await page.getByRole('button', { name: 'Thêm đơn vị quản lý' }).click();
  await form.getByLabel('Mã', { exact: true }).fill('lh01');
  await expect(form.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  const r = JSON.parse(sim.post(JSON.stringify({ action: 'donviql.save', idToken: (await page.evaluate(() => sessionStorage.getItem('qldcat.idToken'))), payload: { ma: 'lh01', ten: 'Trùng', truc_thuoc: 'TTĐLĐ', isNew: true } })));
  expect(r.ok).toBe(false);
  expect(r.error.message).toContain('đã có');
});
