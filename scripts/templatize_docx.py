"""Chèn trường {{...}} và vòng lặp bảng vào 6 mẫu biên bản đã ban hành.

Dùng:  python -I -X utf8 templatize_docx.py <thư mục mẫu đã merge_runs> <thư mục ra>

Đầu vào là các bản đã chạy merge_runs.py (skill docx) để chữ không bị xé lẻ.
Mọi chỗ thay đều theo vị trí ô/đoạn, script không chứa tên người ký.
Đầu ra: BBTN_GUB.docx, BBTN_THAM.docx, BBTN_DAY.docx, BBTN_GHE.docx, BBKD_SAO.docx, GCN_SAO.docx
(cú pháp docxtemplater, dấu mở/đóng {{ }}).
"""
import copy
import os
import re
import sys

import docx
from docx.oxml.ns import qn

sys.stdout.reconfigure(encoding='utf-8')


# ---------- thao tác đoạn văn ----------

def _ts(p):
    return list(p._p.iter(qn('w:t')))


def ptext(p):
    return ''.join(t.text or '' for t in _ts(p))


def _keep_space(t):
    t.set('{http://www.w3.org/XML/1998/namespace}space', 'preserve')


def sub(p, pattern, repl, required=True):
    """Thay 1 lần theo regex trên toàn bộ chữ của đoạn, kể cả khi trải nhiều run.
    Chữ mới đặt vào run chứa ký tự đầu của đoạn khớp (giữ định dạng run đó)."""
    ts = _ts(p)
    full = ''.join(t.text or '' for t in ts)
    m = re.search(pattern, full)
    if not m:
        if required:
            raise ValueError('Không thấy %r trong %r' % (pattern, full))
        return False
    new = m.expand(repl)
    s, e = m.span()
    if s == e:
        raise ValueError('Mẫu khớp rỗng: %r' % pattern)
    pos, first = 0, True
    for t in ts:
        txt = t.text or ''
        a, b = pos, pos + len(txt)
        pos = b
        if b <= s or a >= e:
            continue
        ls, le = max(s, a) - a, min(e, b) - a
        t.text = txt[:ls] + (new if first else '') + txt[le:]
        first = False
        _keep_space(t)
    return True


def set_text(p, text):
    """Đặt toàn bộ chữ của đoạn; đoạn rỗng thì tạo run theo định dạng dấu đoạn."""
    if ptext(p):
        sub(p, r'(?s).+', text.replace('\\', r'\\'))
        return
    r = p._p.makeelement(qn('w:r'), {})
    ppr = p._p.find(qn('w:pPr'))
    if ppr is not None and ppr.find(qn('w:rPr')) is not None:
        rpr = copy.deepcopy(ppr.find(qn('w:rPr')))
        # Chữ điền vào ô trống không in đậm (dấu đoạn của hàng mẫu hay để đậm).
        for bad in ('w:ins', 'w:del', 'w:moveFrom', 'w:moveTo', 'w:b', 'w:bCs'):
            for x in rpr.findall(qn(bad)):
                rpr.remove(x)
        r.append(rpr)
    t = r.makeelement(qn('w:t'), {})
    t.text = text
    _keep_space(t)
    r.append(t)
    p._p.append(r)


def append(p, text):
    ts = _ts(p)
    ts[-1].text = (ts[-1].text or '') + text
    _keep_space(ts[-1])


def after_colon(p, field):
    """'Nhãn (English): giá trị cũ' -> 'Nhãn (English): {{field}}'."""
    sub(p, r':(?!.*:).*$', ': {{%s}}' % field) if ':' in ptext(p) else append(p, ' {{%s}}' % field)


def date_line(p):
    sub(p, r'ngày\s*tháng\s*\d*\s*năm\s*\d{4}',
        'ngày {{ky_ngay}} tháng {{ky_thang}} năm {{ky_nam}}')


# ---------- thao tác bảng ----------

def ucells(row):
    out, seen = [], set()
    for c in row.cells:
        if id(c._tc) not in seen:
            seen.add(id(c._tc))
            out.append(c)
    return out


def cell(t, r, c):
    return t.rows[r].cells[c]


def para(t, r, c, i=0):
    return cell(t, r, c).paragraphs[i]


