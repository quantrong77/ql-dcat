// Thanh header: ngữ cảnh trang (và trạng thái lưu khi đang nhập biên bản), biên bản đang nhập,
// hướng dẫn sử dụng, tài khoản. Trên điện thoại thu gọn; các bảng mở từ dưới lên.
import { escapeHtml as esc } from '../util/html.js';
import { roleText } from '../session.js';
import { decodeJwt, getIdToken } from '../auth.js';
import { getBienBanList, getDanhMuc, onBienBanChange } from '../shared.js';
import { version as APP_VERSION } from '../../package.json';
import { sloganBar } from './slogan.js';

import { GUIDE_HASH, guideLink } from './guide.js';
import { slugify as guideAnchor } from '../util/markdown.js';

export { guideAnchor, guideLink };
/** Hướng dẫn sử dụng nằm ngay trong phần mềm (trang #/huong-dan). */
export const GUIDE_URL = GUIDE_HASH;

export const PAGE_TITLES = {
  dashboard: 'Tổng quan', thietbi: 'Thiết bị', kehoach: 'Kế hoạch', banhanh: 'Ban hành', napbienban: 'Nạp biên bản cũ', giaycn: 'Giấy chứng nhận',
  hientruong: 'Hiện trường', tracuu: 'Tra cứu biên bản', tieuchuan: 'Tra cứu tiêu chuẩn', quantri: 'Quản trị', gioithieu: 'Giới thiệu', huongdan: 'Hướng dẫn sử dụng', them: 'Thêm', notfound: 'Không tìm thấy trang'
};

/** Mục hướng dẫn theo trang: [tiêu đề mục trong HUONG_DAN_SU_DUNG.md, mô tả ngắn]. */
const PAGE_HELP = {
  dashboard: ['3. Tổng quan và thống kê', 'Tiến độ đợt, biểu đồ, lọc theo đơn vị, xuất Excel'],
  thietbi: ['4. Thiết bị', 'Tra cứu, thêm dụng cụ, báo hư hỏng, điều chuyển, hủy'],
  kehoach: ['5. Kế hoạch thí nghiệm', 'Dụng cụ đến hạn, đợt thí nghiệm và đăng ký'],
  banhanh: ['6. Ban hành biên bản', 'Lập nháp, nhập kết quả, hoàn tất, nạp PDF đã ký'],
  napbienban: ['6.8. Nạp biên bản cũ', 'Đưa biên bản PDF đã có vào phần mềm'],
  giaycn: ['6.6. Giấy chứng nhận kiểm định sào', 'Cấp, ghi số, nạp bản đã ký, cấp lại, xóa'],
  hientruong: ['7. Hiện trường (điện thoại)', 'Nhập kết quả ngay tại nơi thí nghiệm'],
  tracuu: ['6.7. Mã QR và tra cứu', 'Xem biên bản từ mã QR'],
  tieuchuan: ['8. Tra cứu tiêu chuẩn', 'Tiêu chuẩn áp dụng theo từng loại dụng cụ'],
  quantri: ['9. Quản trị', 'Người dùng, phân công, danh mục, chu kỳ thí nghiệm, mẫu biên bản, nhắc hạn']
};

export const BB_SHORT = {
  BBTN_GUB: 'BBTN găng, ủng, bút', BBTN_THAM: 'BBTN thảm', BBTN_GHE: 'BBTN ghế', BBTN_DAY: 'BBTN dây an toàn', BBKD_SAO: 'BBKĐ sào'
};

export function initials(name = '') {
  const w = String(name).trim().split(/[\s@._-]+/).filter(Boolean);
  if (!w.length) return '?';
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[w.length - 1][0]).toUpperCase();
}

export function scopeText(user = {}) {
  if (user.scope === '*') return 'Tất cả đơn vị';
  const n = Array.isArray(user.scope) ? user.scope.length : 0;
  return n ? `${n} đơn vị quản lý` : 'Chưa được giao đơn vị';
}

/** "10:42" nếu là hôm nay, ngược lại "05/12 10:42". */
export function clockText(iso, now = new Date()) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  const hm = `${p(d.getHours())}:${p(d.getMinutes())}`;
  return d.toDateString() === now.toDateString() ? hm : `${p(d.getDate())}/${p(d.getMonth() + 1)} ${hm}`;
}

