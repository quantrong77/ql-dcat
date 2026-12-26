import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

globalThis.str_ = (v) => (v == null ? '' : String(v).trim());
const S = require('../backend/Standard.js');
const P = require('../backend/Permissions.js');
globalThis.inScope = P.inScope;
const I = require('../backend/Issue.js');
Object.assign(globalThis, { addMonthsIso: I.addMonthsIso, isoDate_: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '').trim()) ? String(v).trim() : '') });
const C = require('../backend/Catalog.js');
const { createSim, fakeToken } = require('../e2e/gas-sim.cjs');

const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');

describe('validateStandard / validateStandardFile', () => {
  it('needs a name and at least one known type', () => {
    expect(S.validateStandard({ ten: 'TCVN 8084', loai: ['GANG'] }, ['GANG'])).toEqual([]);
    expect(S.validateStandard({ ten: ' ', loai: [] }, ['GANG'])).toEqual(['Nhập tên tiêu chuẩn.', 'Chọn ít nhất một loại dụng cụ áp dụng.']);
    expect(S.validateStandard({ ten: 'A', loai: 'GANG, MU' }, ['GANG']).join(' ')).toContain('không có trong danh mục: MU');
  });
  it('dedupes types from a list or a comma string', () => {
    expect(S.standardLoai_('GANG, UNG,GANG')).toEqual(['GANG', 'UNG']);
    expect(S.standardLoai_(['SAO', '', 'SAO'])).toEqual(['SAO']);
  });
  it('accepts only real pdf/docx files up to 15 MB', () => {
    expect(S.validateStandardFile('a.pdf', 10, '%PDF')).toEqual([]);
    expect(S.validateStandardFile('a.DOCX', 10, 'PK\u0003\u0004')).toEqual([]);
    expect(S.validateStandardFile('a.exe', 10, 'MZ')).toEqual(['Chỉ nhận file .pdf hoặc .docx.']);
    expect(S.validateStandardFile('a.pdf', 10, '<htm')[0]).toContain('không đúng định dạng pdf');
    expect(S.validateStandardFile('a.pdf', 0, '')).toEqual(['File rỗng.']);
    expect(S.validateStandardFile('a.pdf', 16 * 1024 * 1024, '%PDF')).toEqual(['File lớn hơn 15 MB.']);
  });
});

