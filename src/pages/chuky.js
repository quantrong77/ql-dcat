// Quản trị → Chu kỳ thí nghiệm: đổi chu kỳ (tháng) của từng loại dụng cụ, có thể tính lại hạn TN tiếp
// cho dụng cụ đang có (lần TN gần nhất + chu kỳ mới).
import { escapeHtml as esc } from '../util/html.js';
import { skeleton } from '../components/skeleton.js';
import { DEFAULT_MUC_THU } from '../report/mucthu.js';
import { clearShared } from '../shared.js';

export function cycleMarkup(loaiDc = [], notice = '') {
  return `<section class="ck-section">
    <div class="admin-section-heading"><h2>Chu kỳ thí nghiệm theo loại dụng cụ</h2></div>
    <p class="muted">Chu kỳ dùng để tính hạn thí nghiệm tiếp theo khi ban hành biên bản và trong Kế hoạch thí nghiệm.</p>
    <label class="admin-check ck-apply"><input type="checkbox" name="ap_dung_lai" checked> Khi đổi chu kỳ, tính lại hạn TN tiếp của dụng cụ đang có (lần TN gần nhất + chu kỳ mới)</label>
    <p class="admin-notice" role="status" data-ck-notice>${esc(notice)}</p>
    <div class="admin-table-wrap"><table class="admin-table ck-table">
      <thead><tr><th>Loại dụng cụ</th><th>Số dụng cụ</th><th>Chu kỳ (tháng)</th><th>Thao tác</th></tr></thead>
      <tbody>${loaiDc.map((l, i) => `<tr data-i="${i}">
        <td>${esc(l.ten)} <span class="muted">(${esc(l.ma)})</span>${l.active ? '' : ' <span class="muted">· đã tắt</span>'}</td>
        <td>${Number(l.so_dc) || 0}</td>
        <td><input class="ck-input" type="number" min="1" max="120" step="1" inputmode="numeric" name="chu_ky" aria-label="Chu kỳ ${esc(l.ten)} (tháng)" value="${esc(l.chu_ky_thang)}"></td>
        <td><button class="btn btn-primary" type="button" data-ck-save="${i}" disabled>Lưu</button><span class="ck-err" role="alert"></span></td>
      </tr>`).join('') || '<tr><td colspan="4">Chưa có loại dụng cụ.</td></tr>'}</tbody>
    </table></div>
  </section>`;
}

/** Bảng mức thử: điện áp/thời gian điền sẵn và dòng rò tối đa theo loại, cấp điện áp. */
export function mucThuMarkup(rows = [], loaiDc = [], notice = '') {
  const opts = (sel) => `<option value="">Chọn loại</option>${loaiDc.map((l) => `<option value="${esc(l.ma)}"${l.ma === sel ? ' selected' : ''}>${esc(l.ten)}</option>`).join('')}`;
  const body = rows.map((r, i) => `<tr data-mt="${i}">
    <td><select name="loai" aria-label="Loại dụng cụ, dòng ${i + 1}">${opts(r.loai)}</select></td>
    <td><input name="cap_kv" inputmode="decimal" value="${esc(r.cap_kv)}" placeholder="Mọi cấp" aria-label="Cấp điện áp (kV), dòng ${i + 1}"></td>
    <td><input name="dien_ap_thoi_gian" maxlength="20" value="${esc(r.dien_ap_thoi_gian)}" placeholder="vd 10/3" aria-label="Điện áp/thời gian (kV/phút), dòng ${i + 1}"></td>
    <td><input name="dong_ro_max" inputmode="decimal" value="${esc(r.dong_ro_max)}" placeholder="Chưa có" aria-label="Dòng rò tối đa (mA), dòng ${i + 1}"></td>
    <td><input name="ghi_chu" maxlength="100" value="${esc(r.ghi_chu)}" placeholder="vd TCVN 8084:2009" aria-label="Căn cứ, ghi chú, dòng ${i + 1}"></td>
    <td><button class="btn-link" type="button" data-mt-del="${i}" aria-label="Xóa dòng ${i + 1}">Xóa</button></td>
  </tr>`).join('');
  return `<section class="ck-section mt-section">
    <div class="admin-section-heading"><h2>Mức thử theo loại và cấp điện áp</h2></div>
    <p class="muted">Điện áp/thời gian được điền sẵn khi thêm dụng cụ vào biên bản (sửa được). Khi nhập dòng rò, phần mềm so với dòng rò tối đa để tự chọn Đạt hoặc Không đạt; loại chưa có mức tối đa thì người thí nghiệm tự chọn. Cấp điện áp để trống: áp dụng cho mọi cấp của loại đó. Điền mức theo tiêu chuẩn áp dụng (1713/NPT, TCVN 8084:2009).</p>
    <p class="admin-notice" role="status" data-mt-notice>${esc(notice)}</p>
    <div class="admin-table-wrap"><table class="admin-table mt-table">
      <thead><tr><th>Loại dụng cụ</th><th>Cấp điện áp (kV)</th><th>Điện áp/thời gian (kV/phút)</th><th>Dòng rò tối đa (mA)</th><th>Căn cứ, ghi chú</th><th><span class="sr-only">Xóa</span></th></tr></thead>
      <tbody>${body || '<tr><td colspan="6">Chưa có mức thử.</td></tr>'}</tbody>
    </table></div>
    <div class="admin-form-actions"><button class="btn btn-secondary" type="button" data-mt-add>Thêm dòng</button><button class="btn btn-primary" type="button" data-mt-save>Lưu mức thử</button></div>
    <div class="ck-err" role="alert" data-mt-err></div>
  </section>`;
}

