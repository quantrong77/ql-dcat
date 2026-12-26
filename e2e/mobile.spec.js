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
  const phone = page.viewportSize().width <= 760;
  if (phone) {
    // Giao diện thẻ: header gọn, không có thanh menu dưới và thanh khẩu hiệu.
    await expect(page.locator('[data-ent-done]')).toHaveText('0/1');
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('.tb-mq')).toBeHidden();
    await expect(page.getByRole('textbox', { name: /R trước/ })).toHaveAttribute('inputmode', 'decimal');
    await page.getByRole('textbox', { name: /R trước/ }).fill('6,2');
    await page.getByRole('group', { name: 'Kết quả G26.5-KN-01' }).getByRole('button', { name: 'Đạt', exact: true }).click();
    await expect(page.locator('[data-ent-done]')).toHaveText('1/1');
    await expect(page.locator('.ent-actions').getByRole('button', { name: 'Hoàn tất, trình ký' })).toBeVisible();
    await page.locator('.ent-actions').getByRole('button', { name: 'Lưu nháp' }).click();
    await expect(page.getByText('Đã lưu nháp.')).toBeVisible();
    await expect(page.locator('[data-ent-save]')).toHaveText(/^Đã lưu/);
  } else {
    // Màn hình rộng: bảng như cũ.
    await expect(page.getByText('1 dụng cụ · 0 đạt · 0 không đạt · 1 chưa nhập')).toBeVisible();
    await page.locator('input[data-i="0"][name="r_truoc"]').fill('6,2');
    await page.getByLabel('Kết quả G26.5-KN-01').selectOption('dat');
    await page.getByRole('button', { name: 'Lưu nháp' }).click();
    await expect(page.getByText('Đã lưu nháp.')).toBeVisible();
    await expect(page.locator('[data-tb-save]')).toHaveText(/^Đã lưu/);
  }
  // Không có thanh cuộn ngang trên điện thoại.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  // Về danh sách (điện thoại): header đầy đủ hiện lại, nút tài khoản bấm được.
  if (phone) {
    await page.getByRole('link', { name: 'Về danh sách biên bản' }).click();
    await expect(page.locator('.sidebar')).toBeVisible();
  }
  await page.getByRole('button', { name: /^Tài khoản/ }).click();
  await expect(page.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
  await page.keyboard.press('Escape');
  const kq = sim.rows('KetQua');
  expect(kq).toHaveLength(1);
  expect(kq[0]).toMatchObject({ dung_cu_id: 'DC-E2E-05', ket_qua: 'dat', r_truoc: '6,2' });
});
