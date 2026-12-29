// Lọc theo khoảng ngày: gõ tay, chọn trên lịch, giữ con trỏ và bộ lọc.
import { test, expect, openAs, seededSim } from './helpers.js';

const seed = () => {
  const sim = seededSim();
  const bb = (id, so, tn, bh) => ({ id, so_bb: so, loai_bb: 'BBTN_GUB', don_vi_ql: 'ĐZLH', ngay_tn: tn, ngay_ban_hanh: bh, trang_thai: 'ban_hanh', nguon: 'app' });
  sim.insert('BienBan', [bb('KN-1', '701/BBTN-X', '2024-03-02', '2024-03-10'), bb('KN-2', '702/BBTN-X', '2024-03-12', '2024-03-31'), bb('KN-3', '703/BBTN-X', '2024-03-28', '2024-04-02'), bb('KN-4', '', '2024-03-15', '2024-03-15')]);
  return sim;
};
const openFilter = async (page) => { const b = page.locator('[data-mf-open]'); if (await b.isVisible()) await b.click(); };
const closeFilter = async (page) => { const b = page.locator('.mf-foot .btn-primary'); if (await b.isVisible()) await b.click(); };
const rows = (page) => page.locator('[data-open^="KN-"]');

test('Ban hành: gõ khoảng ngày để lọc, giữ con trỏ, giữ lọc khi quay lại', async ({ page }) => {
  await openAs(page, seed(), 'ntn', '#/ban-hanh');
  await expect(rows(page)).toHaveCount(4);
  await openFilter(page);
  const from = page.getByLabel('Từ ngày', { exact: true });
  const to = page.getByLabel('Đến ngày', { exact: true });
  await from.fill('1/3/2024');
  await from.press('Tab');
  await expect(from).toHaveValue('01/03/2024');
  await expect(page.getByRole('button', { name: 'Từ ngày: mở lịch' })).toBeFocused();
  await to.fill('31032024');
  await to.press('Enter');
  await expect(to).toHaveValue('31/03/2024');
  await expect(to).toBeFocused();
  await expect(rows(page)).toHaveCount(2);
  await expect(page.locator('.df-note')).toContainText('2 biên bản ban hành từ 01/03/2024 đến 31/03/2024. Không tính');
  await closeFilter(page);

  await rows(page).first().click();
  await expect(page).toHaveURL(/ban-hanh\/KN-/);
  await page.getByRole('link', { name: '← Danh sách biên bản' }).click();
  await expect(rows(page)).toHaveCount(2);

  await openFilter(page);
  await page.getByLabel('Khoảng ngày tính theo').selectOption('ngay_tn');
  await expect(rows(page)).toHaveCount(4);
  await to.fill('31/02/2024');
  await to.press('Enter');
  await expect(page.getByText('Ngày chưa đúng. Nhập dạng 05/03/2026.')).toBeVisible();
  await expect(to).toHaveValue('31/02/2024');
  await page.getByRole('button', { name: 'Xóa khoảng ngày' }).click();
  await expect(from).toHaveValue('');
  await expect(to).toHaveValue('');
  await expect(page.locator('.df-note')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Xóa khoảng ngày' })).toBeHidden();
});

test('Ban hành: chọn ngày trên lịch', async ({ page }) => {
  await openAs(page, seed(), 'ntn', '#/ban-hanh');
  await openFilter(page);
  await page.evaluate(() => { HTMLInputElement.prototype.showPicker = function () { this.value = '2024-04-01'; this.dispatchEvent(new Event('change', { bubbles: true })); }; });
  await page.getByRole('button', { name: 'Từ ngày: mở lịch' }).click();
  await expect(page.getByLabel('Từ ngày', { exact: true })).toHaveValue('01/04/2024');
  await expect(page.locator('[data-open="KN-3"]')).toHaveCount(1);
  await expect(page.locator('[data-open="KN-1"]')).toHaveCount(0);
});

for (const [hash, name] of [['#/thiet-bi', 'dụng cụ thí nghiệm lần gần nhất'], ['#/ke-hoach', 'Dụng cụ có hạn thí nghiệm'], ['#/giay-cn', 'giấy theo BBKĐ ban hành']]) {
  test(`Lọc khoảng ngày ở ${hash}`, async ({ page }) => {
    await openAs(page, seed(), 'kdv', hash);
    await openFilter(page);
    await page.locator('[data-df="tu_ngay"]').fill('01/01/2001');
    await page.locator('[data-df="den_ngay"]').fill('02/01/2001');
    await page.locator('[data-df="den_ngay"]').press('Enter');
    await expect(page.locator('.df-note')).toContainText(`${name} từ 01/01/2001 đến 02/01/2001.`);
    await expect(page.locator('[data-df="den_ngay"]')).toBeFocused();
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByText(/^Không có (dụng cụ|giấy) phù hợp|^Chưa có giấy/).first()).toBeAttached();
  });
}