/** Biên bản nháp, mới sửa trước. */
export function draftsOf(list = []) {
  return list.filter((b) => b.trang_thai === 'nhap')
    .sort((a, b) => String(b.updated_at || b.ngay_tn || '').localeCompare(String(a.updated_at || a.ngay_tn || '')));
}

export function sessionText(now = Date.now()) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, text: 'Mất kết nối mạng' };
  const exp = decodeJwt(getIdToken() || '')?.exp;
  if (!exp) return { ok: true, text: 'Đã kết nối' };
  const min = Math.max(0, Math.round((exp * 1000 - now) / 60000));
  return { ok: true, text: `Đã kết nối · còn ${min} phút` };
}

const ICON_CLIP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6v3H9z"/><path d="M15 5h3v15H6V5h3"/><path d="M9 12h6M9 16h4"/></svg>';
const ICON_HELP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.4-2.7 4"/><path d="M12 17.6h.01"/></svg>';
const ICON_CARET = '<svg class="tb-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const LOGO = '<svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="8" fill="#f29200"/><path d="M8 23a10 10 0 0 1 20 0z" fill="#fff"/><path d="M16 13.5h4v9.5h-4z" fill="#fff1dc"/><rect x="5" y="23" width="26" height="4" rx="2" fill="#fff"/></svg>';

/** Quy trình thí nghiệm theo thứ tự các tab: [trang, địa chỉ, việc làm ở bước này]. */
const FLOW = [
  ['thietbi', '#/thiet-bi', 'dụng cụ của từng đơn vị'],
  ['kehoach', '#/ke-hoach', 'dụng cụ đến hạn, đăng ký đợt'],
  ['hientruong', '#/hien-truong', 'lập nháp, nhập kết quả'],
  ['banhanh', '#/ban-hanh', 'hoàn tất, trình ký, lưu số']
];
/** Trang con thuộc bước nào. */
const FLOW_SUB = { napbienban: 'banhanh', giaycn: 'banhanh' };
/** Vị trí của trang trong quy trình; -1 với trang ngoài quy trình (Tổng quan, Tiêu chuẩn, Quản trị…). */
export const flowIndex = (route) => FLOW.findIndex(([name]) => name === (FLOW_SUB[route] || route));

function flowContext(route, user, moved) {
  const at = flowIndex(route);
  const what = FLOW_SUB[route] ? PAGE_TITLES[route] : FLOW[at][2];
  return `<span class="tb-title">${esc(PAGE_TITLES[route])}</span>
    <nav class="tb-flow${moved ? ' tb-flow-go' : ''}" aria-label="Quy trình thí nghiệm"><ol>${FLOW.map(([name, href], i) => `<li><a href="${href}"${i === at ? ' aria-current="step"' : ''} title="${esc(PAGE_TITLES[name])}: ${esc(FLOW[i][2])}"><span class="tb-step">${i + 1}</span><span class="tb-step-name">${esc(PAGE_TITLES[name])}</span></a></li>`).join('')}</ol></nav>
    <span class="tb-sub">Bước ${at + 1}/${FLOW.length}: ${esc(what)} <span class="tb-scope">· Phạm vi: ${esc(scopeText(user))}</span></span>`;
}

/** Ngữ cảnh mặc định: trang trong quy trình hiện các bước, trang khác hiện tên trang; kèm phạm vi. */
export function defaultContext(route, user, moved = false) {
  if (flowIndex(route) >= 0) return flowContext(route, user, moved);
  return `<span class="tb-title">${esc(PAGE_TITLES[route] || 'QL DCAT')}</span><span class="tb-sub">Phạm vi: ${esc(scopeText(user))}</span>`;
}

/** Ngữ cảnh khi đang mở một biên bản: loại, đơn vị, ngày thí nghiệm, trạng thái lưu. */
export function editorContext({ loai_bb, donVi, ngayTn, trangThai }) {
  return `<span class="tb-chip">${esc(BB_SHORT[loai_bb] || loai_bb || 'Biên bản')}</span>
    <span class="tb-title tb-unit">${esc(donVi)}</span>
    <span class="tb-sub tb-meta">${ngayTn ? `Ngày TN ${esc(ngayTn)} · ` : ''}${esc(trangThai)}</span>
    <span class="tb-save" data-tb-save role="status" hidden></span>`;
}

const SAVE = {
  saved: (at) => ['saved', at ? `Đã lưu ${at}` : 'Đã lưu'],
  dirty: () => ['dirty', 'Có thay đổi chưa lưu'],
  saving: () => ['saving', 'Đang lưu…'],
  error: () => ['dirty', 'Chưa lưu được']
};

