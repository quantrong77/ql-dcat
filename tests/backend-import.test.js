import { beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);

globalThis.SCHEMA = require('../backend/Schema.js').SCHEMA;
const { prepareImport, toCellValue_, computeStats } = require('../backend/Import.js');

const known = { donVi: ['ĐZLH', 'TBADL'], loai: ['GANG', 'SAO_CD'] };
const dc = (id, extra = {}) => ({ id, don_vi_ql: 'ĐZLH', loai: 'GANG', ma_hieu: id, ...extra });

describe('prepareImport', () => {
  it('accepts valid tables', () => {
    const r = prepareImport({ tables: { DungCu: [dc('DC-1')], KetQua: [{ id: 'KQ-1', dung_cu_id: 'DC-1', ket_qua: 'dat' }] } }, known);
    expect(Object.keys(r.tables)).toEqual(['DungCu', 'KetQua']);
  });
  it.each([
    [{}, 'tables'],
    [{ tables: [] }, 'tables'],
    [{ tables: { Users: [{ id: 'x' }] } }, 'Users'],
    [{ tables: { DungCu: {} } }, 'danh sách'],
    [{ tables: { DungCu: [dc('DC-1', { mat_khau: 1 })] } }, 'cột lạ'],
    [{ tables: { DungCu: [dc('')] } }, 'thiếu id'],
    [{ tables: { DungCu: [dc('DC-1'), dc('DC-1')] } }, 'trùng id'],
    [{ tables: { DungCu: [dc('DC-1', { don_vi_ql: 'XYZ' })] } }, 'đơn vị XYZ'],
    [{ tables: { DungCu: [dc('DC-1', { loai: 'MU' })] } }, 'loại MU'],
    [{ tables: { DungCu: [] } }, 'Không có dòng'],
    [{ tables: { DungCu: [null] } }, 'không phải object']
  ])('rejects %j', (payload, msg) => {
    let err;
    try { prepareImport(payload, known); } catch (e) { err = e; }
    expect(err.appCode).toBe('VALIDATION');
    expect(err.message).toContain(msg);
  });
  it('caps the error list', () => {
    const rows = Array.from({ length: 15 }, (_, i) => dc('DC-' + i, { loai: 'X' }));
    let err;
    try { prepareImport({ tables: { DungCu: rows } }, known); } catch (e) { err = e; }
    expect(err.message).toContain('… và 5 lỗi khác.');
  });
});

describe('toCellValue_', () => {
  it('turns ISO dates in date columns into local Dates', () => {
    const d = toCellValue_('ngay_tn', '2026-06-12');
    expect(d).toBeInstanceOf(Date);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 5, 12]);
    expect(toCellValue_('hieu_luc_den', '2027-06-04')).toBeInstanceOf(Date);
  });
  it('protects text from Sheets auto-conversion', () => {
    expect(toCellValue_('dien_ap_thoi_gian', '10/3')).toBe("'10/3");
    expect(toCellValue_('so_bb', '2026-06-12')).toBe("'2026-06-12");
    expect(toCellValue_('ngay_tn', 'không rõ')).toBe("'không rõ");
  });
  it('keeps numbers, dates and blanks', () => {
    const now = new Date();
    expect(toCellValue_('cap_kv', 26.5)).toBe(26.5);
    expect(toCellValue_('updated_at', now)).toBe(now);
    expect(toCellValue_('x', null)).toBe('');
    expect(toCellValue_('x', '')).toBe('');
  });
});

