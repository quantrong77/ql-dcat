// Quản trị → Mẫu biên bản: nạp mẫu .docx có trường {{...}}, người ký mặc định, sinh thử để so với bản đã ban hành.
import { escapeHtml } from '../util/html.js';
import { base64ToBytes, bytesToBase64, DOCX_MIME, downloadBytes, generateBienBanDocx } from '../docgen/index.js';
import { skeleton } from '../components/skeleton.js';

const e = escapeHtml;

/** Trường bắt buộc tối thiểu theo loại mẫu: thiếu thì không cho nạp (mẫu sẽ sinh ra trống). */
export const REQUIRED_TAGS = {
  BBTN_GUB: ['so_bb', 'don_vi_ten', 'ngay_tn', 'gang', 'ung', 'but', 'stt', 'ket_qua'],
  BBTN_THAM: ['so_bb', 'don_vi_ten', 'ngay_tn', 'rows', 'stt', 'ket_qua'],
  BBTN_GHE: ['so_bb', 'don_vi_ten', 'ngay_tn', 'rows', 'stt', 'ket_qua'],
  BBTN_DAY: ['so_bb', 'don_vi_ten', 'ngay_tn', 'day', 'khoa', 'hop', 'stt', 'ket_qua'],
  BBKD_SAO: ['so_bb', 'don_vi_ten', 'ngay_tn', 'rows', 'stt', 'ket_qua'],
  GCN_SAO: ['so_giay', 'ma_hieu', 'so_bb', 'hieu_luc_den']
};

export function missingTags(loai, tags = []) {
  const have = new Set(tags);
  return (REQUIRED_TAGS[loai] || []).filter((t) => !have.has(t));
}

const BB_SHORT = { BBTN_GUB: 'Găng, ủng, bút', BBTN_THAM: 'Thảm', BBTN_GHE: 'Ghế', BBTN_DAY: 'Dây an toàn', BBKD_SAO: 'Sào' };

export function renderTemplates(state) {
  const loai = state.list?.loai || {};
  const mau = state.list?.mau || [];
  const rows = Object.entries(loai).map(([ma, ten]) => {
    const active = mau.find((m) => m.loai_bb === ma && m.active);
    const old = mau.filter((m) => m.loai_bb === ma && !m.active);
    return `<tr>
      <td>${e(ten)}</td>
      <td>${active ? `${e(active.ten)}<br><span class="muted">Nạp ngày ${e(active.ngay_nap)}</span>` : '<span class="muted">Chưa nạp</span>'}</td>
      <td class="tpl-actions">
        <label class="btn btn-secondary tpl-upload">Nạp mẫu mới<input class="tpl-file" type="file" accept=".docx" data-upload="${e(ma)}"></label>
        ${active ? `<button class="btn btn-link" type="button" data-action="tpl-download" data-id="${e(active.id)}">Tải mẫu đang dùng</button>` : ''}
        ${old.length ? `<select data-old="${e(ma)}" aria-label="Mẫu cũ ${e(ten)}"><option value="">Mẫu cũ (${old.length})…</option>${old.map((m) => `<option value="${e(m.id)}">${e(m.ngay_nap)} · ${e(m.ten)}</option>`).join('')}</select>` : ''}
      </td></tr>`;
  }).join('');
  const ch = state.cauHinh || { nhan: {}, gia_tri: {} };
  const fields = Object.entries(ch.nhan || {}).filter(([k]) => k.startsWith('ky_')).map(([k, label]) =>
    `<label>${e(label)}<input name="${e(k)}" value="${e(ch.gia_tri?.[k] || '')}" maxlength="100"></label>`).join('');
  const bbs = state.bienBan || [];
  const opts = bbs.map((b) => `<option value="${e(b.id)}"${b.id === state.chon ? ' selected' : ''}>${e(b.ngay_tn)} · ${e(BB_SHORT[b.loai_bb] || b.loai_bb)} · ${e(b.don_vi_ql)}${b.so_bb ? ' · ' + e(b.so_bb) : ''}</option>`).join('');
  const chon = bbs.find((b) => b.id === state.chon);
  const issued = chon && /^https?:\/\//.test(String(chon.file_pdf || '')) ? chon.file_pdf : '';
  return `
  <section class="tpl-section">
    <div class="admin-section-heading"><h2>Mẫu biên bản</h2></div>
    <p class="muted">Mẫu là file Word có trường <code>{{ten_truong}}</code>. Nạp mẫu mới sẽ thay mẫu đang dùng của loại đó; mẫu cũ vẫn giữ để dùng lại.</p>
    <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Loại</th><th>Mẫu đang dùng</th><th>Thao tác</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Đang tải…</td></tr>'}</tbody></table></div>
    <p class="tpl-status" role="status" aria-live="polite">${e(state.status || '')}</p>
    <p class="admin-inline-error" role="alert">${e(state.error || '')}</p>
  </section>
  <form class="admin-form" data-form="cauhinh">
    <h2>Người ký mặc định</h2>
    <p class="muted">Người thí nghiệm lấy theo người lập biên bản. Hai người ký dưới đây dùng khi biên bản chưa ghi riêng.</p>
    ${fields}
    <div class="admin-form-actions"><button class="btn btn-primary" type="submit">Lưu người ký</button><span role="status" data-ch-status></span></div>
  </form>
  <section class="admin-form tpl-try">
    <h2>Sinh thử biên bản</h2>
    <p class="muted">Chọn một biên bản đã có để sinh lại từ mẫu đang dùng, rồi so với bản đã ban hành.</p>
    <label>Biên bản<select data-try>${opts || '<option value="">Chưa có biên bản</option>'}</select></label>
    <div class="admin-form-actions">
      <button class="btn btn-primary" type="button" data-action="try-docx"${chon ? '' : ' disabled'}>Tải DOCX</button>
      <button class="btn btn-secondary" type="button" data-action="try-pdf"${chon ? '' : ' disabled'}>Tạo PDF</button>
      ${issued ? `<a class="btn btn-link" href="${e(issued)}" target="_blank" rel="noopener">Mở bản đã ban hành</a>` : ''}
    </div>
    <p role="status" data-try-status>${e(state.tryStatus || '')}</p>
    <p class="admin-inline-error" role="alert" data-try-error>${e(state.tryError || '')}</p>
  </section>`;
}