def loop_row(row, name, values):
    """values: chữ cho từng ô duy nhất (None = giữ nguyên). Bọc cả hàng trong {{#name}}...{{/name}}
    để docxtemplater lặp/ẩn nguyên hàng."""
    cs = ucells(row)
    if len(values) != len(cs):
        raise ValueError('%s: %d giá trị cho %d ô' % (name, len(values), len(cs)))
    for c, v in zip(cs, values):
        if v is not None:
            p0 = c.paragraphs[0]
            if '{{stt}}' in v:  # bỏ đánh số tự động của Word, STT do dữ liệu cấp
                ppr = p0._p.find(qn('w:pPr'))
                for num in (ppr.findall(qn('w:numPr')) if ppr is not None else []):
                    ppr.remove(num)
            set_text(p0, v)
    first = cs[0].paragraphs[0]
    if ptext(first):
        sub(first, r'(?s)^(.)', '{{#%s}}\\1' % name)
    else:
        set_text(first, '{{#%s}}' % name)
    last = cs[-1].paragraphs[-1]
    if ptext(last):
        append(last, '{{/%s}}' % name)
    else:
        set_text(last, '{{/%s}}' % name)


def drop_rows(t, idxs):
    trs = [t.rows[i]._tr for i in idxs]
    for tr in trs:
        tr.getparent().remove(tr)


def header_so(doc, field='so_bb'):
    """'Số:      /BBTN-...' trong header hoặc thân -> 'Số: {{so_bb}}'."""
    n = 0
    parts = []
    for s in doc.sections:
        for h in (s.header, s.first_page_header, s.even_page_header):
            if not h.is_linked_to_previous:
                parts.extend(h.paragraphs)
    parts.extend(doc.paragraphs[:3])
    for p in parts:
        if re.search(r'Số:', ptext(p)):
            sub(p, r'Số:[^\S\n]*(/\S*)?[^\S\n]*', 'Số: {{%s}}' % field)
            n += 1
    if not n:
        raise ValueError('Không thấy dòng Số:')


def scrub_props(doc):
    cp = doc.core_properties
    cp.author = 'QL DCAT'
    cp.last_modified_by = 'QL DCAT'
    cp.comments = ''
    cp.title = ''


# ---------- từng mẫu ----------

def common_header_rows(t, rows):
    """Các hàng đầu biên bản BBTN: Tên dự án, Lý do, Ngày TN, Ngày TN sau, Điều kiện môi trường."""
    after_colon(para(t, rows['don_vi'], 0), 'don_vi_ten')
    after_colon(para(t, rows['ly_do'], 0), 'ly_do')
    after_colon(para(t, rows['ngay'], 0), 'ngay_tn')
    after_colon(para(t, rows['ngay_sau'], 0), 'ngay_tn_sau')


def env_row(p):
    # '= ⁰C' (số 0 mũ làm dấu độ) hoặc '= 28°C'
    if not sub(p, r'=\s*\d*?(?=0C)', '= {{nhiet_do}}', required=False):
        sub(p, r'=\s*\d*\s*(?=°)', '= {{nhiet_do}}')
    sub(p, r'=\s*\d*\s*%', '= {{do_am}}%')


def gub(doc):
    t0, t1 = doc.tables
    header_so(doc)
    common_header_rows(t0, dict(don_vi=2, ly_do=3, ngay=4, ngay_sau=5))
    env_row(para(t0, 6, 0))
    set_text(ucells(t0.rows[8])[-1].paragraphs[0], '{{dg_1}}')
    set_text(ucells(t0.rows[9])[-1].paragraphs[0], '{{dg_2}}')
    append(para(t0, 10, 0), ' {{ghi_chu}}')
    append(para(t0, 11, 0), ' {{ket_luan}}')
    date_line(para(t0, 12, 0))
    for i in (5, 7):  # bản chữ trắng (neo chữ ký số) và bản hiện
        set_text(para(t0, 13, 0, i), '{{nguoi_tn}}')
        set_text(para(t0, 13, 1, i), '{{truong}}')
    set_text(para(t0, 13, 3, 8), '{{lanh_dao}}')
    sub(para(t0, 14, 0, 2), r'Nơi nhận 1', '{{noi_nhan_1}}')
    sub(para(t0, 14, 0, 3), r'Nơi nhận 2', '{{noi_nhan_2}}')

    row_vals = ['{{stt}}', '{{ten_ma}}', '{{cap_kv}}', '{{kiem_tra_ngoai}}', '{{r_truoc}}',
                '{{r_sau}}', '{{dien_ap}}', '{{dong_ro}}', '{{ket_qua}}']
    for head, data, key in ((2, 3, 'gang'), (6, 7, 'ung'), (10, 11, 'but')):
        hv = [None] * len(ucells(t1.rows[head]))
        hv[0] = '{{la_ma}}'
        loop_row(t1.rows[head], 'sec_' + key, hv)
        loop_row(t1.rows[data], key, row_vals)
    drop_rows(t1, [4, 5, 8, 9, 12])


