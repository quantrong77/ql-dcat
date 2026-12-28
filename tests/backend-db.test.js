import { beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

globalThis.SCHEMA = require('../backend/Schema.js').SCHEMA;
const store = new Map();
const cache = {
  get: (k) => store.get(k) ?? null,
  getAll: (ks) => Object.fromEntries(ks.filter((k) => store.has(k)).map((k) => [k, store.get(k)])),
  put: (k, v) => { if (String(v).length > 100000) throw new Error('quá 100 KB'); store.set(k, v); },
  putAll: (o) => Object.entries(o).forEach(([k, v]) => cache.put(k, v)),
  removeAll: (ks) => ks.forEach((k) => store.delete(k))
};
let reads = 0;
let data = [];
const sheet = { getDataRange: () => { reads++; return { getValues: () => data.map((r) => r.slice()) }; } };
globalThis.CacheService = { getScriptCache: () => cache };
globalThis.PropertiesService = { getScriptProperties: () => ({ getProperty: () => 'ss-id' }) };
globalThis.SpreadsheetApp = { openById: () => ({ getSheetByName: () => sheet }) };
const D = require('../backend/Db.js');

const big = (n) => [SCHEMA.DungCu, ...Array.from({ length: n }, (_, i) => SCHEMA.DungCu.map((h) => (h === 'created_at' ? new Date(Date.UTC(2026, 0, 1 + (i % 28))) : `${h}-${i}-Đội Truyền tải điện`)))];

describe('bộ nhớ tạm của máy chủ (Db.js)', () => {
  beforeEach(() => { store.clear(); reads = 0; D.dbResetMemo_(); });

  it('bảng lớn được chia mẩu (mỗi mẩu dưới 100 KB) và đọc lại đúng, giữ kiểu ngày', () => {
    data = big(3000);
    const a = D.dbValues_('DungCu');
    D.dbResetMemo_();
    const b = D.dbValues_('DungCu');
    expect(reads).toBe(1);
    const meta = JSON.parse(store.get('db2_DungCu'));
    expect(meta.n).toBeGreaterThan(3);
    expect(b).toEqual(a);
    expect(b[1][SCHEMA.DungCu.indexOf('created_at')]).toBeInstanceOf(Date);
  });

  it('thiếu một mẩu thì đọc lại từ sheet', () => {
    data = big(1500);
    D.dbValues_('DungCu');
    const meta = JSON.parse(store.get('db2_DungCu'));
    store.delete(`db2_DungCu_${meta.t}_1`);
    D.dbResetMemo_();
    D.dbValues_('DungCu');
    expect(reads).toBe(2);
  });

  it('ghi xong (xóa bản tạm) thì lần đọc sau lấy dữ liệu mới', () => {
    data = big(5);
    D.dbValues_('BienBan');
    D.dbInvalidate_('BienBan');
    data = big(6);
    D.dbResetMemo_();
    expect(D.dbValues_('BienBan')).toHaveLength(7);
  });

  it('có thao tác ghi trong lúc đang đọc sheet thì không lưu bản có thể đã cũ', () => {
    data = big(5);
    const gen = cache.get('db2g_DungCu') || '';
    D.dbInvalidate_('DungCu'); // một yêu cầu khác vừa ghi
    expect(D.dbCachePut_(cache, 'DungCu', data, gen)).toBe(false);
    expect(store.has('db2_DungCu')).toBe(false);
  });

  it('đọc để ghi không dùng và không lưu bản tạm', () => {
    data = big(5);
    D.dbValues_('DungCu', true);
    expect(store.has('db2_DungCu')).toBe(false);
  });

  it('bảng quá lớn (quá số mẩu cho phép) thì không lưu tạm', () => {
    expect(D.dbCachePut_(cache, 'DungCu', [['x'.repeat(30000 * 61)]], '')).toBe(false);
  });

  it('sheet không có trong danh sách nhớ tạm thì luôn đọc thẳng', () => {
    data = [['thoi_gian']];
    D.dbValues_('NhatKy'); D.dbResetMemo_(); D.dbValues_('NhatKy');
    expect(reads).toBe(2);
  });
});

describe('ô chữ bị Sheets đổi thành ngày', () => {
  beforeEach(() => { store.clear(); D.dbResetMemo_(); });
  const row = (o) => SCHEMA.KetQua.map((h) => o[h] ?? '');
  const vn = (m, d) => new Date(Date.UTC(2026, m - 1, d) - 7 * 3600e3); // 0 giờ Việt Nam

  it('đọc lại đúng điện áp/thời gian và dòng rò, giữ nguyên ô chữ và số', () => {
    data = [SCHEMA.KetQua,
      row({ id: 'a', dien_ap_thoi_gian: vn(3, 20), dong_ro: vn(8, 7) }),
      row({ id: 'b', dien_ap_thoi_gian: '100/30/5', dong_ro: 7.8 })];
    for (let i = 0; i < 2; i++) { // lần hai đọc từ bộ nhớ tạm
      D.dbResetMemo_();
      expect(D.dbAll('KetQua').map((k) => [k.dien_ap_thoi_gian, k.dong_ro])).toEqual([['20/3', '7.8'], ['100/30/5', 7.8]]);
    }
  });

  it('chữ dạng ngày do trang cũ lưu lại cũng đổi về đúng; cột khác giữ nguyên', () => {
    data = [SCHEMA.KetQua, row({ id: 'a', dien_ap_thoi_gian: '2026-03-10', dong_ro: '2026-08-07', nguyen_nhan: '2026-03-10' })];
    expect(D.dbAll('KetQua')[0]).toMatchObject({ dien_ap_thoi_gian: '10/3', dong_ro: '7.8', nguyen_nhan: '2026-03-10' });
  });

  it('ghi sang biên bản khác thì ô cũ được lưu lại thành chữ', () => {
    data = [SCHEMA.KetQua, row({ id: 'a', bien_ban_id: 'BB1', dien_ap_thoi_gian: vn(3, 10) })];
    let written;
    Object.assign(sheet, { getLastRow: () => data.length, getRange: () => ({ clearContent() {}, setValues: (v) => { written = v; } }) });
    globalThis.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
    D.dbReplaceWhere('KetQua', (k) => k.bien_ban_id === 'BB2', []);
    expect(written[0][SCHEMA.KetQua.indexOf('dien_ap_thoi_gian')]).toBe("'10/3");
    D.dbUpsertMany('KetQua', 'id', [{ id: 'b' }], (c, v) => (typeof v === 'string' && v ? `'${v}` : v));
    expect(written[0][SCHEMA.KetQua.indexOf('dien_ap_thoi_gian')]).toBe("'10/3");
  });
});
