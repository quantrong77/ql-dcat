// Trang Nạp biên bản cũ: các ô thông tin của mỗi biên bản không đè lên nhau ở mọi bề rộng.
import { test, expect, miniTemplate, openAs, seededSim } from './helpers.js';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

for (const theme of ['co_dien', 'tem', 'mem']) {
  test(`nạp biên bản cũ: các ô không đè nhau (${theme})`, async ({ page }) => {
    const sim = seededSim();
    sim.insert('CauHinh', [{ khoa: 'giao_dien', gia_tri: theme }]);
    await openAs(page, sim, 'ntn', '#/nap-bien-ban');
    await expect(page.locator('[data-notice]')).toHaveText('');
    await page.locator('input[data-pick][accept]').setInputFiles({ name: 'BBTN cu.docx', mimeType: DOCX, buffer: miniTemplate() });
    const grid = page.locator('.nb-grid');
    await expect(grid).toBeVisible();
    for (const width of [1440, 1100, 900, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const over = await grid.evaluate((g) => {
        const r = [...g.querySelectorAll('select, input')].map((x) => x.getBoundingClientRect());
        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const right = g.getBoundingClientRect().right;
        return r.filter((a, i) => a.right > right + 1 || r.some((b, j) => j > i && hit(a, b))).length;
      });
      expect(over, `bề rộng ${width}`).toBe(0);
      if (process.env.THU) await grid.locator('..').screenshot({ path: `${process.env.THU}/nb-${process.env.LAN}-${theme}-${width}.png` });
    }
  });
}
