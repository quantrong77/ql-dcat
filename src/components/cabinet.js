// Tủ dụng cụ an toàn của một đơn vị (trang Thiết bị, kiểu xem "Tủ dụng cụ").
import { escapeHtml as esc } from '../util/html.js';
import { iconKind, isTall, toolIcon } from './toolicons.js';
import { statusIcon } from './icons3d.js';

const DAY = 86400000;
const days = (iso, today) => (iso ? Math.round((Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY) : null);

/** Tình trạng hiển thị, xét theo thứ tự: off (đã hủy), broken (hư hỏng), bad (không đạt), new (chưa TN),
 *  over (quá hạn thí nghiệm), soon (còn 0–30 ngày), ok (đang sử dụng, còn hạn trên 30 ngày). */
export function toolState(t = {}, today) {
  if (t.trang_thai === 'da_huy') return { key: 'off', label: 'Đã hủy', days: null };
  if (t.trang_thai === 'hu_hong') return { key: 'broken', label: 'Hư hỏng', days: null };
  if (t.trang_thai === 'khong_dat') return { key: 'bad', label: 'Không đạt', days: null };
  const d = days(t.ngay_tn_tiep, today);
  if (t.trang_thai === 'chua_tn' || d === null) return { key: 'new', label: 'Chưa thí nghiệm', days: null };
  if (d < 0) return { key: 'over', label: 'Quá hạn thí nghiệm', days: d };
  if (d <= 30) return { key: 'soon', label: 'Sắp đến hạn', days: d };
  return { key: 'ok', label: 'Đang sử dụng', days: d };
}

const LEGEND = [['ok', 'Đang sử dụng'], ['soon', 'Sắp đến hạn (≤ 30 ngày)'], ['over', 'Quá hạn thí nghiệm'], ['bad', 'Không đạt'], ['broken', 'Hư hỏng'], ['new', 'Chưa thí nghiệm']];

/** Loại biên bản của dụng cụ: BBKĐ cho sào (mẫu BBKD_*), còn lại BBTN; chưa có lần TN thì ''. */
export function docKind(t = {}, loai = {}) {
  if (!t.ngay_tn_gan_nhat) return '';
  return String(loai.mau_bien_ban || '').startsWith('BBKD') ? 'BBKĐ' : 'BBTN';
}

/** Ngăn tủ: găng; ủng và bút; dây, khóa, hộp chống rơi; thảm, ghế; loại khác. Sào dựng ở ngăn cao. */
const SHELVES = [
  ['Găng cách điện', (k) => k === 'GANG' || k === 'GANG_HT'],
  ['Ủng cách điện, bút thử điện', (k) => k === 'UNG' || k === 'BUT'],
  ['Dây an toàn, khóa chống ngã, hộp chống rơi', (k) => k === 'DAY' || k === 'KHOA' || k === 'HOP'],
  ['Thảm, ghế cách điện', (k) => k === 'THAM' || k === 'GHE']
];

export function cabinetGroups(tools = []) {
  const withKind = tools.map((t) => ({ t, kind: iconKind(t) }));
  const used = new Set();
  const shelves = SHELVES.map(([ten, test]) => {
    const items = withKind.filter((x) => !isTall(x.kind) && test(x.kind));
    items.forEach((x) => used.add(x));
    return { ten, items };
  });
  const rest = withKind.filter((x) => !isTall(x.kind) && !used.has(x));
  if (rest.length) shelves.push({ ten: 'Dụng cụ khác', items: rest });
  return { shelves: shelves.filter((s) => s.items.length), tall: withKind.filter((x) => isTall(x.kind)) };
}

function itemMarkup({ t, kind }, ctx, tall) {
  const st = toolState(t, ctx.today);
  const loai = ctx.types[t.loai] || {};
  const doc = docKind(t, loai);
  const label = `${t.ma_hieu}, ${loai.ten || t.loai}, ${st.label}`;
  return `<button type="button" class="cab-tool${tall ? ' cab-tall' : ''} cab-${st.key}" data-tool-id="${esc(t.id)}" aria-label="${esc(label)}"${ctx.selected === t.id ? ' aria-current="true"' : ''}>
    <span class="cab-dot" aria-hidden="true">${statusIcon(st.key, 16)}</span>
    <span class="cab-ico">${toolIcon(kind)}</span>
    <span class="cab-tag">${esc(t.ma_hieu)}</span>
    <span class="cab-doc cab-doc-${doc === 'BBKĐ' ? 'kd' : doc ? 'tn' : 'none'}">${doc ? `${DOC_SVG}${doc}` : 'Chưa có BB'}</span>
  </button>`;
}

const DOC_SVG = '<svg width="11" height="13" viewBox="0 0 12 14" aria-hidden="true" focusable="false"><path d="M1 1 L8 1 L11 4 L11 13 L1 13 Z" fill="#fff" stroke="currentColor" stroke-width="1.4"></path><path d="M3 7 L9 7 M3 10 L8 10" stroke="currentColor" stroke-width="1.2"></path></svg>';
const HELMET = '<svg width="24" height="24" viewBox="0 0 36 36" aria-hidden="true" focusable="false"><path d="M8 23a10 10 0 0 1 20 0z" fill="#f29200"></path><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"></rect></svg>';

/** Tủ dụng cụ: tools đã lọc của một đơn vị; danhMuc để lấy tên loại, mẫu biên bản. */
export function cabinetMarkup(tools = [], danhMuc = {}, { unitName = '', selected = '', today } = {}) {
  const ctx = { today, selected, types: Object.fromEntries((danhMuc.loaiDc || []).map((l) => [l.ma, l])) };
  const { shelves, tall } = cabinetGroups(tools);
  const shelf = (s) => `<div class="cab-shelf"><div class="cab-shelf-head"><span>${esc(s.ten)}</span><span class="cab-n">${s.items.length}</span></div><div class="cab-row">${s.items.map((x) => itemMarkup(x, ctx, false)).join('')}</div><div class="cab-board" aria-hidden="true"></div></div>`;
  const body = !tools.length
    ? '<p class="cab-empty">Không có dụng cụ phù hợp trong tủ.</p>'
    : `<div class="cab-grid${tall.length ? '' : ' cab-no-tall'}">
        <div class="cab-shelves">${shelves.map(shelf).join('') || '<div class="cab-shelf"><p class="cab-empty">Chỉ có sào trong tủ.</p></div>'}</div>
        ${tall.length ? `<div class="cab-shelf cab-tall-bay"><div class="cab-shelf-head"><span>Sào</span><span class="cab-n">${tall.length}</span></div><div class="cab-row cab-row-tall">${tall.map((x) => itemMarkup(x, ctx, true)).join('')}</div><div class="cab-board" aria-hidden="true"></div></div>` : ''}
      </div>`;
  return `<section class="cab" aria-label="Tủ dụng cụ an toàn ${esc(unitName)}">
    <div class="cab-door cab-door-l" aria-hidden="true"></div><div class="cab-door cab-door-r" aria-hidden="true"></div>
    <div class="cab-body">
      <div class="cab-plate">${HELMET}<strong>Tủ dụng cụ an toàn · ${esc(unitName)}</strong><span class="cab-total">${tools.length} dụng cụ</span></div>
      ${body}
    </div>
    <div class="cab-feet" aria-hidden="true"><span></span><span></span></div>
    <p class="cab-legend">${LEGEND.map(([k, l]) => `<span class="cab-key">${statusIcon(k, 16)}${l}</span>`).join('')}</p>
  </section>`;
}

/** Phần đầu khung chi tiết: hình dụng cụ trên bệ, tình trạng, hạn TN tiếp và thanh tiến độ chu kỳ. */
export function detailHero(t = {}, loai = {}, today) {
  const st = toolState(t, today);
  const kind = iconKind(t);
  const cycle = Number(loai.chu_ky_thang) || 0;
  const pct = st.days === null || !cycle ? 0 : Math.max(4, Math.min(100, Math.round((1 - st.days / (cycle * 30.44)) * 100)));
  const due = st.key === 'off' ? 'Dụng cụ đã hủy'
    : st.days === null ? (t.ngay_tn_gan_nhat ? 'Không còn dùng được cho tới khi xử lý' : 'Chưa có lần thí nghiệm nào')
      : st.days < 0 ? `Quá hạn ${-st.days} ngày` : `Còn ${st.days} ngày${cycle ? ` · chu kỳ ${cycle} tháng` : ''}`;
  const [y, m, d] = String(t.ngay_tn_tiep || '').slice(0, 10).split('-');
  return `<div class="cab-hero cab-${st.key}">
      <span class="cab-hero-type">${esc(loai.ten || t.loai || '')}</span><span class="cab-hero-st">${statusIcon(st.key, 16)}${esc(st.label)}</span>
      <div class="cab-stand" aria-hidden="true"></div>
      <div class="cab-hero-ico${isTall(kind) ? ' cab-hero-tall' : ''}">${toolIcon(kind)}</div>
    </div>
    <div class="cab-due cab-${st.key}">
      <div class="cab-due-row"><span>Hạn thí nghiệm tiếp</span><strong>${t.ngay_tn_tiep ? `${d}/${m}/${y}` : '—'}</strong></div>
      <div class="cab-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      <p>${esc(due)}</p>
    </div>`;
}

/** Biểu tượng tờ biên bản (BBTN, BBKĐ, GCN) cho danh sách trong khung chi tiết. */
export function docIcon(kind = 'BBTN') {
  const cls = kind === 'BBKĐ' ? 'kd' : kind === 'GCN' ? 'cn' : 'tn';
  return `<span class="cab-paper cab-paper-${cls}" aria-hidden="true"><svg width="34" height="42" viewBox="0 0 40 48" focusable="false"><path d="M2 2 L28 2 L38 12 L38 46 L2 46 Z" fill="#fff" stroke="currentColor" stroke-width="2"></path><path d="M28 2 L28 12 L38 12" fill="none" stroke="currentColor" stroke-width="2"></path><rect x="2" y="30" width="36" height="12" fill="currentColor"></rect></svg><b>${esc(kind)}</b></span>`;
}
