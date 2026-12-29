// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/docgen/index.js', async (importOriginal) => ({
  ...(await importOriginal()),
  generateBienBanDocx: vi.fn(async (call, id, over) => ({ bytes: new Uint8Array([80, 75, 1]), name: 'bb.docx', over })),
  generateGiayCnDocx: vi.fn(async () => new Uint8Array([80, 75, 2])),
  pickSaveTarget: vi.fn(async (name) => ({ name, write: vi.fn() }))
}));
vi.mock('../src/docgen/signed.js', () => ({
  readSignedPdf: vi.fn(async () => ({ so: '1853/BBTN-SCTNĐ3', ngay: '2026-12-14', signed: true }))
}));
const docgen = await import('../src/docgen/index.js');
const { candidates, filterList, listNote, needsSignedInfo, newItem, render, savePayload, statusOf, tally, typesFor } = await import('../src/pages/banhanh.js');

const loaiDc = [
  { ma: 'GANG', ten: 'Găng', mau_bien_ban: 'BBTN_GUB', chu_ky_thang: 6 },
  { ma: 'SAO_CD', ten: 'Sào', mau_bien_ban: 'BBKD_SAO', chu_ky_thang: 12 }
];
const tools = [
  { id: 'D2', ma_hieu: 'G-10', loai: 'GANG', don_vi_ql: 'U1', trang_thai: 'dang_dung' },
  { id: 'D1', ma_hieu: 'G-2', loai: 'GANG', don_vi_ql: 'U1', trang_thai: 'dang_dung' },
  { id: 'D3', ma_hieu: 'G-3', loai: 'GANG', don_vi_ql: 'U1', trang_thai: 'da_huy' },
  { id: 'D4', ma_hieu: 'S-1', loai: 'SAO_CD', don_vi_ql: 'U1', trang_thai: 'chua_tn' },
  { id: 'D5', ma_hieu: 'G-5', loai: 'GANG', don_vi_ql: 'U2', trang_thai: 'dang_dung' }
];

describe('helpers', () => {
  it('offers only active tools of the unit and report type, sorted naturally', () => {
    expect(candidates(tools, loaiDc, 'BBTN_GUB', 'U1').map((t) => t.id)).toEqual(['D1', 'D2']);
    expect(candidates(tools, loaiDc, 'BBTN_GUB', 'U1', ['D1']).map((t) => t.id)).toEqual(['D2']);
    expect(candidates(tools, loaiDc, 'BBKD_SAO', 'U1').map((t) => t.id)).toEqual(['D4']);
  });
  it('lets testers write test reports and inspectors also pole reports', () => {
    expect(typesFor({ perms: ['bbtn.write'] })).not.toContain('BBKD_SAO');
    expect(typesFor({ perms: ['bbtn.write', 'bbkd.write'] })).toContain('BBKD_SAO');
    expect(typesFor({ perms: ['read'] })).toEqual([]);
  });
  it('counts results and filters the list', () => {
    expect(tally([{ ket_qua: 'dat' }, { ket_qua: 'khong_dat' }, { ket_qua: '' }])).toEqual({ tong: 3, dat: 1, khong_dat: 1, chua: 1 });
    const list = [{ trang_thai: 'nhap', loai_bb: 'BBTN_GUB', don_vi_ql: 'U1' }, { trang_thai: 'ban_hanh', loai_bb: 'BBKD_SAO', don_vi_ql: 'U1' }];
    expect(filterList(list, { trang_thai: 'nhap' })).toHaveLength(1);
    expect(filterList(list, { loai_bb: 'BBKD_SAO', don_vi_ql: 'U1' })).toHaveLength(1);
  });
  it('filters by issue date by default, or by test date, both ends included', () => {
    const bb = (id, tn, bh, so = '1/BBTN') => ({ id, trang_thai: 'ban_hanh', so_bb: so, ngay_tn: tn, ngay_ban_hanh: bh });
    const list = [bb('A', '2026-02-20', '2026-03-01'), bb('B', '2026-03-10', '2026-03-31'), bb('C', '2026-03-20', '2026-04-01'), bb('CHO', '2026-03-05', '2026-03-05', ''), { id: 'N', trang_thai: 'nhap', ngay_tn: '2026-03-06' }];
    const ids = (f) => filterList(list, f).map((b) => b.id);
    const range = { tu_ngay: '2026-03-01', den_ngay: '2026-03-31' };
    expect(ids(range)).toEqual(['A', 'B']);
    expect(ids({ ...range, theo_ngay: 'ngay_tn' })).toEqual(['B', 'C', 'CHO', 'N']);
    expect(ids({ tu_ngay: '2026-04-01' })).toEqual(['C']);
    expect(ids({ den_ngay: '2026-03-01' })).toEqual(['A']);
    expect(listNote(list, range)).toBe('2 biên bản ban hành từ 01/03/2026 đến 31/03/2026. Không tính 2 biên bản chưa có ngày ban hành.');
    expect(listNote(list, { tu_ngay: '2026-04-01', den_ngay: '2026-03-01' })).toContain('Sửa lại khoảng ngày');
    expect(listNote(list, {})).toBe('');
  });
  it('treats finished reports without a D-Office number as waiting for signature', () => {
    const list = [{ id: 'A', trang_thai: 'ban_hanh', so_bb: '', file_pdf: 'https://drive/x' }, { id: 'B', trang_thai: 'ban_hanh', so_bb: '12/BBTN' }, { id: 'C', trang_thai: 'nhap' }];
    expect(list.map(statusOf)).toEqual(['cho_ky', 'ban_hanh', 'nhap']);
    expect(needsSignedInfo(list).map((b) => b.id)).toEqual(['A']);
    expect(filterList(list, { trang_thai: 'cho_ky' }).map((b) => b.id)).toEqual(['A']);
  });
  it('builds the save payload with trimmed results', () => {
    const draft = { ngay_tn: '2026-12-10', ly_do: ' Định kỳ ', items: [{ ...newItem(tools[1]), ket_qua: 'dat', dong_ro: ' 1,2 ' }] };
    const p = savePayload('BB-1', draft);
    expect(p).toMatchObject({ id: 'BB-1', ngay_tn: '2026-12-10', ly_do: 'Định kỳ', nguoi_lap: '' });
    expect(p.items).toEqual([{ dung_cu_id: 'D1', kiem_tra_ngoai: 'Bình thường', r_truoc: '', r_sau: '', dien_ap_thoi_gian: '', dong_ro: '1,2', ket_qua: 'dat', nguyen_nhan: '' }]);
  });
});

