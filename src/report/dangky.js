// File Excel đăng ký thí nghiệm theo từng dụng cụ: mẫu trống (có danh sách chọn), đọc file các đơn vị điền, xuất danh sách tổng hợp.
import PizZip from 'pizzip';
import { colName } from './xlsx.js';

export const DK_COLS = ['STT', 'Đơn vị quản lý', 'Loại dụng cụ', 'Mã dụng cụ', 'Tên dụng cụ', 'Hiệu - kiểu', 'Năm sản xuất', 'Số chế tạo', 'Ngày đăng ký', 'Ghi chú'];
const FIELDS = [null, 'don_vi_ql', 'loai', 'ma_hieu', 'ten', 'hieu_kieu', 'nam_sx', 'so_seri', 'ngay_dk', 'ghi_chu'];
const WIDTHS = [6, 30, 26, 18, 30, 24, 12, 16, 14, 28];
const HEAD_ROW = 4;
const BLANK_ROWS = 300;
const TITLE = 'DANH SÁCH DỤNG CỤ AN TOÀN ĐĂNG KÝ THÍ NGHIỆM ĐỊNH KỲ';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

// Kiểu ô (chỉ số trong cellXfs): 0 thường, 1 tiêu đề lớn, 2 dòng chú thích, 3 tiêu đề cột, 4 ô bảng, 5 ô bảng giữa, 6 ô bảng ngày, 7 ô đậm có viền.
const ST = { plain: 0, title: 1, note: 2, head: 3, cell: 4, center: 5, date: 6, bold: 7 };
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="12"/><name val="Times New Roman"/></font><font><b/><sz val="14"/><name val="Times New Roman"/></font><font><i/><sz val="11"/><name val="Times New Roman"/></font><font><b/><sz val="12"/><name val="Times New Roman"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3EEFA"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/** Ô: v = chữ | số | { f: công thức } | { d: 'yyyy-mm-dd' } (ngày); s = kiểu. */
function cell(ref, v, s) {
  const st = s ? ` s="${s}"` : '';
  if (v && typeof v === 'object' && v.f) return `<c r="${ref}"${st}><f>${esc(v.f)}</f></c>`;
  if (v && typeof v === 'object' && v.d) {
    const [y, m, d] = v.d.split('-').map(Number);
    return `<c r="${ref}"${st}><v>${(Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000}</v></c>`;
  }
  if (v === '' || v === null || v === undefined) return `<c r="${ref}"${st}/>`;
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
}

