// Tổng quan: số liệu dụng cụ, tình trạng theo đơn vị/loại, nguyên nhân không đạt, kết quả theo tháng, xuất Excel.
import { unitOptions } from '../components/unitselect.js';
import { escapeHtml } from '../util/html.js';
import { statusChip, statusIcon } from '../components/icons3d.js';
import { getBienBanList, getDanhMuc } from '../shared.js';
import { currentPeriod, rackData, rackMarkup } from '../report/rack.js';
import { fmtDate } from './thietbi.js';
import { countBands, daysText } from './kehoach.js';
import { STATUS, CAUSES, computeStats, periodProgress, progressPeriods, yearsOf } from '../report/stats.js';
import { bars, columns, dataTable, figure, fmtNum, fmtPct, legend, stackedBars } from '../report/charts.js';
import { xlsxBytes, XLSX_MIME } from '../report/xlsx.js';
import { pickSaveTarget } from '../docgen/index.js';
import { skeleton } from '../components/skeleton.js';
import { isMem, isTem } from '../theme.js';
import { activeCount, filterButton, filterSheet, isCompact, onCompactChange } from '../components/mobile.js';

const esc = escapeHtml;

/** Thẻ cảnh báo hạn thí nghiệm: số quá hạn / gấp và 5 dụng cụ cần làm trước. */
export function alertMarkup(due, dm = {}) {
  if (!due) return '';
  const c = countBands(due.rows);
  if (!c.qua_han && !c.gap) return '<section class="dash-alert dash-ok"><h2>Hạn thí nghiệm</h2><p>Không có dụng cụ quá hạn hoặc sắp đến hạn trong ' + due.canh_bao_ngay + ' ngày tới.</p></section>';
  const unit = (ma) => (dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
  const top = due.rows.filter((r) => r.muc === 'qua_han' || r.muc === 'gap').slice(0, 5);
  return `<section class="dash-alert"><h2>Hạn thí nghiệm</h2>
    <p><strong class="dash-fail">${statusIcon('over', 18)}${c.qua_han} dụng cụ quá hạn</strong>, <strong class="dash-warn">${statusIcon('soon', 18)}${c.gap} dụng cụ đến hạn trong ${due.canh_bao_ngay} ngày</strong>.</p>
    <ul class="dash-due">${top.map((r) => `<li><a href="#/thiet-bi/${encodeURIComponent(r.don_vi_ql)}/${encodeURIComponent(r.id)}">${esc(r.ma_hieu)}</a><span>${esc(unit(r.don_vi_ql))} · hạn ${fmtDate(r.ngay_tn_tiep)}${r.ly_do_qua_han ? `<br>Lý do: ${esc(r.ly_do_qua_han)}` : ''}</span>${statusChip(r.muc === 'qua_han' ? 'over' : 'soon', esc(daysText(r.con_ngay)))}</li>`).join('')}</ul>
    <p><a class="btn btn-primary" href="#/ke-hoach">Xem kế hoạch thí nghiệm</a>${c.qua_han ? ' <a class="btn btn-secondary" href="#/ra-doi-ma">Rà dụng cụ nghi đổi mã</a>' : ''}</p></section>`;
}

/** Tên ngắn của đơn vị cho biểu đồ: bỏ tiền tố "Tổ/Đội QLVH", "Tổ/Đội". */
export function shortUnit(dm = {}, ma = '') {
  const u = (dm.donViQl || []).find((x) => x.ma === ma);
  const ten = String(u?.ten || ma).trim();
  return ten.replace(/^(Tổ|Đội)\s+(QLVH\s+)?/i, '').trim() || ten;
}
const loaiName = (dm, ma) => (dm.loaiDc || []).find((l) => l.ma === ma)?.ten || ma || 'Chưa rõ loại';
const unitFull = (dm, ma) => (dm.donViQl || []).find((u) => u.ma === ma)?.ten || ma;
export const monthLabel = (m) => { const [y, mo] = String(m).split('-'); return `T${Number(mo)}/${y}`; };
const STATUS_TEXT = Object.fromEntries(STATUS.map((s) => [s.key, s.label]));
const CAUSE_TEXT = Object.fromEntries(CAUSES.map((c) => [c.key, c.label]));
const MONTH_SERIES = [
  { key: 'dat', label: 'Đạt', color: STATUS[0].color },
  { key: 'khong_dat', label: 'Không đạt', color: STATUS[1].color },
  { key: 'hu_hong', label: 'Hư hỏng (ghi nhận)', color: STATUS[2].color }
];

export function kyText(ky) {
  if (!ky || ky === 'gan_nhat') return 'lần thí nghiệm gần nhất của mỗi dụng cụ';
  if (ky === 'tat_ca') return 'mọi lần thí nghiệm';
  return `các lần thí nghiệm năm ${ky}`;
}

const KPI_ICON = { pass: 'ok', fail: 'bad', broken: 'broken', none: 'new' };

/** Ô số liệu giao diện Cổ điển. */
function kpiClassic(o) {
  const tile = (label, value, cls = '', note = '') => `<div class="kpi${cls ? ` kpi-${cls}` : ''}"><span class="kpi-label">${KPI_ICON[cls] ? statusIcon(KPI_ICON[cls], 18) : ''}${esc(label)}</span><strong class="kpi-value">${value}</strong>${note ? `<span class="kpi-note">${esc(note)}</span>` : ''}</div>`;
  return `<div class="kpi-row">
    ${tile('Tổng dụng cụ', fmtNum(o.tong), 'total', `${fmtNum(o.don_vi)} đơn vị quản lý`)}
    ${tile('Đạt', fmtNum(o.dang_dung), 'pass', 'theo kết quả thí nghiệm')}
    ${tile('Không đạt', fmtNum(o.khong_dat), 'fail')}
    ${tile('Hư hỏng', fmtNum(o.hu_hong), 'broken')}
    ${tile('Chưa thí nghiệm', fmtNum(o.chua_tn), 'none')}
    ${tile('Tỷ lệ đạt', fmtPct(o.ty_le_dat), 'rate', `${fmtPct(o.ty_le_dat_tren_tn)} trên số đã thí nghiệm`)}
  </div>`;
}

/** Tháng (1-12) của năm y có ít nhất một bản ghi theo hàm chọn. */
function monthsOf(monthly, y, pick) {
  return new Set(monthly.filter((m) => m.thang.startsWith(`${y}-`) && pick(m)).map((m) => Number(m.thang.slice(5, 7))));
}

/** Dải 12 tháng của tem: tháng bấm lỗ là tháng có sự việc; tháng hiện tại có viền. */
function monthStrip(punched, now, label) {
  const cells = Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
    const cls = [punched.has(m) && 'p', m === now && 'now'].filter(Boolean).join(' ');
    return `<span${cls ? ` class="${cls}"` : ''}>${m}</span>`;
  }).join('');
  const list = [...punched].sort((a, b) => a - b);
  return `<div class="tag-months" role="img" aria-label="${esc(label)}: ${list.length ? `tháng ${list.join(', ')}` : 'chưa có tháng nào'}">${cells}</div>`;
}