describe('computeStats', () => {
  it('counts tables, types, units and results', () => {
    const s = computeStats({
      DungCu: [dc('a'), dc('b', { loai: 'SAO_CD' }), dc('c', { don_vi_ql: 'TBADL' })],
      KetQua: [{ dung_cu_id: 'a', ket_qua: 'dat' }, { dung_cu_id: 'b', ket_qua: 'khong_dat' }],
      BienBan: [{ id: 'BB-1' }]
    });
    expect(s).toEqual({
      bang: { DungCu: 3, BienBan: 1, KetQua: 2, GiayCN: 0 },
      loai: { GANG: 2, SAO_CD: 1 },
      don_vi: { 'ĐZLH': 2, TBADL: 1 },
      ket_qua: { dat: 1, khong_dat: 1, chua_tn: 1 }
    });
  });

  // Đối soát thật: nếu đã chạy scripts/migrate_excel.py ra ../data/migration_*.json thì số liệu JS phải khớp Python.
  const dataDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../data');
  const files = existsSync(dataDir) ? readdirSync(dataDir).filter((f) => /^migration_.*\.json$/.test(f)) : [];
  it.skipIf(!files.length)('matches the Python stats of the migration file', () => {
    const load = (f) => JSON.parse(readFileSync(join(dataDir, f), 'utf8'));
    const excel = files.map(load).filter((m) => /\.xlsx?$/i.test(m.nguon));
    // File từ PDF chỉ chứa phần mới; expected là tổng sau khi nạp chồng lên file Excel (ghép theo id).
    const merge = (base, add) => Object.fromEntries(['DungCu', 'BienBan', 'KetQua', 'GiayCN'].map((t) => {
      const byId = new Map((base[t] || []).map((r) => [r.id, r]));
      (add[t] || []).forEach((r) => byId.set(r.id, { ...byId.get(r.id), ...r }));
      return [t, [...byId.values()]];
    }));
    for (const f of files) {
      const m = load(f);
      const isExcel = /\.xlsx?$/i.test(m.nguon);
      expect(computeStats(isExcel ? m.tables : merge(excel[0].tables, m.tables))).toEqual(m.expected);
      expect(() => prepareImport({ tables: m.tables }, {
        donVi: Object.keys(m.expected.don_vi), loai: Object.keys(m.expected.loai)
      })).not.toThrow();
    }
  });
});

describe('dbUpsertMany', () => {
  let sheet;
  beforeEach(() => {
    sheet = makeSheet([['id', 'ten', 'created_at'], ['A', 'cũ', 'd0'], ['', '', '']]);
    // Mô phỏng dịch vụ Apps Script để chạy Db.js thật.
    globalThis.PropertiesService = { getScriptProperties: () => ({ getProperty: () => 'ss-id' }) };
    globalThis.SpreadsheetApp = { openById: () => ({ getSheetByName: () => sheet }) };
    globalThis.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
    globalThis.SCHEMA.T = ['id', 'ten', 'created_at'];
    dbResetMemo_();
  });
  const { dbResetMemo_, dbUpsertMany } = require('../backend/Db.js');

  it('updates existing ids, appends new ones, keeps untouched cells and applies defaults to new rows only', () => {
    const r = dbUpsertMany('T', 'id', [{ id: 'A', ten: 'mới' }, { id: 'B', ten: 'thêm' }], (c, v) => (typeof v === 'string' && v ? v + '!' : v), { created_at: 'd1' });
    expect(r).toEqual({ them: 1, cap_nhat: 1, tong: 2 });
    expect(sheet.data.slice(1)).toEqual([['A!', 'mới!', 'd0!'], ['B!', 'thêm!', 'd1!']]);
  });
  it('is idempotent when the same rows are loaded twice', () => {
    dbUpsertMany('T', 'id', [{ id: 'B', ten: 'x' }]);
    const r = dbUpsertMany('T', 'id', [{ id: 'B', ten: 'x' }]);
    expect(r).toEqual({ them: 0, cap_nhat: 1, tong: 2 });
  });
});

function makeSheet(data) {
  return {
    data,
    getLastRow() { return this.data.length; },
    getDataRange() { const s = this; return { getValues: () => s.data.map((r) => r.slice()) }; },
    getRange(row, col, nRows, nCols) {
      const s = this;
      return {
        clearContent() { s.data.splice(row - 1, nRows); },
        setValues(values) { values.forEach((v, i) => { s.data[row - 1 + i] = v.slice(0, nCols); }); }
      };
    }
  };
}

describe('Drive PDF linking', () => {
  const { parseFolderId, matchPdfLinks } = require('../backend/Import.js');
  it('parses folder ids from ids and links', () => {
    expect(parseFolderId('1FakeFolderIdForTests_abcdefghij')).toBe('1FakeFolderIdForTests_abcdefghij');
    expect(parseFolderId('https://drive.google.com/drive/folders/1FakeFolderIdForTests_abcdefghij?usp=sharing')).toBe('1FakeFolderIdForTests_abcdefghij');
    expect(parseFolderId('abc')).toBe('');
    expect(parseFolderId("x'; drop")).toBe('');
  });
  it('links by file name, case-insensitive, skipping already linked rows', () => {
    const r = matchPdfLinks(
      [{ id: 'BB-1', file_pdf: 'A.pdf' }, { id: 'BB-2', file_pdf: 'https://drive.google.com/x' }, { id: 'BB-3', file_pdf: 'B.pdf' }, { id: 'BB-4', file_pdf: '' }],
      [{ name: 'a.PDF', url: 'u1' }]
    );
    expect(r).toEqual({ patches: [{ id: 'BB-1', file_pdf: 'u1' }], missing: ['B.pdf'] });
  });
});
