// Thanh giá treo mũ trên Tổng quan: tiến độ đợt thí nghiệm theo đơn vị.
// Mỗi đơn vị là một chiếc mũ treo trên thanh giá của khối mình (Lâm Đồng, Khánh Hòa).
import { escapeHtml as esc } from '../util/html.js';
import { dataTable } from './charts.js';

export const GROUP_NAMES = { 'TTĐLĐ': 'Truyền tải điện Lâm Đồng', 'TTĐKH': 'Truyền tải điện Khánh Hòa' };
export const RACK_STATES = {
  done: 'Đã ban hành',
  draft: 'Đang nhập (nháp)',
  none: 'Chưa có biên bản'
};

const fmt = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };

/** Đợt đang diễn ra; không có thì đợt gần nhất đã bắt đầu; không có đợt nào thì cả năm nay. */
export function currentPeriod(dots = [], today = '') {
  const list = dots.filter((d) => d.tu_ngay && d.den_ngay);
  const now = list.find((d) => d.tu_ngay <= today && today <= d.den_ngay)
    || list.filter((d) => d.tu_ngay <= today).sort((a, b) => b.tu_ngay.localeCompare(a.tu_ngay))[0];
  if (now) return { ten: now.ten || 'Đợt thí nghiệm', tu: now.tu_ngay, den: now.den_ngay, dot: true, dangDien: now.tu_ngay <= today && today <= now.den_ngay };
  const y = String(today).slice(0, 4);
  return { ten: `Năm ${y}`, tu: `${y}-01-01`, den: `${y}-12-31`, dot: false, dangDien: true };
}

export const periodText = (p) => `${fmt(p.tu)} – ${fmt(p.den)}`;

/** Tách tên ngắn của đơn vị thành loại (ĐZ, TBA 500, TTLĐ…) và địa danh. */
export function splitUnit(short = '') {
  const s = String(short).trim();
  let m = s.match(/^TBA\s*(\d+)\s*kV\s+(.+)$/i);
  if (m) return { kind: `TBA ${m[1]}`, place: m[2] };
  m = s.match(/^(ĐZ|TTLĐ|TBA)\s+(.+)$/);
  if (m) return { kind: m[1], place: m[2] };
  m = s.match(/^Sửa chữa,?\s*thí nghiệm điện\s+(.+)$/i);
  if (m) return { kind: 'SCTNĐ', place: m[1] };
  return { kind: '', place: s };
}

/**
 * Số liệu cho thanh giá. units: danh mục đơn vị (theo phạm vi), tools: dụng cụ, bienBan: bienban.list,
 * dueRows: kehoach.due rows, period: currentPeriod(). Đơn vị không có dụng cụ và chưa có biên bản thì bỏ qua.
 */
export function rackData({ units = [], tools = [], bienBan = [], dueRows = [], period, shortName = (u) => u.ten }) {
  const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
  const n = {}; const late = {}; const done = {}; const draft = {};
  tools.forEach((t) => { if (t.trang_thai !== 'da_huy') bump(n, t.don_vi_ql); });
  dueRows.forEach((r) => { if (r.muc === 'qua_han') bump(late, r.don_vi_ql); });
  bienBan.forEach((b) => {
    const day = String(b.ngay_tn || '').slice(0, 10);
    if (b.trang_thai === 'nhap' && (!day || day >= period.tu)) bump(draft, b.don_vi_ql);
    else if (b.trang_thai === 'ban_hanh' && day >= period.tu && day <= period.den) bump(done, b.don_vi_ql);
  });
  const groups = [];
  const byKey = {};
  const total = { done: 0, draft: 0, none: 0, late: 0, units: 0 };
  units.forEach((u) => {
    if (!n[u.ma] && !draft[u.ma] && !done[u.ma]) return;
    const state = draft[u.ma] ? 'draft' : done[u.ma] ? 'done' : 'none';
    const key = u.truc_thuoc || '';
    if (!byKey[key]) { byKey[key] = { key, name: GROUP_NAMES[key] || key || 'Đơn vị khác', units: [], done: 0 }; groups.push(byKey[key]); }
    const { kind, place } = splitUnit(shortName(u));
    byKey[key].units.push({ ma: u.ma, ten: u.ten, kind, place, n: n[u.ma] || 0, state, late: late[u.ma] || 0, bbDone: done[u.ma] || 0, bbDraft: draft[u.ma] || 0 });
    if (state === 'done') byKey[key].done++;
    total[state]++;
    if (late[u.ma]) total.late++;
    total.units++;
  });
  return { groups, total, period };
}

/* ---------- Vẽ ---------- */

