// Đăng nhập, phân quyền theo vai trò và phạm vi đơn vị.
import { test, expect, openAs, seededSim, USERS } from './helpers.js';

test('chưa đăng nhập thì thấy màn hình đăng nhập', async ({ page }) => {
  const sim = seededSim();
  const calls = await openAs(page, sim, null);
  await expect(page.getByRole('heading', { name: /Quản lý đăng ký thí nghiệm định kỳ DCAT|Đăng nhập/i }).first()).toBeVisible();
  expect(calls).toEqual([]);
});

test('email chưa được cấp quyền bị chặn', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'la@example.com');
  await expect(page.getByText('chưa được cấp quyền')).toBeVisible();
});

test('token giả mạo (sai client) bị từ chối ở máy chủ', async () => {
  const sim = seededSim();
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const bad = `${b64({})}.${b64({ email: USERS.admin, exp: Date.now() / 1000 + 3600, aud: 'khac', iss: 'https://accounts.google.com', email_verified: true })}.x`;
  const res = JSON.parse(sim.post(JSON.stringify({ action: 'me', idToken: bad })));
  expect(res.error.code).toBe('UNAUTHENTICATED');
});

test('người quản lý DCAT chỉ thấy đơn vị mình, không vào được Quản trị', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'ql', '#/thiet-bi');
  await expect(page.getByRole('cell', { name: 'G26.5-E2E-01' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'G26.5-KN-01' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Thêm dụng cụ' })).toHaveCount(0);
  await expect(page.locator('nav a[href="#/quan-tri"]')).toHaveCount(0);
  await page.goto('/#/quan-tri');
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeVisible();
  // Gọi thẳng API ngoài phạm vi cũng bị chặn.
  const r = sim.call('dungcu.detail', { id: 'DC-E2E-05' }, USERS.ql);
  expect(r.ok).toBe(false);
  expect(sim.call('users.list', {}, USERS.ql).error.code).toBe('FORBIDDEN');
});

test('quản trị thêm người dùng mới qua giao diện', async ({ page }) => {
  const sim = seededSim();
  await openAs(page, sim, 'admin', '#/quan-tri');
  await page.getByRole('button', { name: 'Thêm người dùng' }).click();
  const form = page.locator('[data-form="user"]');
  await form.getByLabel('Email').fill('moi@example.com');
  await form.getByLabel('Họ tên').fill('Người Dùng Mới');
  await form.getByLabel('Người quản lý DCAT').check();
  await form.getByLabel('Đơn vị quản lý').selectOption('ĐZKN');
  await form.locator('[type="submit"]').click();
  await expect(page.getByRole('cell', { name: 'moi@example.com', exact: true })).toBeVisible();
  const u = sim.rows('Users').find((x) => x.email === 'moi@example.com');
  expect(u).toMatchObject({ roles: 'QLDCAT', don_vi_ql: 'ĐZKN' });
  expect(sim.rows('NhatKy').some((x) => x.hanh_dong === 'users.create')).toBe(true);
});
