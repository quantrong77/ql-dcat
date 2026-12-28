// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { codeKey, docxContent, fileDate, findExisting, matchTools, pairFiles, parseBienBan, parseVnDate, resolveUnit, resultCode, unitKey } from '../src/import/oldbb.js';

const W = (body) => `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
const p = (t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
const tc = (t, span) => `<w:tc>${span ? `<w:tcPr><w:gridSpan w:val="${span}"/></w:tcPr>` : ''}${p(t)}</w:tc>`;
const tr = (...cells) => `<w:tr>${cells.join('')}</w:tr>`;
const xml = W([
  p('BIÊN BẢN THÍ NGHIỆM'), p('GĂNG, ỦNG CÁCH ĐIỆN, BÚT THỬ ĐIỆN'), p('(Test report)'),
  p('Tên dự án/tên trạm (Project): Tổ TTLĐ Thử A'), p('Lý do thí nghiệm (Purpose of test): Thí nghiệm định kỳ lần 1 năm 2026'),
  p('Ngày thí nghiệm (Date): 05/06/2026'), p('Ngày thí nghiệm lần sau (Date): 05/12/2026'),
  p('Nhiệt độ (Temp.) = 300C; Độ ẩm (Humidity) = 65 %'),
  `<w:tbl>${tr(tc('STT'), tc('Mã hiệu'), tc('Cấp điện áp'), tc('Kiểm tra bên ngoài'), tc('Kết quả'))}
    ${tr(tc('I'), tc('GĂNG CÁCH ĐIỆN', 4))}
    ${tr(tc('1'), tc('YOTSUGI G26.5 - TTA - 01'), tc('26,5 kV'), tc('Bình thường'), tc('Đạt'))}
    ${tr(tc('2'), tc('YOTSUGI G26.5-TTA-02'), tc('26,5'), tc('Thủng ngón'), tc('Không đạt'))}
    ${tr(tc('II'), tc('BÚT THỬ ĐIỆN', 4))}
    ${tr(tc('1'), tc('SEW BT220-TTA-01'), tc('220'), tc('Bình thường'), tc('Đạt'))}
    ${tr(tc('3'), tc('Ghi chú 1'), tc(''), tc(''), tc(''))}</w:tbl>`,
  p('Nơi nhận:'), p('- SCTNĐ3;'), p('- TTA;')
].join(''));

describe('reading an old report', () => {
  const parsed = parseBienBan(docxContent(xml, new DOMParser()), '2026.06.05_To TTLD Thu A_BBTN.docx');
  it('reads the general information', () => {
    expect(parsed).toMatchObject({ title: 'GĂNG, ỦNG CÁCH ĐIỆN, BÚT THỬ ĐIỆN', loai_bb: 'BBTN_GUB', unitCode: 'TTA', unitName: 'Tổ TTLĐ Thử A',
      ngay_tn: '2026-06-05', lan_sau: '2026-12-05', nhiet_do: 30, do_am: 65, ly_do: 'Thí nghiệm định kỳ lần 1 năm 2026' });
  });
  it('reads result rows by section, skipping rows without results', () => {
    expect(parsed.rows.map((r) => [r.loai, r.ma_hieu, r.cap_kv, r.ket_qua, r.nguyen_nhan])).toEqual([
      ['GANG', 'YOTSUGI G26.5-TTA-01', 26.5, 'dat', ''],
      ['GANG', 'YOTSUGI G26.5-TTA-02', 26.5, 'khong_dat', 'Thủng ngón'],
      ['BUT', 'SEW BT220-TTA-01', 220, 'dat', '']
    ]);
  });
  it('falls back to the file date and fixes a wrong year', () => {
    expect(parseBienBan({ text: 'BIÊN BẢN THỬ NGHIỆM\nDÂY AN TOÀN, KHÓA CHỐNG NGÃ\n', tables: [] }, '2026.12.17_x.pdf')).toMatchObject({ loai_bb: 'BBTN_DAY', ngay_tn: '2026-12-17' });
    expect(parseBienBan({ text: 'Ngày thí nghiệm (Date): 05/06/2025\n', tables: [] }, '2026.06.05 x.docx').ngay_tn).toBe('2026-06-05');
    expect(parseBienBan({ text: 'BIÊN BẢN KIỂM ĐỊNH SÀO CÁCH ĐIỆN\n', tables: [] }).loai_bb).toBe('BBKD_SAO');
  });
});

describe('helpers', () => {
  it('parses dates and results', () => {
    expect([parseVnDate('5/6/2026'), parseVnDate('31/02/2026'), fileDate('540_2026.06.07_x.pdf'), fileDate('20261211 x')]).toEqual(['2026-06-05', '', '2026-06-07', '2026-12-11']);
    expect(resultCode('Thủng, không đạt')).toEqual(['khong_dat', 'Thủng']);
  });
  it('builds a code key that ignores the unit part', () => {
    expect(codeKey('YOTSUGI G1.0-TĐT-01').rest).toBe(codeKey('YOTSUGI G1-DT-1').rest);
  });
  it('recognises old and new unit names', () => {
    const units = [{ ma: 'TNLĐ', ten: 'Đội Sửa chữa, thí nghiệm điện Lâm Đồng' }, { ma: 'ĐZLH', ten: 'Đội QLVH ĐZ Lâm Hà' }];
    expect(unitKey('Tổ thí nghiệm điện Lâm Đồng.')).toBe(unitKey('Đội Sửa chữa, thí nghiệm điện Lâm Đồng'));
    expect(resolveUnit({ unitCode: '', unitName: 'Tổ TNĐ Lâm Đồng' }, units)).toBe('TNLĐ');
    expect(resolveUnit({ unitCode: '', unitName: 'Tổ QLVH ĐZ Lâm Hà' }, units)).toBe('ĐZLH');
    expect(resolveUnit({ unitCode: 'ĐZLH', unitName: '' }, units)).toBe('ĐZLH');
    expect(resolveUnit({ unitCode: 'X', unitName: 'Không rõ' }, units)).toBe('');
  });
  it('matches tools exactly or by a single similar code', () => {
    const tools = [{ id: 'A', don_vi_ql: 'U', ma_hieu: 'YOTSUGI G1-TTA-01', loai: 'GANG' }, { id: 'B', don_vi_ql: 'U', ma_hieu: 'SEW BT220-TTA-01', loai: 'BUT' }, { id: 'C', don_vi_ql: 'V', ma_hieu: 'X-1', loai: 'GANG' }];
    const m = matchTools([{ ma_hieu: 'YOTSUGI G1.0-TTA-01', loai: 'GANG' }, { ma_hieu: 'sew bt220-tta-01', loai: 'BUT' }, { ma_hieu: 'X-1', loai: 'GANG' }], 'U', tools);
    expect(m.map((r) => [r.dung_cu_id, r.ghep, r.ma_cu])).toEqual([['A', 'gan_giong', 'YOTSUGI G1-TTA-01'], ['B', 'ma', ''], ['', 'moi', '']]);
  });
  it('nhận dụng cụ theo mã cũ đã đổi, trừ khi biên bản có cả mã mới', () => {
    const tools = [{ id: 'A', don_vi_ql: 'U', loai: 'THAM', ma_hieu: 'MOI', ma_cu: ['CU'], trang_thai: 'dang_dung' }];
    expect(matchTools([{ ma_hieu: 'cu', loai: 'THAM' }], 'U', tools)[0]).toMatchObject({ dung_cu_id: 'A', ghep: 'ma_cu', ma_cu: 'MOI' });
    expect(matchTools([{ ma_hieu: 'CU', loai: 'THAM' }, { ma_hieu: 'MOI', loai: 'THAM' }], 'U', tools).map((r) => r.dung_cu_id)).toEqual(['', 'A']);
  });
  it('picks the existing report with the most shared tools', () => {
    const list = [{ id: 'B1', don_vi_ql: 'U', loai_bb: 'BBTN_GUB', ngay_tn: '2026-12-11' }, { id: 'B2', don_vi_ql: 'U', loai_bb: 'BBTN_GUB', ngay_tn: '2026-12-11' }];
    const meta = { don_vi_ql: 'U', loai_bb: 'BBTN_GUB', ngay_tn: '2026-12-11' };
    expect(findExisting(meta, list, [{ dung_cu_id: 'T3' }], { B1: ['T1'], B2: ['T3'] }).id).toBe('B2');
    expect(findExisting(meta, list, [{ dung_cu_id: 'T9' }], { B1: ['T1'], B2: ['T3'] })).toBeNull();
    expect(findExisting(meta, [list[0]]).id).toBe('B1');
    expect(findExisting({ ...meta, ngay_tn: '2026-12-12' }, list)).toBeNull();
  });
  it('pairs a DOCX and a PDF with the same name', () => {
    const files = [{ name: 'a.docx' }, { name: 'A.pdf' }, { name: 'b.pdf' }, { name: 'c.txt' }];
    expect(pairFiles(files).map((x) => [x.key, Boolean(x.docx), Boolean(x.pdf)])).toEqual([['a', true, true], ['b', false, true]]);
  });
});
