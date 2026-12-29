// Rà dụng cụ nghi đổi mã: gợi ý mã mới cho dụng cụ quá hạn, sửa và gộp ngay trên một màn hình.
import { test, expect, openAs, USERS } from './helpers.js';
import { reviewSim } from './radoima.data.js';

test('Từ Tổng quan mở màn hình rà, gộp với mã được gợi ý, dụng cụ rời danh sách', async ({ page }) => {
  const sim = reviewSim();
  await openAs(page, sim, 'ntn', '#/');
  await page.getByRole('link', { name: 'Rà dụng cụ nghi đổi mã' }).click();
  const item = page.locator('.ra-item').first();
  await expect(item.locator('.ra-old')).toContainText('R-CU-07');
  // Mã chung biên bản (R-CHUNG-07) và mã khác số seri (R-SERI-07) không được gợi ý.
  await expect(item.locator('.ra-new .ra-code')).toHaveText(['R-MOI-07', 'R-MOI-08']);
  await expect(item.locator('.ra-new li').first()).toContainText('số seri');
  await item.getByRole('button', { name: 'Gộp với mã này: R-MOI-07, mã cũ R-CU-07' }).click();
  const form = page.locator('[data-form="merge"]');
  await expect(form.getByRole('radio', { name: 'R-MOI-07' })).toBeChecked();
  await expect(form.getByRole('status')).toContainText('còn 670 ngày');
  expect(sim.rows('DungCu').some((t) => t.id === 'RA-CU')).toBe(true); // chưa xác nhận thì chưa ghi
  await form.getByLabel(/Tôi xác nhận/).check();
  await form.getByRole('button', { name: 'Gộp dụng cụ' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã gộp R-CU-07 vào R-MOI-07.');
  await expect(page.locator('.ra-page')).not.toContainText('Có mã nghi trùng');
  await expect(page.locator('.tool-detail')).toBeHidden();
  expect(sim.rows('DungCu').some((t) => t.id === 'RA-CU')).toBe(false);
  expect(JSON.stringify(sim.call('kehoach.due', {}, USERS.ntn).data)).not.toContain('R-CU-07');
});

test('Sửa thông tin tại chỗ: danh sách tính lại gợi ý, chữ giống ngày giữ nguyên', async ({ page }) => {
  const sim = reviewSim();
  await openAs(page, sim, 'ntn', '#/ra-doi-ma/%C4%90ZLH');
  await expect(page.locator('.ra-item')).toHaveCount(3); // không có dụng cụ của đơn vị khác
  await page.locator('.ra-item').first().getByRole('button', { name: 'R-MOI-08', exact: true }).click();
  const panel = page.locator('[data-detail]');
  await panel.getByRole('button', { name: 'Sửa thông tin' }).click();
  await panel.getByLabel('Số seri').fill('7.8');
  await panel.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã lưu thông tin R-MOI-08.');
  await expect(page.locator('.ra-new .ra-code')).toHaveText(['R-MOI-07']); // seri khác nên hết bị nghi
  expect(sim.rows('DungCu').find((t) => t.id === 'RA-KHAC').so_seri).toBe('7.8');
  expect(sim.rows('DungCu').find((t) => t.id === 'RA-CU').so_seri).toBe('10/3');
  await panel.getByRole('button', { name: 'Đóng chi tiết' }).click();

  await page.getByRole('button', { name: 'Đổi mã hiệu R-CU-07' }).click();
  await panel.getByLabel('Mã hiệu mới').fill('R-DOI-07');
  await panel.getByRole('button', { name: 'Lưu mã mới' }).click();
  await expect(page.locator('.tool-notice')).toHaveText('Đã đổi mã R-CU-07 thành R-DOI-07.');
  await page.keyboard.press('Escape');
  await expect(page.locator('.ra-old .ra-code', { hasText: 'R-DOI-07' })).toBeFocused();
});

test('Người quản lý DCAT: chỉ thấy đơn vị mình, sửa được nhưng không gộp', async ({ page }) => {
  const sim = reviewSim();
  await openAs(page, sim, 'ql', '#/ra-doi-ma');
  await expect(page.locator('.ra-item')).toHaveCount(3);
  await expect(page.locator('.ra-page')).toContainText('nhờ người thí nghiệm gộp hai mã');
  await expect(page.getByRole('button', { name: /^Gộp/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sửa thông tin R-CU-07' })).toBeVisible();
  const r = sim.call('dungcu.nghidoima', {}, USERS.ql2);
  expect(r.data.map((x) => x.id)).toEqual(['DC-E2E-05']);
});
