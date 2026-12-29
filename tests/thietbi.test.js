// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actionsFor, filterTools, fmtDate, normalizeText, render, sortTools, summarize } from '../src/pages/thietbi.js';

const tools = [
  { id: 1, don_vi_ql: 'B', loai: 'G', ma_hieu: 'A-1', vi_tri: 'Đội QLVH', hieu: 'Acme', so_seri: 'S1', trang_thai: 'dang_dung', ngay_tn_tiep: '2026-12-20' },
  { id: 2, don_vi_ql: 'A', loai: 'H', ma_hieu: 'B-2', vi_tri: 'Kho', hieu: 'Beta', so_seri: 'S2', trang_thai: 'hu_hong', ngay_tn_tiep: '2027-01-10' },
  { id: 3, don_vi_ql: 'A', loai: 'G', ma_hieu: 'C-3', trang_thai: 'da_huy', ngay_tn_tiep: '2026-12-01' }
];
const settle = () => new Promise(r => setTimeout(r, 0));
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('thiết bị', () => {
  it('định dạng ngày và chuẩn hóa tiếng Việt', () => { expect(fmtDate('2026-03-09')).toBe('09/03/2026'); expect(normalizeText('Đội QLVH')).toBe('doi qlvh'); });
  it('lọc không dấu, đơn vị, loại, trạng thái, hủy và hạn', () => {
    expect(filterTools(tools, { q: 'doi qlvh' }, '2026-12-25')).toHaveLength(1);
    expect(filterTools(tools, { donVi: 'A', loai: 'G', showCanceled: true }, '2026-12-25')).toHaveLength(1);
    expect(filterTools(tools, { trangThai: 'hu_hong' }, '2026-12-25')).toHaveLength(1);
    expect(filterTools(tools, { due: 'qua_han' }, '2026-12-25').map(x=>x.id)).toEqual([1]);
    expect(filterTools(tools, { due: 'sap_han' }, '2026-12-25').map(x=>x.id)).toEqual([2]);
    expect(filterTools(tools, {}, '2026-12-25').some(x=>x.id===3)).toBe(false);
  });
  it('tổng hợp và sắp xếp', () => { expect(summarize(tools, '2026-12-25')).toMatchObject({ tong:3, dang_dung:1, hu_hong:1, da_huy:1, qua_han:1, sap_han:1 }); expect(sortTools(tools,'ma_hieu','asc').map(x=>x.id)).toEqual([1,2,3]); });
  it('chỉ đưa ra thao tác được cấp quyền', () => { expect(actionsFor(tools[0], ['read'])).toEqual([]); expect(actionsFor(tools[0], ['dungcu.write','biendong.write'])).toEqual(['sua','doi_ma','hu_hong','dieu_chuyen','huy','gop', 'xoa']); expect(actionsFor(tools[1], ['dungcu.write','biendong.write'])).toContain('khoi_phuc'); expect(actionsFor(tools[2], ['dungcu.write','biendong.write'])).toEqual([]); });
  it('mở chi tiết, điều chuyển và escape dữ liệu / giới hạn link PDF', async () => {
    let detail = { dungCu: { ...tools[0], ma_hieu:'<script>x</script>' }, ketQua:[{ ket_qua:'dat', bien_ban:{ file_pdf:'javascript:alert(1)', so_bb:'BB1' } }] };
    const call = vi.fn(async (a,p) => a==='danhmuc.get'?{donViQl:[{ma:'B',ten:'Đơn vị B'},{ma:'C',ten:'Đơn vị C'}],donViQlTatCa:[{ma:'B',ten:'Đơn vị B'},{ma:'C',ten:'Đội QLVH ĐZ Lâm Hà'}],loaiDc:[]}:a==='dungcu.list'?tools:a==='dungcu.detail'?detail:(detail={...detail,dungCu:{...detail.dungCu,don_vi_ql:'C'},bienDong:[]},detail));
    const el=document.createElement('div');document.body.append(el);render(el,{}, {user:{perms:['biendong.write']},call});await settle();el.querySelector('[data-tool-id="1"]').click();await settle();expect(el.innerHTML).not.toContain('<script>x</script>');expect(el.querySelector('a[href^="javascript:"]')).toBeNull();expect(el.querySelector('.tool-std a')?.getAttribute('href')).toBe(`#/tieu-chuan/${encodeURIComponent(tools[0].loai)}`);el.querySelector('[data-action="dieu_chuyen"]').click();el.querySelector('[name="den_don_vi"]').value='C';el.querySelector('[type="submit"]').click();await settle();expect(call).toHaveBeenCalledWith('biendong.save',expect.objectContaining({dung_cu_id:1,loai:'dieu_chuyen',den_don_vi:'C',ngay:expect.any(String),ghi_chu:''}));expect(el.textContent).toContain('Đã ghi điều chuyển sang Đội QLVH ĐZ Lâm Hà.');
  });
});
