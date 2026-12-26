import { escapeHtml } from '../util/html.js';
import { normalizeText } from './thietbi.js';
import { statusChip } from '../components/icons3d.js';
import { bindImportPanel, renderImportPanel } from './napdulieu.js';
import { bindCatalog } from './danhmuc.js';
import { bindCycles } from './chuky.js';
import { bindTemplates } from './maubienban.js';
import { bindReminders } from './nhachan.js';
import { bindTheme } from './giaodien.js';
import { pageSkeleton } from '../components/skeleton.js';
import { isCompact, onCompactChange } from '../components/mobile.js';

export const perm = 'admin';

const ROLE_NAMES = {
  ADMIN: 'Quản trị', KDV: 'Kiểm định viên', NTN: 'Người thí nghiệm', QLDCAT: 'Người quản lý DCAT'
};
const GROUP_NAMES = {
  TTĐLĐ: 'Truyền tải điện Lâm Đồng',
  TTĐKH: 'Truyền tải điện Khánh Hòa'
};

/** Lọc người dùng theo ô tìm (email, họ tên, không phân biệt dấu), vai trò và trạng thái. Giữ chỉ số gốc. */
export function filterUsers(users = [], f = {}) {
  const q = normalizeText(f.q || '').trim();
  return users.map((user, index) => ({ user, index })).filter(({ user }) => {
    if (q && !normalizeText(`${user.email} ${user.ho_ten}`).includes(q)) return false;
    if (f.role && !(user.roles || []).includes(f.role)) return false;
    if (f.status === 'active' && !user.active) return false;
    if (f.status === 'locked' && user.active) return false;
    return true;
  });
}

const ROLE_KEYS = ['ADMIN', 'KDV', 'NTN', 'QLDCAT'];