/** sheet = { rows: [[{v,s}|v]], widths, freeze, merges, validations, landscape, hidden } */
function sheetXml(sh) {
  const rows = sh.rows.map((r, ri) => {
    if (!r) return '';
    const cells = r.map((c, ci) => {
      const o = c && typeof c === 'object' && 'v' in c ? c : { v: c };
      return cell(colName(ci) + (ri + 1), o.v, o.s);
    }).join('');
    return `<row r="${ri + 1}"${sh.heights?.[ri] ? ` ht="${sh.heights[ri]}" customHeight="1"` : ''}>${cells}</row>`;
  }).join('');
  const cols = (sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const pane = sh.freeze ? `<pane ySplit="${sh.freeze}" topLeftCell="A${sh.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  const merges = sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '';
  const dv = sh.validations?.length ? `<dataValidations count="${sh.validations.length}">${sh.validations.join('')}</dataValidations>` : '';
  const setup = sh.landscape ? '<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>' : '';
  const fit = sh.landscape ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fit}<sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews>${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${rows}</sheetData>${merges}${dv}${setup}</worksheet>`;
}

function workbook(sheets) {
  const zip = new PizZip();
  const n = sheets.length;
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  const names = sheets.map((s) => `<sheet name="${esc(s.name)}" sheetId="${sheets.indexOf(s) + 1}"${s.hidden ? ' state="hidden"' : ''} r:id="rId${sheets.indexOf(s) + 1}"/>`).join('');
  const defined = sheets.flatMap((s) => s.names || []).map(([nm, ref]) => `<definedName name="${nm}">${esc(ref)}</definedName>`).join('');
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names}</sheets>${defined ? `<definedNames>${defined}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', STYLES);
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)));
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' });
}

const activeOf = (list = []) => list.filter((x) => x.active !== false && x.active !== 'FALSE');
const headRow = () => DK_COLS.map((h) => ({ v: h, s: ST.head }));
const fmtVn = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || ''); };

/** Mẫu trống: sheet "Đăng ký" có danh sách chọn Đơn vị, Loại (lấy từ sheet "Danh mục"), sheet "Hướng dẫn". */
export function templateBytes(dm = {}, { dot = null, donVi = '' } = {}) {
  const units = activeOf(dm.donViQl);
  const types = activeOf(dm.loaiDc);
  const first = HEAD_ROW + 1;
  const last = HEAD_ROW + BLANK_ROWS;
  const unitName = donVi ? (units.find((u) => u.ma === donVi)?.ten || '') : '';
  const rows = [
    [{ v: TITLE, s: ST.title }],
    [{ v: dot ? `${dot.ten}: từ ${fmtVn(dot.tu_ngay)} đến ${fmtVn(dot.den_ngay)}${dot.han_dang_ky ? `. Hạn đăng ký ${fmtVn(dot.han_dang_ky)}` : ''}` : 'Đợt thí nghiệm: ……………………', s: ST.note }],
    [{ v: 'Chọn Đơn vị quản lý và Loại dụng cụ trong danh sách. Ngày ghi dạng ngày/tháng/năm. Mỗi dòng một dụng cụ.', s: ST.note }],
    headRow()
  ];
  for (let r = first; r <= last; r++) {
    rows.push([{ v: { f: `IF(D${r}="","",ROW()-${HEAD_ROW})` }, s: ST.center }, { v: unitName, s: ST.cell }, ...FIELDS.slice(2).map((f) => ({ v: '', s: f === 'ngay_dk' ? ST.date : f === 'nam_sx' ? ST.center : ST.cell }))]);
  }
  const list = (col, n) => `'Danh mục'!$${col}$2:$${col}$${Math.max(n + 1, 2)}`;
  const validations = [
    `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Đơn vị quản lý" error="Chọn đơn vị trong danh sách." sqref="B${first}:B${last}"><formula1>${esc(list('A', units.length))}</formula1></dataValidation>`,
    `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorTitle="Loại dụng cụ" error="Chọn loại dụng cụ trong danh sách." sqref="C${first}:C${last}"><formula1>${esc(list('C', types.length))}</formula1></dataValidation>`,
    `<dataValidation type="date" operator="between" allowBlank="1" showErrorMessage="1" errorTitle="Ngày đăng ký" error="Nhập ngày dạng ngày/tháng/năm." sqref="I${first}:I${last}"><formula1>36526</formula1><formula2>73051</formula2></dataValidation>`,
    `<dataValidation type="textLength" operator="lessThanOrEqual" allowBlank="1" showErrorMessage="1" errorTitle="Mã dụng cụ" error="Mã dụng cụ tối đa 60 ký tự." sqref="D${first}:D${last}"><formula1>60</formula1></dataValidation>`
  ];
  const catRows = [[{ v: 'Đơn vị quản lý', s: ST.head }, { v: 'Mã đơn vị', s: ST.head }, { v: 'Loại dụng cụ', s: ST.head }, { v: 'Mã loại', s: ST.head }]];
  for (let i = 0; i < Math.max(units.length, types.length); i++) {
    const u = units[i]; const t = types[i];
    catRows.push([{ v: u?.ten || '', s: ST.cell }, { v: u?.ma || '', s: ST.cell }, { v: t?.ten || '', s: ST.cell }, { v: t?.ma || '', s: ST.cell }]);
  }
  const guide = [
    'Cách điền file đăng ký',
    '1. Mỗi dòng ở sheet "Đăng ký" là một dụng cụ đăng ký thí nghiệm. Cột STT tự đánh số khi có Mã dụng cụ.',
    '2. Đơn vị quản lý, Loại dụng cụ: chọn trong danh sách (xem sheet "Danh mục"). Ghi mã đơn vị, mã loại cũng được.',
    '3. Mã dụng cụ: bắt buộc, như mã đang ghi trên dụng cụ. Mã đã có trong phần mềm thì cập nhật thông tin, mã mới thì thêm dụng cụ mới.',
    '4. Hiệu - kiểu: ghi "Hiệu - Kiểu" (cách nhau bởi dấu gạch có dấu cách), ví dụ: Salisbury - E011B.',
    '5. Năm sản xuất: dạng 2022 hoặc 11-2019. Ngày đăng ký: dạng ngày/tháng/năm, để trống thì lấy ngày nạp.',
    '6. Không đổi tên, thứ tự các cột ở dòng tiêu đề. Không thêm sheet khác trước sheet "Đăng ký".',
    '7. Gửi file cho Quản trị phần mềm để nạp vào đợt thí nghiệm.'
  ].map((t, i) => [{ v: t, s: i ? ST.plain : ST.title }]);
  return workbook([
    { name: 'Đăng ký', rows, widths: WIDTHS, freeze: HEAD_ROW, merges: ['A1:J1', 'A2:J2', 'A3:J3'], heights: { 3: 32 }, validations, landscape: true },
    { name: 'Danh mục', rows: catRows, widths: [34, 14, 30, 12], freeze: 1 },
    { name: 'Hướng dẫn', rows: guide, widths: [110] }
  ]);
}

