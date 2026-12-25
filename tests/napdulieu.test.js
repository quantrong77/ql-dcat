// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { compareStats, importSummary, parseImportFile, renderImportPanel } from '../src/pages/napdulieu.js';
import { render } from '../src/pages/quantri.js';

const sample = { version: 1, nguon: 'mau.xlsx', tao_luc: '2026-12-25T17:00:00', tables: { DungCu: [{ id: 1 }], BienBan: [], KetQua: [], GiayCN: [] }, expected: { bang: { DungCu: 1 }, loai: { GANG: 1 }, don_vi: { DV1: 1 }, ket_qua: { dat: 1 } }, warnings: [] };
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('nạp dữ liệu', () => {
  it('báo lỗi JSON hỏng, thiếu tables và bảng sai kiểu', () => {
    expect(parseImportFile('{')).toMatchObject({ ok: false });
    expect(parseImportFile('{}').error).toContain('tables');
    expect(parseImportFile('{"tables":{"DungCu":{}}}').error).toContain('DungCu');
  });

  it('đọc file hợp lệ', () => {
    expect(parseImportFile(JSON.stringify(sample))).toEqual({ ok: true, data: sample });
  });

  it('tạo câu tổng kết theo thứ tự bảng và bỏ bảng vắng', () => {
    expect(importSummary({ KetQua: { them: 3 }, DungCu: { them: 7, cap_nhat: 2 } }))
      .toBe('Đã nạp: Dụng cụ thêm 7, cập nhật 2; Kết quả thí nghiệm thêm 3, cập nhật 0.');
  });

  it('đối chiếu khớp, lệch, khóa thiếu và quy đổi mã danh mục', () => {
    const rows = compareStats(
      { bang: { DungCu: 2 }, loai: { GANG: 3, THIEU: 1 }, ket_qua: { dat: 2 }, don_vi: { DV1: 4 } },
      { bang: { DungCu: 2 }, loai: { GANG: 3 }, ket_qua: { dat: 1 }, don_vi: { DV1: 4, DV2: 2 } },
      { loaiDc: [{ ma: 'GANG', ten: 'Gang tay' }], donViQl: [{ ma: 'DV1', ten: 'Đơn vị Một' }] }
    );
    expect(rows).toContainEqual({ nhom: 'Theo loại dụng cụ', muc: 'Gang tay', file: 3, heThong: 3, khop: true });
    expect(rows).toContainEqual({ nhom: 'Theo loại dụng cụ', muc: 'THIEU', file: 1, heThong: 0, khop: false });
    expect(rows).toContainEqual({ nhom: 'Theo đơn vị quản lý', muc: 'DV2', file: 0, heThong: 2, khop: false });
    expect(rows).toContainEqual({ nhom: 'Theo kết quả', muc: 'Đạt', file: 2, heThong: 1, khop: false });
  });

  it('khi không có expected, chỉ trả thống kê hệ thống', () => {
    expect(compareStats(null, { bang: { DungCu: 2 } })).toEqual([
      { nhom: 'Số dòng mỗi bảng', muc: 'Dụng cụ', file: null, heThong: 2, khop: null }
    ]);
  });

  it('escape nguồn và cảnh báo khi render', () => {
    const html = renderImportPanel({ file: { ...sample, nguon: '<script>x</script>', warnings: ['<script>alert(1)</script>'] } });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('chọn tab, đọc file và gửi đúng payload admin.import', async () => {
    const call = vi.fn(async (action) => {
      if (action === 'danhmuc.get') return { donViQl: [], loaiDc: [] };
      if (action === 'users.list' || action === 'phancong.list') return [];
      if (action === 'admin.import') return { ket_qua: { DungCu: { them: 1, cap_nhat: 0 } }, thong_ke: sample.expected };
      throw new Error(`Unexpected action ${action}`);
    });
    const el = document.createElement('div'); document.body.append(el);
    render(el, {}, { call }); await settle();
    el.querySelector('[data-tab="import"]').click();
    const input = el.querySelector('#import-json');
    Object.defineProperty(input, 'files', { configurable: true, value: [{ name: 'sample.json', text: async () => JSON.stringify(sample) }] });
    input.dispatchEvent(new Event('change', { bubbles: true })); await settle();
    expect(el.textContent).toContain('mau.xlsx');
    el.querySelector('[data-action="import-run"]').click(); await settle();
    expect(call).toHaveBeenCalledWith('admin.import', { nguon: sample.nguon, tables: sample.tables });
    expect(el.textContent).toContain('Đã nạp: Dụng cụ thêm 1, cập nhật 0.');
    expect(el.textContent).toContain('Tất cả 4 mục khớp.');
  });
});

describe('Drive PDF linking UI', () => {
  it('summarises the link result and escapes missing names', async () => {
    const mod = await import('../src/pages/napdulieu.js');
    expect(mod.linkSummary({ da_gan: 39, so_file: 40 })).toBe('Đã gắn 39 biên bản với file PDF (thư mục có 40 file PDF).');
    const html = mod.renderImportPanel({ linkMissing: ['<b>x.pdf</b>'], folder: '"><script>' });
    expect(html).toContain('1 biên bản chưa tìm thấy file');
    expect(html).not.toContain('<b>x.pdf</b>');
    expect(html).not.toContain('"><script>');
  });
  it('calls admin.linkFiles with the folder input', async () => {
    const mod = await import('../src/pages/napdulieu.js');
    const el = document.createElement('div');
    const state = {};
    const call = vi.fn(async () => ({ da_gan: 2, so_file: 3, chua_thay: ['a.pdf'] }));
    const rerender = () => { el.innerHTML = mod.renderImportPanel(state); };
    rerender();
    mod.bindImportPanel(el, state, call, rerender);
    el.querySelector('#import-folder').value = 'https://drive.google.com/drive/folders/1FakeFolderIdForTests_abcdefghij';
    el.querySelector('[data-action="import-link"]').click();
    await vi.waitFor(() => expect(el.textContent).toContain('Đã gắn 2 biên bản'));
    expect(call).toHaveBeenCalledWith('admin.linkFiles', { folder: 'https://drive.google.com/drive/folders/1FakeFolderIdForTests_abcdefghij' });
    expect(el.textContent).toContain('1 biên bản chưa tìm thấy file');
  });
});
