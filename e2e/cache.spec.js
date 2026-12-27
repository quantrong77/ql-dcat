// Nhớ dữ liệu và tải trước: máy chủ chậm (giả 1,5 giây mỗi yêu cầu) mà chuyển trang vẫn hiện ngay.
import { test, expect, openAs, seededSim } from './helpers.js';

const LAG = 1500;
const settled = async (page) => {
  await expect(page.locator('#page-content')).not.toBeEmpty();
  await expect(page.locator('#page-content .skel-bar')).toHaveCount(0, { timeout: 8000 });
};

test('chuyển trang dùng dữ liệu đã nhớ và đã tải trước', async ({ page }) => {
  const sim = seededSim();
  const calls = await openAs(page, sim, 'admin', '#/');
  // Máy chủ chậm cho mọi yêu cầu sau khi mở trang.
  await page.route('**/*', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, LAG));
    await route.fallback();
  });
  await settled(page);
  // Lúc rảnh, phần mềm tự tải trước Thiết bị, Kế hoạch, Biên bản.
  await expect.poll(() => calls.includes('batch') || calls.includes('dungcu.list'), { timeout: 10000 }).toBe(true);
  await page.waitForTimeout(LAG + 500);

  const before = calls.length;
  for (const hash of ['#/thiet-bi', '#/ke-hoach', '#/']) {
    const t0 = Date.now();
    await page.evaluate((h) => { location.hash = h; }, hash);
    await settled(page);
    expect(Date.now() - t0, `mở ${hash}`).toBeLessThan(LAG);
  }
  expect(calls.length).toBe(before);
});

test('rê chuột vào menu thì tải trước trang đó', async ({ page }) => {
  const sim = seededSim();
  const calls = await openAs(page, sim, 'admin', '#/gioi-thieu');
  await expect(page.locator('#page-content')).not.toBeEmpty();
  const link = page.locator('a[href="#/tieu-chuan"]').first();
  test.skip(!(await link.isVisible()), 'menu Tiêu chuẩn không hiện ở khung này');
  const n = calls.length;
  await link.hover();
  await expect.poll(() => calls.length).toBeGreaterThan(n);
});
