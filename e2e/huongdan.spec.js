// Hướng dẫn sử dụng hiển thị trong app: trang đầy đủ có mục lục, mở thẳng một mục, ảnh minh họa tải được.
import { test, expect } from '@playwright/test';
import { openAs, seededSim } from './helpers.js';

test('trang Hướng dẫn sử dụng: mục lục, mở thẳng một mục, ảnh hiện được', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ql', '#/gioi-thieu');
  await page.getByRole('link', { name: 'Xem hướng dẫn sử dụng đầy đủ' }).click();
  await expect(page).toHaveURL(/#\/huong-dan$/);
  const doc = page.locator('.gd-doc');
  await expect(doc.locator('h1')).toContainText('Hướng dẫn sử dụng phần mềm');
  await expect(doc.locator('h2')).toHaveCount(10);
  const firstImg = doc.locator('img').first();
  await expect(firstImg).toBeVisible();
  expect(await firstImg.evaluate((i) => i.complete && i.naturalWidth > 0)).toBe(true);
  // Bấm mục lục: cuộn tới mục, địa chỉ đổi theo, không vẽ lại trang.
  await page.locator('.gd-toc').getByRole('link', { name: '9. Quản trị' }).click();
  await expect(page).toHaveURL(/#\/huong-dan\/9-/);
  await expect(doc.locator('h2', { hasText: '9. Quản trị' })).toBeInViewport();
  // Mở thẳng địa chỉ một mục.
  await page.goto('/#/huong-dan/' + encodeURIComponent('10-câu-hỏi-thường-gặp'));
  await expect(page.locator('.gd-doc h2', { hasText: '10. Câu hỏi thường gặp' })).toBeInViewport();
  if (process.env.GD_SHOTS) await page.screenshot({ path: `${process.env.GD_SHOTS}/gd-faq.png` });
  await page.goto('/#/huong-dan');
  await expect(page.locator('.gd-doc h1')).toBeVisible();
  if (process.env.GD_SHOTS) await page.screenshot({ path: `${process.env.GD_SHOTS}/gd-top.png` });
});