let lastStep = -1;
export function renderTopbar(route, user = {}, nav = '') {
  // Chỉ chạy hiệu ứng khi chuyển sang bước khác, không chạy lại khi trang tự vẽ lại vì có dữ liệu mới.
  const step = flowIndex(route);
  const moved = step >= 0 && step !== lastStep;
  lastStep = step;
  const help = PAGE_HELP[route];
  const name = user.ho_ten || user.email || '';
  return `<header class="topbar" data-topbar>
    <a class="tb-logo" href="#/" aria-label="QL DCAT, Tổng quan">${LOGO}<span class="tb-app" aria-hidden="true">Quản lý, đăng ký<br>thí nghiệm định kỳ DCAT</span></a>
    ${nav}
    <div class="tb-ctx" data-tb-ctx data-default${step >= 0 ? ' data-flow' : ''}>${defaultContext(route, user, moved)}</div>
    <div class="tb-tools">
      <button type="button" class="tb-btn tb-drafts" data-tb="drafts" aria-expanded="false" aria-controls="tb-pop-drafts">${ICON_CLIP}<span>Đang nhập</span> <span class="tb-count" data-tb-count hidden></span></button>
      <button type="button" class="tb-btn tb-help" data-tb="help" aria-expanded="false" aria-controls="tb-pop-help" aria-label="Hướng dẫn sử dụng" title="Hướng dẫn sử dụng">${ICON_HELP}</button>
      <button type="button" class="tb-user" data-tb="user" aria-expanded="false" aria-controls="tb-pop-user">
        <span class="sr-only">Tài khoản: </span><span class="tb-avatar" aria-hidden="true">${esc(initials(user.ho_ten || user.email))}<span class="tb-online" data-tb-online></span></span>
        <span class="tb-who"><span class="tb-name">${esc(name)}</span><span class="tb-role">${esc(roleText(user.roles))}</span></span>${ICON_CARET}
      </button>
    </div>
    <div class="tb-backdrop" data-tb-close hidden></div>
    <section class="tb-pop tb-pop-drafts" id="tb-pop-drafts" data-pop="drafts" aria-label="Biên bản đang nhập" hidden>
      <div class="tb-pop-head"><strong>Biên bản đang nhập</strong><span>Biên bản nháp trong phạm vi của bạn</span></div>
      <div data-tb-drafts><p class="tb-empty" role="status">Đang tải…</p></div>
      <a class="tb-pop-foot" href="#/ban-hanh" data-tb-all>Xem tất cả ở Ban hành</a>
    </section>
    <section class="tb-pop tb-pop-help" id="tb-pop-help" data-pop="help" aria-label="Hướng dẫn sử dụng" hidden>
      ${help ? `<p class="tb-pop-label">Trang đang mở</p>
      <a class="tb-link tb-link-ctx" href="${esc(guideLink(help[0]))}" data-guide="${esc(help[0])}"><strong>${esc(help[0].replace(/^[\d.]+\s*/, ''))}</strong><span>${esc(help[1])}</span></a>
      <hr>` : ''}
      <a class="tb-link" href="${esc(GUIDE_URL)}">Hướng dẫn sử dụng đầy đủ</a>
      <a class="tb-link" href="${esc(guideLink('6. Ban hành biên bản'))}" data-guide="6. Ban hành biên bản">Quy trình ban hành một biên bản</a>
      <a class="tb-link" href="${esc(guideLink('10. Câu hỏi thường gặp'))}" data-guide="10. Câu hỏi thường gặp">Câu hỏi thường gặp</a>
      <p class="tb-pop-note">Phiên bản ${esc(APP_VERSION)} · Cần hỗ trợ: liên hệ Quản trị</p>
    </section>
    <section class="tb-pop tb-pop-user" id="tb-pop-user" data-pop="user" aria-label="Tài khoản" hidden>
      <div class="tb-user-head"><span class="tb-avatar tb-avatar-lg">${esc(initials(user.ho_ten || user.email))}</span>
        <span><strong>${esc(name)}</strong><span>${esc(user.email || '')}</span></span></div>
      <dl class="tb-user-info">
        <dt>Vai trò</dt><dd>${esc(roleText(user.roles) || 'Chưa có')}</dd>
        ${user.don_vi_tn || user.don_vi_ql ? `<dt>Đơn vị</dt><dd data-tb-unit>${esc(user.don_vi_tn || user.don_vi_ql)}</dd>` : ''}
        <dt>Phạm vi</dt><dd>${esc(scopeText(user))}</dd>
        <dt>Phiên</dt><dd class="tb-session" data-tb-session></dd>
      </dl>
      <div class="tb-user-foot"><button type="button" class="btn tb-signout" data-signout>Đăng xuất</button></div>
    </section>
    ${sloganBar('tb-mq')}
  </header>
  <a class="tb-banner" href="#/hien-truong" data-tb-banner hidden></a>`;
}