const SVG = {
  done: '<path d="M5 20a12 12 0 0 1 24 0z" fill="#f5b800" stroke="#a36b00" stroke-width="1.5" stroke-linejoin="round"/><path d="M15 8.4h4v11.6h-4z" fill="#ffd95c"/><rect x="2" y="20" width="30" height="4.5" rx="2.25" fill="#f5b800" stroke="#a36b00" stroke-width="1.5"/>',
  draft: '<path d="M5 20a12 12 0 0 1 24 0z" fill="#fff" stroke="#c98a00" stroke-width="2" stroke-linejoin="round"/><path d="M15 8.6v11.4M19 8.6v11.4" stroke="#c98a00" stroke-width="1.5"/><rect x="2" y="20" width="30" height="4.5" rx="2.25" fill="#fff" stroke="#c98a00" stroke-width="2"/>',
  none: '<path d="M5 20a12 12 0 0 1 24 0z" fill="#f3f6fa" stroke="#8a99aa" stroke-width="1.5" stroke-dasharray="3 2" stroke-linejoin="round"/><rect x="2" y="20" width="30" height="4.5" rx="2.25" fill="#f3f6fa" stroke="#8a99aa" stroke-width="1.5" stroke-dasharray="3 2"/>'
};
const BADGE = '<circle cx="28" cy="7" r="6" fill="#ea6a0a" stroke="#fff" stroke-width="1.5"/><path d="M28 3.8v3.8M28 9.6v.4" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';

export function helmet(state, late = false, w = 34, h = 28) {
  return `<svg class="rack-helmet" width="${w}" height="${h}" viewBox="0 0 34 28" aria-hidden="true">${SVG[state] || SVG.none}${late ? BADGE : ''}</svg>`;
}
const HOOK = '<svg class="rack-hook" width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M7 0v9a3.5 3.5 0 1 1-3.5 3.5" fill="none" stroke="#4f6072" stroke-width="2" stroke-linecap="round"/></svg>';

function unitText(u) {
  const parts = [`${u.n} dụng cụ`, RACK_STATES[u.state].toLowerCase()];
  if (u.bbDone) parts.push(`${u.bbDone} biên bản đã ban hành`);
  if (u.bbDraft) parts.push(`${u.bbDraft} biên bản nháp`);
  if (u.late) parts.push(`${u.late} dụng cụ quá hạn thí nghiệm`);
  return `${u.ten}: ${parts.join(', ')}`;
}

export function rackMarkup(rack) {
  const { groups, total, period } = rack;
  const title = `Tiến độ ${period.dot ? period.ten : `thí nghiệm ${period.ten.toLowerCase()}`} theo đơn vị`;
  if (!groups.length) {
    return `<section class="rack" aria-labelledby="rack-title"><h2 id="rack-title">${esc(title)}</h2><p class="muted">Chưa có đơn vị nào có dụng cụ trong phạm vi của bạn.</p></section>`;
  }
  const key = (state, label, count) => `<span class="rack-key">${helmet(state, false, 22, 18)}${esc(label)}, ${count}</span>`;
  const lateKey = `<span class="rack-key"><svg width="14" height="14" viewBox="22 1 12 12" aria-hidden="true">${BADGE}</svg>Có dụng cụ quá hạn, ${total.late}</span>`;
  const bus = (g) => `<div class="rack-bus" style="--cols:${g.units.length}">
      <div class="rack-bus-head"><span>${esc(g.name)}</span><span class="rack-sum">${g.done}/${g.units.length} đã ban hành</span></div>
      <div class="rack-scroll"><div class="rack-inner">
        <div class="rack-bar" aria-hidden="true"><span></span><span></span><span></span></div>
        <ul class="rack-units">${g.units.map((u) => `<li><a class="rack-unit" href="#/thiet-bi/${encodeURIComponent(u.ma)}" data-tip="${esc(unitText(u))}"><span class="sr-only">${esc(unitText(u))}</span>
          ${HOOK}${helmet(u.state, u.late > 0)}
          ${u.kind ? `<span class="rack-kind" aria-hidden="true">${esc(u.kind)}</span>` : ''}<span class="rack-place" aria-hidden="true">${esc(u.place)}</span><span class="rack-n" aria-hidden="true">${u.n} DC</span></a></li>`).join('')}</ul>
      </div></div></div>`;
  const table = dataTable(['Đơn vị', 'Số dụng cụ', 'Tình trạng', 'Biên bản đã ban hành', 'Biên bản nháp', 'Dụng cụ quá hạn'],
    groups.flatMap((g) => g.units.map((u) => [u.ten, u.n, RACK_STATES[u.state], u.bbDone, u.bbDraft, u.late])));
  return `<section class="rack" aria-labelledby="rack-title">
    <div class="rack-head">
      <div><h2 id="rack-title">${esc(title)}</h2><p class="rack-sub">${esc(periodText(period))}${period.dot && !period.dangDien ? ' (đợt gần nhất)' : ''} · ${total.units} đơn vị</p></div>
      <div class="rack-legend">${key('done', RACK_STATES.done, total.done)}${key('draft', RACK_STATES.draft, total.draft)}${key('none', RACK_STATES.none, total.none)}${lateKey}</div>
    </div>
    <div class="rack-buses">${groups.map(bus).join('')}</div>
    <details class="viz-details"><summary>Xem bảng số liệu</summary>${table}</details>
  </section>`;
}
