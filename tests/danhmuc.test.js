// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bindCatalog, renderCatalog } from '../src/pages/danhmuc.js';
import { render } from '../src/pages/quantri.js';

const data={donViQl:[{ma:'QL1',ten:'Đơn vị 1',truc_thuoc:'TTĐLĐ',emails:'a@example.vn',active:true}],donViTn:[{ma:'TN1',ten:'Trạm TN',active:true}],loaiDc:[{ma:'GANG',ten:'Găng tay',chu_ky_thang:12,mau_bien_ban:'BBTN_GUB',active:true}],mauBienBan:['BBTN_GUB'],trucThuoc:['TTĐLĐ','TTĐKH']};
const settle=()=>new Promise(r=>setTimeout(r,0));
afterEach(()=>{document.body.replaceChildren();vi.restoreAllMocks();});

describe('danh mục',()=>{
  it('render bảng và escape giá trị máy chủ',()=>{const html=renderCatalog({...data,donViQl:[{...data.donViQl[0],ten:'<img src=x>'}]});expect(html).toContain('Đơn vị quản lý');expect(html).not.toContain('<img src=x>');expect(html).toContain('&lt;img src=x&gt;');});
  it('thêm đơn vị với isNew và sửa không mở khóa mã',async()=>{const el=document.createElement('div');document.body.append(el);const call=vi.fn(async(a,p)=>{if(a==='danhmuc.all')return data;if(a==='donviql.save')return {...data,donViQl:[...data.donViQl,{ma:p.ma,ten:p.ten,truc_thuoc:p.truc_thuoc,emails:p.emails,active:p.active}]};});bindCatalog(el,call);await settle();el.querySelector('[data-action="catalog-add"][data-kind="donViQl"]').click();const f=el.querySelector('[data-form="catalog"]');f.elements.ma.value='QL2';f.elements.ten.value='Đơn vị mới';f.querySelector('[type=submit]').click();await settle();expect(call).toHaveBeenCalledWith('donviql.save',expect.objectContaining({ma:'QL2',isNew:true}));el.querySelector('[data-action="catalog-edit"][data-kind="donViQl"]').click();expect(el.querySelector('[data-form="catalog"] [name="ma"]').readOnly).toBe(true);});
  it('hiện lỗi validation trong alert',async()=>{const el=document.createElement('div');document.body.append(el);const call=vi.fn(async a=>{if(a==='danhmuc.all')return data;throw Object.assign(new Error('Mã đã tồn tại.'),{code:'VALIDATION'});});bindCatalog(el,call);await settle();el.querySelector('[data-action="catalog-add"][data-kind="donViTn"]').click();const f=el.querySelector('[data-form="catalog"]');f.elements.ma.value='TN2';f.elements.ten.value='Trạm mới';f.querySelector('[type=submit]').click();await settle();expect(f.querySelector('[role=alert]').textContent).toBe('Mã đã tồn tại.');});
  it('mở tab danh mục trong quản trị và tải danh mục',async()=>{const call=vi.fn(async a=>a==='danhmuc.get'?{donViQl:[],donViTn:[],roles:[]}:a==='users.list'||a==='phancong.list'?[]:data);const el=document.createElement('div');document.body.append(el);render(el,{}, {call});await settle();el.querySelector('[data-tab="catalog"]').click();await settle();expect(call).toHaveBeenCalledWith('danhmuc.all');expect(el.textContent).toContain('Găng tay');});
});