/* ---------- Trạng thái dùng chung giữa header và trang đang mở ---------- */

const live = { root: null, route: '', user: null, call: null, openBb: '', unsub: null, save: null };

/** Trang đặt lại ngữ cảnh header (null: về mặc định). */
export function setTopbarContext(html, openBbId = '') {
  live.openBb = openBbId;
  live.save = null;
  const box = live.root?.querySelector('[data-tb-ctx]');
  if (!box) return;
  // Đang ở mặc định rồi thì để nguyên, khỏi ngắt hiệu ứng chuyển bước.
  if (html != null || !box.hasAttribute('data-default')) box.innerHTML = html ?? defaultContext(live.route, live.user || {});
  box.toggleAttribute('data-default', html == null);
  box.toggleAttribute('data-flow', html == null && flowIndex(live.route) >= 0);
  paintDrafts();
}

/** Trạng thái lưu của biên bản đang nhập: 'saved' | 'dirty' | 'saving' | 'error' | null. */
export function setSaveStatus(kind, at = '') {
  live.save = kind ? { kind, at } : null;
  const el = live.root?.querySelector('[data-tb-save]');
  if (!el) return;
  if (!kind) { el.hidden = true; return; }
  const [cls, text] = SAVE[kind](at);
  el.hidden = false;
  el.className = `tb-save tb-save-${cls}`;
  el.textContent = text;
}

let lastDrafts = null;
let lastDm = null;

function draftItem(b, dm) {
  const unit = (dm?.donViQl || []).find((u) => u.ma === b.don_vi_ql)?.ten || b.don_vi_ql;
  const tong = Number(b.so_dc) || 0;
  const xong = Math.min(Number(b.da_nhap) || 0, tong);
  const pct = tong ? Math.round((xong / tong) * 100) : 0;
  const when = clockText(b.updated_at);
  const meta = [when ? `Cập nhật ${when}` : '', b.nguoi_lap].filter(Boolean).join(' · ');
  return `<li class="tb-draft">
    <a href="#/ban-hanh/${encodeURIComponent(b.id)}" data-tb-goto>
      <span class="tb-draft-top"><span class="tb-chip tb-chip-soft">${esc(BB_SHORT[b.loai_bb] || b.loai_bb)}</span><strong>${esc(unit)}</strong>${b.id === live.openBb ? '<em>Đang mở</em>' : ''}</span>
      <span class="tb-progress"><span class="tb-bar" aria-hidden="true"><span style="width:${pct}%"></span></span><span>${tong ? `${xong}/${tong} dụng cụ` : 'Chưa có dụng cụ'}</span></span>
      ${meta ? `<span class="tb-draft-meta">${esc(meta)}</span>` : ''}
    </a></li>`;
}

function paintDrafts() {
  const root = live.root;
  if (!root || !lastDrafts) return;
  const n = lastDrafts.length;
  const count = root.querySelector('[data-tb-count]');
  if (count) { count.hidden = !n; count.textContent = String(n); }
  const btn = root.querySelector('[data-tb="drafts"]');
  if (btn) btn.setAttribute('aria-label', n ? `Đang nhập ${n} biên bản nháp` : 'Đang nhập, không có biên bản nháp');
  const box = root.querySelector('[data-tb-drafts]');
  if (box) {
    const canWrite = (live.user?.perms || []).some((p) => p === 'bbtn.write' || p === 'bbkd.write');
    box.innerHTML = n
      ? `<ul class="tb-draft-list">${lastDrafts.slice(0, 5).map((b) => draftItem(b, lastDm)).join('')}</ul>${n > 5 ? `<p class="tb-empty">Và ${n - 5} biên bản nháp khác.</p>` : ''}`
      : `<p class="tb-empty">Không có biên bản nháp nào.${canWrite ? ' Lập biên bản mới ở trang Ban hành.' : ''}</p>`;
  }
  const banner = root.querySelector('[data-tb-banner]');
  if (banner) {
    const open = lastDrafts.find((b) => b.id === live.openBb);
    banner.hidden = !n || live.route === 'hientruong' && !live.openBb;
    banner.innerHTML = open
      ? `<span><strong>${n} biên bản đang nhập</strong> · đang mở ${esc(BB_SHORT[open.loai_bb] || open.loai_bb)}</span><span class="tb-banner-act">Đổi</span>`
      : `<span><strong>${n} biên bản đang nhập</strong></span><span class="tb-banner-act">Mở</span>`;
  }
}