export function bindTemplates(el, call) {
  const state = { list: null, cauHinh: null, bienBan: [], chon: '', status: '', error: '' };
  const paint = () => { el.innerHTML = renderTemplates(state); };
  const load = async () => {
    el.innerHTML = skeleton('table', 'Đang tải mẫu biên bản…', 5);
    try {
      const [list, cauHinh, bienBan] = await Promise.all([call('template.list'), call('cauhinh.get'), call('bienban.list')]);
      Object.assign(state, { list, cauHinh, bienBan: bienBan || [] });
      if (!state.chon && state.bienBan[0]) state.chon = state.bienBan[0].id;
      paint();
    } catch (err) {
      el.innerHTML = `<p role="alert">${e(err?.message || 'Không tải được mẫu biên bản.')}</p><button class="btn btn-primary" type="button" data-action="tpl-retry">Thử lại</button>`;
    }
  };
  const setTry = (status, error = '') => {
    state.tryStatus = status; state.tryError = error;
    const s = el.querySelector('[data-try-status]'); const a = el.querySelector('[data-try-error]');
    if (s) s.textContent = status; if (a) a.textContent = error;
  };

  el.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (t.matches('[data-try]')) { state.chon = t.value; state.tryStatus = ''; state.tryError = ''; paint(); return; }
    if (t.matches('[data-old]') && t.value) {
      if (!window.confirm('Dùng lại mẫu cũ này thay cho mẫu đang dùng?')) { t.value = ''; return; }
      try { state.list = await call('template.activate', { id: t.value }); state.status = 'Đã đổi mẫu đang dùng.'; state.error = ''; }
      catch (err) { state.error = err?.message || 'Không đổi được mẫu.'; }
      paint(); return;
    }
    if (t.matches('[data-upload]') && t.files?.[0]) {
      const file = t.files[0]; const loai = t.dataset.upload;
      state.status = `Đang kiểm tra ${file.name}…`; state.error = ''; paint();
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const { listTags } = await import('../docgen/render.js');
        let tags;
        try { tags = listTags(bytes); } catch { throw new Error('File không đọc được như .docx.'); }
        const miss = missingTags(loai, tags);
        if (miss.length) {
          throw new Error(`Mẫu thiếu trường: ${miss.map((x) => `{{${x}}}`).join(', ')}. `
            + `Có thể đây là mẫu gốc chưa chèn trường: hãy chọn file ${loai}.docx trong thư mục template/placeholder.`);
        }
        state.status = `Đang nạp ${file.name}…`; paint();
        state.list = await call('template.upload', { loai_bb: loai, ten: file.name, tags, base64: bytesToBase64(bytes) });
        state.status = `Đã nạp ${file.name} (${tags.length} trường).`;
      } catch (err) { state.status = ''; state.error = err?.message || 'Không nạp được mẫu.'; }
      paint();
    }
  });

  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-action]');
    if (!b) return;
    if (b.dataset.action === 'tpl-retry') { load(); return; }
    if (b.dataset.action === 'tpl-download') {
      try {
        const t = await call('template.get', { id: b.dataset.id });
        downloadBytes(base64ToBytes(t.base64), t.ten, DOCX_MIME);
      } catch (err) { state.error = err?.message || 'Không tải được mẫu.'; paint(); }
      return;
    }
    if (b.dataset.action === 'try-docx' || b.dataset.action === 'try-pdf') {
      const pdf = b.dataset.action === 'try-pdf';
      b.disabled = true;
      setTry(pdf ? 'Đang sinh biên bản và chuyển PDF (mất khoảng 10–20 giây)…' : 'Đang sinh biên bản…');
      try {
        const out = await generateBienBanDocx(call, state.chon);
        if (!pdf) {
          downloadBytes(out.bytes, out.name, DOCX_MIME);
          setTry(`Đã tạo ${out.name} từ mẫu ${out.template.ten}.`);
        } else {
          const res = await call('doc.toPdf', { ten: out.name, base64: bytesToBase64(out.bytes) });
          downloadBytes(base64ToBytes(res.base64), res.ten, 'application/pdf');
          setTry(`Đã tạo ${res.ten}.`);
        }
      } catch (err) { setTry('', err?.message || 'Không sinh được biên bản.'); }
      finally { b.disabled = false; }
    }
  });

  el.addEventListener('submit', async (ev) => {
    const f = ev.target;
    if (!f.matches('[data-form="cauhinh"]')) return;
    ev.preventDefault();
    const gia_tri = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, String(v).trim()]));
    const btn = f.querySelector('[type="submit"]'); const s = f.querySelector('[data-ch-status]');
    btn.disabled = true;
    try { state.cauHinh = await call('cauhinh.save', { gia_tri }); s.textContent = 'Đã lưu.'; }
    catch (err) { s.textContent = err?.message || 'Không lưu được.'; }
    finally { btn.disabled = false; }
  });

  load();
}