describe('recomputeDue', () => {
  const tools = [
    { id: 'A', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-03-10', ngay_tn_tiep: '2026-09-10' },
    { id: 'B', loai: 'GANG', trang_thai: 'da_huy', ngay_tn_gan_nhat: '2026-03-10', ngay_tn_tiep: '2026-09-10' },
    { id: 'C', loai: 'GANG', trang_thai: 'chua_tn', ngay_tn_gan_nhat: '', ngay_tn_tiep: '' },
    { id: 'D', loai: 'SAO', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-03-10', ngay_tn_tiep: '2026-09-10' },
    { id: 'E', loai: 'GANG', trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-01-31', ngay_tn_tiep: '2026-04-30' }
  ];
  it('sets last test + new cycle for live tools of that type only', () => {
    expect(C.recomputeDue(tools, 'GANG', 12)).toEqual([{ id: 'A', ngay_tn_tiep: '2027-03-10' }, { id: 'E', ngay_tn_tiep: '2027-01-31' }]);
  });
  it('skips tools whose due date would not change', () => {
    expect(C.recomputeDue(tools, 'GANG', 6)).toEqual([{ id: 'E', ngay_tn_tiep: '2026-07-31' }]);
  });
});

describe('tieuchuan.* and loaidc.save ap_dung_lai (gas-sim)', () => {
  const post = (sim, body) => JSON.parse(sim.post(JSON.stringify(body)));

  it('lets admin upload, list, open, edit and delete; others only read', () => {
    const sim = createSim({ adminEmail: 'admin@example.com' });
    sim.insert('Users', [{ email: 'ql@example.com', ho_ten: 'Quản Lý', roles: 'QLDCAT', don_vi_tn: '', don_vi_ql: 'ĐZLH', active: true }]);
    const loai = sim.call('danhmuc.all').data.loaiDc.map((l) => l.ma);
    const pdf = '%PDF-1.4 tieu chuan';
    let res = sim.call('tieuchuan.save', { ten: 'Găng cách điện', so_hieu: 'TCVN 8084:2009', loai: [loai[0]], file_ten: 'gang.pdf', base64: b64(pdf) });
    expect(res.ok).toBe(true);
    expect(res.data).toHaveLength(1);
    const item = res.data[0];
    expect(item).toMatchObject({ ten: 'Găng cách điện', loai: [loai[0]], mime: 'application/pdf', kich_thuoc: pdf.length, file_ten: 'gang.pdf' });
    expect(item.file_id).toBeUndefined();
    expect(sim.drive.files().filter((f) => f.name === 'gang.pdf')).toHaveLength(1);

    expect(sim.call('tieuchuan.save', { ten: 'X', loai: [loai[0]] }).error.code).toBe('VALIDATION');
    expect(sim.call('tieuchuan.save', { ten: 'X', loai: [loai[0]], file_ten: 'x.pdf', base64: b64('<html>') }).error.message).toContain('không đúng định dạng');

    const ql = (action, payload) => post(sim, { action, payload, idToken: fakeToken('ql@example.com') });
    expect(ql('tieuchuan.list').data).toHaveLength(1);
    const file = ql('tieuchuan.file', { id: item.id });
    expect(Buffer.from(file.data.base64, 'base64').toString()).toBe(pdf);
    expect(ql('tieuchuan.save', { id: item.id, ten: 'Y', loai: [loai[0]] }).error.code).toBe('FORBIDDEN');
    expect(ql('tieuchuan.delete', { id: item.id }).error.code).toBe('FORBIDDEN');

    // Sửa thông tin, giữ file; rồi thay file (file cũ vào thùng rác).
    res = sim.call('tieuchuan.save', { id: item.id, ten: 'Găng, ủng cách điện', loai: loai.slice(0, 2) });
    expect(res.data[0]).toMatchObject({ ten: 'Găng, ủng cách điện', loai: loai.slice(0, 2), file_ten: 'gang.pdf' });
    res = sim.call('tieuchuan.save', { id: item.id, ten: 'Găng, ủng cách điện', loai: [loai[0]], file_ten: 'gang-2.docx', base64: b64('PK\u0003\u0004docx') });
    expect(res.data[0]).toMatchObject({ file_ten: 'gang-2.docx', mime: expect.stringContaining('wordprocessingml') });
    expect(sim.drive.files().map((f) => f.name)).not.toContain('gang.pdf');

    res = sim.call('tieuchuan.delete', { id: item.id });
    expect(res.data).toEqual([]);
    expect(sim.drive.files().map((f) => f.name)).not.toContain('gang-2.docx');
  });

  it('recomputes due dates when admin changes a cycle with ap_dung_lai', () => {
    const sim = createSim({ adminEmail: 'admin@example.com' });
    const l = sim.call('danhmuc.all').data.loaiDc[0];
    const months = l.chu_ky_thang === 12 ? 6 : 12;
    sim.insert('DungCu', [
      { id: 'DC-1', don_vi_ql: 'ĐZLH', ma_hieu: 'T-01', loai: l.ma, trang_thai: 'dang_dung', ngay_tn_gan_nhat: '2026-03-10', ngay_tn_tiep: '2026-01-01' },
      { id: 'DC-2', don_vi_ql: 'ĐZLH', ma_hieu: 'T-02', loai: l.ma, trang_thai: 'da_huy', ngay_tn_gan_nhat: '2026-03-10', ngay_tn_tiep: '2026-01-01' }
    ]);
    expect(sim.call('danhmuc.all').data.loaiDc[0].so_dc).toBe(1);
    const res = sim.call('loaidc.save', { ma: l.ma, ten: l.ten, chu_ky_thang: months, mau_bien_ban: l.mau_bien_ban, active: true, ap_dung_lai: true });
    expect(res.ok).toBe(true);
    expect(res.data.cap_nhat_han).toBe(1);
    expect(res.data.loaiDc.find((x) => x.ma === l.ma).chu_ky_thang).toBe(months);
    const rows = sim.call('dungcu.list').data;
    const get = (id) => (Array.isArray(rows) ? rows : rows.items || rows.tools).find((d) => d.id === id);
    expect(get('DC-1').ngay_tn_tiep).toBe(months === 12 ? '2027-03-10' : '2026-09-10');
    expect(sim.call('loaidc.save', { ma: l.ma, ten: l.ten, chu_ky_thang: months, mau_bien_ban: l.mau_bien_ban, active: true }).data.cap_nhat_han).toBe(0);
  });
});