const flush = () => new Promise((r) => setTimeout(r, 0));
const danhMuc = { donViQl: [{ ma: 'U1', ten: 'Tổ TTLĐ Một' }], loaiDc };
function bbData(extra = {}) {
  return {
    bienBan: { id: 'BB-1', loai_bb: 'BBKD_SAO', don_vi_ql: 'U1', ngay_tn: '2026-12-10', trang_thai: 'nhap', ly_do: 'Định kỳ', ...extra },
    items: [{ dung_cu_id: 'D4', ma_hieu: 'S-1', loai: 'SAO_CD', kiem_tra_ngoai: 'Bình thường', ket_qua: 'dat' }],
    donVi: { ma: 'U1' }, loaiMap: { SAO_CD: { chu_ky_thang: 12 } }, cauHinh: {}, deXuat: [], giayCn: []
  };
}

describe('report page', () => {
  let el;
  beforeEach(() => { el = document.createElement('div'); document.body.append(el); vi.clearAllMocks(); });

  it('finishes a pole report, reads the D-Office number from the signed PDF, then issues certificates', async () => {
    let current = bbData();
    const call = vi.fn(async (action, p) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'bienban.list') return [];
      if (action === 'bienban.get') return current;
      if (action === 'bienban.issue') {
        current = bbData({ trang_thai: 'ban_hanh', ngay_ban_hanh: p.ngay_ban_hanh, file_pdf: 'https://drive.google.com/file/d/X/view' });
        return current;
      }
      if (action === 'bienban.pdf') return { base64: 'JVBERg==' };
      if (action === 'bienban.signed') { current = { ...current, bienBan: { ...current.bienBan, so_bb: p.so_bb, ngay_ban_hanh: p.ngay_ban_hanh } }; return current; }
      if (action === 'template.get') return { base64: '' };
      if (action === 'giaycn.issue') { current = { ...current, giayCn: [{ dung_cu_id: p.dung_cu_id, hieu_luc_den: p.hieu_luc_den }] }; return {}; }
      throw new Error('unexpected ' + action);
    });
    const user = { perms: ['read', 'bbtn.write', 'bbkd.write', 'cnkd.write'] };
    render(el, { id: 'BB-1' }, { user, call });
    await flush(); await flush();
    el.querySelector('[data-act="issue-open"]').click();
    await flush(); await flush();
    el.querySelector('[data-form="issue"]').requestSubmit();
    for (let i = 0; i < 8; i++) await flush();
    expect(docgen.generateBienBanDocx.mock.calls[0][2]).toEqual({});
    expect(call.mock.calls.find(([a]) => a === 'bienban.issue')[1].base64).toBe('UEsB');
    expect(call.mock.calls.some(([a]) => a === 'giaycn.issue')).toBe(false);
    expect(el.textContent).toContain('Chờ ký trên D-Office');
    expect(el.textContent).toContain('Nạp bản đã ký trên D-Office');
    el.querySelector('[data-act="read-signed"]').click();
    for (let i = 0; i < 5; i++) await flush();
    const form = el.querySelector('[data-form="signed"]');
    expect(form.querySelector('[name=so_bb]').value).toBe('1853/BBTN-SCTNĐ3');
    expect(form.querySelector('[name=ngay_ban_hanh]').value).toBe('2026-12-14');
    form.requestSubmit();
    for (let i = 0; i < 10; i++) await flush();
    expect(call).toHaveBeenCalledWith('bienban.signed', { id: 'BB-1', so_bb: '1853/BBTN-SCTNĐ3', ngay_ban_hanh: '2026-12-14' });
    const cert = call.mock.calls.find(([a]) => a === 'giaycn.issue')[1];
    expect(cert).toMatchObject({ bien_ban_id: 'BB-1', dung_cu_id: 'D4', hieu_luc_den: '2027-12-10' });
    expect(el.textContent).toContain('Đã lưu số 1853/BBTN-SCTNĐ3, ngày 14/12/2026. Đã cấp 1 giấy chứng nhận.');
    el.querySelector('[data-act="cert-local"][data-dc="D4"]').click();
    for (let i = 0; i < 6; i++) await flush();
    const [name, mime] = docgen.pickSaveTarget.mock.calls.at(-1);
    expect(name).toMatch(/^GCN_.+\.docx$/);
    expect(mime).toContain('wordprocessingml');
    const target = await docgen.pickSaveTarget.mock.results.at(-1).value;
    expect([...target.write.mock.calls[0][0]]).toEqual([80, 75, 2]);
    expect(el.textContent).toContain('Đã lưu ' + name);
    docgen.pickSaveTarget.mockResolvedValueOnce(null);
    const before = docgen.generateGiayCnDocx.mock.calls.length;
    el.querySelector('[data-act="certs-zip"]')?.click();
    el.querySelector('[data-act="cert-local"]').click();
    for (let i = 0; i < 6; i++) await flush();
    expect(docgen.generateGiayCnDocx.mock.calls.length).toBe(before);
  });

  it('shows a read-only draft with a proposal form to unit managers', async () => {
    const call = vi.fn(async (action, p) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'bienban.list') return [];
      if (action === 'bienban.get') return bbData({ loai_bb: 'BBTN_GUB' });
      if (action === 'dexuat.save') return { ...bbData({ loai_bb: 'BBTN_GUB' }), deXuat: [{ id: 'DX1', nguoi_de_xuat: 'QL', noi_dung: p.noi_dung, trang_thai: 'moi', ngay: '2026-12-11' }] };
      throw new Error('unexpected ' + action);
    });
    render(el, { id: 'BB-1' }, { user: { perms: ['read', 'dexuat.write'] }, call });
    await flush(); await flush();
    expect(el.querySelector('[data-act="save"]')).toBeNull();
    expect(el.querySelector('.bb-items input')).toBeNull();
    const form = el.querySelector('[data-form="dexuat"]');
    form.querySelector("[name=noi_dung]").value = 'Bỏ găng G-2';
    form.requestSubmit();
    await flush(); await flush();
    expect(call).toHaveBeenCalledWith('dexuat.save', { bien_ban_id: 'BB-1', noi_dung: 'Bỏ găng G-2' });
    expect(el.textContent).toContain('Bỏ găng G-2');
  });

  it('creates a draft with every matching tool of the unit', async () => {
    const call = vi.fn(async (action, p) => {
      if (action === 'danhmuc.get') return danhMuc;
      if (action === 'bienban.list') return [];
      if (action === 'dungcu.list') return tools;
      if (action === 'bienban.save') return { bienBan: { id: 'BB-NEW' } };
      throw new Error('unexpected ' + action);
    });
    render(el, {}, { user: { perms: ['read', 'bbtn.write'] }, call });
    await flush(); await flush();
    el.querySelector('[data-act="new"]').click();
    const form = el.querySelector('[data-form="new"]');
    form.querySelector("[name=don_vi_ql]").value = 'U1';
    form.requestSubmit();
    for (let i = 0; i < 5; i++) await flush();
    const saved = call.mock.calls.find(([a]) => a === 'bienban.save')[1];
    expect(saved).toMatchObject({ loai_bb: 'BBTN_GUB', don_vi_ql: 'U1', ly_do: 'Thí nghiệm định kỳ' });
    expect(saved.items.map((i) => i.dung_cu_id)).toEqual(['D1', 'D2']);
    expect(location.hash).toBe('#/ban-hanh/BB-NEW');
  });
});
