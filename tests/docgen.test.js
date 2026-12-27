import { describe, expect, it, vi } from 'vitest';
import PizZip from 'pizzip';
import { addMonths, buildBienBanData, buildGiayCnData, commonValue, fmtCapKv, fmtVnDate, tenMa } from '../src/docgen/bienban.js';
import { listTags, renderDocx, replaceNamedImage } from '../src/docgen/render.js';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const p = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
const tc = (t) => `<w:tc>${p(t)}</w:tc>`;

/** Docx tối thiểu: một đoạn, một bảng có hàng lặp và một ảnh tên "QR". */
function miniDocx(body) {
  const zip = new PizZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>');
  zip.file('word/media/image1.png', 'OLD');
  zip.file('word/document.xml', `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`);
  return zip.generate({ type: 'uint8array' });
}

const docText = (bytes) => new PizZip(bytes).file('word/document.xml').asText().replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');

describe('helpers', () => {
  it('formats dates and adds months clamping month end', () => {
    expect(fmtVnDate('2026-12-09')).toBe('09/12/2026');
    expect(fmtVnDate('')).toBe('');
    expect(addMonths('2026-12-09', 6)).toBe('2027-06-09');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
  });
  it('formats voltage like the issued reports', () => {
    expect(fmtCapKv(1)).toBe('1.0');
    expect(fmtCapKv(26.5)).toBe('26.5');
    expect(fmtCapKv(220)).toBe('220');
    expect(fmtCapKv('')).toBe('');
  });
  it('joins brand and code without repeating the brand', () => {
    expect(tenMa('YOTSUGI', 'U26.5-TDL-01')).toBe('YOTSUGI U26.5-TDL-01');
    expect(tenMa('NOVAX', 'NOVAX G26.5-TDL-08')).toBe('NOVAX G26.5-TDL-08');
    expect(tenMa('', 'BT-01')).toBe('BT-01');
  });
  it('keeps a header value only when all tools agree', () => {
    expect(commonValue(['FAMECA', 'FAMECA'])).toBe('FAMECA');
    expect(commonValue(['FAMECA', 'HASTINGS'])).toBe('');
    expect(commonValue(['2018', ''])).toBe('');
  });
});

