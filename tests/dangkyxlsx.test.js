import { describe, expect, it } from 'vitest';
import PizZip from 'pizzip';
import { DK_COLS, exportBytes, headKey, readDangKyXlsx, templateBytes } from '../src/report/dangky.js';
import { xlsxBytes } from '../src/report/xlsx.js';

const dm = {
  donViQl: [{ ma: 'U1', ten: 'Truyền tải điện Một' }, { ma: 'U2', ten: 'Truyền tải điện Hai' }, { ma: 'U3', ten: 'Đã tắt', active: false }],
  loaiDc: [{ ma: 'GANG', ten: 'Găng cách điện' }, { ma: 'SAO', ten: 'Sào cách điện' }]
};
const dot = { id: 'D1', ten: 'Đợt 1/2027', tu_ngay: '2027-01-10', den_ngay: '2027-01-30', han_dang_ky: '2027-01-05' };
const xml = (bytes, p) => new PizZip(bytes).file(p).asText();

describe('mẫu đăng ký', () => {
  it('đủ 10 cột, có danh sách chọn đơn vị/loại lấy từ sheet Danh mục, bỏ đơn vị đã tắt', () => {
    const b = templateBytes(dm, { dot });
    const wb = xml(b, 'xl/workbook.xml');
    expect(wb).toMatch(/name="Đăng ký".*name="Danh mục".*name="Hướng dẫn"/);
    const s1 = xml(b, 'xl/worksheets/sheet1.xml');
    DK_COLS.forEach((c) => expect(s1).toContain(`>${c}<`));
    expect(s1).toContain('Đợt 1/2027: từ 10/01/2027 đến 30/01/2027. Hạn đăng ký 05/01/2027');
    expect(s1).toContain("<formula1>'Danh mục'!$A$2:$A$3</formula1>");
    expect(s1).toContain("<formula1>'Danh mục'!$C$2:$C$3</formula1>");
    expect(s1).toContain('<f>IF(D5=&quot;&quot;,&quot;&quot;,ROW()-4)</f>');
    const s2 = xml(b, 'xl/worksheets/sheet2.xml');
    expect(s2).toContain('Truyền tải điện Hai');
    expect(s2).not.toContain('Đã tắt');
  });

  it('đơn vị cố định khi người tải chỉ quản lý một đơn vị', () => {
    const s1 = xml(templateBytes(dm, { dot, donVi: 'U2' }), 'xl/worksheets/sheet1.xml');
    expect(s1.match(/Truyền tải điện Hai/g).length).toBe(300);
  });

  it('mẫu trống đọc lại: không có dòng dụng cụ', () => {
    const r = readDangKyXlsx(templateBytes(dm, { dot }));
    expect(r.error).toBeUndefined();
    expect(r.sheet).toBe('Đăng ký');
    expect(r.rows).toEqual([]);
  });
});

