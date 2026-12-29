// Dùng chung cho các kịch bản E2E: dựng backend giả, nối API của trang vào đó, đăng nhập theo email.
import { createRequire } from 'node:module';
import PizZip from 'pizzip';
import { test as base, expect } from '@playwright/test';

const require = createRequire(import.meta.url);
const { createSim, fakeToken } = require('./gas-sim.cjs');

export const API = 'https://api.e2e.test/exec';
export const USERS = {
  admin: 'admin@example.com',
  ntn: 'ntn@example.com',
  kdv: 'kdv@example.com',
  ql: 'ql@example.com',
  ql2: 'ql2@example.com'
};

/** Backend mới, có người dùng các vai trò và vài dụng cụ của 2 đơn vị (dữ liệu giả). */
export function seededSim(today) {
  const sim = createSim({ adminEmail: USERS.admin, today });
  sim.insert('Users', [
    { email: USERS.ntn, ho_ten: 'Người Thí Nghiệm', roles: 'NTN', don_vi_tn: 'SCTNĐLĐ', don_vi_ql: '', active: true },
    { email: USERS.kdv, ho_ten: 'Kiểm Định Viên', roles: 'KDV', don_vi_tn: 'SCTNĐLĐ', don_vi_ql: '', active: true },
    { email: USERS.ql, ho_ten: 'Quản Lý Lâm Hà', roles: 'QLDCAT', don_vi_tn: '', don_vi_ql: 'ĐZLH', active: true },
    { email: USERS.ql2, ho_ten: 'Quản Lý Krông Nô', roles: 'QLDCAT', don_vi_tn: '', don_vi_ql: 'ĐZKN', active: true }
  ]);
  sim.insert('PhanCong', [{ don_vi_tn: 'SCTNĐLĐ', don_vi_ql: 'ĐZLH' }, { don_vi_tn: 'SCTNĐLĐ', don_vi_ql: 'ĐZKN' }]);
  const tool = (id, unit, ma, loai, extra = {}) => ({ id, don_vi_ql: unit, vi_tri: 'Kho thử', ma_hieu: ma, loai, cap_kv: loai === 'SAO_CD' ? 220 : 26.5, hieu: 'HIEU-THU', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-06-04', ngay_tn_tiep: '2026-12-04', ...extra });
  sim.insert('DungCu', [
    tool('DC-E2E-01', 'ĐZLH', 'G26.5-E2E-01', 'GANG'),
    tool('DC-E2E-02', 'ĐZLH', 'G26.5-E2E-02', 'GANG'),
    tool('DC-E2E-03', 'ĐZLH', 'U26.5-E2E-01', 'UNG', { ngay_tn_tiep: '2027-01-10' }),
    tool('DC-E2E-04', 'ĐZLH', 'B-E2E-01', 'BUT', { trang_thai: 'chua_tn', ngay_tn_gan_nhat: '', ngay_tn_tiep: '' }),
    tool('DC-E2E-05', 'ĐZKN', 'G26.5-KN-01', 'GANG'),
    tool('DC-E2E-06', 'ĐZKN', 'S220-KN-01', 'SAO_CD', { ngay_tn_tiep: '2027-06-04' })
  ]);
  return sim;
}

/** Mẫu DOCX tối thiểu đủ trường bắt buộc của BBTN găng, ủng, bút (không dùng mẫu thật). */
export function miniTemplate() {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const p = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const sec = (k) => p(`{{#${k}}}`) + p('{{stt}}. {{ma_hieu}}: {{ket_qua}}') + p(`{{/${k}}}`);
  const zip = new PizZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', `<?xml version="1.0"?><w:document ${W}><w:body>${p('BIÊN BẢN THÍ NGHIỆM Số: {{so_bb}}')}${p('Đơn vị: {{don_vi_ten}} Ngày: {{ngay_tn}}')}${sec('gang')}${sec('ung')}${sec('but')}</w:body></w:document>`);
  return zip.generate({ type: 'nodebuffer' });
}

/** Nối API của trang vào backend giả và đăng nhập (token giả trong sessionStorage). */
export async function openAs(page, sim, who, hash = '#/') {
  const calls = [];
  await page.route('https://accounts.google.com/**', (r) => r.abort());
  await page.route(`${API}**`, async (route) => {
    const body = route.request().postData() || '';
    try { calls.push(JSON.parse(body).action); } catch { /* yêu cầu hỏng: để backend trả lỗi */ }
    await route.fulfill({ status: 200, contentType: 'application/json', body: sim.post(body) });
  });
  if (who) {
    const token = fakeToken(USERS[who] || who);
    await page.addInitScript((t) => sessionStorage.setItem('qldcat.idToken', t), token);
  }
  await page.goto(`/${hash}`);
  return calls;
}

export { fakeToken };

/** test có kiểm tra chung: trang không được có vi phạm CSP hay lỗi JavaScript chưa bắt. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems = [];
    page.on('console', (m) => { if (/Content Security Policy|Refused to (load|connect|execute|frame)/i.test(m.text())) problems.push(m.text()); });
    page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
    await use(page);
    expect(problems).toEqual([]);
  }
});
export { expect };

/** Chọn đơn vị quản lý trong ô tìm-và-chọn của form Lập biên bản mới: gõ chữ rồi bấm dòng có mã đó. */
export async function pickUnit(form, text, ma) {
  const box = form.getByRole('combobox', { name: 'Đơn vị quản lý' });
  await box.fill(text);
  await form.locator(`[role="option"][data-ma="${ma}"]`).click();
}

/** Ô chọn đơn vị có tìm kiếm (<select data-units>): gõ chữ rồi bấm dòng có mã đó. */
export async function searchUnit(root, text, ma, name = 'Đơn vị') {
  await root.getByRole('combobox', { name, exact: true }).fill(text);
  await root.locator(`.us [role="option"][data-ma="${ma}"]`).click();
}
