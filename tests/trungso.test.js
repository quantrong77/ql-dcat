import { describe, expect, it } from 'vitest';
import { duplicateGroups, findExisting } from '../src/import/oldbb.js';
import { defaultAction, droppedCount, entryErrors, importPayload } from '../src/pages/napbienban.js';

const bb = (id, x = {}) => ({ id, so_bb: '20/BBTN-X', ngay_ban_hanh: '2026-12-25', ngay_tn: '2026-12-22', don_vi_ql: 'U', loai_bb: 'BBKD_SAO', trang_thai: 'ban_hanh', nguon: 'pdf', so_dc: 3, ...x });
const meta = { don_vi_ql: 'U', loai_bb: 'BBKD_SAO', ngay_tn: '2026-12-22', so_bb: '20/BBTN-X', ngay_ban_hanh: '2026-12-25' };

describe('trùng số văn bản', () => {
  it('gom bản trùng: giữ bản có dụng cụ, đánh dấu bản lệch ngày, không gộp số của năm khác', () => {
    const g = duplicateGroups([bb('RONG', { nguon: 'nap_pdf', so_dc: 0 }), bb('DU'), bb('LECH', { nguon: 'nap_pdf', so_dc: 0, ngay_tn: '2025-12-16' }),
      bb('KHAC', { so_dc: 2 }), bb('NAM', { ngay_ban_hanh: '2025-12-25', ngay_tn: '2025-12-22' }), bb('LE', { so_bb: '21/BBTN-X' }), bb('CHUA', { so_bb: '' })]);
    expect(g).toHaveLength(1);
    expect(g[0].giu.id).toBe('DU');
    expect(g[0].bo.map((b) => [b.id, b.lech])).toEqual([['RONG', false], ['LECH', true]]);
    expect(g[0].khac.map((b) => b.id)).toEqual(['KHAC']);
    expect(duplicateGroups([bb('A', { nguon: 'nap_pdf', so_dc: 0 }), bb('B', { nguon: 'nap_pdf', so_dc: 0 })])[0].bo).toEqual([]);
  });
  it('tìm biên bản đã có theo số trước, theo ngày thì bỏ biên bản mang số khác', () => {
    expect(findExisting(meta, [bb('NGAY', { so_bb: '19/BBTN-X' }), bb('SO', { so_dc: 0 })], [], {}).id).toBe('SO');
    expect(findExisting(meta, [bb('LECH', { ngay_tn: '2025-12-16', so_dc: 9 }), bb('DUNG', { so_dc: 0 })]).id).toBe('DUNG');
    expect(findExisting(meta, [bb('NGAY', { so_bb: '19/BBTN-X' })])).toBe(null);
    expect(findExisting(meta, [bb('APP', { so_bb: '', nguon: 'app' })]).id).toBe('APP');
  });
  const entry = (x = {}) => { const ex = bb('OLD', x.ex); return { meta, pdf: {}, rows: [{ dung_cu_id: '1' }, { dung_cu_id: '2' }], known: ['1', '2'], existing: ex, sameNo: ex.so_bb ? [ex] : [], ...x.entry }; };
  it('mặc định thay thế khi trùng số; có chỗ lệch thì để người dùng quyết định', () => {
    expect(defaultAction(entry())).toBe('replace');
    expect(defaultAction(entry({ entry: { known: ['1', '2', '3'] } }))).toBe('skip');
    expect(droppedCount(entry({ entry: { known: ['1', '2', '3'] } }))).toBe(1);
    expect(defaultAction(entry({ ex: { ngay_tn: '2025-12-16' } }))).toBe('skip');
    expect(defaultAction(entry({ ex: { nguon: 'app', so_bb: '' } }))).toBe('replace');
    expect(defaultAction(entry({ ex: { nguon: 'app', so_bb: '' }, entry: { known: ['1'] } }))).toBe('skip');
  });
  it('không cho nạp thành biên bản thứ hai; bản lập trong app không gửi kết quả', () => {
    expect(entryErrors({ ...entry(), action: 'new' }, { perms: ['bbkd.write'] })[0]).toMatch(/20\/BBTN-X đã có/);
    expect(importPayload({ ...entry(), action: 'replace' })).toMatchObject({ mode: 'replace', id: 'OLD', items: [{ dung_cu_id: '1' }, { dung_cu_id: '2' }] });
    expect(importPayload({ ...entry({ ex: { nguon: 'app' } }), action: 'replace' }).items).toEqual([]);
  });
});
