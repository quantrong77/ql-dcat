import { escapeHtml } from '../util/html.js';
import { bindImportPanel, renderImportPanel } from './napdulieu.js';
import { bindCatalog } from './danhmuc.js';
import { bindCycles } from './chuky.js';
import { bindTemplates } from './maubienban.js';
import { bindReminders } from './nhachan.js';

export const perm = 'admin';

const ROLE_NAMES = {
  ADMIN: 'Quản trị', KDV: 'Kiểm định viên', NTN: 'Người thí nghiệm', QLDCAT: 'Người quản lý DCAT'
};
const GROUP_NAMES = {
  TTĐLĐ: 'Truyền tải điện Lâm Đồng',
  TTĐKH: 'Truyền tải điện Khánh Hòa'
};

export function renderUsersTable(users = [], danhMuc = {}) {
  const roleNames = Object.fromEntries((danhMuc.roles || []).map((role) => [role.ma, role.ten]));
  const tnNames = Object.fromEntries((danhMuc.donViTn || []).map((unit) => [unit.ma, unit.ten]));
  const qlNames = Object.fromEntries((danhMuc.donViQl || []).map((unit) => [unit.ma, unit.ten]));
  const rows = users.map((user, index) => {
    const email = escapeHtml(user.email);
    const roles = (user.roles || []).map((role) => escapeHtml(roleNames[role] || ROLE_NAMES[role] || role)).join(', ');
    return `<tr>
      <td>${email}</td><td>${escapeHtml(user.ho_ten)}</td><td>${roles}</td>
      <td>${escapeHtml(tnNames[user.don_vi_tn] || user.don_vi_tn || '')}</td>
      <td>${escapeHtml(qlNames[user.don_vi_ql] || user.don_vi_ql || '')}</td>
      <td>${user.active ? 'Hoạt động' : 'Đã khóa'}</td>
      <td><button class="btn btn-secondary" type="button" data-action="edit-user" data-index="${index}">Sửa</button></td>
    </tr>`;
  }).join('');
  return `<div class="admin-table-wrap"><table class="admin-table">
    <thead><tr><th>Email</th><th>Họ tên</th><th>Vai trò</th><th>Đơn vị TN</th><th>Đơn vị QL</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="7">Chưa có người dùng.</td></tr>'}</tbody>
  </table></div>`;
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

function userForm(user, danhMuc) {
  const editing = Boolean(user);
  const roles = ['ADMIN', 'KDV', 'NTN', 'QLDCAT'].map((role) =>
    `<label class="admin-check"><input type="checkbox" name="roles" value="${role}"${user?.roles?.includes(role) ? ' checked' : ''}> ${escapeHtml((danhMuc.roles || []).find((item) => item.ma === role)?.ten || ROLE_NAMES[role])}</label>`
  ).join('');
  return `<form class="admin-form" data-form="user">
    <h2>${editing ? 'Sửa người dùng' : 'Thêm người dùng'}</h2>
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

function renderApp(el, state) {
  const activeTab = state.tab;
  el.innerHTML = `<section class="page admin-page">
    <h1>Quản trị</h1>
    <div class="admin-tabs" role="tablist" aria-label="Quản trị">
      <button class="admin-tab" type="button" role="tab" id="admin-tab-users" aria-controls="admin-panel-users" aria-selected="${activeTab === 'users'}" data-tab="users">Người dùng</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-assignments" aria-controls="admin-panel-assignments" aria-selected="${activeTab === 'assignments'}" data-tab="assignments">Phân công thí nghiệm</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-import" aria-controls="admin-panel-import" aria-selected="${activeTab === 'import'}" data-tab="import">Nạp dữ liệu</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-catalog" aria-controls="admin-panel-catalog" aria-selected="${activeTab === 'catalog'}" data-tab="catalog">Danh mục</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-cycle" aria-controls="admin-panel-cycle" aria-selected="${activeTab === 'cycle'}" data-tab="cycle">Chu kỳ thí nghiệm</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-templates" aria-controls="admin-panel-templates" aria-selected="${activeTab === 'templates'}" data-tab="templates">Mẫu biên bản</button>
      <button class="admin-tab" type="button" role="tab" id="admin-tab-remind" aria-controls="admin-panel-remind" aria-selected="${activeTab === 'remind'}" data-tab="remind">Nhắc hạn</button>
    </div>
    <section role="tabpanel" id="admin-panel-users" aria-labelledby="admin-tab-users"${activeTab !== 'users' ? ' hidden' : ''}>
      <div class="admin-section-heading"><h2>Người dùng</h2><button class="btn btn-primary" type="button" data-action="add-user">Thêm người dùng</button></div>
      <div data-user-form></div><div data-users-table>${renderUsersTable(state.users, state.danhMuc)}</div>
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
  </section>`;
  const panel = el.querySelector('#admin-panel-import');
  if (panel) { state.importState.danhMuc = state.danhMuc; bindImportPanel(panel, state.importState, state.call, () => renderApp(el, state)); }
  if (activeTab === 'catalog') { const catalog = el.querySelector('[data-catalog]'); bindCatalog(catalog, state.call); }
  if (activeTab === 'cycle') bindCycles(el.querySelector('[data-cycle]'), state.call);
  if (activeTab === 'templates') bindTemplates(el.querySelector('[data-templates]'), state.call);
  if (activeTab === 'remind') bindReminders(el.querySelector('[data-remind]'), state.call);
}

export function render(el, params = {}, { call } = {}) {
  const state = { users: [], danhMuc: { donViQl: [], donViTn: [], roles: [] }, phanCong: [], tab: 'users', notice: '', importState: {}, call };
  let loading = true;
  const showLoading = () => { el.innerHTML = '<section class="page"><h1>Quản trị</h1><p class="status" role="status">Đang tải…</p></section>'; };
  const showLoadError = (message) => {
    el.innerHTML = `<section class="page"><h1>Quản trị</h1><p class="admin-error" role="alert">${escapeHtml(message)}</p><button class="btn btn-primary" type="button" data-action="retry">Thử lại</button></section>`;
  };
  const load = async () => {
    loading = true; showLoading();
    try {
      const [danhMuc, users, phanCong] = await Promise.all([call('danhmuc.get'), call('users.list'), call('phancong.list')]);
      state.danhMuc = danhMuc || state.danhMuc; state.users = users || []; state.phanCong = phanCong || [];
      loading = false; renderApp(el, state);
    } catch (error) {
      loading = false; showLoadError(error?.message || 'Không tải được dữ liệu.');
    }
  };
  const showForm = (user) => {
    const container = el.querySelector('[data-user-form]');
    if (container) container.innerHTML = userForm(user, state.danhMuc);
  };
  const refreshTable = () => {
    const container = el.querySelector('[data-users-table]');
    if (container) container.innerHTML = renderUsersTable(state.users, state.danhMuc);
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
    if (button.dataset.action === 'sync') {
      const status = el.querySelector('[data-sync-status]'); const errorEl = el.querySelector('[data-sync-error]');
      button.disabled = true; if (errorEl) errorEl.textContent = ''; if (status) status.textContent = 'Đang đồng bộ…';
      try { const result = await call('admin.sync'); if (status) status.textContent = syncSummary(result); }
      catch (error) { if (status) status.textContent = ''; if (errorEl) errorEl.textContent = error?.message || 'Không đồng bộ được danh mục.'; }
      finally { button.disabled = false; }
    }
  });
  el.addEventListener('change', (event) => {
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
