import { describe, expect, it } from 'vitest';
import { buildTables } from '../src/import/pdftable.js';
import { matchTools, parseBienBan, splitOldCode } from '../src/import/oldbb.js';

const h = (at, a, b) => ({ at, a, b });
const t = (str, x, y, w = 10) => ({ str, x, y, w, size: 10 });

describe('đọc bảng từ đường kẻ PDF', () => {
  it('gộp ô theo đường kẻ, ghép chữ nhiều dòng, tách hai bảng rời', () => {
    // 3 cột, 3 dòng; tiêu đề: cột 1 gộp dọc 2 dòng, cột 2-3 gộp ngang ở dòng đầu.
    const lines = {
      h: [h(0, 0, 90), h(20, 30, 90), h(40, 0, 90), h(60, 0, 90), h(100, 0, 30), h(120, 0, 30)],
      v: [h(0, 0, 60), h(30, 0, 60), h(60, 20, 60), h(90, 0, 60), h(0, 100, 120), h(30, 100, 120)]
    };
    const texts = [t('Mã', 5, 15), t('hiệu', 5, 30), t('Điện trở', 45, 14, 30), t('Trước', 32, 35, 20), t('Sau', 65, 35),
      t('A-', 3, 55, 8), t('01', 11, 55, 8), t('>1', 35, 55), t('Đạt', 65, 55), t('khác', 5, 115), t('ngoài bảng', 200, 50)];
    expect(buildTables(lines, texts)).toEqual([[['Mã\nhiệu', 'Điện trở', ''], ['', 'Trước', 'Sau'], ['A-01', '>1', 'Đạt']], [['khác']]]);
  });
  it('tách chữ hai ô bị gộp một mẩu, giữ nguyên chữ trong ô gộp ngang', () => {
    const lines = { h: [h(0, 0, 100), h(20, 0, 100), h(40, 0, 100)], v: [h(0, 0, 40), h(50, 20, 40), h(100, 0, 40)] };
    expect(buildTables(lines, [t('Điện trở cách điện', 5, 14, 90), t('KIEU-UA 2022', 10, 34, 75)])).toEqual([[['Điện trở cách điện', ''], ['KIEU-UA', '2022']]]);
  });
});

describe('đọc dòng dụng cụ', () => {
  const head = ['TT', 'Mã hiệu', 'Kết quả'];
  it('nhận số thứ tự "1.", mã kèm mã cũ, báo số thứ tự nhảy', () => {
    const r = parseBienBan({ text: 'BIÊN BẢN THÍ NGHIỆM GĂNG, ỦNG CÁCH ĐIỆN', tables: [[head, ['I', 'GĂNG CÁCH ĐIỆN', ''], ['1.', 'H G1.0-X-04 (cũ H G5-X-04)', 'Đạt'], ['3.', 'H G1.0-X-05', 'Đạt'], ['II', 'ỦNG CÁCH ĐIỆN', ''], ['1.', 'H U26.5-X-01', 'Đạt']]] });
    expect(r.rows.map((x) => [x.ma_hieu, x.ma_truoc, x.loai])).toEqual([['H G1.0-X-04', 'H G5-X-04', 'GANG'], ['H G1.0-X-05', '', 'GANG'], ['H U26.5-X-01', '', 'UNG']]);
    expect(r.warnings.filter((w) => w.includes('nhảy'))).toHaveLength(1);
    expect(splitOldCode('H G1-X-01')).toEqual(['H G1-X-01', '']);
  });
  it('ghép với dụng cụ còn mang mã cũ ghi trong biên bản', () => {
    const [r] = matchTools([{ ma_hieu: 'H G1.0-X-04', ma_truoc: 'H G5-X-04', loai: 'GANG' }], 'X', [{ id: 'D', don_vi_ql: 'X', ma_hieu: 'H G5-X-04', loai: 'GANG', trang_thai: 'dang_dung' }]);
    expect(r).toMatchObject({ dung_cu_id: 'D', ghep: 'gan_giong', ma_cu: 'H G5-X-04' });
  });
});