def tham(doc):
    t0, t1 = doc.tables
    sub(doc.paragraphs[0], r'Số:\s*', 'Số: {{so_bb}}')
    common_header_rows(t0, dict(don_vi=2, ly_do=3, ngay=4, ngay_sau=5))
    env_row(para(t0, 6, 0))
    set_text(ucells(t0.rows[8])[-1].paragraphs[0], '{{dg_1}}')
    set_text(ucells(t0.rows[9])[-1].paragraphs[0], '{{dg_2}}')
    append(para(t0, 10, 0), ' {{ghi_chu}}')
    append(para(t0, 11, 0), ' {{ket_luan}}')
    c = cell(t0, 12, 0)
    date_line(c.paragraphs[0])
    # Khối ký dùng tab: đặt tab giữa thẳng dưới 3 chức danh.
    for i, text in ((7, '\t{{nguoi_tn}}\t{{truong}}'), (9, None)):
        p = c.paragraphs[i]
        ppr = p._p.get_or_add_pPr()
        for old in ppr.findall(qn('w:tabs')):
            ppr.remove(old)
        tabs = ppr.makeelement(qn('w:tabs'), {})
        for pos in (1250, 3950, 7900):
            tab = tabs.makeelement(qn('w:tab'), {qn('w:val'): 'center', qn('w:pos'): str(pos)})
            tabs.append(tab)
        ppr.insert(1, tabs)
        for ind in ppr.findall(qn('w:ind')):
            ppr.remove(ind)
        if text:
            set_text(p, text)
    # Đoạn 9: tên chữ trắng (neo ký số), rồi <w:tab/> và tên lãnh đạo (chữ đen).
    p9 = c.paragraphs[9]
    runs = p9.runs
    white = [r for r in runs if r.font.color is not None and r.font.color.type is not None
             and str(r.font.color.rgb) == 'FFFFFF']
    rest = runs[runs.index(white[-1]) + 1:]
    for r in white + rest:
        for t in r._r.findall(qn('w:t')):
            t.text = ''
    white[0]._r.findall(qn('w:t'))[0].text = '\t{{nguoi_tn}}\t{{truong}}'
    tgt = next(r for r in rest if r._r.findall(qn('w:t')) and not r._r.findall(qn('w:tab')))
    tgt._r.findall(qn('w:t'))[0].text = '{{lanh_dao}}'
    for i in (12, 11):  # bớt 2 dòng trống để vừa 1 trang (mẫu gốc đã tràn)
        el = c.paragraphs[i]._p
        el.getparent().remove(el)
    sub(c.paragraphs[12], r'Nơi nhận 1', '{{noi_nhan_1}}')
    sub(c.paragraphs[13], r'Nơi nhận 2', '{{noi_nhan_2}}')
    loop_row(t1.rows[1], 'rows', ['{{stt}}', '{{ma_hieu}}', '{{hieu}}', '{{cap_kv}}',
                                  '{{kiem_tra_ngoai}}', '{{dien_ap}}', '{{dong_ro}}', '{{ket_qua}}'])


def day(doc):
    t0, t1 = doc.tables
    header_so(doc)
    sub(para(t0, 1, 0, 1), r'KHÓA CHỐNG NGÃ', 'KHÓA CHỐNG NGÃ, HỘP CHỐNG RƠI')
    common_header_rows(t0, dict(don_vi=2, ly_do=3, ngay=4, ngay_sau=5))
    set_text(ucells(t0.rows[8])[-1].paragraphs[0], '{{dg_1}}')
    set_text(ucells(t0.rows[9])[-1].paragraphs[0], '{{dg_2}}')
    append(para(t0, 10, 0), ' {{ghi_chu}}')
    after_colon(para(t0, 11, 0), 'ket_luan')
    date_line(para(t0, 12, 0))
    signers_and_noi_nhan(t0, name_p=8, noi_nhan_p=4)

    row_vals = ['{{stt}}.', '{{ma_hieu}}', '{{hieu}}', '{{kieu}}', '{{so_seri}}', '{{nuoc_sx}}',
                '{{ket_qua}}']
    sec2_h = copy.deepcopy(t1.rows[21]._tr)
    sec2_d = copy.deepcopy(t1.rows[22]._tr)
    loop_row(t1.rows[1], 'sec_day', ['{{la_ma}}', None])
    loop_row(t1.rows[2], 'day', row_vals)
    loop_row(t1.rows[21], 'sec_khoa', ['{{la_ma}}', None])
    loop_row(t1.rows[22], 'khoa', row_vals)
    # Hàng 24-28 là hàng ẩn còn sót, hàng 3-20, 23 là dữ liệu mẫu.
    drop_rows(t1, list(range(3, 21)) + list(range(23, 29)))
    # Thêm mục III HỘP CHỐNG RƠI theo khuôn mục II.
    last = t1.rows[-1]._tr
    last.addnext(sec2_h)
    sec2_h.addnext(sec2_d)
    hrow, drow = t1.rows[-2], t1.rows[-1]
    sub(ucells(hrow)[1].paragraphs[0], r'KHÓA CHỐNG NGÃ', 'HỘP CHỐNG RƠI')
    loop_row(hrow, 'sec_hop', ['{{la_ma}}', None])
    loop_row(drow, 'hop', row_vals)