export function bindCycles(el, call) {
  let data = null;
  let rows = [];
  const readRows = () => [...el.querySelectorAll('tr[data-mt]')].map((tr) => Object.fromEntries(['loai', 'cap_kv', 'dien_ap_thoi_gian', 'dong_ro_max', 'ghi_chu'].map((k) => [k, tr.querySelector(`[name="${k}"]`).value.trim()])));
  const paintMt = (notice = '') => {
    const box = el.querySelector('[data-mt-box]');
    if (box) box.innerHTML = mucThuMarkup(rows, data.loaiDc, notice);
  };
  const paint = (notice = '') => {
    el.innerHTML = `${cycleMarkup(data.loaiDc, notice)}<div data-mt-box></div>`;
    paintMt();
  };
  const load = async () => {
    el.innerHTML = skeleton('table', 'Đang tải chu kỳ thí nghiệm…', 5);
    try {
      data = await call('danhmuc.all');
      rows = (data.mucThu && data.mucThu.length ? data.mucThu : DEFAULT_MUC_THU).map((r) => ({ ...r }));
      paint();
    } catch (err) {
      el.innerHTML = `<p role="alert">${esc(err?.message || 'Không tải được danh mục.')}</p><button class="btn btn-primary" type="button" data-ck-retry>Thử lại</button>`;
    }
  };
  el.addEventListener('input', (e) => {
    const tr = e.target.closest('tr[data-i]');
    if (!tr || e.target.name !== 'chu_ky') return;
    const l = data.loaiDc[Number(tr.dataset.i)];
    tr.querySelector('[data-ck-save]').disabled = Number(e.target.value) === Number(l.chu_ky_thang) || !e.target.value;
  });
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-ck-retry]')) { load(); return; }
    if (e.target.closest('[data-mt-add]')) { rows = readRows(); rows.push({ loai: '', cap_kv: '', dien_ap_thoi_gian: '', dong_ro_max: '', ghi_chu: '' }); paintMt(); el.querySelector('tr[data-mt]:last-child select')?.focus(); return; }
    const del = e.target.closest('[data-mt-del]');
    if (del) { rows = readRows(); rows.splice(Number(del.dataset.mtDel), 1); paintMt(); return; }
    const save = e.target.closest('[data-mt-save]');
    if (save) {
      rows = readRows();
      const err = el.querySelector('[data-mt-err]');
      err.textContent = '';
      save.disabled = true;
      try {
        const res = await call('mucthu.save', { rows });
        rows = res.mucThu.map((r) => ({ ...r }));
        paintMt(`Đã lưu ${rows.length} mức thử. Biên bản mở sau khi lưu dùng mức mới.`);
        clearShared();
      } catch (ex) { err.textContent = ex?.message || 'Không lưu được mức thử.'; save.disabled = false; }
      return;
    }
    const btn = e.target.closest('[data-ck-save]');
    if (!btn) return;
    const tr = btn.closest('tr');
    const l = data.loaiDc[Number(btn.dataset.ckSave)];
    const months = Number(tr.querySelector('[name="chu_ky"]').value);
    const err = tr.querySelector('.ck-err');
    if (!(Number.isInteger(months) && months >= 1 && months <= 120)) { err.textContent = 'Chu kỳ là số tháng từ 1 đến 120.'; return; }
    const apply = el.querySelector('[name="ap_dung_lai"]').checked;
    if (apply && Number(l.so_dc) && !confirm(`Đổi chu kỳ ${l.ten} từ ${l.chu_ky_thang} thành ${months} tháng và tính lại hạn TN tiếp cho ${l.so_dc} dụng cụ?`)) return;
    btn.disabled = true; err.textContent = '';
    try {
      data = await call('loaidc.save', { ma: l.ma, ten: l.ten, chu_ky_thang: months, mau_bien_ban: l.mau_bien_ban, active: l.active, ap_dung_lai: apply });
      paint(`Đã đổi chu kỳ ${l.ten} thành ${months} tháng${apply ? `, tính lại hạn cho ${data.cap_nhat_han || 0} dụng cụ` : ''}.`);
    } catch (ex) { err.textContent = ex?.message || 'Không lưu được chu kỳ.'; btn.disabled = false; }
  });
  load();
}
