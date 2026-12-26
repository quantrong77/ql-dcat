// Thống kê dụng cụ an toàn cho Dashboard và báo cáo Excel. Toàn bộ là hàm thuần.
// Dữ liệu vào là kết quả của thongke.data: { tools, results, events }.

/** Tình trạng dụng cụ, theo thứ tự hiển thị. "Đạt" = đang sử dụng (lần thí nghiệm gần nhất đạt). */
export const STATUS = [
  { key: 'dang_dung', label: 'Đạt', color: '#17773f' },
  { key: 'khong_dat', label: 'Không đạt', color: '#b8261c' },
  { key: 'hu_hong', label: 'Hư hỏng', color: '#7f1d1d' },
  { key: 'chua_tn', label: 'Chưa thí nghiệm', color: '#8796a8' }
];

/** Nhóm nguyên nhân không đạt, giống bảng "Thống kê nguyên nhân không đạt" trong Excel. */
export const CAUSES = [
  { key: 'phong_dien', label: 'Phóng điện (thử cao áp)' },
  { key: 'dong_ro', label: 'Dòng rò cao' },
  { key: 'co_hoc', label: 'Hư hỏng cơ học (nứt, thủng, rách)' },
  { key: 'tin_hieu', label: 'Lỗi tín hiệu (đèn, còi)' },
  { key: 'khac', label: 'Khác hoặc chưa ghi nguyên nhân' }
];

const lower = (s) => String(s || '').toLowerCase();

/** Xếp một kết quả không đạt vào nhóm nguyên nhân. Ưu tiên cột nguyên nhân, sau đó kiểm tra bên ngoài. */
export function classifyCause(r = {}) {
  const test = (t) => {
    if (/phóng\s*điện/.test(t)) return 'phong_dien';
    if (/dòng\s*rò/.test(t)) return 'dong_ro';
    if (/nứt|thủng|rách|bể|vỡ|gãy|mòn|biến dạng/.test(t)) return 'co_hoc';
    if (/đèn|còi|tín hiệu|âm thanh|không sáng|không kêu/.test(t)) return 'tin_hieu';
    return '';
  };
  const ngoai = lower(r.kiem_tra_ngoai);
  return test(lower(r.nguyen_nhan)) || (/bình thường|^đạt$|^tốt$/.test(ngoai) ? '' : test(ngoai)) || 'khac';
}

/** Dụng cụ còn quản lý (bỏ dụng cụ đã hủy), lọc theo khối và đơn vị. */
export function scopeTools(tools = [], f = {}, units = []) {
  const group = f.khoi ? new Set(units.filter((u) => u.truc_thuoc === f.khoi).map((u) => u.ma)) : null;
  return tools.filter((t) => t.trang_thai !== 'da_huy' &&
    (!f.donVi || t.don_vi_ql === f.donVi) && (!group || group.has(t.don_vi_ql)));
}

/** Số liệu tổng quan. Tỷ lệ đạt tính trên tổng dụng cụ như Dashboard Excel. */
export function overview(tools = []) {
  const o = { tong: tools.length, dang_dung: 0, khong_dat: 0, hu_hong: 0, chua_tn: 0, don_vi: 0, ty_le_dat: 0 };
  const units = new Set();
  tools.forEach((t) => { o[t.trang_thai in o ? t.trang_thai : 'chua_tn'] += 1; units.add(t.don_vi_ql); });
  o.don_vi = units.size;
  o.ty_le_dat = o.tong ? o.dang_dung / o.tong : 0;
  o.da_tn = o.dang_dung + o.khong_dat;
  o.ty_le_dat_tren_tn = o.da_tn ? o.dang_dung / o.da_tn : 0;
  return o;
}

const statusKey = (t) => (STATUS.some((s) => s.key === t.trang_thai) ? t.trang_thai : 'chua_tn');