def signers_and_noi_nhan(t0, name_p, noi_nhan_p):
    """Khối ký hàng 13 (cột 0, 1, 4) và Nơi nhận hàng 14 của mẫu dây/ghế."""
    set_text(para(t0, 13, 0, name_p), '{{nguoi_tn}}')
    set_text(para(t0, 13, 1, name_p), '{{truong}}')
    set_text(para(t0, 13, 4, 9), '{{lanh_dao}}')
    sub(para(t0, 14, 0, noi_nhan_p), r'^[^;]+', '{{noi_nhan_1}}')
    sub(para(t0, 14, 0, noi_nhan_p + 1), r'^[^;]+', '{{noi_nhan_2}}')


def clear(p):
    for t in _ts(p):
        t.text = ''


def ghe(doc):
    t0, t1 = doc.tables
    header_so(doc)
    common_header_rows(t0, dict(don_vi=2, ly_do=3, ngay=4, ngay_sau=5))
    env_row(para(t0, 6, 0))
    set_text(ucells(t0.rows[8])[-1].paragraphs[0], '{{dg_1}}')
    set_text(ucells(t0.rows[9])[-1].paragraphs[0], '{{dg_2}}')
    append(para(t0, 10, 0), ' {{ghi_chu}}')
    after_colon(para(t0, 11, 0), 'ket_luan')
    date_line(para(t0, 12, 0))
    clear(para(t0, 13, 0, 6))  # tên thứ hai ở cột người thí nghiệm: bỏ, chỉ giữ 1 người
    signers_and_noi_nhan(t0, name_p=8, noi_nhan_p=3)
    loop_row(t1.rows[1], 'rows', ['{{stt}}', '{{ma_hieu}}', '{{hieu}}', '{{cap_kv}}',
                                  '{{kiem_tra_ngoai}}', '{{dien_ap}}', '{{dong_ro}}', '{{ket_qua}}'])
    drop_rows(t1, [2, 3])


def sao(doc):
    t0, t1 = doc.tables
    header_so(doc)
    after_colon(para(t0, 2, 0), 'don_vi_ten')
    after_colon(para(t0, 3, 0), 'hang_sx')
    after_colon(cell(t0, 3, 2).paragraphs[0], 'kieu_loai')
    after_colon(para(t0, 4, 0), 'nam_sx')
    after_colon(cell(t0, 4, 2).paragraphs[0], 'dien_ap_dm')
    after_colon(para(t0, 5, 0), 'ly_do')
    after_colon(cell(t0, 5, 2).paragraphs[0], 'ngay_tn')
    env_row(para(t0, 6, 0))
    for i, r in enumerate((8, 9, 10), 1):
        set_text(ucells(t0.rows[r])[-1].paragraphs[0], '{{dg_%d}}' % i)
    append(para(t0, 11, 0), ' {{ghi_chu}}')
    after_colon(para(t0, 12, 0), 'ket_luan')
    date_line(para(t0, 13, 0))
    set_text(para(t0, 14, 0, 7), '{{nguoi_tn}}')
    set_text(para(t0, 14, 1, 7), '{{truong}}')
    set_text(para(t0, 14, 3, 9), '{{lanh_dao}}')
    # Mẫu gốc vừa khít 1 trang; khi chữ điền vào xuống dòng thì ô Nơi nhận tràn trang.
    # Bớt 2 dòng trống ở cột lãnh đạo (tên thẳng hàng với 2 cột kia) và hạ chiều cao tối thiểu ô Nơi nhận.
    for i in (8, 7):
        el = para(t0, 14, 3, i)._p
        el.getparent().remove(el)
    trh = t0.rows[15]._tr.trPr.find(qn('w:trHeight'))
    trh.set(qn('w:val'), '1200')
    sub(para(t0, 15, 0, 1), r'^[^;]+', '{{noi_nhan_1}}')
    sub(para(t0, 15, 0, 2), r'^[^;]+', '{{noi_nhan_2}}')
    loop_row(t1.rows[2], 'rows', ['{{stt}}', '{{ma_hieu}}', '{{hieu}}', '{{kieu}}', '{{nam_sx}}',
                                  '{{so_seri}}', '{{kiem_tra_ngoai}}', '{{r_truoc}}', '{{r_sau}}',
                                  '{{dien_ap}}', '{{ket_qua}}'])
    drop_rows(t1, [3, 4])


