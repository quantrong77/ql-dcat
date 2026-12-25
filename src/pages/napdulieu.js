import { escapeHtml } from '../util/html.js';

const TABLES = [
  ['DungCu', 'Dụng cụ'], ['BienBan', 'Biên bản'], ['KetQua', 'Kết quả thí nghiệm'], ['GiayCN', 'Giấy chứng nhận']
];
const RESULT_NAMES = { dat: 'Đạt', khong_dat: 'Không đạt', chua_tn: 'Chưa thí nghiệm' };

export function parseImportFile(text) {
  let data;
  try { data = JSON.parse(text); }
  catch { return { ok: false, error: 'File không phải JSON hợp lệ.' }; }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !data.tables || typeof data.tables !== 'object' || Array.isArray(data.tables)) {
    return { ok: false, error: 'File thiếu mục tables hợp lệ.' };
  }
  for (const [name] of TABLES) {
    if (data.tables[name] !== undefined && !Array.isArray(data.tables[name])) return { ok: false, error: `Bảng ${name} không phải mảng.` };
  }
  return { ok: true, data };
}

export function importSummary(ketQua = {}) {
  return `Đã nạp: ${TABLES.filter(([key]) => ketQua[key]).map(([key, label]) => `${label} thêm ${Number(ketQua[key].them) || 0}, cập nhật ${Number(ketQua[key].cap_nhat) || 0}`).join('; ')}.`;
}

export function linkSummary(r = {}) {
  return `Đã gắn ${Number(r.da_gan) || 0} biên bản với file PDF (thư mục có ${Number(r.so_file) || 0} file PDF).`;
}

export function compareStats(expected, actual, danhMuc = {}) {
  const rows = [];
  const addGroup = (nhom, exp = {}, act = {}, labels = {}) => {
    const keys = [...new Set([...Object.keys(exp || {}), ...Object.keys(act || {})])];
    keys.forEach((key) => {
      const file = expected == null ? null : Number(exp?.[key]) || 0;
      const heThong = Number(act?.[key]) || 0;
      rows.push({ nhom, muc: labels[key] || key, file, heThong, khop: file === null ? null : file === heThong });
    });
  };
  const expTables = expected?.bang || {};
  const actTables = actual?.bang || {};
  const tables = expected == null ? Object.keys(actTables) : [...new Set([...TABLES.map(([key]) => key).filter((key) => key in expTables || key in actTables)])];
  tables.forEach((key) => rows.push({ nhom: 'Số dòng mỗi bảng', muc: TABLES.find(([name]) => name === key)?.[1] || key, file: expected == null ? null : Number(expTables[key]) || 0, heThong: Number(actTables[key]) || 0, khop: expected == null ? null : (Number(expTables[key]) || 0) === (Number(actTables[key]) || 0) }));
  const typeNames = Object.fromEntries((danhMuc.loaiDc || []).map((item) => [item.ma, item.ten]));
  const unitNames = Object.fromEntries((danhMuc.donViQl || []).map((item) => [item.ma, item.ten]));
  addGroup('Theo loại dụng cụ', expected?.loai, actual?.loai, typeNames);
  addGroup('Theo kết quả', expected?.ket_qua, actual?.ket_qua, RESULT_NAMES);
  addGroup('Theo đơn vị quản lý', expected?.don_vi, actual?.don_vi, unitNames);
  return rows;
}

function reconciliation(state) {
  if (!state.comparison) return '';
  const hasFile = state.file != null;
  const mismatches = state.comparison.filter((row) => row.khop === false).length;
  const summary = hasFile ? (mismatches ? `Có ${mismatches} mục lệch.` : `Tất cả ${state.comparison.length} mục khớp.`) : '';
  return `<div class="import-reconcile">${summary ? `<p class="import-reconcile-summary" role="status">${summary}</p>` : ''}<div class="admin-table-wrap"><table class="admin-table import-table"><thead><tr><th>Mục</th>${hasFile ? '<th>Theo file</th>' : ''}<th>Trên hệ thống</th>${hasFile ? '<th>Khớp</th>' : ''}</tr></thead><tbody>${state.comparison.map((row) => `<tr><th scope="row">${escapeHtml(row.nhom)}: ${escapeHtml(row.muc)}</th>${hasFile ? `<td>${row.file}</td>` : ''}<td>${row.heThong}</td>${hasFile ? `<td class="${row.khop ? 'import-pass' : 'import-fail'}">${row.khop ? '✓ Khớp' : '✗ Lệch'}</td>` : ''}</tr>`).join('')}</tbody></table></div></div>`;
}

