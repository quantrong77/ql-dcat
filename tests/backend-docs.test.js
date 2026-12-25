import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const C = require('../backend/Catalog.js');
globalThis.str_ = C.str_ || ((v) => (v === null || v === undefined ? '' : String(v).trim()));
globalThis.plainRow_ = C.plainRow_;
const D = require('../backend/Docs.js');

describe('validateTemplateUpload', () => {
  const ok = { loai_bb: 'BBTN_GUB', ten: 'mau.docx', tags: ['so_bb'] };
  it('accepts a docx for a known type', () => {
    expect(D.validateTemplateUpload(ok, 1000, 'PK')).toEqual([]);
  });
  it.each([
    [{ ...ok, loai_bb: 'XX' }, 1000, 'PK', 'Chọn loại mẫu'],
    [{ ...ok, ten: 'mau.doc' }, 1000, 'PK', '.docx'],
    [ok, 0, '', 'rỗng'],
    [ok, 6 * 1024 * 1024, 'PK', '5 MB'],
    [ok, 1000, 'MZ', 'không phải .docx'],
    [{ ...ok, tags: [] }, 1000, 'PK', 'chưa có trường']
  ])('rejects %j', (p, len, head, msg) => {
    expect(D.validateTemplateUpload(p, len, head).join(' ')).toContain(msg);
  });
  it('knows the certificate template type', () => {
    expect(Object.keys(D.TEMPLATE_LOAI)).toContain('GCN_SAO');
  });
});

describe('buildMultipart_', () => {
  it('wraps metadata and file bytes', () => {
    const enc = (s) => [...Buffer.from(s, 'utf8')];
    const out = Buffer.from(D.buildMultipart_('B', { name: 'x' }, 'application/x', [1, 2, 3], enc));
    const text = out.toString('latin1');
    expect(text.startsWith('--B\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"x"}\r\n--B\r\nContent-Type: application/x\r\n\r\n')).toBe(true);
    expect(text.endsWith('\x01\x02\x03\r\n--B--')).toBe(true);
  });
});

describe('joinBienBanItems', () => {
  it('joins results with tools, keeps sheet order and result fields win', () => {
    const kq = [
      { id: 'K2', bien_ban_id: 'BB1', dung_cu_id: 'D2', ket_qua: 'dat' },
      { id: 'KX', bien_ban_id: 'BB9', dung_cu_id: 'D1', ket_qua: 'dat' },
      { id: 'K1', bien_ban_id: 'BB1', dung_cu_id: 'D1', ket_qua: 'khong_dat' }
    ];
    const dc = [
      { id: 'D1', ma_hieu: 'G-01', loai: 'GANG', ngay_tn_tiep: new Date('2027-06-08T17:00:00Z') },
      { id: 'D2', ma_hieu: 'U-01', loai: 'UNG' }
    ];
    const r = D.joinBienBanItems('BB1', kq, dc);
    expect(r.map((x) => x.id)).toEqual(['K2', 'K1']);
    expect(r[1]).toMatchObject({ ma_hieu: 'G-01', loai: 'GANG', ket_qua: 'khong_dat', ngay_tn_tiep: '2027-06-09' });
  });
});