/**
 * Số liệu tổng hợp dạng tem kiểm định. Mỗi tem: tên, số, ghi chú, dải 12 tháng của năm hiện tại.
 * Giữ lớp kpi-* để các trang và bài kiểm thử cũ vẫn tìm được số.
 */
export function kpiMarkup(o, monthly = [], today = '', due = null, tem = isTem()) {
  if (!tem) return kpiClassic(o);
  const y = Number(String(today).slice(0, 4)) || new Date().getFullYear();
  const now = Number(String(today).slice(5, 7)) || 0;
  const tag = (cls, label, value, note, strip) => `<article class="kpi kpi-${cls} tag">
      <span class="tag-hole" aria-hidden="true"></span>
      <span class="kpi-label">${esc(label)}</span>
      <strong class="kpi-value">${value}</strong>
      <span class="kpi-note">${note ? esc(note) : '&nbsp;'}</span>
      ${strip}</article>`;
  const strip = (pick, label) => monthStrip(monthsOf(monthly, y, pick), now, `${label}, năm ${y}`);
  const c = due ? countBands(due.rows || []) : null;
  const overdueMonths = new Set((due?.rows || []).filter((r) => r.muc === 'qua_han' && String(r.ngay_tn_tiep).startsWith(`${y}-`)).map((r) => Number(String(r.ngay_tn_tiep).slice(5, 7))));
  const failRate = o.da_tn ? o.khong_dat / o.da_tn : 0;
  return `<section class="kpi-row tags" aria-label="Số liệu tổng hợp">
    ${tag('total', 'Tổng dụng cụ', fmtNum(o.tong), `${fmtNum(o.don_vi)} đơn vị quản lý`, strip((m) => m.dat + m.khong_dat > 0, 'Tháng có thí nghiệm'))}
    ${tag('pass', 'Đạt', fmtNum(o.dang_dung), `${fmtPct(o.ty_le_dat)} tổng số`, strip((m) => m.dat > 0, 'Tháng có kết quả đạt'))}
    ${tag('fail', 'Không đạt', fmtNum(o.khong_dat), `${fmtPct(failRate)} số đã thí nghiệm`, strip((m) => m.khong_dat > 0, 'Tháng có kết quả không đạt'))}
    ${tag('broken', 'Hư hỏng', fmtNum(o.hu_hong), 'ghi nhận khi đang dùng', strip((m) => m.hu_hong > 0, 'Tháng ghi nhận hư hỏng'))}
    ${tag('none', 'Chưa thí nghiệm', fmtNum(o.chua_tn), 'cấp mới, chưa có kết quả', monthStrip(new Set(), now, `Năm ${y}`))}
    ${c ? tag(c.qua_han ? 'over alert' : 'over', 'Quá hạn thí nghiệm', fmtNum(c.qua_han), `${fmtNum(c.gap)} đến hạn trong ${due.canh_bao_ngay} ngày`, monthStrip(overdueMonths, now, `Tháng hết hạn của dụng cụ quá hạn, năm ${y}`)) : ''}
  </section>`;
}

