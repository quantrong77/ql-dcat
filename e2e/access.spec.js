// Đăng nhập, phân quyền theo vai trò và phạm vi đơn vị.
import { test, expect, fakeToken, openAs, seededSim, USERS, searchUnit } from './helpers.js';

test('chưa đăng nhập thì thấy màn hình đăng nhập', async ({ page }) => {
  const sim = seededSim();
  const calls = await openAs(page, sim, null);
  await expect(page.getByRole('heading', { name: /Quản lý, đăng ký thí nghiệm định kỳ DCAT|Đăng nhập/i }).first()).toBeVisible();
  expect(calls).toEqual([]);
});

test('email chưa có tài khoản: tự gửi yêu cầu, quản trị duyệt rồi mới vào được', async ({ page, browser }) => {
  const sim = seededSim();
  const calls = await openAs(page, sim, 'la@example.com');
  await expect(page.getByText('chưa có trong danh sách người dùng')).toBeVisible();
  await expect(page.locator('nav a[href="#/thiet-bi"]')).toHaveCount(0);
  // Chưa duyệt: gọi thẳng API vẫn bị chặn.
  expect(sim.call('dungcu.list', {}, 'la@example.com').error.code).toBe('FORBIDDEN');
  await page.getByLabel('Họ tên').fill('Người Lạ');
  await page.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }).click();
  await expect(page.getByRole('alert')).toContainText('Chọn vai trò đề nghị');
  await page.getByLabel(/Người quản lý DCAT/).check();
  await searchUnit(page, 'lam ha', 'ĐZLH', 'Đơn vị quản lý');
  await page.getByLabel(/Điện thoại/).fill('0909 123 456');
  await page.getByRole('button', { name: 'Gửi yêu cầu đăng ký' }).click();
  await expect(page.getByRole('heading', { name: 'Đã gửi yêu cầu, đang chờ duyệt' })).toBeVisible();
  expect(calls).toContain('taikhoan.dangky');
  expect(sim.mails.some((m) => m.to.includes(USERS.admin) && m.subject.includes('Người Lạ'))).toBe(true);
  expect(sim.call('dungcu.list', {}, 'la@example.com').error.code).toBe('FORBIDDEN');
  // Mạo danh vai trò Quản trị bị máy chủ từ chối.
  expect(JSON.parse(sim.post(JSON.stringify({ action: 'taikhoan.dangky', payload: { ho_ten: 'X', vai_tro: 'ADMIN' }, idToken: fakeToken('khac@example.com') }))).error.code).toBe('VALIDATION');

  // Quản trị duyệt và phân quyền.
  const admin = await browser.newPage();
  await openAs(admin, sim, 'admin', '#/quan-tri');
  await expect(admin.getByRole('tab', { name: /Người dùng/ })).toContainText('1');
  await expect(admin.getByText('1 chờ duyệt')).toBeVisible();
  await admin.getByRole('button', { name: 'Duyệt và phân quyền' }).click();
  await expect(admin.getByRole('heading', { name: 'Duyệt và phân quyền: Người Lạ' })).toBeVisible();
  await expect(admin.locator('select[name="don_vi_ql"]')).toHaveValue('ĐZLH');
  await admin.getByRole('button', { name: 'Lưu người dùng' }).click();
  await expect(admin.getByText('Đã duyệt và lưu người dùng la@example.com.')).toBeVisible();
  await expect(admin.getByText('Không có yêu cầu nào đang chờ duyệt.')).toBeVisible();
  expect(sim.mails.some((m) => m.to === 'la@example.com' && m.subject.includes('đã được duyệt'))).toBe(true);
  await admin.close();

  await page.getByRole('button', { name: 'Kiểm tra lại' }).click();
  await expect(page.locator('nav a[href="#/thiet-bi"]')).toBeVisible();
});

test('quản trị từ chối yêu cầu đăng ký, người gửi thấy lý do và gửi lại được', async ({ page }) => {
  const sim = seededSim();
  const p = (body) => JSON.parse(sim.post(JSON.stringify({ ...body, idToken: fakeToken('lb@example.com') })));
  expect(p({ action: 'taikhoan.dangky', payload: { ho_ten: 'Người B', vai_tro: 'NTN', don_vi_tn: 'SCTNĐLĐ' } }).ok).toBe(true);
  page.on('dialog', (d) => d.accept('Không thuộc đơn vị'));
  await openAs(page, sim, 'admin', '#/quan-tri');
  await page.getByRole('button', { name: 'Từ chối' }).click();
  await expect(page.getByText('Đã từ chối yêu cầu của lb@example.com.')).toBeVisible();
  expect(sim.mails.some((m) => m.to === 'lb@example.com' && /Không thuộc đơn vị/.test(m.htmlBody))).toBe(true);
  const st = p({ action: 'taikhoan.trangthai' }).data;
  expect(st.request).toMatchObject({ trang_thai: 'tu_choi', ly_do: 'Không thuộc đơn vị' });
  expect(p({ action: 'taikhoan.dangky', payload: { ho_ten: 'Người B', vai_tro: 'KDV', don_vi_tn: 'SCTNĐLĐ' } }).data.request.trang_thai).toBe('cho_duyet');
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
  await expect(page.getByRole('button', { name: 'Thêm dụng cụ' })).toBeVisible(); // thêm được cho đơn vị mình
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
  await searchUnit(form, 'krong no', 'ĐZKN', 'Đơn vị quản lý');
  await form.locator('[type="submit"]').click();
  await expect(page.getByRole('cell', { name: 'moi@example.com', exact: true })).toBeVisible();
  const u = sim.rows('Users').find((x) => x.email === 'moi@example.com');
  expect(u).toMatchObject({ roles: 'QLDCAT', don_vi_ql: 'ĐZKN' });
  expect(sim.rows('NhatKy').some((x) => x.hanh_dong === 'users.create')).toBe(true);
});