describe('đọc file đã điền', () => {
  const filled = (head, rows) => xlsxBytes([{ name: 'Đăng ký', rows: [['TIÊU ĐỀ'], [], head, ...rows], headerRows: 0 }]);

  it('đọc theo tên cột (không phụ thuộc thứ tự), số dòng Excel, ngày dạng số', () => {
    const b = filled(['STT', 'Mã dụng cụ', 'Đơn vị quản lý', 'Loại dụng cụ', 'Hiệu-kiểu', 'Năm SX', 'Ngày đăng ký', 'Ghi chú'],
      [[1, 'G-01', 'Truyền tải điện Một', 'Găng cách điện', 'Salisbury - E011B', 2022, 46392, 'mới'], [], [3, 1001, 'U2', 'SAO', '', '11-2019', '05/01/2027', '']]);
    const r = readDangKyXlsx(b);
    expect(r.rows).toEqual([
      { dong: 4, ma_hieu: 'G-01', don_vi_ql: 'Truyền tải điện Một', loai: 'Găng cách điện', hieu_kieu: 'Salisbury - E011B', nam_sx: '2022', ngay_dk: '2027-01-05', ghi_chu: 'mới' },
      { dong: 6, ma_hieu: '1001', don_vi_ql: 'U2', loai: 'SAO', hieu_kieu: '', nam_sx: '11-2019', ngay_dk: '05/01/2027', ghi_chu: '' }
    ]);
  });

  it('báo lỗi khi thiếu cột bắt buộc hoặc không phải xlsx', () => {
    expect(readDangKyXlsx(filled(['Mã dụng cụ', 'Ghi chú'], [])).error).toMatch(/Thiếu cột Đơn vị quản lý, Loại dụng cụ/);
    expect(readDangKyXlsx(filled(['A', 'B'], [])).error).toMatch(/Mã dụng cụ/);
    expect(readDangKyXlsx(new Uint8Array([1, 2, 3])).error).toMatch(/xlsx/);
  });

  it('chuỗi dùng chung (sharedStrings) như file Excel lưu', () => {
    const zip = new PizZip(filled(['Đơn vị quản lý', 'Loại dụng cụ', 'Mã dụng cụ'], [['x', 'y', 'z']]));
    zip.file('xl/sharedStrings.xml', '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>U1</t></si><si><r><t>GA</t></r><r><t>NG</t></r></si></sst>');
    const s = zip.file('xl/worksheets/sheet1.xml').asText().replace(/<c r="A4" t="inlineStr"><is><t xml:space="preserve">x<\/t><\/is><\/c>/, '<c r="A4" t="s"><v>0</v></c>')
      .replace(/<c r="B4" t="inlineStr"><is><t xml:space="preserve">y<\/t><\/is><\/c>/, '<c r="B4" t="s"><v>1</v></c>');
    zip.file('xl/worksheets/sheet1.xml', s);
    const r = readDangKyXlsx(zip.generate({ type: 'uint8array' }));
    expect(r.rows[0]).toMatchObject({ don_vi_ql: 'U1', loai: 'GANG', ma_hieu: 'z' });
  });

  it('headKey bỏ dấu và ký tự', () => {
    expect(headKey('Hiệu - kiểu')).toBe('hieukieu');
    expect(headKey(' Đơn vị Quản lý ')).toBe('donviquanly');
  });
});

describe('xuất danh sách đợt', () => {
  const dk = {
    dot, today: '2027-01-06',
    dangKyDc: [
      { don_vi_ql: 'U2', loai: 'GANG', ma_hieu: 'G-2', ngay_dk: '2027-01-04' },
      { don_vi_ql: 'U1', loai: 'SAO', ma_hieu: 'S-1', ten: 'Sào 35kV', hieu_kieu: 'A - B', nam_sx: '2020', so_seri: 'X9', ngay_dk: '2027-01-03', ghi_chu: 'g' },
      { don_vi_ql: 'U1', loai: 'GANG', ma_hieu: 'G-10', ngay_dk: '2027-01-03' },
      { don_vi_ql: 'U1', loai: 'GANG', ma_hieu: 'G-9', ngay_dk: '2027-01-03' }
    ]
  };

  it('sắp theo đơn vị, loại, mã; có tổng hợp; đọc lại được để nạp', () => {
    const b = exportBytes(dk, dm);
    const s = xml(b, 'xl/worksheets/sheet1.xml');
    expect(s).toContain('Tổng hợp theo loại dụng cụ');
    expect(s).toContain('Tổng hợp theo đơn vị');
    const r = readDangKyXlsx(b);
    const items = r.rows.filter((x) => x.ma_hieu && x.loai);
    expect(items.map((x) => x.ma_hieu)).toEqual(['G-9', 'G-10', 'S-1', 'G-2']);
    expect(items[2]).toMatchObject({ don_vi_ql: 'Truyền tải điện Một', loai: 'Sào cách điện', ten: 'Sào 35kV', hieu_kieu: 'A - B', nam_sx: '2020', so_seri: 'X9', ngay_dk: '2027-01-03', ghi_chu: 'g' });
    expect(items[0].ten).toBe('Găng cách điện');
  });
});