export function renderUsersTable(users = [], danhMuc = {}, f = {}, compact = isCompact()) {
  const roleNames = Object.fromEntries((danhMuc.roles || []).map((role) => [role.ma, role.ten]));
  const tnNames = Object.fromEntries((danhMuc.donViTn || []).map((unit) => [unit.ma, unit.ten]));
  const qlNames = Object.fromEntries((danhMuc.donViQl || []).map((unit) => [unit.ma, unit.ten]));
  const shown = filterUsers(users, f);
  const rows = shown.map(({ user, index }) => {
    const email = escapeHtml(user.email);
    const roles = (user.roles || []).map((role) => `<span class="role-chip role-${ROLE_KEYS.includes(role) ? role.toLowerCase() : 'other'}">${escapeHtml(roleNames[role] || ROLE_NAMES[role] || role)}</span>`).join('');
    const st = user.active ? ['ok', 'Hoạt động'] : ['off', 'Đã khóa'];
    return `<tr>
      <td>${email}</td><td>${escapeHtml(user.ho_ten)}</td><td><span class="role-list">${roles}</span></td>
      <td>${escapeHtml(tnNames[user.don_vi_tn] || user.don_vi_tn || '')}</td>
      <td>${escapeHtml(qlNames[user.don_vi_ql] || user.don_vi_ql || '')}</td>
      <td>${statusChip(st[0], st[1])}</td>
      <td><button class="btn btn-secondary" type="button" data-action="edit-user" data-index="${index}" aria-label="Sửa người dùng ${email}">Sửa</button></td>
    </tr>`;
  }).join('');
  const empty = users.length ? 'Không có người dùng nào khớp bộ lọc.' : 'Chưa có người dùng.';
  if (compact) {
    const items = shown.map(({ user, index }) => {
      const roles = (user.roles || []).map((role) => `<span class="role-chip role-${ROLE_KEYS.includes(role) ? role.toLowerCase() : 'other'}">${escapeHtml(roleNames[role] || ROLE_NAMES[role] || role)}</span>`).join('');
      const unit = tnNames[user.don_vi_tn] || qlNames[user.don_vi_ql] || user.don_vi_tn || user.don_vi_ql || '';
      return `<button type="button" class="m-row u-row" data-action="edit-user" data-index="${index}"><span class="sr-only">Sửa người dùng </span><span class="m-dot st-dot-${user.active ? 'ok' : 'off'}" aria-hidden="true"></span><span class="m-main"><strong class="u-name">${escapeHtml(user.ho_ten || user.email)}</strong><small>${escapeHtml(user.email)}${unit ? ` · ${escapeHtml(unit)}` : ''}</small><span class="role-list">${roles}${user.active ? '' : '<span class="role-chip role-other">Đã khóa</span>'}</span></span><span class="m-chev" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></span></button>`;
    }).join('');
    return `<p class="muted admin-count" data-user-count>Hiển thị ${shown.length}/${users.length} người dùng</p>
  ${items ? `<div class="m-list">${items}</div>` : `<p class="m-empty">${empty}</p>`}`;
  }
  return `<p class="muted admin-count" data-user-count>Hiển thị ${shown.length}/${users.length} người dùng</p>
  <div class="admin-table-wrap"><table class="admin-table">
    <caption class="sr-only">Danh sách người dùng</caption>
    <thead><tr><th scope="col">Email</th><th scope="col">Họ tên</th><th scope="col">Vai trò</th><th scope="col">Đơn vị TN</th><th scope="col">Đơn vị QL</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7">${empty}</td></tr>`}</tbody>
  </table></div>`;
}

function userFilterMarkup(danhMuc = {}, f = {}) {
  const roles = (danhMuc.roles?.length ? danhMuc.roles : Object.entries(ROLE_NAMES).map(([ma, ten]) => ({ ma, ten })));
  return `<div class="admin-filters" role="search">
    <label>Tìm<input type="search" data-user-filter="q" value="${escapeHtml(f.q || '')}" placeholder="Email hoặc họ tên" autocomplete="off"></label>
    <label>Vai trò<select data-user-filter="role"><option value="">Tất cả</option>${roles.map((r) => `<option value="${escapeHtml(r.ma)}"${f.role === r.ma ? ' selected' : ''}>${escapeHtml(r.ten)}</option>`).join('')}</select></label>
    <label>Trạng thái<select data-user-filter="status"><option value="">Tất cả</option><option value="active"${f.status === 'active' ? ' selected' : ''}>Hoạt động</option><option value="locked"${f.status === 'locked' ? ' selected' : ''}>Đã khóa</option></select></label>
  </div>`;
}

export function groupUnits(donViQl = []) {
  const groups = new Map();
  donViQl.forEach((unit) => {
    const key = String(unit.truc_thuoc || 'Khác');
    if (!groups.has(key)) groups.set(key, { key, label: GROUP_NAMES[key] || key, units: [] });
    groups.get(key).units.push(unit);
  });
  return [...groups.values()];
}

export function syncSummary(result = {}) {
  return `Đã thêm ${Number(result.DonViQL) || 0} đơn vị quản lý, ${Number(result.DonViTN) || 0} đơn vị thí nghiệm, ${Number(result.LoaiDC) || 0} loại dụng cụ, ${Number(result.PhanCong) || 0} phân công.`;
}

export function formToPayload(formEl) {
  const data = new FormData(formEl);
  return {
    email: String(data.get('email') || '').trim(),
    ho_ten: String(data.get('ho_ten') || '').trim(),
    roles: data.getAll('roles'),
    don_vi_tn: String(data.get('don_vi_tn') || ''),
    don_vi_ql: String(data.get('don_vi_ql') || ''),
    active: data.has('active')
  };
}

function options(units, selected = '') {
  return `<option value="">— Chọn đơn vị —</option>${(units || []).map((unit) =>
    `<option value="${escapeHtml(unit.ma)}"${String(unit.ma) === String(selected || '') ? ' selected' : ''}>${escapeHtml(unit.ten)} (${escapeHtml(unit.ma)})</option>`
  ).join('')}`;
}

const fmtDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const unitName = (list, ma) => (list || []).find((u) => u.ma === ma)?.ten || ma || '';

/** Yêu cầu đăng ký tài khoản: đang chờ hiện trước, có nút Duyệt và phân quyền / Từ chối. */
export function requestsMarkup(requests = [], danhMuc = {}, showAll = false) {
  const pending = requests.filter((r) => r.trang_thai === 'cho_duyet');
  const done = requests.filter((r) => r.trang_thai !== 'cho_duyet');
  if (!requests.length) return '';
  const unit = (r) => (r.vai_tro === 'QLDCAT' ? unitName(danhMuc.donViQl, r.don_vi_ql) : unitName(danhMuc.donViTn, r.don_vi_tn));
  const ST = { cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tu_choi: 'Đã từ chối' };
  const row = (r) => `<li class="req-item req-${r.trang_thai}">
    <div class="req-main"><strong>${escapeHtml(r.ho_ten || r.email)}</strong><span>${escapeHtml(r.email)}${r.dien_thoai ? ` · ${escapeHtml(r.dien_thoai)}` : ''}</span>
      <span>Đề nghị: <b>${escapeHtml(ROLE_NAMES[r.vai_tro] || r.vai_tro)}</b>, ${escapeHtml(unit(r))}</span>
      ${r.ghi_chu ? `<span class="muted">Ghi chú: ${escapeHtml(r.ghi_chu)}</span>` : ''}
      <span class="muted">Gửi ${escapeHtml(fmtDay(r.ngay_gui))}${r.trang_thai !== 'cho_duyet' ? ` · ${ST[r.trang_thai]} ${escapeHtml(fmtDay(r.ngay_duyet))}${r.nguoi_duyet ? ` bởi ${escapeHtml(r.nguoi_duyet)}` : ''}${r.ly_do ? ` · Lý do: ${escapeHtml(r.ly_do)}` : ''}` : ''}</span></div>
    ${r.trang_thai === 'cho_duyet' ? `<div class="req-actions"><button class="btn btn-primary" type="button" data-action="approve-req" data-email="${escapeHtml(r.email)}">Duyệt và phân quyền</button><button class="btn btn-secondary" type="button" data-action="reject-req" data-email="${escapeHtml(r.email)}">Từ chối</button></div>` : `<span class="role-chip ${r.trang_thai === 'da_duyet' ? 'role-ntn' : 'role-other'}">${ST[r.trang_thai]}</span>`}
  </li>`;
  return `<section class="req-box" aria-labelledby="req-title"><div class="admin-section-heading"><h2 id="req-title">Yêu cầu đăng ký${pending.length ? ` <span class="req-badge">${pending.length} chờ duyệt</span>` : ''}</h2>
    ${done.length ? `<button class="btn btn-secondary" type="button" data-action="toggle-req">${showAll ? 'Ẩn yêu cầu đã xử lý' : `Xem ${done.length} yêu cầu đã xử lý`}</button>` : ''}</div>
    ${pending.length ? '' : '<p class="muted">Không có yêu cầu nào đang chờ duyệt.</p>'}
    <ul class="req-list">${pending.map(row).join('')}${showAll ? done.map(row).join('') : ''}</ul></section>`;
}

/** Biến yêu cầu thành người dùng điền sẵn cho form duyệt. */
export function requestToUser(r) {
  return { email: r.email, ho_ten: r.ho_ten, roles: [r.vai_tro], don_vi_tn: r.vai_tro === 'QLDCAT' ? '' : r.don_vi_tn, don_vi_ql: r.vai_tro === 'QLDCAT' ? r.don_vi_ql : '', active: true };
}

function userForm(user, danhMuc, title = '') {
  const editing = Boolean(user);
  const roles = ['ADMIN', 'KDV', 'NTN', 'QLDCAT'].map((role) =>
    `<label class="admin-check"><input type="checkbox" name="roles" value="${role}"${user?.roles?.includes(role) ? ' checked' : ''}> ${escapeHtml((danhMuc.roles || []).find((item) => item.ma === role)?.ten || ROLE_NAMES[role])}</label>`
  ).join('');
  return `<form class="admin-form" data-form="user">
    <h2>${escapeHtml(title || (editing ? 'Sửa người dùng' : 'Thêm người dùng'))}</h2>
    ${title ? '<p class="muted">Kiểm tra vai trò, đơn vị rồi bấm Lưu: tài khoản được kích hoạt và người đăng ký nhận email báo đã duyệt. Người thí nghiệm, kiểm định viên: xem thêm tab Phân công thí nghiệm.</p>' : ''}
    <label>Email<input name="email" type="email" required autocomplete="email" value="${escapeHtml(user?.email || '')}"${editing ? ' readonly' : ''}></label>
    <label>Họ tên<input name="ho_ten" type="text" required value="${escapeHtml(user?.ho_ten || '')}"></label>
    <fieldset><legend>Vai trò</legend><div class="admin-role-list">${roles}</div>
      <p class="muted">Kiểm định viên và Người thí nghiệm cần đơn vị thí nghiệm. Người quản lý DCAT cần đơn vị quản lý.</p>
    </fieldset>
    <label>Đơn vị thí nghiệm<select name="don_vi_tn">${options(danhMuc.donViTn, user?.don_vi_tn)}</select></label>
    <label>Đơn vị quản lý<select name="don_vi_ql">${options(danhMuc.donViQl, user?.don_vi_ql)}</select></label>
    <label class="admin-check"><input type="checkbox" name="active"${user ? (user.active ? ' checked' : '') : ' checked'}> Đang hoạt động</label>
    <div class="admin-form-error" role="alert" aria-live="polite"></div>
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu người dùng</button><button class="btn btn-secondary" type="button" data-action="cancel-user">Hủy</button></div>
  </form>`;
}

export function assignmentMap(phanCong = []) {
  const mapping = new Map();
  (phanCong || []).forEach((row) => {
    if (!mapping.has(row.don_vi_tn)) mapping.set(row.don_vi_tn, new Set());
    mapping.get(row.don_vi_tn).add(row.don_vi_ql);
  });
  return mapping;
}

export function assignmentsMarkup(danhMuc = {}, phanCong = []) {
  const mapping = assignmentMap(phanCong);
  const tns = danhMuc.donViTn || [];
  const groups = groupUnits(danhMuc.donViQl || []);
  if (!tns.length || !groups.length) return '<p class="muted">Chưa có đơn vị quản lý hoặc đơn vị thí nghiệm trong danh mục.</p>';
  const cols = tns.length + 2;
  let stt = 0;
  const head = tns.map((tn) => `<th scope="col" class="asg-col">${escapeHtml(tn.ten)}<span class="muted">${escapeHtml(tn.ma)}</span></th>`).join('');
  const body = groups.map((group) => `<tr class="asg-group"><th scope="rowgroup" colspan="${cols}">${escapeHtml(group.label)}</th></tr>${group.units.map((unit) => {
    stt += 1;
    const cells = tns.map((tn) => {
      const on = (mapping.get(tn.ma) || new Set()).has(unit.ma);
      return `<td class="asg-cell"><input type="checkbox" data-tn="${escapeHtml(tn.ma)}" value="${escapeHtml(unit.ma)}" aria-label="${escapeHtml(tn.ten)} phụ trách ${escapeHtml(unit.ten)}"${on ? ' checked' : ''}></td>`;
    }).join('');
    return `<tr><td class="asg-stt">${stt}</td><th scope="row" class="asg-unit">${escapeHtml(unit.ten)} <span class="muted">(${escapeHtml(unit.ma)})</span></th>${cells}</tr>`;
  }).join('')}`).join('');
  const foot = tns.map((tn) => `<td class="asg-cell" data-count="${escapeHtml(tn.ma)}">${(mapping.get(tn.ma) || new Set()).size}</td>`).join('');
  return `<form class="admin-assignment" data-form="assignment">
    <p class="muted asg-hint">Đánh dấu ô ở cột đơn vị thí nghiệm phụ trách từng đơn vị quản lý.</p>
    <div class="admin-table-wrap"><table class="admin-table asg-table">
      <thead><tr><th scope="col" class="asg-stt">STT</th><th scope="col">Đơn vị QL</th>${head}</tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td></td><th scope="row">Số đơn vị phụ trách</th>${foot}</tr></tfoot>
    </table></div>
    <div class="asg-actions"><button class="btn btn-primary" type="submit">Lưu phân công</button><span class="admin-inline-status" role="status"></span><div role="alert" class="admin-inline-error"></div></div>
  </form>`;
}

export function assignmentPayloads(form, phanCong = []) {
  const before = assignmentMap(phanCong);
  const units = [...new Set([...form.querySelectorAll('input[data-tn]')].map((input) => input.dataset.tn))];
  return units.map((tn) => ({
    don_vi_tn: tn,
    don_vi_ql: [...form.querySelectorAll('input[data-tn]:checked')].filter((input) => input.dataset.tn === tn).map((input) => input.value)
  })).filter((p) => {
    const old = before.get(p.don_vi_tn) || new Set();
    return old.size !== p.don_vi_ql.length || p.don_vi_ql.some((ma) => !old.has(ma));
  });
}

const pendingCount = (list = []) => list.filter((r) => r.trang_thai === 'cho_duyet').length;

function renderApp(el, state) {
  const activeTab = state.tab;
  el.innerHTML = `<section class="page admin-page">
    <h1>Quản trị</h1>
    <div class="admin-tabs" role="tablist" aria-label="Quản trị">
      <button class="admin-tab" type="button" role="tab" id="admin-tab-users" aria-controls="admin-panel-users" aria-selected="${activeTab === 'users'}" tabindex="${activeTab === 'users' ? 0 : -1}" data-tab="users">Người dùng${pendingCount(state.requests) ? ` <span class="req-badge" aria-label="${pendingCount(state.requests)} yêu cầu chờ duyệt">${pendingCount(state.requests)}</span>` : ''}</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-assignments" aria-controls="admin-panel-assignments" aria-selected="${activeTab === 'assignments'}" tabindex="${activeTab === 'assignments' ? 0 : -1}" data-tab="assignments">Phân công thí nghiệm</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-import" aria-controls="admin-panel-import" aria-selected="${activeTab === 'import'}" tabindex="${activeTab === 'import' ? 0 : -1}" data-tab="import">Nạp dữ liệu</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-catalog" aria-controls="admin-panel-catalog" aria-selected="${activeTab === 'catalog'}" tabindex="${activeTab === 'catalog' ? 0 : -1}" data-tab="catalog">Danh mục</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-cycle" aria-controls="admin-panel-cycle" aria-selected="${activeTab === 'cycle'}" tabindex="${activeTab === 'cycle' ? 0 : -1}" data-tab="cycle">Chu kỳ thí nghiệm</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-templates" aria-controls="admin-panel-templates" aria-selected="${activeTab === 'templates'}" tabindex="${activeTab === 'templates' ? 0 : -1}" data-tab="templates">Mẫu biên bản</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-remind" aria-controls="admin-panel-remind" aria-selected="${activeTab === 'remind'}" tabindex="${activeTab === 'remind' ? 0 : -1}" data-tab="remind">Nhắc hạn</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-theme" aria-controls="admin-panel-theme" aria-selected="${activeTab === 'theme'}" tabindex="${activeTab === 'theme' ? 0 : -1}" data-tab="theme">Giao diện</button>
    </div>
    <section role="tabpanel" id="admin-panel-users" aria-labelledby="admin-tab-users"${activeTab !== 'users' ? ' hidden' : ''}>
      <div class="admin-section-heading"><h2>Người dùng</h2><button class="btn btn-primary" type="button" data-action="add-user">Thêm người dùng</button></div>
      <div data-requests>${requestsMarkup(state.requests, state.danhMuc, state.showAllReq)}</div>
      ${userFilterMarkup(state.danhMuc, state.userFilter)}
      <div data-user-form></div><div data-users-table>${renderUsersTable(state.users, state.danhMuc, state.userFilter)}</div>
      <p class="admin-notice" role="status" aria-live="polite">${escapeHtml(state.notice)}</p>
    </section>
    <section role="tabpanel" id="admin-panel-assignments" aria-labelledby="admin-tab-assignments"${activeTab !== 'assignments' ? ' hidden' : ''}>
      <div data-assignments>${assignmentsMarkup(state.danhMuc, state.phanCong)}</div>
      <section class="admin-sync"><h2>Đồng bộ danh mục</h2><p>Tạo bảng còn thiếu và nạp danh mục gốc. Không ghi đè dữ liệu có sẵn.</p>
        <button class="btn btn-primary" type="button" data-action="sync">Đồng bộ danh mục</button><p role="status" data-sync-status></p><p role="alert" data-sync-error></p>
      </section>
    </section>
    <section role="tabpanel" id="admin-panel-import" aria-labelledby="admin-tab-import"${activeTab !== 'import' ? ' hidden' : ''}>
      ${renderImportPanel(state.importState)}
    </section>
    <section role="tabpanel" id="admin-panel-catalog" aria-labelledby="admin-tab-catalog"${activeTab !== 'catalog' ? ' hidden' : ''}>
      <div data-catalog></div>
    </section>
    <section role="tabpanel" id="admin-panel-cycle" aria-labelledby="admin-tab-cycle"${activeTab !== 'cycle' ? ' hidden' : ''}>
      <div data-cycle></div>
    </section>
    <section role="tabpanel" id="admin-panel-templates" aria-labelledby="admin-tab-templates"${activeTab !== 'templates' ? ' hidden' : ''}>
      <div data-templates></div>
    </section>
    <section role="tabpanel" id="admin-panel-remind" aria-labelledby="admin-tab-remind"${activeTab !== 'remind' ? ' hidden' : ''}>
      <div data-remind></div>
    </section>
    <section role="tabpanel" id="admin-panel-theme" aria-labelledby="admin-tab-theme"${activeTab !== 'theme' ? ' hidden' : ''}>
      <div data-theme-panel></div>
    </section>
  </section>`;
  const panel = el.querySelector('#admin-panel-import');
  if (panel) { state.importState.danhMuc = state.danhMuc; bindImportPanel(panel, state.importState, state.call, () => renderApp(el, state)); }
  if (activeTab === 'catalog') { const catalog = el.querySelector('[data-catalog]'); bindCatalog(catalog, state.call); }
  if (activeTab === 'cycle') bindCycles(el.querySelector('[data-cycle]'), state.call);
  if (activeTab === 'templates') bindTemplates(el.querySelector('[data-templates]'), state.call);
  if (activeTab === 'remind') bindReminders(el.querySelector('[data-remind]'), state.call);
  if (activeTab === 'theme') bindTheme(el.querySelector('[data-theme-panel]'), state.call);
}

/** Tab cần mở lại sau khi admin đổi giao diện (app vẽ lại từ đầu). */
function takeAdminTab() {
  try { const t = sessionStorage.getItem('qldcat.adminTab'); sessionStorage.removeItem('qldcat.adminTab'); return t || 'users'; } catch { return 'users'; }
}

export function render(el, params = {}, { call } = {}) {
  const state = { users: [], danhMuc: { donViQl: [], donViTn: [], roles: [] }, phanCong: [], tab: takeAdminTab(), notice: '', importState: {}, call, userFilter: { q: '', role: '', status: '' }, requests: [], showAllReq: false };
  let loading = true;
  onCompactChange(el, () => { const c = el.querySelector('[data-users-table]'); if (c) c.innerHTML = renderUsersTable(state.users, state.danhMuc, state.userFilter); });
  const showLoading = () => { el.innerHTML = pageSkeleton('Quản trị', 'table', 'Đang tải dữ liệu quản trị…', 6); };
  const showLoadError = (message) => {
    el.innerHTML = `<section class="page"><h1>Quản trị</h1><p class="admin-error" role="alert">${escapeHtml(message)}</p><button class="btn btn-primary" type="button" data-action="retry">Thử lại</button></section>`;
  };
  const load = async () => {
    loading = true; showLoading();
    try {
      const [danhMuc, users, phanCong, requests] = await Promise.all([call('danhmuc.get'), call('users.list'), call('phancong.list'),
        Promise.resolve().then(() => call('yeucau.list')).catch(() => [])]);
      state.danhMuc = danhMuc || state.danhMuc; state.users = users || []; state.phanCong = phanCong || []; state.requests = Array.isArray(requests) ? requests : [];
      loading = false; renderApp(el, state);
    } catch (error) {
      loading = false; showLoadError(error?.message || 'Không tải được dữ liệu.');
    }
  };
  const showForm = (user, title = '') => {
    const container = el.querySelector('[data-user-form]');
    if (!container) return;
    container.innerHTML = userForm(user, state.danhMuc, title);
    container.querySelector('input[name="ho_ten"]')?.focus();
  };
  const refreshRequests = () => {
    const box = el.querySelector('[data-requests]');
    if (box) box.innerHTML = requestsMarkup(state.requests, state.danhMuc, state.showAllReq);
    const tab = el.querySelector('#admin-tab-users');
    const n = pendingCount(state.requests);
    if (tab) tab.innerHTML = `Người dùng${n ? ` <span class="req-badge" aria-label="${n} yêu cầu chờ duyệt">${n}</span>` : ''}`;
  };
  const refreshTable = () => {
    const container = el.querySelector('[data-users-table]');
    if (container) container.innerHTML = renderUsersTable(state.users, state.danhMuc, state.userFilter);
  };
  el.addEventListener('click', async (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) { state.tab = tab.dataset.tab; renderApp(el, state); return; }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (button.dataset.action === 'retry') { await load(); return; }
    if (button.dataset.action === 'add-user') { showForm(null); return; }
    if (button.dataset.action === 'cancel-user') { const container = el.querySelector('[data-user-form]'); if (container) container.replaceChildren(); return; }
    if (button.dataset.action === 'edit-user') { showForm(state.users[Number(button.dataset.index)]); return; }
    if (button.dataset.action === 'toggle-req') { state.showAllReq = !state.showAllReq; refreshRequests(); return; }
    if (button.dataset.action === 'approve-req') {
      const r = state.requests.find((x) => x.email === button.dataset.email);
      if (r) showForm(requestToUser(r), `Duyệt và phân quyền: ${r.ho_ten || r.email}`);
      return;
    }
    if (button.dataset.action === 'reject-req') {
      const email = button.dataset.email;
      const lyDo = window.prompt(`Từ chối yêu cầu của ${email}. Lý do (gửi kèm email cho người đăng ký, có thể để trống):`, '');
      if (lyDo === null) return;
      button.disabled = true;
      try {
        state.requests = await call('yeucau.tuchoi', { email, ly_do: lyDo });
        state.notice = `Đã từ chối yêu cầu của ${email}.`;
        refreshRequests();
        const status = el.querySelector('.admin-notice'); if (status) status.textContent = state.notice;
      } catch (error) { alert(error?.message || 'Không từ chối được yêu cầu.'); button.disabled = false; }
      return;
    }
    if (button.dataset.action === 'sync') {
      const status = el.querySelector('[data-sync-status]'); const errorEl = el.querySelector('[data-sync-error]');
      button.disabled = true; if (errorEl) errorEl.textContent = ''; if (status) status.textContent = 'Đang đồng bộ…';
      try { const result = await call('admin.sync'); if (status) status.textContent = syncSummary(result); }
      catch (error) { if (status) status.textContent = ''; if (errorEl) errorEl.textContent = error?.message || 'Không đồng bộ được danh mục.'; }
      finally { button.disabled = false; }
    }
  });
  const applyUserFilter = (input) => {
    state.userFilter[input.dataset.userFilter] = input.value;
    refreshTable();
  };
  el.addEventListener('input', (event) => {
    if (event.target.matches?.('input[data-user-filter]')) applyUserFilter(event.target);
  });
  /** Thanh tab: mũi tên trái/phải, Home, End chuyển tab (mẫu tablist của WAI-ARIA). */
  el.addEventListener('keydown', (event) => {
    const tab = event.target.closest?.('[role="tab"]');
    if (!tab) return;
    const tabs = [...el.querySelectorAll('[role="tab"]')];
    const i = tabs.indexOf(tab);
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (k === undefined) return;
    event.preventDefault();
    const next = tabs[(k + tabs.length) % tabs.length];
    state.tab = next.dataset.tab; renderApp(el, state);
    el.querySelector(`[data-tab="${state.tab}"]`)?.focus();
  });
  el.addEventListener('change', (event) => {
    if (event.target.matches?.('select[data-user-filter]')) { applyUserFilter(event.target); return; }
    const form = event.target.closest('[data-form="assignment"]');
    const tn = event.target.dataset?.tn;
    if (!form || !tn) return;
    const count = [...form.querySelectorAll('input[data-tn]:checked')].filter((input) => input.dataset.tn === tn).length;
    const cell = [...form.querySelectorAll('[data-count]')].find((td) => td.dataset.count === tn);
    if (cell) cell.textContent = String(count);
  });
  el.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!form.matches('[data-form]')) return;
    event.preventDefault();
    if (form.dataset.form === 'user') {
      const submit = form.querySelector('[type="submit"]'); const alert = form.querySelector('[role="alert"]');
      const payload = formToPayload(form); submit.disabled = true; alert.textContent = '';
      try {
        const users = await call('users.save', payload); state.users = Array.isArray(users) ? users : [...state.users.filter((item) => item.email !== payload.email), payload];
        state.notice = `Đã lưu người dùng ${payload.email}.`;
        el.querySelector('[data-user-form]')?.replaceChildren(); refreshTable();
        if (state.requests.some((r) => r.email === payload.email && r.trang_thai === 'cho_duyet') && payload.active) {
          state.requests = await Promise.resolve().then(() => call('yeucau.list')).catch(() => state.requests);
          state.notice = `Đã duyệt và lưu người dùng ${payload.email}.`;
          refreshRequests();
        }
        const status = el.querySelector('.admin-notice'); if (status) status.textContent = state.notice;
      } catch (error) { alert.textContent = error?.message || 'Không lưu được người dùng.'; }
      finally { submit.disabled = false; }
      return;
    }
    if (form.dataset.form === 'assignment') {
      const submit = form.querySelector('[type="submit"]'); const status = form.querySelector('[role="status"]'); const alert = form.querySelector('[role="alert"]');
      const payloads = assignmentPayloads(form, state.phanCong);
      status.textContent = ''; alert.textContent = '';
      if (!payloads.length) { status.textContent = 'Không có thay đổi.'; return; }
      submit.disabled = true;
      try {
        for (const payload of payloads) {
          const result = await call('phancong.save', payload);
          if (Array.isArray(result)) state.phanCong = result;
          else state.phanCong = [...(state.phanCong || []).filter((row) => row.don_vi_tn !== payload.don_vi_tn), ...payload.don_vi_ql.map((ma) => ({ don_vi_tn: payload.don_vi_tn, don_vi_ql: ma }))];
        }
        status.textContent = 'Đã lưu phân công.';
      } catch (error) { alert.textContent = error?.message || 'Không lưu được phân công.'; }
      finally { submit.disabled = false; }
    }
  });
  showLoading();
  load();
}
