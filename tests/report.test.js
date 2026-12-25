// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';
import PizZip from 'pizzip';
import * as S from '../src/report/stats.js';
import { colName, sheetNames, xlsxBytes } from '../src/report/xlsx.js';
import { bars, columns, dataTable, legend, stackedBars } from '../src/report/charts.js';

const require = createRequire(import.meta.url);
const P = require('../backend/Permissions.js');
Object.assign(globalThis, { str_: (v) => (v == null ? '' : String(v).trim()), inScope: P.inScope });
const R = require('../backend/Report.js');

const dm = {
  donViQl: [
    { ma: 'U1', ten: 'Tổ QLVH ĐZ Một', truc_thuoc: 'TTĐLĐ' },
    { ma: 'U2', ten: 'Tổ TTLĐ Hai', truc_thuoc: 'TTĐKH' }
  ],
  loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện' }, { ma: 'SAO', ten: 'Sào cách điện' }]
};
const src = {
  tools: [
    { id: 'A', ma_hieu: 'G-01', don_vi_ql: 'U1', loai: 'GANG', trang_thai: 'dang_dung' },
    { id: 'B', ma_hieu: 'G-02', don_vi_ql: 'U1', loai: 'GANG', trang_thai: 'khong_dat' },
    { id: 'C', ma_hieu: 'S-01', don_vi_ql: 'U1', loai: 'SAO', trang_thai: 'chua_tn' },
    { id: 'D', ma_hieu: 'G-09', don_vi_ql: 'U2', loai: 'GANG', trang_thai: 'hu_hong' },
    { id: 'E', ma_hieu: 'G-10', don_vi_ql: 'U2', loai: 'GANG', trang_thai: 'da_huy' },
    { id: 'F', ma_hieu: 'G-11', don_vi_ql: 'U2', loai: 'GANG', trang_thai: 'khong_dat' }
  ],
  bienBan: [
    { id: 'BB1', don_vi_ql: 'U1', trang_thai: 'ban_hanh', ngay_tn: '2025-12-04', loai_bb: 'BBTN_GUB' },
    { id: 'BB2', don_vi_ql: 'U1', trang_thai: 'ban_hanh', ngay_tn: '2026-06-04', loai_bb: 'BBTN_GUB' },
    { id: 'BB3', don_vi_ql: 'U2', trang_thai: 'ban_hanh', ngay_tn: "'2026-06-09", loai_bb: 'BBTN_GUB' },
    { id: 'BB4', don_vi_ql: 'U2', trang_thai: 'nhap', ngay_tn: '2026-07-01', loai_bb: 'BBTN_GUB' }
  ],
  ketQua: [
    { bien_ban_id: 'BB1', dung_cu_id: 'A', ket_qua: 'khong_dat', nguyen_nhan: 'Dòng rò > 9mA' },
    { bien_ban_id: 'BB2', dung_cu_id: 'A', ket_qua: 'dat' },
    { bien_ban_id: 'BB2', dung_cu_id: 'B', ket_qua: 'khong_dat', nguyen_nhan: 'Phóng điện tại 10kV' },
    { bien_ban_id: 'BB3', dung_cu_id: 'F', ket_qua: 'khong_dat', nguyen_nhan: '', kiem_tra_ngoai: 'Thủng lòng bàn tay' },
    { bien_ban_id: 'BB3', dung_cu_id: 'D', ket_qua: 'dat' },
    { bien_ban_id: 'BB4', dung_cu_id: 'F', ket_qua: 'dat' },
    { bien_ban_id: 'BB2', dung_cu_id: 'C', ket_qua: '' }
  ],
  bienDong: [
    { dung_cu_id: 'D', loai: 'hu_hong', tu_don_vi: 'U2', ngay: '2026-08-02', ghi_chu: 'Rách cổ găng' },
    { dung_cu_id: 'A', loai: 'dieu_chuyen', tu_don_vi: 'U1', ngay: '2026-08-02' }
  ]
};

describe('backend stats data', () => {
  it('keeps issued reports only and filters by scope', () => {
    const all = R.statsData(src, '*');
    expect(all.tools).toHaveLength(6);
    expect(all.results.map((r) => `${r.bien_ban_id}:${r.dung_cu_id}`)).toEqual(['BB1:A', 'BB2:A', 'BB2:B', 'BB3:F', 'BB3:D']);
    expect(all.results.find((r) => r.dung_cu_id === 'F').ngay).toBe('2026-06-09');
    expect(all.events).toEqual([{ dung_cu_id: 'D', ngay: '2026-08-02', don_vi_ql: 'U2', ghi_chu: 'Rách cổ găng' }]);
    const u1 = R.statsData(src, ['U1']);
    expect(u1.tools.map((t) => t.id)).toEqual(['A', 'B', 'C']);
    expect(u1.results.every((r) => r.don_vi_ql === 'U1')).toBe(true);
    expect(u1.events).toEqual([]);
  });
});