/** Tình trạng theo đơn vị (hoặc theo loại với key='loai'), sắp nhiều dụng cụ lên trước. */
export function statusBy(tools = [], key = 'don_vi_ql') {
  const map = new Map();
  tools.forEach((t) => {
    const k = t[key] || '';
    if (!map.has(k)) map.set(k, { key: k, tong: 0, dang_dung: 0, khong_dat: 0, hu_hong: 0, chua_tn: 0 });
    const r = map.get(k);
    r.tong += 1;
    r[statusKey(t)] += 1;
  });
  return [...map.values()].sort((a, b) => b.tong - a.tong || a.key.localeCompare(b.key));
}

/** Bảng chéo hàng × cột (mặc định đơn vị × loại). rows/cols theo tổng giảm dần. */
export function crossTab(tools = [], rowKey = 'don_vi_ql', colKey = 'loai') {
  const cells = {}; const rowTot = {}; const colTot = {};
  tools.forEach((t) => {
    const r = t[rowKey] || ''; const c = t[colKey] || '';
    cells[r] = cells[r] || {};
    cells[r][c] = (cells[r][c] || 0) + 1;
    rowTot[r] = (rowTot[r] || 0) + 1;
    colTot[c] = (colTot[c] || 0) + 1;
  });
  const order = (tot) => Object.keys(tot).sort((a, b) => tot[b] - tot[a] || a.localeCompare(b));
  return { rows: order(rowTot), cols: order(colTot), cells, rowTot, colTot, total: tools.length };
}

const failed = (t) => t.trang_thai === 'khong_dat' || t.trang_thai === 'hu_hong';

/** Bảng loại không đạt hoặc hư hỏng theo đơn vị. */
export function failTab(tools = []) { return crossTab(tools.filter(failed), 'don_vi_ql', 'loai'); }

const byTime = (a, b) => (a.ngay || '').localeCompare(b.ngay || '') || (a.bien_ban_id || '').localeCompare(b.bien_ban_id || '');

/** Kết quả gần nhất của mỗi dụng cụ. */
export function latestResults(results = []) {
  const last = new Map();
  [...results].sort(byTime).forEach((r) => last.set(r.dung_cu_id, r));
  return [...last.values()];
}

/** Lọc kết quả theo kỳ: 'gan_nhat' (mặc định), 'tat_ca' hoặc một năm 'yyyy'; chỉ dụng cụ trong tập toolIds. */
export function periodResults(results = [], period = 'gan_nhat', toolIds = null) {
  const inSet = toolIds ? results.filter((r) => toolIds.has(r.dung_cu_id)) : results;
  if (period === 'tat_ca') return inSet;
  if (/^\d{4}$/.test(period)) return inSet.filter((r) => (r.ngay || '').startsWith(period));
  return latestResults(inSet);
}

export function periodEvents(events = [], period = 'gan_nhat', toolIds = null) {
  const inSet = toolIds ? events.filter((e) => toolIds.has(e.dung_cu_id)) : events;
  return /^\d{4}$/.test(period) ? inSet.filter((e) => (e.ngay || '').startsWith(period)) : inSet;
}

/** Năm có kết quả, mới nhất trước. */
export function yearsOf(results = [], events = []) {
  const ys = new Set([...results, ...events].map((r) => (r.ngay || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y)));
  return [...ys].sort().reverse();
}

/** Đếm nguyên nhân trên các kết quả không đạt. */
export function causeStats(results = []) {
  const fails = results.filter((r) => r.ket_qua === 'khong_dat');
  const c = Object.fromEntries(CAUSES.map((x) => [x.key, 0]));
  fails.forEach((r) => { c[classifyCause(r)] += 1; });
  const total = fails.length;
  return { total, rows: CAUSES.map((x) => ({ ...x, value: c[x.key], ratio: total ? c[x.key] / total : 0 })) };
}