const statusParts = (r) => Object.fromEntries(STATUS.map((s) => [s.key, r[s.key]]));
const statusRows = (list, labelOf) => list.map((r) => [labelOf(r.key), r.tong, ...STATUS.map((s) => r[s.key])]);
const statusFoot = (o) => ['Tổng', o.tong, ...STATUS.map((s) => o[s.key])];

function crossTable(tab, rowLabel, colLabel, firstHead) {
  return dataTable([firstHead, ...tab.cols.map(colLabel), 'Tổng'],
    tab.rows.map((r) => [rowLabel(r), ...tab.cols.map((c) => tab.cells[r]?.[c] || 0), tab.rowTot[r]]),
    ['Tổng', ...tab.cols.map((c) => tab.colTot[c]), tab.total]);
}

const PROG_SERIES = [
  { key: 'dat', label: 'Đạt', color: STATUS[0].color },
  { key: 'khong_dat', label: 'Không đạt', color: STATUS[1].color },
  { key: 'con_lai', label: 'Chưa thí nghiệm', color: STATUS[3].color }
];
const cycleText = (m) => (!m ? '' : m % 12 ? `${m} tháng` : `${m / 12} năm`);
export const PROG_HEAD = ['Loại', 'Chu kỳ', 'Phải thí nghiệm', 'Đã thí nghiệm', 'Đạt', 'Không đạt', 'Chưa thí nghiệm', 'Lượt thí nghiệm', 'Hoàn thành'];