CN_FIELDS = {
    'Loại': 'loai_ten', 'Kiểu': 'kieu', 'Số chế tạo/ Mã hiệu': 'ma_hieu', 'Hiệu': 'hieu',
    'Năm SX': 'nam_sx', 'Cấp điện áp': 'cap_kv', 'Vị trí lắp đặt': 'vi_tri',
    'Đơn vị quản lý': 'don_vi_ten', 'Số BBKĐ': 'so_bb', 'Ngày BBKĐ': 'ngay_bb',
    'ngày KĐ lần sau': 'hieu_luc_den', 'Link BBKĐ': 'link_bb', 'Nơi nhận 1': 'noi_nhan_1',
    'Nơi nhận 2': 'noi_nhan_2',
}


def cn(doc, qr_png):
    def rename(p):
        for m in list(re.finditer(r'\{\{([^}]*)\}\}', ptext(p))):
            key = m.group(1).strip()
            if key not in CN_FIELDS:
                raise ValueError('Trường lạ: %r' % key)
            sub(p, re.escape(m.group(0)), '{{%s}}' % CN_FIELDS[key])

    t0, t1 = doc.tables
    qr_para = None
    for p in doc.paragraphs:
        if 'QR' in ptext(p):
            qr_para = p
        else:
            rename(p)
    for t in doc.tables:
        for row in t.rows:
            for c in ucells(row):
                for p in c.paragraphs:
                    rename(p)
    header_so(doc, 'so_giay')
    c0, c2 = cell(t1, 0, 0), cell(t1, 0, 2)
    set_text(c0.paragraphs[11], '{{nguoi_tn}}')
    set_text(c2.paragraphs[12], '{{lanh_dao}}')
    date_line(c2.paragraphs[0])
    # Ô QR: ảnh giữ chỗ, mã ảnh "QR" để trình sinh thay bằng mã QR thật.
    for t in _ts(qr_para):
        t.text = ''
    run = qr_para.runs[0] if qr_para.runs else qr_para.add_run()
    run.add_picture(qr_png, width=docx.shared.Cm(2.6))
    pr = run._r.find('.//' + qn('wp:docPr'))
    pr.set('name', 'QR')
    pr.set('descr', 'QR')


def make_qr_placeholder(path):
    import struct
    import zlib
    n = 64
    raw = b''.join(b'\x00' + bytes(
        0 if ((x // 8 + y // 8) % 2 == 0) else 255 for x in range(n)) for y in range(n))

    def chunk(k, d):
        return struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d) & 0xffffffff)
    png = (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 0, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
    with open(path, 'wb') as f:
        f.write(png)


JOBS = [
    ('Template BBTN gang-ung-but.docx', 'BBTN_GUB.docx', gub),
    ('Template BBTN tham.docx', 'BBTN_THAM.docx', tham),
    ('template day an toan, khoa chong nga.docx', 'BBTN_DAY.docx', day),
    ('template ghe cach dien.docx', 'BBTN_GHE.docx', ghe),
    ('Template BBKĐ sao.docx', 'BBKD_SAO.docx', sao),
    ('template Giấy CNKD Sào_Nơi nhận 2_Mã hiệu sào_năm kiểm định.docx', 'GCN_SAO.docx', cn),
]


def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    qr = os.path.join(dst, '_qr_placeholder.png')
    make_qr_placeholder(qr)
    for name, out, fn in JOBS:
        doc = docx.Document(os.path.join(src, name))
        fn(doc, qr) if fn is cn else fn(doc)
        scrub_props(doc)
        doc.save(os.path.join(dst, out))
        tags = set()
        body = doc.element.body
        txt = ''.join(t.text or '' for t in body.iter(qn('w:t')))
        tags.update(re.findall(r'\{\{([^}]*)\}\}', txt))
        print(out, sorted(tags))
    os.remove(qr)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
