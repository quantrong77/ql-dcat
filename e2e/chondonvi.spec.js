// Ô chọn đơn vị có tìm kiếm trên các trang.
import { test, expect, openAs, searchUnit, seededSim } from './helpers.js';

test('Lọc theo đơn vị bằng cách gõ: không dấu, bàn phím, xóa chữ là bỏ lọc', async ({ page }) => {
  await openAs(page, seededSim(), 'admin', '#/thiet-bi');
  const box = page.getByRole('combobox', { name: 'Đơn vị', exact: true });
  await box.click();
  expect(await page.locator('.us [role="option"]').count()).toBeGreaterThan(5);
  await expect(page.locator('.us .ucb-grp').first()).toBeVisible();
  await box.pressSequentially('krong');
  await expect(page.locator('.us [role="option"]')).toHaveCount(1);
  await box.press('Enter');
  await expect(box).toHaveValue('Đội QLVH ĐZ Krông Nô');
  await expect(box).toBeFocused();
  await expect(page).toHaveURL(/thiet-bi\/%C4%90ZKN$/);
  await expect(page.locator('.cab')).toContainText('G26.5-KN-01');
  // Chữ không khớp đơn vị nào: rời ô thì trả lại đơn vị đang chọn.
  await box.fill('khong co don vi nay');
  await expect(page.locator('.us .ucb-empty')).toBeVisible();
  await box.press('Tab');
  await expect(box).toHaveValue('Đội QLVH ĐZ Krông Nô');
  await box.fill('');
  await box.press('Tab');
  await expect(box).toHaveValue('');
  await expect(page).toHaveURL(/thiet-bi$/);
  await expect(page.locator('.tool-table')).toContainText('G26.5-E2E-01');
});

test('Các trang có lọc đơn vị đều tìm được', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'admin', '#/');
  for (const h of ['#/', '#/ke-hoach', '#/ban-hanh', '#/ra-doi-ma']) {
    await page.goto('/' + h);
    await searchUnit(page, 'lam ha', 'ĐZLH');
    await expect(page.getByRole('combobox', { name: 'Đơn vị', exact: true }), h).toHaveValue('Đội QLVH ĐZ Lâm Hà');
    await expect(page.locator('select[data-units]').first(), h).toHaveValue('ĐZLH');
  }
});

test('Điều chuyển: bắt buộc chọn đơn vị nhận, tìm bằng mã đơn vị', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'admin', '#/thiet-bi/%C4%90ZLH/DC-E2E-01');
  await page.getByRole('button', { name: 'Điều chuyển' }).click();
  const form = page.locator('[data-form="change"]');
  await form.getByRole('button', { name: 'Lưu' }).click();
  const box = form.getByRole('combobox', { name: 'Đơn vị nhận' });
  await expect(box).toBeFocused();
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await searchUnit(form, 'dzkn', 'ĐZKN', 'Đơn vị nhận');
  await form.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.locator('.tool-notice')).toContainText('Đã ghi điều chuyển sang');
  expect(sim.rows('DungCu').find((t) => t.id === 'DC-E2E-01').don_vi_ql).toBe('ĐZKN');
  // Người dùng chỉ có một đơn vị: ô chọn thường, không cần tìm.
  await openAs(page, sim, 'ql', '#/ke-hoach');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Đơn vị', exact: true }).locator('option')).toHaveCount(2);
  await expect(page.locator('.us')).toHaveCount(0);
});

test('Ô nằm sát đáy màn hình: danh sách vẫn hiện trong màn hình khi gõ', async ({ page }) => {
  await openAs(page, seededSim(), 'admin', '#/quan-tri');
  await page.getByRole('button', { name: /Thêm người dùng/ }).click();
  await page.getByRole('combobox', { name: 'Đơn vị quản lý' }).fill('phan');
  await expect(page.locator('.us .ucb-list:visible [role="option"]').first()).toBeInViewport({ ratio: 1 });
  const bottom = () => page.locator('.us .ucb-list:visible').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight - 40);
  await expect.poll(bottom).toBe(true);
});