describe('stats', () => {
  const data = R.statsData(src, '*');
  it('classifies causes from the cause column, then the visual check', () => {
    expect(S.classifyCause({ nguyen_nhan: 'Phóng điện ở 20kV' })).toBe('phong_dien');
    expect(S.classifyCause({ nguyen_nhan: 'Dòng rò > 9mA' })).toBe('dong_ro');
    expect(S.classifyCause({ nguyen_nhan: '', kiem_tra_ngoai: 'Rách' })).toBe('co_hoc');
    expect(S.classifyCause({ nguyen_nhan: 'Đèn không sáng' })).toBe('tin_hieu');
    expect(S.classifyCause({ nguyen_nhan: '', kiem_tra_ngoai: 'Bình thường' })).toBe('khac');
  });
  it('computes the overview like the Excel dashboard (cancelled tools left out)', () => {
    const o = S.overview(S.scopeTools(data.tools));
    expect(o).toMatchObject({ tong: 5, dang_dung: 1, khong_dat: 2, hu_hong: 1, chua_tn: 1, don_vi: 2 });
    expect(o.ty_le_dat).toBeCloseTo(0.2);
    expect(o.ty_le_dat_tren_tn).toBeCloseTo(1 / 3);
  });
  it('filters by group and unit', () => {
    expect(S.scopeTools(data.tools, { khoi: 'TTĐKH' }, dm.donViQl).map((t) => t.id)).toEqual(['D', 'F']);
    expect(S.scopeTools(data.tools, { donVi: 'U1' }, dm.donViQl).map((t) => t.id)).toEqual(['A', 'B', 'C']);
  });
  it('uses the latest result per tool by default, or a year, or all', () => {
    expect(S.periodResults(data.results).map((r) => `${r.bien_ban_id}:${r.dung_cu_id}`).sort()).toEqual(['BB2:A', 'BB2:B', 'BB3:D', 'BB3:F']);
    expect(S.periodResults(data.results, '2025').map((r) => r.bien_ban_id)).toEqual(['BB1']);
    expect(S.periodResults(data.results, 'tat_ca')).toHaveLength(5);
    expect(S.yearsOf(data.results, data.events)).toEqual(['2026', '2025']);
  });
  it('counts causes, cross tabs, months and the failure list', () => {
    const st = S.computeStats(data, {});
    expect(st.causes.total).toBe(2);
    expect(Object.fromEntries(st.causes.rows.map((r) => [r.key, r.value]))).toMatchObject({ phong_dien: 1, co_hoc: 1, dong_ro: 0 });
    expect(st.byUnit.map((r) => [r.key, r.tong])).toEqual([['U1', 3], ['U2', 2]]);
    expect(st.unitType.cells.U1).toEqual({ GANG: 2, SAO: 1 });
    expect(st.failTab.total).toBe(3);
    expect(st.monthly).toEqual([
      { thang: '2025-12', dat: 0, khong_dat: 1, hu_hong: 0 },
      { thang: '2026-06', dat: 2, khong_dat: 2, hu_hong: 0 },
      { thang: '2026-08', dat: 0, khong_dat: 0, hu_hong: 1 }
    ]);
    expect(st.failList.map((r) => [r.ma_hieu, r.nguyen_nhan, r.nhom])).toEqual([
      ['G-02', 'Phóng điện tại 10kV', 'phong_dien'], ['G-09', 'Rách cổ găng', ''], ['G-11', 'Thủng lòng bàn tay', 'co_hoc']
    ]);
    const y2025 = S.computeStats(data, { ky: '2025' });
    expect(y2025.causes.rows.find((r) => r.key === 'dong_ro').value).toBe(1);
    expect(y2025.monthly).toEqual([{ thang: '2025-12', dat: 0, khong_dat: 1, hu_hong: 0 }]);
  });
});

describe('xlsx writer', () => {
  it('names columns and sheets safely', () => {
    expect([0, 25, 26, 701].map(colName)).toEqual(['A', 'Z', 'AA', 'ZZ']);
    expect(sheetNames(['A/B', 'a/b', 'x'.repeat(40)])).toEqual(['A B', 'a b (2)', 'x'.repeat(31)]);
  });
  it('writes a workbook that opens as a zip with escaped text and numbers', () => {
    const bytes = xlsxBytes([{ name: 'Tổng quan', rows: [['Chỉ tiêu', 'Giá trị'], ['A & <B>', 3], ['Tỷ lệ', { pct: 0.5 }]] }, { name: 'Hai', rows: [] }]);
    const zip = new PizZip(bytes);
    expect(zip.file('xl/workbook.xml').asText()).toContain('name="Tổng quan"');
    const sheet = zip.file('xl/worksheets/sheet1.xml').asText();
    expect(sheet).toContain('A &amp; &lt;B&gt;');
    expect(sheet).toContain('<c r="B2"><v>3</v></c>');
    expect(sheet).toContain('<c r="B3" s="2"><v>0.5</v></c>');
    expect(sheet).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(zip.file('xl/worksheets/sheet2.xml')).toBeTruthy();
    expect(zip.file('[Content_Types].xml').asText()).toContain('/xl/worksheets/sheet2.xml');
  });
});

