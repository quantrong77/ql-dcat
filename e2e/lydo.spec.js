// Lý do quá hạn: ghi ở Kế hoạch, hiện ở Tổng quan, chi tiết, Rà đổi mã; hết hiệu lực khi thí nghiệm lại.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, openAs, USERS } from './helpers.js';
import { reviewSim } from './radoima.data.js';

test('Người quản lý DCAT ghi, sửa, xóa lý do quá hạn', async ({ page }) => {
  const sim = reviewSim();
  await openAs(page, sim, 'ql', '#/ke-hoach');
  const row = page.locator('tr', { hasText: 'R-CU-07' });
  await expect(row).toContainText('Chưa ghi lý do');
  await row.getByRole('button', { name: /Ghi lý do/ }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByRole('button', { name: 'Chờ đợt thí nghiệm tới' }).click();
  await expect(dlg.getByRole('textbox', { name: 'Lý do' })).toHaveValue('Chờ đợt thí nghiệm tới');
  const axe = await new AxeBuilder({ page }).include('dialog').options({ preload: false }).analyze();
  expect(axe.violations).toEqual([]);
  if (process.env.LD_SHOT) await page.screenshot({ path: `${process.env.LD_SHOT}-dlg.png` });
  await dlg.getByRole('button', { name: 'Lưu lý do' }).click();
  await expect(dlg).toHaveCount(0);
  await expect(row).toContainText('Chờ đợt thí nghiệm tới');
  await expect(row.getByRole('button', { name: /Sửa lý do/ })).toBeFocused();
  await expect(page.getByText('Đã ghi lý do quá hạn của R-CU-07.')).toBeVisible();
  if (process.env.LD_SHOT) await page.screenshot({ path: `${process.env.LD_SHOT}-kh.png`, fullPage: true });

  await page.goto('/#/');
  await expect(page.locator('.dash-due')).toContainText('Lý do: Chờ đợt thí nghiệm tới');
  await page.goto('/#/ra-doi-ma');
  await expect(page.locator('.ra-item', { hasText: 'R-CU-07' })).toContainText('Chờ đợt thí nghiệm tới');
  await page.goto('/#/thiet-bi/%C4%90ZLH/RA-CU');
  const panel = page.locator('[data-detail]');
  await expect(panel.locator('.tool-history')).toContainText('Lý do quá hạn');
  await panel.getByRole('button', { name: /Sửa lý do/ }).click();
  await dlg.getByRole('textbox', { name: 'Lý do' }).fill('');
  await dlg.getByRole('button', { name: 'Lưu lý do' }).click();
  await expect(panel.locator('.ld-box')).toContainText('Chưa ghi lý do');
  await expect(panel.locator('.tool-history')).toContainText('Đã xóa lý do');
});

test('Máy chủ chặn lý do sai; ghi lý do không đổi hạn, thí nghiệm lại thì hết hiệu lực', async () => {
  const sim = reviewSim();
  const save = (id, ly_do, u = USERS.ql) => sim.call('dungcu.lydo', { id, ly_do }, u);
  expect(save('RA-MOI', 'x').ok).toBe(false); // còn hạn
  expect(save('RA-CU', ' ').ok).toBe(false);
  expect(save('RA-CU', 'x'.repeat(301)).ok).toBe(false);
  expect(save('KHONG-CO', 'x').ok).toBe(false);
  const due = () => sim.call('kehoach.due', {}, USERS.ql).data.rows.find((r) => r.id === 'RA-CU');
  const han = due().ngay_tn_tiep;
  expect(save('RA-CU', '10/3').ok).toBe(true); // chữ giống ngày vẫn giữ nguyên
  expect(due()).toMatchObject({ ly_do_qua_han: '10/3', muc: 'qua_han', ngay_tn_tiep: han });
  // Ghi lý do không cản việc gộp sang mã mới; dụng cụ còn hạn thì không còn hiện lý do.
  expect(sim.call('dungcu.gop', { giu_id: 'RA-MOI', bo_id: 'RA-CU', xac_nhan: true }, USERS.ntn).ok).toBe(true);
  const d = sim.call('dungcu.detail', { id: 'RA-MOI' }, USERS.ql).data;
  expect(d.dungCu.ly_do_qua_han).toBeUndefined();
  expect(d.bienDong.some((x) => x.loai === 'qua_han')).toBe(true);
});