/** Tải lại số biên bản nháp (sau khi lưu, xóa, ban hành). */
export async function refreshDrafts(force = false) {
  if (!live.call) return;
  try {
    const [list, dm] = await Promise.all([getBienBanList(live.call, force), getDanhMuc(live.call).catch(() => null)]);
    lastDrafts = draftsOf(list || []);
    lastDm = dm;
    paintDrafts();
    const unitEl = live.root?.querySelector('[data-tb-unit]');
    const u = live.user || {};
    const unitName = [...(dm?.donViTn || []), ...(dm?.donViQlTatCa || [])].find((x) => x.ma === (u.don_vi_tn || u.don_vi_ql))?.ten;
    if (unitEl && unitName) unitEl.textContent = unitName;
  } catch {
    const box = live.root?.querySelector('[data-tb-drafts]');
    if (box && !lastDrafts) box.innerHTML = '<p class="tb-empty" role="alert">Không tải được danh sách biên bản nháp.</p>';
  }
}

function paintSession() {
  const s = sessionText();
  const el = live.root?.querySelector('[data-tb-session]');
  if (el) el.innerHTML = `<span class="tb-dot${s.ok ? '' : ' tb-dot-off'}" aria-hidden="true"></span>${esc(s.text)}`;
  const dot = live.root?.querySelector('[data-tb-online]');
  if (dot) dot.classList.toggle('tb-online-off', !s.ok);
}

let docBound = false;
function closeAll(focusBack = false) {
  const root = live.root;
  if (!root) return;
  let opener = null;
  root.querySelectorAll('[data-tb][aria-expanded="true"]').forEach((b) => { b.setAttribute('aria-expanded', 'false'); opener = b; });
  root.querySelectorAll('[data-pop]').forEach((p) => { p.hidden = true; });
  const bd = root.querySelector('[data-tb-close]');
  if (bd) bd.hidden = true;
  if (focusBack && opener) opener.focus();
}

function toggle(name) {
  const root = live.root;
  const pop = root.querySelector(`[data-pop="${name}"]`);
  const wasOpen = !pop.hidden;
  closeAll();
  if (wasOpen) return;
  const btn = root.querySelector(`[data-tb="${name}"]`);
  pop.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  const bar = root.querySelector('[data-topbar]');
  if (bar && !window.matchMedia?.('(max-width: 760px)').matches) {
    pop.style.right = `${Math.max(8, bar.getBoundingClientRect().right - btn.getBoundingClientRect().right)}px`;
  }
  root.querySelector('[data-tb-close]').hidden = false;
  if (name === 'user') paintSession();
  if (name === 'drafts') refreshDrafts();
  pop.querySelector('a, button')?.focus({ preventScroll: true });
}

/** Gắn sự kiện cho header vừa vẽ trong root. */
export function bindTopbar(root, { route, user, call }) {
  Object.assign(live, { root, route, user, call, openBb: '', save: null });
  if (live.route === 'hientruong' || window.matchMedia?.('(max-width: 760px)').matches) {
    const all = root.querySelector('[data-tb-all]');
    if (all) all.setAttribute('href', '#/hien-truong');
  }
  root.querySelector('[data-topbar]')?.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tb]');
    if (t) { toggle(t.dataset.tb); return; }
    if (e.target.closest('[data-tb-close], [data-tb-goto], .tb-pop a')) closeAll();
  });
  if (!docBound) {
    docBound = true;
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(true); });
    document.addEventListener('click', (e) => { if (live.root && !e.target.closest?.('[data-topbar]')) closeAll(); });
    window.addEventListener('online', paintSession);
    window.addEventListener('offline', paintSession);
  }
  live.unsub?.();
  live.unsub = onBienBanChange(() => refreshDrafts(true));
  paintSession();
  if (lastDrafts) paintDrafts();
  refreshDrafts();
}