/** Tiến độ thí nghiệm theo đợt hoặc theo năm: chọn kỳ ngay trong khung. */
export function progressMarkup(prog, periods, key, dm = {}) {
  if (!periods?.list?.length) return '';
  const p = periods.list.find((x) => x.key === key) || periods.list[0];
  const loai = (ma) => loaiName(dm, ma);
  const opts = (dot) => periods.list.filter((x) => x.dot === dot)
    .map((x) => `<option value="${esc(x.key)}"${x.key === p.key ? ' selected' : ''}>${esc(x.label)}</option>`).join('');
  const dots = opts(true);
  const select = `<label class="prog-pick">Kỳ<select name="kyTn">${dots ? `<optgroup label="Theo đợt">${dots}</optgroup>` : ''}<optgroup label="Theo năm">${opts(false)}</optgroup></select></label>`;
  const t = prog.total;
  const sub = `${fmtDate(p.tu)} – ${fmtDate(p.den)}. Đã thí nghiệm ${fmtNum(t.da)}/${fmtNum(t.phai)} dụng cụ phải thí nghiệm (${fmtPct(t.ty_le, 0)}), ${fmtNum(t.luot)} lượt. Mỗi dụng cụ tính một lần; dụng cụ chu kỳ 6 tháng thí nghiệm 2 lần trong năm thì cột Lượt ghi 2.`;
  return `<section class="viz-card viz-wide" data-fig="tien-do"><div class="prog-head"><h2>Tiến độ thí nghiệm theo đợt, năm</h2>${select}</div>
    <p class="viz-sub">${esc(sub)}</p>${legend(PROG_SERIES)}
    ${stackedBars(prog.rows.map((r) => ({ label: `${loai(r.loai)}${r.chu_ky ? ` (${cycleText(r.chu_ky)})` : ''}`, parts: r, total: r.phai })), PROG_SERIES)}
    <details class="viz-details"><summary>Xem bảng số liệu</summary>${dataTable(PROG_HEAD,
      prog.rows.map((r) => [loai(r.loai), cycleText(r.chu_ky), r.phai, r.da, r.dat, r.khong_dat, r.con_lai, r.luot, fmtPct(r.ty_le, 0)]),
      ['Tổng', '', t.phai, t.da, t.dat, t.khong_dat, t.con_lai, t.luot, fmtPct(t.ty_le, 0)])}</details></section>`;
}

/** Toàn bộ phần biểu đồ, theo số liệu đã tính. */
export function statsMarkup(st, dm = {}, ky = 'gan_nhat', progHtml = '') {
  const unit = (ma) => shortUnit(dm, ma);
  const loai = (ma) => loaiName(dm, ma);
  const o = st.overview;
  const head = ['', 'Tổng', ...STATUS.map((s) => s.label)];
  const byUnit = figure({
    title: 'Tình trạng dụng cụ theo đơn vị', wide: true, id: 'don-vi',
    sub: 'Số dụng cụ đang quản lý, chia theo kết quả thí nghiệm gần nhất. Đơn vị nhiều dụng cụ xếp trước.',
    legendHtml: legend(STATUS),
    body: stackedBars(st.byUnit.map((r) => ({ label: unit(r.key), parts: statusParts(r), total: r.tong })), STATUS),
    table: dataTable(['Đơn vị', ...head.slice(1)], statusRows(st.byUnit, unitFull.bind(null, dm)), statusFoot(o))
  });
  const byType = figure({
    title: 'Số lượng theo loại dụng cụ', id: 'loai',
    legendHtml: legend(STATUS),
    body: stackedBars(st.byType.map((r) => ({ label: loai(r.key), parts: statusParts(r), total: r.tong })), STATUS),
    table: dataTable(['Loại', ...head.slice(1)], statusRows(st.byType, loai), statusFoot(o))
  });
  const causes = figure({
    title: 'Nguyên nhân không đạt', id: 'nguyen-nhan',
    sub: `${fmtNum(st.causes.total)} kết quả không đạt, tính trên ${kyText(ky)}.`,
    body: st.causes.total ? bars(st.causes.rows.filter((r) => r.value || r.key !== 'khac').map((r) => ({ label: r.label, value: r.value, note: fmtPct(r.ratio, 0) })), undefined, 'viz-bars-long') : '<p class="muted">Không có kết quả không đạt trong kỳ này.</p>',
    table: dataTable(['Nguyên nhân', 'Số lượng', 'Tỷ lệ'], st.causes.rows.map((r) => [r.label, r.value, fmtPct(r.ratio)]), ['Tổng không đạt', st.causes.total, st.causes.total ? '100%' : ''])
  });
  const months = figure({
    title: 'Kết quả thí nghiệm theo tháng', wide: true, id: 'thang',
    sub: ky === 'gan_nhat' ? 'Mọi lần thí nghiệm đã ban hành biên bản, theo tháng thí nghiệm; kèm số hư hỏng được ghi nhận.' : `Theo ${kyText(ky)}; kèm số hư hỏng được ghi nhận.`,
    legendHtml: legend(MONTH_SERIES),
    body: columns(st.monthly.map((m) => ({ label: monthLabel(m.thang), parts: m })), MONTH_SERIES),
    table: dataTable(['Tháng', 'Đạt', 'Không đạt', 'Hư hỏng'], st.monthly.map((m) => [monthLabel(m.thang), m.dat, m.khong_dat, m.hu_hong]))
  });
  const fail = `<section class="viz-card viz-wide" data-fig="khong-dat"><h2>Dụng cụ không đạt và hư hỏng theo loại, đơn vị</h2>
    ${st.failTab.total ? crossTable(st.failTab, (r) => unitFull(dm, r), loai, 'Đơn vị') : '<p class="muted">Không có dụng cụ không đạt hoặc hư hỏng.</p>'}
    ${st.failList.length ? `<details class="viz-details"><summary>Danh sách ${fmtNum(st.failList.length)} dụng cụ</summary>${dataTable(['Mã hiệu', 'Đơn vị', 'Loại', 'Tình trạng', 'Ngày', 'Nguyên nhân'],
      st.failList.map((r) => [r.ma_hieu, unit(r.don_vi_ql), loai(r.loai), STATUS_TEXT[r.trang_thai] || r.trang_thai, fmtDate(r.ngay), r.nguyen_nhan || CAUSE_TEXT[r.nhom] || '']))}</details>` : ''}</section>`;
  const matrix = `<section class="viz-card viz-wide" data-fig="loai-don-vi"><h2>Số lượng dụng cụ theo loại và đơn vị</h2>
    ${st.unitType.total ? crossTable(st.unitType, (r) => unitFull(dm, r), loai, 'Đơn vị') : '<p class="muted">Không có dụng cụ.</p>'}</section>`;
  return `<div class="viz-grid">${progHtml}${byUnit}${byType}${causes}${months}${fail}${matrix}</div>`;
}

