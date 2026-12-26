// Trên điện thoại: người thí nghiệm mở trang Hiện trường, lập nháp, nhập kết quả, lưu.
import { test, expect, openAs, seededSim } from './helpers.js';

test('nhập kết quả hiện trường (điện thoại và màn hình rộng, không tràn ngang)', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ntn', '#/hien-truong');
  await expect(page.getByRole('heading', { name: 'Nhập kết quả hiện trường' })).toBeVisible();
  await page.getByRole('button', { name: 'Lập biên bản mới' }).click();
  const nf = page.locator('[data-form="new"]');
  await nf.getByLabel('Đơn vị quản lý').selectOption('ĐZKN');
  await nf.getByRole('button', { name: 'Tạo bản nháp' }).click();
  await expect(page.getByText('1 dụng cụ · 0 đạt · 0 không đạt · 1 chưa nhập')).toBeVisible();
  await page.getByLabel('Kết quả G26.5-KN-01').selectOption('dat');
  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(page.getByText('Đã lưu nháp.')).toBeVisible();
  await expect(page.locator('[data-tb-save]')).toHaveText(/^Đã lưu/);
  // Header thu gọn: nút hướng dẫn và tài khoản luôn bấm được.
  await page.getByRole('button', { name: /^Tài khoản/ }).click();
  await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await page.keyboard.press('Escape');
  // Không có thanh cuộn ngang trên điện thoại.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  const kq = sim.rows('KetQua');
  expect(kq).toHaveLength(1);
  expect(kq[0]).toMatchObject({ dung_cu_id: 'DC-E2E-05', ket_qua: 'dat' });
});