describe('charts', () => {
  const series = [{ key: 'a', label: 'Đạt', color: '#2a9d5c' }, { key: 'b', label: 'Không đạt', color: '#b8261c' }];
  it('shows a legend only for two or more series', () => {
    expect(legend(series.slice(0, 1))).toBe('');
    expect(legend(series)).toContain('Không đạt');
  });
  it('scales bars to the largest total and escapes labels', () => {
    const html = stackedBars([{ label: '<x>', parts: { a: 3, b: 1 }, total: 4 }, { label: 'Y', parts: { a: 2, b: 0 }, total: 2 }], series);
    expect(html).toContain('&lt;x&gt;');
    expect(html).toContain('width:100%');
    expect(html).toContain('width:50%');
    expect(html.match(/viz-seg/g)).toHaveLength(3);
    expect(bars([])).toContain('Không có dữ liệu');
    expect(columns([], series)).toContain('Chưa có kết quả');
    expect(dataTable(['A', 'B'], [['x', 0]])).toContain('class="num"');
  });
});

describe('dashboard page', async () => {
  const D = await import('../src/pages/dashboard.js');
  const data = { ...R.statsData(src, '*'), today: '2026-12-25' };
  it('shortens unit names and month labels', () => {
    expect(D.shortUnit(dm, 'U1')).toBe('ĐZ Một');
    expect(D.shortUnit(dm, 'U2')).toBe('TTLĐ Hai');
    expect(D.shortUnit({ donViQl: [{ ma: 'X', ten: 'Đội QLVH ĐZ Ba' }] }, 'X')).toBe('ĐZ Ba');
    expect(D.monthLabel('2026-06')).toBe('T6/2026');
  });
  it('builds report sheets that match the figures', () => {
    const st = S.computeStats(data, {});
    const sheets = D.reportSheets(st, dm, { today: '2026-12-25' });
    expect(sheets.map((s) => s.name)).toContain('Nguyên nhân không đạt');
    const tq = Object.fromEntries(sheets[0].rows.slice(1).map((r) => [r[0], r[1]]));
    expect(tq['Tổng dụng cụ']).toBe(5);
    expect(tq['Số không đạt']).toBe(2);
    expect(sheets.find((s) => s.name === 'Theo đơn vị').rows.at(-1)).toEqual(['Tổng', 5, 1, 2, 1, 1, { pct: 0.2 }]);
    expect(sheets.find((s) => s.name === 'Danh sách không đạt').rows).toHaveLength(4);
  });
  it('renders figures, filters and exports Excel', async () => {
    const write = vi.fn(async () => {});
    const el = document.createElement('div');
    document.body.appendChild(el);
    const call = vi.fn(async (a) => (a === 'thongke.data' ? data : a === 'danhmuc.get' ? dm : { rows: [], canh_bao_ngay: 30 }));
    globalThis.showSaveFilePicker = vi.fn(async () => ({ name: 'x.xlsx', createWritable: async () => ({ write, close: async () => {} }) }));
    D.render(el, {}, { user: { scope: '*', roles: ['ADMIN'], email: 'a@example.com' }, call });
    await vi.waitFor(() => expect(el.querySelector('.kpi-row')).toBeTruthy());
    expect(el.querySelector('.kpi-fail .kpi-value').textContent).toBe('2');
    expect(el.querySelector('[data-fig="don-vi"]').textContent).toContain('ĐZ Một');
    expect(el.querySelector('[data-fig="nguyen-nhan"]').textContent).toContain('Phóng điện');
    const khoi = el.querySelector('[name="khoi"]');
    khoi.value = 'TTĐKH';
    khoi.dispatchEvent(new Event('change', { bubbles: true }));
    expect(el.querySelector('.kpi-total .kpi-value').textContent).toBe('2');
    expect([...el.querySelectorAll('[name="donVi"] option')].map((o) => o.value)).toEqual(['', 'U2']);
    el.querySelector('[data-act="export"]').click();
    await vi.waitFor(() => expect(write).toHaveBeenCalled());
    const zip = new PizZip(write.mock.calls[0][0]);
    expect(zip.file('xl/worksheets/sheet1.xml').asText()).toContain('TTĐKH');
    delete globalThis.showSaveFilePicker;
    el.remove();
  });
});