describe('buildBienBanData', () => {
  const bienBan = { loai_bb: 'BBTN_GUB', ngay_tn: '2026-12-09', ly_do: 'Định kỳ', nhiet_do: 28, do_am: 69, nguoi_lap: 'A', so_bb: '' };
  const donVi = { ma: 'TBADL', ten: 'Tổ QLVH TBA 500kV Di Linh', ten_viet_tat: 'TBADL', truc_thuoc: 'TTĐLĐ' };
  const items = [
    { ma_hieu: 'U-01', loai: 'UNG', hieu: 'YOTSUGI', cap_kv: 26.5, ket_qua: 'dat', kiem_tra_ngoai: 'Bình thường', dien_ap_thoi_gian: '20/3', ngay_tn_tiep: '2027-06-08' },
    { ma_hieu: 'BT-01', loai: 'BUT', hieu: 'SEW', cap_kv: 500, ket_qua: 'dat', kiem_tra_ngoai: 'Bình thường' }
  ];
  it('fills header fields and numbers only the sections present', () => {
    const d = buildBienBanData({ bienBan, items, donVi, cauHinh: { ky_truong: 'B', ky_lanh_dao: 'C' } });
    expect(d).toMatchObject({
      don_vi_ten: 'Tổ QLVH TBA 500kV Di Linh', ngay_tn: '09/12/2026', ngay_tn_sau: '08/06/2027', nhiet_do: '28', do_am: '69',
      dg_1: 'Đạt', dg_2: 'Đạt', nguoi_tn: 'A', truong: 'B', lanh_dao: 'C', noi_nhan_1: 'TTĐLĐ', noi_nhan_2: 'TBADL', ky_nam: '2026'
    });
    expect(d.so_bb).toBe(''); // D-Office cấp số khi ký
    expect(d.sec_gang).toEqual([]);
    expect(d.sec_ung).toEqual([{ la_ma: 'I' }]);
    expect(d.sec_but).toEqual([{ la_ma: 'II' }]);
    expect(d.ung[0]).toMatchObject({ stt: '1', ten_ma: 'YOTSUGI U-01', cap_kv: '26.5', dien_ap: '20/3', ket_qua: 'Đạt' });
  });
  it('next test date = test date + cycle, ignoring the stale due date stored on the tool', () => {
    const stale = { ...items[0], ngay_tn_tiep: '2026-12-01' };
    const d = buildBienBanData({ bienBan, items: [stale, items[1]], donVi, loaiMap: { UNG: { chu_ky_thang: 6 }, BUT: { chu_ky_thang: 6 } } });
    expect(d.ngay_tn_sau).toBe('09/06/2027');
  });
  it('derives the next test date from the cycle when tools have none', () => {
    const d = buildBienBanData({ bienBan, items: [items[1]], donVi, loaiMap: { BUT: { chu_ky_thang: 6 } } });
    expect(d.ngay_tn_sau).toBe('09/06/2027');
  });
  it('reports failures in remark, conclusion and test items', () => {
    const fail = { ...items[0], ket_qua: 'khong_dat', kiem_tra_ngoai: 'Thủng', nguyen_nhan: '' };
    const d = buildBienBanData({ bienBan, items: [fail, items[1]], donVi });
    expect(d.dg_1).toBe('Không đạt');
    expect(d.dg_2).toBe('Không đạt');
    expect(d.ghi_chu).toBe('U-01: Thủng');
    expect(d.ket_luan).toContain('1/2');
  });
  it('uses plain labels for every report type and names the item kind in the conclusion', () => {
    const day = buildBienBanData({ bienBan: { ...bienBan, loai_bb: 'BBTN_DAY' }, items: [{ ma_hieu: 'H-01', loai: 'HOP_CR', ket_qua: 'dat' }], donVi });
    expect(day.dg_2).toBe('Đạt');
    const ghe = buildBienBanData({ bienBan: { ...bienBan, loai_bb: 'BBTN_GHE' }, items: [{ ma_hieu: 'G-01', ket_qua: 'dat' }], donVi });
    expect(ghe.ket_luan).toBe('Các ghế cách điện đạt yêu cầu kỹ thuật./.');
    expect(ghe.rows).toHaveLength(1);
    expect(day.sec_hop).toEqual([{ la_ma: 'I' }]);
    const sao = buildBienBanData({ bienBan: { ...bienBan, loai_bb: 'BBKD_SAO', ngay_ban_hanh: '2026-12-12' }, items: [{ ma_hieu: 'S-01', hieu: 'FAMECA', cap_kv: 220, ket_qua: 'dat' }], donVi });
    expect(sao).toMatchObject({ hang_sx: 'FAMECA', dien_ap_dm: '220', ky_ngay: '12', ky_thang: '12' });
    expect(sao.rows).toHaveLength(1);
    expect(sao.ket_luan).toContain('sào');
  });
});

describe('buildGiayCnData', () => {
  it('fills one certificate per pole', () => {
    const d = buildGiayCnData({
      bienBan: { so_bb: '12/BBKĐ', ngay_ban_hanh: '2026-12-12', nguoi_lap: 'A' },
      item: { ma_hieu: 'S-01', loai: 'SAO_CD', cap_kv: 220, ngay_tn_tiep: '2027-12-11' },
      donVi: { ten: 'Tổ TTLĐ Phan Rí', ten_viet_tat: 'TTLĐPR', truc_thuoc: 'TTĐLĐ' },
      loaiMap: { SAO_CD: { ten: 'Sào cách điện' } }, giay: { so_giay: '45/GCN' }, linkBb: 'https://x'
    });
    expect(d).toMatchObject({ loai_ten: 'Sào cách điện', ngay_bb: '12/12/2026', hieu_luc_den: '11/12/2027', so_giay: '45/GCN', link_bb: 'https://x', vi_tri: 'Tổ TTLĐ Phan Rí' });
  });
});