/** Các sheet của file Excel báo cáo. */
export function reportSheets(st, dm = {}, meta = {}) {
  const o = st.overview;
  const unit = (ma) => unitFull(dm, ma);
  const loai = (ma) => loaiName(dm, ma);
  const cross = (tab) => [['Đơn vị', ...tab.cols.map(loai), 'Tổng'],
    ...tab.rows.map((r) => [unit(r), ...tab.cols.map((c) => tab.cells[r]?.[c] || 0), tab.rowTot[r]]),
    ['Tổng', ...tab.cols.map((c) => tab.colTot[c]), tab.total]];
  const statusSheet = (list, first, labelOf) => [[first, 'Tổng', ...STATUS.map((s) => s.label), 'Tỷ lệ đạt'],
    ...list.map((r) => [labelOf(r.key), r.tong, ...STATUS.map((s) => r[s.key]), { pct: r.tong ? r.dang_dung / r.tong : 0 }]),
    ['Tổng', o.tong, ...STATUS.map((s) => o[s.key]), { pct: o.ty_le_dat }]];
  return [
    { name: 'Tổng quan', rows: [
      ['Chỉ tiêu', 'Giá trị'],
      ['Phạm vi', meta.phamVi || 'Tất cả đơn vị'],
      ['Ngày lập', fmtDate(meta.today || '')],
      ['Tổng dụng cụ', o.tong], ['Số đạt', o.dang_dung], ['Số không đạt', o.khong_dat], ['Số hư hỏng', o.hu_hong],
      ['Chưa thí nghiệm', o.chua_tn], ['Số đơn vị', o.don_vi],
      ['Tỷ lệ đạt (trên tổng dụng cụ)', { pct: o.ty_le_dat }], ['Tỷ lệ đạt (trên số đã thí nghiệm)', { pct: o.ty_le_dat_tren_tn }],
      ['Kỳ tính nguyên nhân', kyText(meta.ky)]
    ] },
    { name: 'Theo đơn vị', rows: statusSheet(st.byUnit, 'Đơn vị', unit) },
    { name: 'Theo loại', rows: statusSheet(st.byType, 'Loại', loai) },
    { name: 'Loại theo đơn vị', rows: cross(st.unitType) },
    { name: 'Nguyên nhân không đạt', rows: [['Nguyên nhân', 'Số lượng', 'Tỷ lệ'],
      ...st.causes.rows.map((r) => [r.label, r.value, { pct: r.ratio }]), ['Tổng không đạt', st.causes.total, { pct: st.causes.total ? 1 : 0 }]] },
    { name: 'Không đạt theo đơn vị', rows: cross(st.failTab) },
    { name: 'Danh sách không đạt', rows: [['Mã hiệu', 'Đơn vị', 'Loại', 'Tình trạng', 'Ngày', 'Nhóm nguyên nhân', 'Nguyên nhân'],
      ...st.failList.map((r) => [r.ma_hieu, unit(r.don_vi_ql), loai(r.loai), STATUS_TEXT[r.trang_thai] || r.trang_thai, fmtDate(r.ngay), CAUSE_TEXT[r.nhom] || '', r.nguyen_nhan])] },
    ...(st.progress ? [{ name: 'Tiến độ đợt, năm', rows: [[`Kỳ: ${st.progress.period.label} (${fmtDate(st.progress.period.tu)} – ${fmtDate(st.progress.period.den)})`], PROG_HEAD,
      ...st.progress.rows.map((r) => [loai(r.loai), cycleText(r.chu_ky), r.phai, r.da, r.dat, r.khong_dat, r.con_lai, r.luot, { pct: r.ty_le }]),
      ['Tổng', '', st.progress.total.phai, st.progress.total.da, st.progress.total.dat, st.progress.total.khong_dat, st.progress.total.con_lai, st.progress.total.luot, { pct: st.progress.total.ty_le }]] }] : []),
    { name: 'Theo tháng', rows: [['Tháng', 'Đạt', 'Không đạt', 'Hư hỏng'], ...st.monthly.map((m) => [monthLabel(m.thang), m.dat, m.khong_dat, m.hu_hong])] }
  ];
}