/** Kết quả thí nghiệm và hư hỏng theo tháng 'yyyy-mm', tăng dần. */
export function monthly(results = [], events = []) {
  const map = new Map();
  const row = (m) => { if (!map.has(m)) map.set(m, { thang: m, dat: 0, khong_dat: 0, hu_hong: 0 }); return map.get(m); };
  results.forEach((r) => { if (r.ngay) row(r.ngay.slice(0, 7))[r.ket_qua === 'dat' ? 'dat' : 'khong_dat'] += 1; });
  events.forEach((e) => { if (e.ngay) row(e.ngay.slice(0, 7)).hu_hong += 1; });
  return [...map.values()].sort((a, b) => a.thang.localeCompare(b.thang));
}

/** Danh sách dụng cụ không đạt hoặc hư hỏng, kèm lần thí nghiệm gần nhất và nguyên nhân. */
export function failList(tools = [], results = [], events = []) {
  const last = new Map(latestResults(results).map((r) => [r.dung_cu_id, r]));
  const ev = new Map();
  [...events].sort(byTime).forEach((e) => ev.set(e.dung_cu_id, e));
  return tools.filter(failed).map((t) => {
    const r = last.get(t.id); const e = ev.get(t.id);
    const broken = t.trang_thai === 'hu_hong';
    return {
      ...t,
      ngay: broken && e ? e.ngay : r?.ngay || '',
      nguyen_nhan: broken && e ? e.ghi_chu : r ? (r.nguyen_nhan || r.kiem_tra_ngoai || '') : '',
      nhom: broken ? '' : r ? classifyCause(r) : 'khac'
    };
  }).sort((a, b) => a.don_vi_ql.localeCompare(b.don_vi_ql) || a.ma_hieu.localeCompare(b.ma_hieu));
}

/** Tính một lần mọi số liệu cho bộ lọc f = { khoi, donVi, ky }. */
export function computeStats(data = {}, f = {}, units = []) {
  const tools = scopeTools(data.tools || [], f, units);
  const ids = new Set(tools.map((t) => t.id));
  const ky = f.ky || 'gan_nhat';
  const results = periodResults(data.results || [], ky, ids);
  const events = periodEvents(data.events || [], ky, ids);
  return {
    tools,
    overview: overview(tools),
    byUnit: statusBy(tools, 'don_vi_ql'),
    byType: statusBy(tools, 'loai'),
    unitType: crossTab(tools),
    failTab: failTab(tools),
    causes: causeStats(results),
    monthly: monthly(ky === 'gan_nhat' ? periodResults(data.results || [], 'tat_ca', ids) : results,
      ky === 'gan_nhat' ? periodEvents(data.events || [], 'tat_ca', ids) : events),
    failList: failList(tools, data.results || [], data.events || []),
    resultCount: results.length
  };
}

/* ---------- Tiến độ theo đợt / theo năm ---------- */

/** Cộng n tháng vào ngày 'yyyy-mm-dd'; ngày 31 sang tháng ngắn thì lùi về cuối tháng. */
export function addMonths(iso, n) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return '';
  const total = Number(m[1]) * 12 + Number(m[2]) - 1 + Number(n || 0);
  const y = Math.floor(total / 12); const mo = total % 12 + 1;
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const p = (v) => String(v).padStart(2, '0');
  return `${y}-${p(mo)}-${p(Math.min(Number(m[3]), last))}`;
}

/**
 * Các kỳ để xem tiến độ: từng đợt thí nghiệm (mới trước) rồi từng năm (mới trước).
 * Kỳ mặc định: đợt đang diễn ra, không có thì đợt gần nhất đã bắt đầu, không có đợt nào thì năm nay.
 */