/* ---------- Đọc file đã điền ---------- */

/** Bỏ dấu, chữ thường, chỉ giữ chữ và số: "Hiệu - kiểu" → "hieukieu". */
export const headKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADS = {
  donviquanly: 'don_vi_ql', donvi: 'don_vi_ql', loaidungcu: 'loai', loai: 'loai', madungcu: 'ma_hieu', mahieu: 'ma_hieu', ma: 'ma_hieu',
  tendungcu: 'ten', ten: 'ten', hieukieu: 'hieu_kieu', namsanxuat: 'nam_sx', namsx: 'nam_sx', sochetao: 'so_seri', soseri: 'so_seri',
  ngaydangky: 'ngay_dk', ghichu: 'ghi_chu'
};

const serialToIso = (n) => {
  const t = new Date(Date.UTC(1899, 11, 30) + Math.round(Number(n)) * 86400000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
};
const colIndex = (ref) => [...String(ref).replace(/\d+/g, '')].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** bytes (.xlsx) → { rows: [{ dong, don_vi_ql, … }], sheet, error }. Đọc sheet "Đăng ký" (hoặc sheet đầu). */
export function readDangKyXlsx(bytes) {
  let zip;
  try { zip = new PizZip(bytes); } catch { return { rows: [], error: 'File không phải Excel .xlsx. Mở bằng Excel rồi lưu lại dạng .xlsx.' }; }
  const parse = (p) => { const f = zip.file(p); return f ? new DOMParser().parseFromString(f.asText(), 'application/xml') : null; };
  const wb = parse('xl/workbook.xml');
  if (!wb) return { rows: [], error: 'File không phải Excel .xlsx.' };
  const rels = parse('xl/_rels/workbook.xml.rels');
  const sheets = [...wb.getElementsByTagName('sheet')];
  const pick = sheets.find((s) => headKey(s.getAttribute('name')) === 'dangky') || sheets.find((s) => s.getAttribute('state') !== 'hidden') || sheets[0];
  if (!pick) return { rows: [], error: 'File không có sheet nào.' };
  const rid = pick.getAttribute('r:id') || pick.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const rel = [...(rels?.getElementsByTagName('Relationship') || [])].find((r) => r.getAttribute('Id') === rid);
  const target = rel ? rel.getAttribute('Target').replace(/^\/?(xl\/)?/, '') : 'worksheets/sheet1.xml';
  const doc = parse(`xl/${target}`);
  if (!doc) return { rows: [], error: 'Không đọc được sheet đăng ký.' };
  const ssDoc = parse('xl/sharedStrings.xml');
  const shared = ssDoc ? [...ssDoc.getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join('')) : [];
  const grid = [...doc.getElementsByTagName('row')].map((row) => {
    const out = { r: Number(row.getAttribute('r')), cells: [] };
    [...row.getElementsByTagName('c')].forEach((c, i) => {
      const at = c.getAttribute('r') ? colIndex(c.getAttribute('r')) : i;
      const t = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      let val;
      if (t === 's') val = shared[Number(v)] ?? '';
      else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
      else if (t === 'str' || t === 'b' || t === 'e') val = v;
      else val = v === '' ? '' : Number(v);
      out.cells[at] = val;
    });
    return out;
  });
  const head = grid.slice(0, 20).find((g) => g.cells.some((v) => headKey(v) === 'madungcu' || headKey(v) === 'mahieu'));
  if (!head) return { rows: [], error: 'Không thấy dòng tiêu đề có cột "Mã dụng cụ". Dùng đúng file mẫu đăng ký.' };
  const map = {};
  head.cells.forEach((v, i) => { const f = HEADS[headKey(v)]; if (f && map[f] === undefined) map[f] = i; });
  const missing = ['don_vi_ql', 'loai', 'ma_hieu'].filter((f) => map[f] === undefined);
  if (missing.length) return { rows: [], error: `Thiếu cột ${missing.map((f) => DK_COLS[FIELDS.indexOf(f)]).join(', ')} ở dòng tiêu đề.` };
  const rows = grid.filter((g) => g.r > head.r).map((g) => {
    const o = { dong: g.r };
    Object.entries(map).forEach(([f, i]) => {
      let v = g.cells[i];
      if (f === 'ngay_dk' && typeof v === 'number') v = serialToIso(v);
      else if (typeof v === 'number') v = Number.isInteger(v) ? String(v) : String(v);
      o[f] = String(v ?? '').trim();
    });
    return o;
  }).filter((o) => Object.keys(o).some((k) => k !== 'dong' && o[k]));
  return { rows, sheet: pick.getAttribute('name') };
}

/* ---------- Xuất danh sách đã đăng ký của một đợt ---------- */

export function exportBytes(dk = {}, dm = {}) {
  const units = dm.donViQl || [];
  const types = dm.loaiDc || [];
  const uName = (ma) => units.find((u) => u.ma === ma)?.ten || ma;
  const tName = (ma) => types.find((t) => t.ma === ma)?.ten || ma;
  const order = (list, ma) => { const i = list.findIndex((x) => x.ma === ma); return i < 0 ? 9999 : i; };
  const items = [...(dk.dangKyDc || [])].sort((a, b) => order(units, a.don_vi_ql) - order(units, b.don_vi_ql) || order(types, a.loai) - order(types, b.loai)
    || String(a.ma_hieu).localeCompare(String(b.ma_hieu), 'vi', { numeric: true }));
  const d = dk.dot || {};
  const rows = [
    [{ v: TITLE, s: ST.title }],
    [{ v: `${d.ten || ''}: từ ${fmtVn(d.tu_ngay)} đến ${fmtVn(d.den_ngay)}. Xuất ngày ${fmtVn(dk.today)}, ${items.length} dụng cụ.`, s: ST.note }],
    [],
    headRow()
  ];
  items.forEach((it, i) => {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(it.ngay_dk)) ? it.ngay_dk : '';
    rows.push([{ v: i + 1, s: ST.center }, { v: uName(it.don_vi_ql), s: ST.cell }, { v: tName(it.loai), s: ST.cell }, { v: it.ma_hieu, s: ST.cell }, { v: it.ten || tName(it.loai), s: ST.cell },
      { v: it.hieu_kieu || '', s: ST.cell }, { v: String(it.nam_sx || ''), s: ST.center }, { v: it.so_seri || '', s: ST.cell }, { v: iso ? { d: iso } : String(it.ngay_dk || ''), s: ST.date }, { v: it.ghi_chu || '', s: ST.cell }]);
  });
  // Tổng hợp theo loại, theo đơn vị.
  const count = (key) => { const m = new Map(); items.forEach((it) => m.set(it[key], (m.get(it[key]) || 0) + 1)); return m; };
  const byType = count('loai'); const byUnit = count('don_vi_ql');
  rows.push([], [{ v: 'Tổng hợp theo loại dụng cụ', s: ST.bold }, { v: 'Số lượng', s: ST.bold }]);
  [...byType].sort((a, b) => order(types, a[0]) - order(types, b[0])).forEach(([k, n]) => rows.push([{ v: tName(k), s: ST.cell }, { v: n, s: ST.center }]));
  rows.push([{ v: 'Tổng cộng', s: ST.bold }, { v: items.length, s: ST.center }]);
  rows.push([], [{ v: 'Tổng hợp theo đơn vị', s: ST.bold }, { v: 'Số lượng', s: ST.bold }]);
  [...byUnit].sort((a, b) => order(units, a[0]) - order(units, b[0])).forEach(([k, n]) => rows.push([{ v: uName(k), s: ST.cell }, { v: n, s: ST.center }]));
  // Hai bảng tổng hợp đặt ở cột B–C cho dễ đọc (cột A là STT hẹp).
  const startSum = HEAD_ROW + items.length;
  for (let i = startSum; i < rows.length; i++) if (rows[i]?.length) rows[i] = [{ v: '' }, ...rows[i]];
  return workbook([{ name: 'Đăng ký', rows, widths: WIDTHS, freeze: HEAD_ROW, merges: ['A1:J1', 'A2:J2'], heights: { 3: 32 }, landscape: true }]);
}