export function filtersMarkup(dm = {}, years = [], f = {}) {
  const units = dm.donViQl || [];
  const groups = [...new Set(units.map((u) => u.truc_thuoc).filter(Boolean))];
  const opt = (v, t, sel) => `<option value="${esc(v)}"${sel === v ? ' selected' : ''}>${esc(t)}</option>`;
  const shown = f.khoi ? units.filter((u) => u.truc_thuoc === f.khoi) : units;
  const n = activeCount({ khoi: f.khoi, donVi: f.donVi, ky: f.ky && f.ky !== 'gan_nhat' ? f.ky : '' }, ['khoi', 'donVi', 'ky']);
  return `<form class="dash-filters" data-filters>${filterButton(n)}${filterSheet(`
    ${groups.length > 1 ? `<label>Khối<select name="khoi">${opt('', 'Tất cả', f.khoi || '')}${groups.map((g) => opt(g, g, f.khoi)).join('')}</select></label>` : ''}
    ${units.length > 1 ? `<label>Đơn vị<select name="donVi" data-units>${opt('', 'Tất cả đơn vị', f.donVi || '')}${unitOptions(shown, f.donVi)}</select></label>` : ''}
    <label>Kết quả tính theo<select name="ky">${opt('gan_nhat', 'Lần thí nghiệm gần nhất', f.ky || 'gan_nhat')}${years.map((y) => opt(y, `Năm ${y}`, f.ky)).join('')}${opt('tat_ca', 'Mọi lần thí nghiệm', f.ky)}</select></label>
    <button type="button" class="btn btn-secondary" data-act="export">Xuất Excel</button>`, { title: 'Lọc số liệu', result: 'Xem số liệu' })}
  </form>`;
}

