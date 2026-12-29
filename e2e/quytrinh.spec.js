// Quy trình 4 bước trên header: theo thứ tự tab, đổi theo tab đang mở.
import { test, expect, openAs, seededSim } from './helpers.js';

test('header hiện bước của tab đang mở, bấm bước để chuyển trang', async ({ page }) => {
  const phone = page.viewportSize().width <= 760;
  await openAs(page, seededSim(), 'ntn', '#/');
  const flow = page.locator('.tb-flow');
  await expect(page.locator('.tb-title')).toHaveText('Tổng quan');
  await expect(flow).toHaveCount(0);

  await page.locator('.nav').getByRole('link', { name: 'Kế hoạch' }).click();
  await expect(page.locator('.tb-sub')).toContainText('Bước 2/4: dụng cụ đến hạn');
  if (phone) { await expect(flow).toBeHidden(); return; }
  await expect(flow.locator('.tb-step-name')).toHaveText(['Thiết bị', 'Kế hoạch', 'Hiện trường', 'Ban hành']);
  await expect(flow.locator('[aria-current="step"]')).toHaveText('2Kế hoạch');

  await flow.getByRole('link', { name: 'Hiện trường' }).click();
  await expect(page).toHaveURL(/hien-truong/);
  await expect(flow.locator('[aria-current="step"]')).toHaveText('3Hiện trường');
  await expect(page.locator('.nav [aria-current="page"]')).toHaveText('Hiện trường');

  await page.evaluate(() => { location.hash = '#/giay-cn'; });
  await expect(flow.locator('[aria-current="step"]')).toHaveText('4Ban hành');
  await expect(page.locator('.tb-sub')).toContainText('Bước 4/4: Giấy chứng nhận');
});

test('các ô lọc rộng, cao bằng nhau ở mọi trang; bảng có dòng xen kẽ', async ({ page }) => {
  test.skip(page.viewportSize().width <= 760, 'điện thoại dùng bảng lọc trượt');
  await openAs(page, seededSim(), 'admin', '#/tieu-chuan');
  for (const hash of ['#/', '#/thiet-bi', '#/ke-hoach', '#/ban-hanh', '#/giay-cn', '#/quan-tri']) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    const bar = page.locator('.tool-filters, .dash-filters, .admin-filters').first();
    await expect(bar).toBeVisible();
    const sizes = await bar.locator('select:not(.us-select), .us-in, input[type="search"], input[data-df]').evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
    expect(new Set(sizes).size, `${hash}: ${sizes}`).toBe(1);
  }
  const bg = (n) => page.locator('.admin-table tbody tr').nth(n).evaluate((e) => getComputedStyle(e).backgroundColor);
  await expect(page.locator('.admin-table tbody tr').nth(2)).toBeVisible();
  expect(await bg(1)).not.toBe(await bg(0));
  expect(await bg(2)).toBe(await bg(0));
});
