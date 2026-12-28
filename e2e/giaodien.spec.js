// Admin chọn giao diện chung (Cổ điển / Tem kiểm định); người dùng khác mở app thấy giao diện đã chọn.
import { test, expect, openAs, seededSim } from './helpers.js';

test('admin đổi giao diện, mọi người dùng thấy giao diện mới', async ({ page, browser }) => {
  const sim = seededSim();
  const bad = sim.call('cauhinh.save', { gia_tri: { giao_dien: 'khac' } });
  expect(bad.ok).toBe(false);
  expect(bad.error.code).toBe('VALIDATION');

  // Mặc định: Cổ điển.
  await openAs(page, sim, 'admin', '#/quan-tri');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'co_dien');
  const phone = page.viewportSize().width <= 760;
  if (!phone) await expect(page.locator('.sidebar .brand')).toBeVisible();

  await page.getByRole('tab', { name: 'Giao diện' }).click();
  await page.getByText('Tem kiểm định', { exact: true }).click();
  await page.getByRole('button', { name: 'Lưu giao diện' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'tem');
  // Vẽ lại xong vẫn ở tab Giao diện, đánh dấu giao diện đang dùng.
  await expect(page.getByRole('tab', { name: 'Giao diện' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.gd-opt', { hasText: 'Tem kiểm định' }).getByText('Đang dùng')).toBeVisible();
  expect(sim.rows('CauHinh').find((r) => r.khoa === 'giao_dien').gia_tri).toBe('tem');

  // Người khác, trình duyệt khác: nhận giao diện từ máy chủ.
  const ctx = await browser.newContext({ viewport: page.viewportSize() });
  const other = await ctx.newPage();
  await openAs(other, sim, 'ql', '#/');
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'tem');
  await expect(other.locator('.kpi-row.tags')).toBeVisible();
  if (!phone) await expect(other.locator('.sidebar .brand')).toBeHidden();
  await ctx.close();
});

test('giao diện Nổi mềm: quá hạn đứng đầu, không tràn ngang trên máy tính và điện thoại', async ({ page }) => {
  const sim = seededSim();
  expect(sim.call('cauhinh.save', { gia_tri: { giao_dien: 'mem' } }).ok).toBe(true);
  await openAs(page, sim, 'admin', '#/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'mem');
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    for (const hash of ['#/', '#/thiet-bi', '#/ke-hoach', '#/ban-hanh', '#/tieu-chuan', '#/quan-tri', '#/gioi-thieu', '#/huong-dan']) {
      await page.goto('/' + hash);
      if (hash !== '#/huong-dan') await expect(page.locator('#page-content')).not.toContainText('Đang tải', { timeout: 10_000 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${hash} ở ${w}px`).toBeLessThanOrEqual(0);
    }
  }
  await page.goto('/#/');
  const alert = await page.locator('.dash-alert').boundingBox();
  const kpi = await page.locator('.kpi-row').boundingBox();
  expect(alert.y).toBeLessThan(kpi.y);
});
