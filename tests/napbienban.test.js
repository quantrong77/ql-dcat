// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attachFiles, defaultAction, entryErrors, render } from '../src/pages/napbienban.js';

const dm = { donViQl: [{ ma: 'TTA', ten: 'Tổ TTLĐ Thử A', ten_viet_tat: 'TTA' }], loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện' }, { ma: 'BUT', ten: 'Bút thử điện' }] };
const tools = [{ id: 'DC-1', don_vi_ql: 'TTA', ma_hieu: 'YOTSUGI G26.5-TTA-01', loai: 'GANG', trang_thai: 'dang_dung' }];
const text = 'BIÊN BẢN THÍ NGHIỆM\nGĂNG, ỦNG CÁCH ĐIỆN, BÚT THỬ ĐIỆN\nTên dự án/tên trạm (Project): Tổ TTLĐ Thử A\nNgày thí nghiệm (Date): 05/06/2026\n';
const tables = [[['STT', 'Mã hiệu', 'Kết quả'], ['I', 'GĂNG CÁCH ĐIỆN', ''], ['1', 'YOTSUGI G26.5-TTA-01', 'Đạt'], ['2', 'YOTSUGI G26.5-TTA-02', 'Không đạt'], ['II', 'BÚT THỬ ĐIỆN', ''], ['1', 'SEW BT220-TTA-01', 'Đạt']]];
const file = (name) => ({ name, arrayBuffer: async () => new Uint8Array([80, 75, 3, 4]).buffer });
const readers = { docxText: vi.fn(async () => ({ text, tables })), pdfContent: vi.fn(async () => ({ text, tables: [] })), signed: vi.fn(async () => ({ so: '540/BBTN-SCTNĐ3', ngay: '2026-06-12' })) };
const flush = async (n = 8) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const pick = async (el, files) => {
  const input = el.querySelector('[data-pick]');
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};

describe('import helpers', () => {
  it('sends only missing files when attaching', () => {
    expect(attachFiles({ docx: {}, pdf: {}, existing: { file_docx: '', file_pdf: 'https://drive/x' } })).toEqual({ docx: true, pdf: false });
    expect(attachFiles({ pdf: {}, existing: { file_pdf: 'old.pdf' } })).toEqual({ docx: false, pdf: true });
    expect(defaultAction({ existing: { file_docx: 'https://d', file_pdf: 'https://p' }, docx: {}, pdf: {}, rows: [] })).toBe('skip');
    expect(defaultAction({ existing: null, rows: [], pdf: null })).toBe('skip');
  });
  it('blocks pole reports for testers and new tools without a type', () => {
    const e = { action: 'new', meta: { don_vi_ql: 'U', loai_bb: 'BBKD_SAO', ngay_tn: '2026-01-01' }, rows: [{ dung_cu_id: '', loai: '' }] };
    expect(entryErrors(e, { perms: ['bbtn.write'] })).toEqual(['Chỉ kiểm định viên nạp biên bản kiểm định sào.', '1 dụng cụ mới chưa có loại.']);
  });
});

describe('old report import page', () => {
  let el;
  beforeEach(() => { el = document.createElement('div'); document.body.replaceChildren(el); });

  it('reads a DOCX + PDF pair and imports it as a new report', async () => {
    const call = vi.fn(async (a, p) => {
      if (a === 'danhmuc.get') return dm;
      if (a === 'dungcu.list') return tools;
      if (a === 'bienban.list') return [];
      if (a === 'bienban.import') return { id: 'BB-NEW', mode: 'new', so_dc: p.items.length, dc_moi: 2 };
      throw new Error(a);
    });
    render(el, {}, { user: { perms: ['read', 'bbtn.write'] }, call }, readers);
    await flush();
    await pick(el, [file('2026.06.05_To TTLD Thu A_BBTN.docx'), file('2026.06.05_To TTLD Thu A_BBTN.pdf')]);
    const box = el.querySelector('.nb-entry');
    expect(box.querySelector('[name=don_vi_ql]').value).toBe('TTA');
    expect(box.querySelector('[name=so_bb]').value).toBe('540/BBTN-SCTNĐ3');
    expect(box.textContent).toContain('3 dụng cụ: 1 đã có, 2 dụng cụ mới.');
    expect(box.textContent).toContain('Chưa có trong hệ thống.');
    el.querySelector('[data-act="import"]').click();
    await flush();
    const p = call.mock.calls.find(([a]) => a === 'bienban.import')[1];
    expect(p.mode).toBe('new');
    expect(p.meta).toMatchObject({ don_vi_ql: 'TTA', loai_bb: 'BBTN_GUB', ngay_tn: '2026-06-05', so_bb: '540/BBTN-SCTNĐ3', ngay_ban_hanh: '2026-06-12' });
    expect(p.items.map((r) => [r.dung_cu_id, r.ma_hieu, r.loai, r.ket_qua])).toEqual([
      ['DC-1', 'YOTSUGI G26.5-TTA-01', 'GANG', 'dat'], ['', 'YOTSUGI G26.5-TTA-02', 'GANG', 'khong_dat'], ['', 'SEW BT220-TTA-01', 'BUT', 'dat']]);
    expect(Object.keys(p.files)).toEqual(['docx', 'pdf']);
    expect(p.files.docx.base64).toBe('UEsDBA==');
    expect(el.textContent).toContain('Đã nạp: 3 dụng cụ, 2 dụng cụ mới.');
    expect(el.textContent).toContain('Đã nạp 1/1 biên bản.');
  });

  it('attaches the DOCX to a report that is already in the system', async () => {
    const existing = { id: 'BB-OLD', don_vi_ql: 'TTA', loai_bb: 'BBTN_GUB', ngay_tn: '2026-06-05', so_bb: '540/BBTN-SCTNĐ3', so_dc: 3, file_docx: '', file_pdf: 'https://drive/p' };
    const call = vi.fn(async (a) => ({ 'danhmuc.get': dm, 'dungcu.list': tools, 'bienban.list': [existing], 'bienban.import': { id: 'BB-OLD', mode: 'attach' } })[a]);
    render(el, {}, { user: { perms: ['read', 'bbtn.write'] }, call }, readers);
    await flush();
    await pick(el, [file('a.docx'), file('a.pdf')]);
    expect(el.querySelector('[name=action]').value).toBe('attach');
    expect(el.textContent).toContain('Đã có biên bản 05/06/2026 số 540/BBTN-SCTNĐ3 (3 dụng cụ)');
    el.querySelector('[data-act="import"]').click();
    await flush();
    const p = call.mock.calls.find(([a]) => a === 'bienban.import')[1];
    expect(p).toMatchObject({ mode: 'attach', id: 'BB-OLD' });
    expect(Object.keys(p.files)).toEqual(['docx']);
    expect(el.textContent).toContain('Đã gắn file vào biên bản đã có.');
  });

  it('lets the user pick the report for a lone PDF when several share the date', async () => {
    const mk = (id, n) => ({ id, don_vi_ql: 'TTA', loai_bb: 'BBTN_GUB', ngay_tn: '2026-06-05', so_bb: '', so_dc: n, file_docx: '', file_pdf: '' });
    const call = vi.fn(async (a, p) => ({ 'danhmuc.get': dm, 'dungcu.list': tools, 'bienban.list': [mk('B1', 4), mk('B2', 9)], 'bienban.get': { items: [] }, 'bienban.import': { id: p?.id, mode: 'attach' } })[a]);
    render(el, {}, { user: { perms: ['read', 'bbtn.write'] }, call }, readers);
    await flush();
    await pick(el, [file('a.pdf')]);
    expect(el.querySelector('[name=action]').value).toBe('skip');
    expect(el.textContent).toContain('Có 2 biên bản cùng đơn vị, cùng ngày');
    const sel = el.querySelector('[name=target]');
    sel.value = 'B2';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(el.querySelector('[name=action]').value).toBe('attach');
    el.querySelector('[data-act="import"]').click();
    await flush();
    expect(call.mock.calls.find(([a]) => a === 'bienban.import')[1]).toMatchObject({ mode: 'attach', id: 'B2', meta: { so_bb: '540/BBTN-SCTNĐ3', ngay_ban_hanh: '2026-06-12' } });
  });

  it('asks for the unit when it cannot be recognised', async () => {
    const call = vi.fn(async (a) => ({ 'danhmuc.get': dm, 'dungcu.list': tools, 'bienban.list': [] })[a]);
    const r = { ...readers, docxText: async () => ({ text: text.replace('Tổ TTLĐ Thử A', 'Đơn vị lạ'), tables }) };
    render(el, {}, { user: { perms: ['read', 'bbtn.write'] }, call }, r);
    await flush();
    await pick(el, [file('x.docx')]);
    expect(el.textContent).toContain('Chọn đơn vị.');
    expect(el.querySelector('[data-act="import"]').disabled).toBe(true);
    const sel = el.querySelector('[name=don_vi_ql]');
    sel.value = 'TTA';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    expect(el.querySelector('[data-act="import"]').disabled).toBe(false);
    expect(el.textContent).toContain('1 đã có');
  });
});