describe('renderDocx', () => {
  const body = p('Số: {{so_bb}}') +
    `<w:tbl><w:tr>${tc('{{#sec_gang}}{{la_ma}}')}${tc('GĂNG{{/sec_gang}}')}</w:tr>` +
    `<w:tr>${tc('{{#gang}}{{stt}}')}${tc('{{ma_hieu}}{{/gang}}')}</w:tr></w:tbl>` +
    '<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="QR" descr="QR"/><a:graphic><a:graphicData><a:blip r:embed="rId9"/></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  const tpl = miniDocx(body);

  it('lists tags of a template', () => {
    expect(listTags(tpl)).toEqual(['gang', 'la_ma', 'ma_hieu', 'sec_gang', 'so_bb', 'stt']);
  });
  it('repeats table rows, removes empty sections and fills fields', () => {
    const out = renderDocx(tpl, { so_bb: '7/BBTN', sec_gang: [{ la_ma: 'I' }], gang: [{ stt: '1', ma_hieu: 'G-01' }, { stt: '2', ma_hieu: 'G-02' }] });
    const t = docText(out);
    expect(t).toContain('Số: 7/BBTN');
    expect(t).toContain('|I|GĂNG|1|G-01|2|G-02|');
    const none = docText(renderDocx(tpl, { so_bb: '', sec_gang: [], gang: [] }));
    expect(none).not.toContain('GĂNG');
    expect(none).not.toContain('{{');
  });
  it('replaces the named QR image', () => {
    const out = renderDocx(tpl, {}, { images: { QR: new Uint8Array([1, 2, 3]) } });
    expect([...new PizZip(out).file('word/media/image1.png').asUint8Array()]).toEqual([1, 2, 3]);
    expect(replaceNamedImage(new PizZip(tpl), 'KHAC', new Uint8Array([1]))).toBe(false);
  });
  it('explains template syntax errors', () => {
    const bad = miniDocx(p('{{#mo}} thiếu đóng'));
    expect(() => renderDocx(bad, {})).toThrow(/Mẫu lỗi/);
  });
});

describe('local certificate files', async () => {
  const { giayCnName, zipFiles } = await import('../src/docgen/index.js');
  const PizZip = (await import('pizzip')).default;
  it('names a certificate by tool code and test date', () => {
    expect(giayCnName({ bienBan: { ngay_tn: '2026-12-10' } }, { ma_hieu: 'S/01' })).toBe('GCN_S-01_2026-12-10.docx');
  });
  it('zips files and keeps duplicate names apart', async () => {
    const z = new PizZip(await zipFiles([{ name: 'a.docx', bytes: new Uint8Array([1]) }, { name: 'a.docx', bytes: new Uint8Array([2]) }]));
    expect(Object.keys(z.files).sort()).toEqual(['a (2).docx', 'a.docx']);
  });
});

describe('save dialog', async () => {
  const { pickSaveTarget } = await import('../src/docgen/index.js');
  it('opens the save dialog and writes to the chosen file', async () => {
    const w = { write: vi.fn(), close: vi.fn() };
    globalThis.showSaveFilePicker = vi.fn(async () => ({ name: 'chon.docx', createWritable: async () => w }));
    const t = await pickSaveTarget('a.docx', 'application/x-test');
    expect(globalThis.showSaveFilePicker.mock.calls[0][0]).toMatchObject({ suggestedName: 'a.docx', types: [{ accept: { 'application/x-test': ['.docx'] } }] });
    await t.write(new Uint8Array([1]));
    expect(t.name).toBe('chon.docx');
    expect(w.write).toHaveBeenCalled(); expect(w.close).toHaveBeenCalled();
  });
  it('returns null when the dialog is cancelled', async () => {
    globalThis.showSaveFilePicker = vi.fn(async () => { throw Object.assign(new Error('x'), { name: 'AbortError' }); });
    expect(await pickSaveTarget('a.docx', 'm')).toBeNull();
  });
  it('falls back to a normal download when the dialog is unavailable', async () => {
    delete globalThis.showSaveFilePicker;
    const t = await pickSaveTarget('a.docx', 'm');
    expect(t.picked).toBe(false);
    expect(t.name).toBe('a.docx');
  });
});