/** Tooltip dùng chung cho mọi vùng có data-tip (rê chuột hoặc focus). Gắn vào body để không mất khi vẽ lại. */
function bindTips(root) {
  let tip = document.querySelector('body > .viz-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'viz-tip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
  }
  tip.hidden = true;
  const show = (target, x, y) => {
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    tip.style.left = `${Math.max(4, Math.min(x + 14, window.innerWidth - w - 8))}px`;
    tip.style.top = `${y + 16 + h > window.innerHeight ? y - h - 10 : y + 16}px`;
  };
  const hide = () => { tip.hidden = true; };
  root.addEventListener('mousemove', (e) => {
    const t = e.target.closest?.('[data-tip]');
    if (t) show(t, e.clientX, e.clientY); else hide();
  });
  root.addEventListener('mouseleave', hide);
  root.addEventListener('focusin', (e) => {
    const t = e.target.closest?.('[data-tip]');
    if (!t) return;
    const r = t.getBoundingClientRect();
    show(t, r.left + r.width / 2, r.bottom - 10);
  });
  root.addEventListener('focusout', hide);
  window.addEventListener('hashchange', hide, { once: true });
}

/** Điện thoại: mỗi biểu đồ gập lại thành một dòng, chạm để mở. */
export function foldFigures(root) {
  root.querySelectorAll('.viz-grid > .viz-card').forEach((card) => {
    const d = root.ownerDocument.createElement('details');
    d.className = 'viz-fold';
    const sum = root.ownerDocument.createElement('summary');
    sum.textContent = card.querySelector('h2')?.textContent || '';
    card.before(d);
    d.append(sum, card);
  });
}