export function renderImportPanel(state = {}) {
  const file = state.file;
  const rows = file ? TABLES.map(([key, label]) => `<tr><th>${label}</th><td>${file.tables[key]?.length ?? 0}</td></tr>`).join('') : '';
  const warnings = file?.warnings?.length ? `<details class="import-warnings"><summary>${file.warnings.length} cảnh báo khi chuyển đổi</summary><ul>${file.warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}</ul></details>` : '';
  return `<div class="import-panel"><p>Nạp dụng cụ, biên bản, kết quả và giấy chứng nhận từ file JSON tạo bởi script chuyển đổi Excel. Nạp lại cùng file chỉ cập nhật, không tạo trùng.</p>
    <div class="import-file"><label for="import-json">Chọn file dữ liệu</label><input id="import-json" type="file" accept=".json,application/json"></div>
    ${state.error ? `<p class="import-error" role="alert">${escapeHtml(state.error)}</p>` : ''}
    ${file ? `<section class="import-preview"><h2>Tóm tắt file</h2><dl><dt>Nguồn</dt><dd>${escapeHtml(file.nguon || '')}</dd><dt>Thời điểm tạo</dt><dd>${escapeHtml(file.tao_luc || '')}</dd></dl><div class="admin-table-wrap"><table class="admin-table import-table"><thead><tr><th>Bảng</th><th>Số dòng</th></tr></thead><tbody>${rows}</tbody></table></div>${warnings}<button class="btn btn-primary" type="button" data-action="import-run"${state.busy ? ' disabled' : ''}>${state.busy ? 'Đang nạp…' : 'Nạp lên hệ thống'}</button></section>` : ''}
    <p role="status" class="import-status">${escapeHtml(state.status || '')}</p><p role="alert" class="import-error">${escapeHtml(state.serverError || '')}</p>
    <button class="btn btn-secondary" type="button" data-action="import-stats"${state.statsBusy ? ' disabled' : ''}>${state.statsBusy ? 'Đang tải thống kê…' : 'Xem thống kê hệ thống'}</button>
    ${reconciliation(state)}
    <section class="import-link"><h2>Gắn file PDF từ Google Drive</h2>
      <p class="muted">Dán link hoặc ID thư mục Drive chứa biên bản PDF đã ban hành. Biên bản nào có tên file trùng sẽ được gắn link để mở và tra cứu.</p>
      <div class="import-file"><label for="import-folder">Thư mục Drive</label><input id="import-folder" type="text" inputmode="url" autocomplete="off" value="${escapeHtml(state.folder || '')}" placeholder="https://drive.google.com/drive/folders/…"></div>
      <button class="btn btn-secondary" type="button" data-action="import-link"${state.linkBusy ? ' disabled' : ''}>${state.linkBusy ? 'Đang gắn…' : 'Gắn file PDF'}</button>
      <p role="status" class="import-status">${escapeHtml(state.linkStatus || '')}</p>
      ${state.linkMissing?.length ? `<details class="import-warnings"><summary>${state.linkMissing.length} biên bản chưa tìm thấy file</summary><ul>${state.linkMissing.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul></details>` : ''}
    </section></div>`;
}

export function bindImportPanel(el, state = {}, call, rerender = () => {}) {
  const refresh = () => rerender();
  el.addEventListener('change', async (event) => {
    if (event.target.id !== 'import-json') return;
    const file = event.target.files?.[0];
    state.error = ''; state.status = ''; state.serverError = ''; state.comparison = null; state.file = null;
    if (!file) return refresh();
    try {
      const parsed = parseImportFile(await file.text());
      if (!parsed.ok) state.error = parsed.error;
      else state.file = parsed.data;
    } catch { state.error = 'Không đọc được file dữ liệu.'; }
    refresh();
  });
  el.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action^="import-"]');
    if (!button) return;
    if (button.dataset.action === 'import-run') {
      if (!state.file || state.busy) return;
      state.busy = true; state.status = ''; state.serverError = ''; refresh();
      try {
        const result = await call('admin.import', { nguon: state.file.nguon, tables: state.file.tables });
        state.status = importSummary(result?.ket_qua);
        state.comparison = compareStats(state.file.expected, result?.thong_ke, state.danhMuc || {});
      } catch (error) { state.serverError = error?.message || 'Không nạp được dữ liệu.'; }
      finally { state.busy = false; refresh(); }
    } else if (button.dataset.action === 'import-link' && !state.linkBusy) {
      state.folder = el.querySelector('#import-folder')?.value.trim() || '';
      if (!state.folder) { state.serverError = 'Nhập link hoặc ID thư mục Drive.'; return refresh(); }
      state.linkBusy = true; state.serverError = ''; state.linkStatus = ''; state.linkMissing = []; refresh();
      try {
        const r = await call('admin.linkFiles', { folder: state.folder });
        state.linkStatus = linkSummary(r);
        state.linkMissing = r?.chua_thay || [];
      } catch (error) { state.serverError = error?.message || 'Không gắn được file.'; }
      finally { state.linkBusy = false; refresh(); }
    } else if (button.dataset.action === 'import-stats' && !state.statsBusy) {
      state.statsBusy = true; state.serverError = ''; refresh();
      try {
        const actual = await call('admin.stats');
        state.comparison = compareStats(state.file?.expected ?? null, actual, state.danhMuc || {});
      } catch (error) { state.serverError = error?.message || 'Không tải được thống kê hệ thống.'; }
      finally { state.statsBusy = false; refresh(); }
    }
  });
}