export function progressPeriods(dots = [], years = [], today = '') {
  const fmt = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  const list = dots.filter((d) => d.tu_ngay && d.den_ngay)
    .sort((a, b) => b.tu_ngay.localeCompare(a.tu_ngay))
    .map((d) => ({ key: `dot:${d.id}`, ten: d.ten || 'Đợt thí nghiệm', tu: d.tu_ngay.slice(0, 10), den: d.den_ngay.slice(0, 10), dot: true,
      label: `${d.ten || 'Đợt thí nghiệm'} (${fmt(d.tu_ngay)} – ${fmt(d.den_ngay)})` }));
  const ys = [...new Set([String(today).slice(0, 4), ...years].filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
  ys.forEach((y) => list.push({ key: `nam:${y}`, ten: `Năm ${y}`, tu: `${y}-01-01`, den: `${y}-12-31`, dot: false, label: `Năm ${y}` }));
  const now = list.find((p) => p.dot && p.tu <= today && today <= p.den)
    || list.find((p) => p.dot && p.tu <= today)
    || list.find((p) => p.key === `nam:${String(today).slice(0, 4)}`) || list[0] || null;
  return { list, def: now ? now.key : '' };
}

/**
 * Tiến độ trong kỳ [tu, den], theo loại dụng cụ. Mỗi dụng cụ đếm một lần.
 * - Phải thí nghiệm: đã thí nghiệm trong kỳ, hoặc đến hạn trước ngày cuối kỳ
 *   (lần thí nghiệm trước kỳ + chu kỳ của loại), hoặc chưa từng thí nghiệm trước kỳ.
 *   Bỏ dụng cụ đã ghi hư hỏng trước kỳ mà không thí nghiệm lại.
 * - Đạt / Không đạt: theo lần thí nghiệm cuối cùng trong kỳ. Lượt: số lần thí nghiệm trong kỳ.
 * cycles: { loai: số tháng }.
 */
export function periodProgress(tools = [], results = [], events = [], cycles = {}, period = null) {
  const empty = { rows: [], total: { phai: 0, da: 0, dat: 0, khong_dat: 0, con_lai: 0, luot: 0, ty_le: 0 } };
  if (!period) return empty;
  const { tu, den } = period;
  const byTool = new Map();
  [...results].sort(byTime).forEach((r) => {
    if (!byTool.has(r.dung_cu_id)) byTool.set(r.dung_cu_id, []);
    byTool.get(r.dung_cu_id).push(r);
  });
  const broken = new Map();
  events.forEach((e) => { if (e.ngay && e.ngay < tu && (!broken.has(e.dung_cu_id) || e.ngay > broken.get(e.dung_cu_id))) broken.set(e.dung_cu_id, e.ngay); });
  const rows = new Map();
  const row = (loai) => {
    if (!rows.has(loai)) rows.set(loai, { loai, chu_ky: Number(cycles[loai]) || 0, phai: 0, da: 0, dat: 0, khong_dat: 0, con_lai: 0, luot: 0 });
    return rows.get(loai);
  };
  tools.forEach((t) => {
    const list = byTool.get(t.id) || [];
    const inP = list.filter((r) => r.ngay >= tu && r.ngay <= den);
    const before = list.filter((r) => r.ngay && r.ngay < tu);
    const prev = before[before.length - 1];
    const cycle = Number(cycles[t.loai]) || 12;
    const brokenAt = broken.get(t.id);
    let phai = inP.length > 0;
    if (!phai && !(brokenAt && (!prev || brokenAt >= prev.ngay))) phai = !prev || addMonths(prev.ngay, cycle) <= den;
    if (!phai) return;
    const r = row(t.loai);
    r.phai += 1;
    if (inP.length) {
      r.da += 1;
      r.luot += inP.length;
      r[inP[inP.length - 1].ket_qua === 'dat' ? 'dat' : 'khong_dat'] += 1;
    } else r.con_lai += 1;
  });
  const out = [...rows.values()].sort((a, b) => b.phai - a.phai || a.loai.localeCompare(b.loai));
  out.forEach((r) => { r.ty_le = r.phai ? r.da / r.phai : 0; });
  const total = out.reduce((s, r) => { ['phai', 'da', 'dat', 'khong_dat', 'con_lai', 'luot'].forEach((k) => { s[k] += r[k]; }); return s; },
    { phai: 0, da: 0, dat: 0, khong_dat: 0, con_lai: 0, luot: 0 });
  total.ty_le = total.phai ? total.da / total.phai : 0;
  return { rows: out, total };
}