export function render(el, params, { user, call }) {
  const scope = user.scope === '*' ? 'Tất cả đơn vị' : `${user.scope.length} đơn vị quản lý`;
  // Tổng quan nhiều biểu đồ, thanh giá dài: dùng bề rộng lớn hơn các trang khác, lề hai bên hẹp hơn.
  el.closest('.content')?.classList.add('content-wide');
  const rackSlot = `<div data-rack>${skeleton('chart', 'Đang tải tiến độ thí nghiệm theo đơn vị…')}</div>`;
  const alertSlot = `<div data-alert>${skeleton('lines', 'Đang kiểm tra hạn thí nghiệm…', 2)}</div>`;
  // Tem kiểm định: số liệu tổng hợp lên đầu. Cổ điển: giá treo mũ đứng đầu như trước.
  // Nổi mềm: cảnh báo hạn đứng đầu, rồi số liệu, rồi giá treo mũ.
  const statsSlot = `<div class="dash-stats" data-stats>${skeleton(['tiles:4', 'chart'], 'Đang tải số liệu thống kê…')}</div>`;
  el.innerHTML = isTem()
    ? `<header class="page-head"><h1>Tổng quan</h1><p class="page-sub">${esc(scope)}</p></header>
    <div class="dash-stats" data-stats>${skeleton(['tiles:4'], 'Đang tải số liệu tổng hợp…')}</div>
    ${rackSlot}${alertSlot}<div class="dash-viz" data-viz-box></div>`
    : `<h1 class="sr-only">Tổng quan</h1>${isMem() ? alertSlot + statsSlot + rackSlot : rackSlot + alertSlot + statsSlot}<div class="dash-viz" data-viz-box></div>`;
  if (!call) return;
  const box = el.querySelector('[data-stats]');
  const vizBox = el.querySelector('[data-viz-box]');
  const state = { f: { khoi: '', donVi: '', ky: 'gan_nhat' }, data: null, dm: {}, st: null, dots: [], kyTn: '', due: null };

  const draw = () => {
    state.st = computeStats(state.data, state.f, state.dm.donViQl || []);
    const years = yearsOf(state.data.results, state.data.events);
    const periods = progressPeriods(state.dots, years, state.data.today || '');
    if (!periods.list.some((p) => p.key === state.kyTn)) state.kyTn = periods.def;
    const period = periods.list.find((p) => p.key === state.kyTn);
    const ids = new Set(state.st.tools.map((t) => t.id));
    const cycles = Object.fromEntries((state.dm.loaiDc || []).map((l) => [l.ma, l.chu_ky_thang]));
    const prog = periodProgress(state.st.tools, (state.data.results || []).filter((r) => ids.has(r.dung_cu_id)),
      (state.data.events || []).filter((e) => ids.has(e.dung_cu_id)), cycles, period);
    state.st.progress = period ? { ...prog, period } : null;
    const open = new Set([...vizBox.querySelectorAll('details.viz-fold[open] [data-fig]')].map((c) => c.dataset.fig));
    box.innerHTML = filtersMarkup(state.dm, years, state.f) +
      `<div data-viz aria-live="polite">${kpiMarkup(state.st.overview, state.st.monthly, state.data.today || '', state.due)}</div>`;
    vizBox.innerHTML = statsMarkup(state.st, state.dm, state.f.ky, progressMarkup(prog, periods, state.kyTn, state.dm));
    if (isCompact()) {
      foldFigures(vizBox);
      open.forEach((id) => { const c = vizBox.querySelector(`[data-fig="${id}"]`); if (c) c.closest('details').open = true; });
    }
  };
  el.addEventListener('mf-clear', () => { state.f = { khoi: '', donVi: '', ky: 'gan_nhat' }; draw(); });
  onCompactChange(el, () => { if (state.data) draw(); });
  el.addEventListener('change', (e) => {
    const name = e.target.name;
    if (name === 'kyTn') { state.kyTn = e.target.value; draw(); vizBox.querySelector('[name="kyTn"]')?.focus(); return; }
    if (!['khoi', 'donVi', 'ky'].includes(name)) return;
    state.f[name] = e.target.value;
    if (name === 'khoi') state.f.donVi = '';
    draw();
    box.querySelector(`[name="${name}"]`)?.focus();
  });
  box.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-act="export"]') || !state.st) return;
    const btn = e.target.closest('button');
    const name = `Thong_ke_DCAT_${state.data.today || ''}.xlsx`;
    try {
      const target = await pickSaveTarget(name, XLSX_MIME, 'Bảng tính Excel');
      if (!target) return;
      btn.disabled = true;
      const unitText = state.f.donVi ? unitFull(state.dm, state.f.donVi) : state.f.khoi || scope;
      await target.write(xlsxBytes(reportSheets(state.st, state.dm, { today: state.data.today, ky: state.f.ky, phamVi: unitText })));
    } catch (err) {
      alert(err?.message || 'Không xuất được file Excel.');
    } finally { btn.disabled = false; }
  });
  bindTips(box);
  bindTips(vizBox);
  const rackBox = el.querySelector('[data-rack]');
  bindTips(rackBox);

  const dmP = getDanhMuc(call);
  const dueP = call('kehoach.due');
  const statsP = call('thongke.data');
  Promise.all([dmP, statsP, dueP, getBienBanList(call), call('dot.list')]).then(([dm, data, due, list, dots]) => {
    const today = data?.today || due?.today || '';
    const rack = rackData({
      units: dm?.donViQl || [], tools: data?.tools || [], bienBan: list || [], dueRows: due?.rows || [],
      period: currentPeriod(dots || [], today), shortName: (u) => shortUnit(dm, u.ma)
    });
    rackBox.innerHTML = rackMarkup(rack);
    state.dots = dots || [];
    if (state.data && state.dots.length) draw();
  }).catch((e) => {
    rackBox.innerHTML = `<p role="alert">${esc(e?.message || 'Không tải được tiến độ thí nghiệm.')}</p>`;
  });
  Promise.all([dueP, dmP]).then(([due, dm]) => {
    const a = el.querySelector('[data-alert]');
    if (a) a.innerHTML = alertMarkup(due, dm);
    state.due = due || null;
    if (state.data) draw();
  }).catch((e) => {
    const a = el.querySelector('[data-alert]');
    if (a) a.innerHTML = `<p role="alert">${esc(e?.message || 'Không tải được hạn thí nghiệm.')}</p>`;
  });
  Promise.all([statsP, dmP]).then(([data, dm]) => {
    state.data = data || { tools: [], results: [], events: [] };
    state.dm = dm || {};
    draw();
  }).catch((e) => {
    box.innerHTML = `<p role="alert">${esc(e?.message || 'Không tải được số liệu thống kê.')}</p>`;
  });
}
