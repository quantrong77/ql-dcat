"""Đọc các biên bản PDF đã ban hành (BBTN găng/ủng/bút/thảm/ghế, BBKĐ sào) thành file JSON nạp vào hệ thống.

Cách dùng:
    python scripts/parse_bienban_pdf.py <file JSON đã nạp trước đó> <file JSON đầu ra> <thư mục PDF> [thư mục PDF ...]

- Dụng cụ được ghép theo (mã đơn vị, mã hiệu) với dữ liệu đã nạp; chưa có thì tạo dụng cụ mới.
- Mã đơn vị lấy từ dòng "Nơi nhận" (mục thứ hai), không có thì dò theo tên đơn vị.
- Số liệu "expected" là tổng sau khi nạp (dữ liệu cũ + file này), để đối soát với hệ thống.
- Kèm file <đầu ra>.chua_khop.csv liệt kê dụng cụ mới tạo và mã gần giống trong cùng đơn vị để người duyệt kiểm tra.
File JSON/CSV chứa dữ liệu thật, KHÔNG commit vào repo.
"""
import csv
import datetime as dt
import json
import re
import sys
from pathlib import Path

import pdfplumber
import pypdf

sys.path.insert(0, str(Path(__file__).resolve().parent))
from migrate_excel import ROOT, compute_stats, norm_ma_hieu, short_hash  # noqa: E402
from migrate_excel import clean as _clean  # noqa: E402


def clean(v):
    """Như migrate_excel.clean, bỏ thêm ký tự ký hiệu riêng của font (vùng Private Use, vd mũi tên \\uf0ae)."""
    v = _clean(v)
    return re.sub(r'\s+', ' ', re.sub(r'[\ue000-\uf8ff]', '', v)).strip() if isinstance(v, str) else v

SECTION_LOAI = [('GĂNG', 'GANG'), ('ỦNG', 'UNG'), ('BÚT', 'BUT'), ('THẢM', 'THAM'), ('GHẾ', 'GHE'),
                ('SÀO THỬ', 'SAO_TD'), ('SÀO', 'SAO_CD'), ('DÂY', 'DAY_AT'),
                ('KHÓA CHỐNG NGÃ', 'KHOA_CN'), ('HỘP CHỐNG RƠI', 'HOP_CR')]
WARN = []
ROMAN = {'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'}


CODE_RE = re.compile(r'^(?:(\S+)\s+)?([A-Za-zĐđ]+)\s*([\d.]*)\s*-\s*\S+?\s*-\s*(\d+)$')


def code_key(ma):
    """Khóa so khớp mã bỏ qua phần mã đơn vị: (hãng, ký hiệu loại, cấp, số thứ tự). G1 = G1.0, Đ = D."""
    m = CODE_RE.match(clean(ma).upper().replace('Đ', 'D'))
    if not m:
        return None
    cap = m[3].rstrip('0').rstrip('.') if '.' in m[3] else m[3]
    return (m[1] or '', m[2], cap, int(m[4]))


def file_date(name):
    m = re.match(r'(\d{4})\.?(\d{2})\.?(\d{2})', name)
    try:
        return dt.date(int(m[1]), int(m[2]), int(m[3])) if m else None
    except ValueError:
        return None


def squash(s):
    return re.sub(r'[\s.,]', '', clean(s)).upper().replace('QLVHĐZ', 'QLVHĐZ')


def parse_date(s):
    m = re.search(r'(\d{1,2})/(\d{1,2})/(\d{4})', s or '')
    return dt.date(int(m[3]), int(m[2]), int(m[1])) if m else None


def add_months(d, months):
    y, m = divmod(d.month - 1 + months, 12)
    y += d.year
    m += 1
    for day in (d.day, 30, 29, 28):
        try:
            return dt.date(y, m, day)
        except ValueError:
            continue


def to_number(s):
    s = clean(s).replace(',', '.')
    s = re.sub(r'\s*kV$', '', s, flags=re.I)
    try:
        return float(s) if '.' in s else int(s)
    except ValueError:
        return clean(s)


def result_code(s):
    s = clean(s)
    if not s:
        return '', ''
    m = re.search(r'không\s*đạt', s, re.I)
    if m:
        return 'khong_dat', s[:m.start()].strip(' ,.-')
    return 'dat', ''


def loai_from_text(text):
    up = clean(text).upper()
    for key, code in SECTION_LOAI:
        if key in up:
            return code
    return None


def loai_from_code(ma, title_loai):
    if title_loai in ('SAO_CD', 'SAO_TD'):
        return 'SAO_TD' if re.match(r'B\d', ma.upper()) else 'SAO_CD'
    if title_loai:
        return title_loai
    token = ma.split()[-1].upper()
    if token.startswith('BT'):
        return 'BUT'
    return {'G': 'GANG', 'U': 'UNG', 'T': 'THAM'}.get(token[:1])


def column_map(header_rows):
    cols = {}
    for row in header_rows:
        for i, cell in enumerate(row):
            c = clean(cell).lower()
            if not c:
                continue
            if 'mã hiệu' in c:
                cols['ma'] = i
            elif c.startswith('hiệu'):
                cols['hieu'] = i
            elif c.startswith('kiểu'):
                cols['kieu'] = i
            elif c.startswith('năm'):
                cols['nam_sx'] = i
            elif c.startswith('số seri'):
                cols['so_seri'] = i
            elif c.startswith('cấp điện áp'):
                cols['cap_kv'] = i
            elif 'bên ngoài' in c:
                cols['ngoai'] = i
            elif c.startswith('trước'):
                cols['r_truoc'] = i
            elif c.startswith('sau'):
                cols['r_sau'] = i
            elif c.startswith('điện áp'):
                cols['dien_ap'] = i
            elif 'dòng điện rò' in c:
                cols['dong_ro'] = i
            elif c.startswith('kết quả') or c.startswith('kết luận'):
                cols['kq'] = i
    return cols


def parse_pdf(path, unit_of):
    with pdfplumber.open(path) as pdf:
        text = '\n'.join(p.extract_text() or '' for p in pdf.pages)
        tables = [t for p in pdf.pages[1:] for t in p.extract_tables()]
        if not any('Mã hiệu' in clean(c) for t in tables for r in t[:2] for c in r):
            tables = [t for p in pdf.pages for t in p.extract_tables()]
    raw = '\n'.join(p.extract_text() or '' for p in pypdf.PdfReader(path).pages)
    flat = re.sub(r'\s+', ' ', text)

    title = re.search(r'BIÊN BẢN (?:THÍ NGHIỆM|KIỂM ĐỊNH) ([^()\n]+)', text)
    title = clean(title.group(1)) if title else ''
    is_sao = 'SÀO' in title.upper()
    title_loai = 'SAO_CD' if is_sao else (loai_from_text(title) if not re.search(r'GĂNG|ỦNG|BÚT', title.upper()) else None)

    nn = re.search(r'Nơi nhận:\s*-?\s*([^;\n]+);\s*-?\s*([^;\n]+);', text)
    name = re.search(r'(?:Project\)|Unit\)):\s*([^\n]+)', text)
    unit = unit_of(clean(nn.group(2)).lstrip('- ') if nn else '', clean(name.group(1)) if name else '')

    so = re.search(r'Số:\s*(\d+/BB[\wĐ]+-[\wĐ-]+)', text)
    so_bb = so.group(1) if so and not so.group(1).startswith('0000') else ''
    ngay = parse_date(re.search(r'Ngày (?:thí nghiệm|kiểm định) \(Date\):\s*([\d/]+)', flat).group(1))
    lan_sau = re.search(r'lần sau \(Date\):\s*([\d/]+)', flat)
    lan_sau = parse_date(lan_sau.group(1)) if lan_sau else None
    temp = re.search(r'\(Temp\.\)\s*=\s*(\d+?)(?:0\s*C|\s*°\s*C)', flat)
    hum = re.search(r'Humidity\)\s*=\s*(\d+)\s*%', flat)
    ly_do = re.search(r'((?:Thí nghiệm |Kiểm định )?[Đđ]ịnh kỳ[^.()]{0,40}?)(?:\.|\s+Ngày|\s+Điều kiện|\s*$)', flat)
    nguoi = re.search(r'(?:Người thí nghiệm|Kiểm định viên)\s*\n(?:\s*\n)*\s*([^\n]+?)\s*\n', raw)

    rows, cols, section = [], {}, None
    for t in tables:
        header = [r for r in t[:2] if any(k in ' '.join(clean(c) for c in r) for k in ('Mã hiệu', 'Trước'))]
        if header:
            cols = column_map(header)
        if 'ma' not in cols:
            continue
        for r in t:
            cells = [clean(c) for c in r]
            if r in header or not any(cells):
                continue
            if cells[0] in ROMAN:
                section = loai_from_text(cells[1]) or section
                continue
            ma = norm_ma_hieu(cells[cols['ma']])
            if not re.search(r'\d', ma) or not re.match(r'\d+$', cells[0] or '0'):
                continue
            get = lambda k: cells[cols[k]] if k in cols and cols[k] < len(cells) else ''  # noqa: E731
            kq, nguyen_nhan = result_code(get('kq'))
            if kq == 'khong_dat' and not nguyen_nhan and get('ngoai') not in ('', 'Bình thường'):
                nguyen_nhan = get('ngoai')
            rows.append({
                'ma_hieu': ma, 'loai': section if section and not is_sao else loai_from_code(ma, title_loai),
                'hieu': get('hieu') or (ma.split()[0] if ' ' in ma else ''), 'kieu': get('kieu'),
                'nam_sx': to_number(get('nam_sx')) if get('nam_sx') else '', 'so_seri': re.sub(r'-\s+', '-', get('so_seri')),
                'cap_kv': to_number(get('cap_kv')) if get('cap_kv') else (to_number(code_key(ma)[2]) if code_key(ma) and code_key(ma)[2] else ''),
                'ngoai': get('ngoai'), 'r_truoc': get('r_truoc'), 'r_sau': get('r_sau'),
                'dien_ap': get('dien_ap'), 'dong_ro': to_number(get('dong_ro')) if get('dong_ro') else '',
                'kq': kq, 'nguyen_nhan': nguyen_nhan,
            })
    fd = file_date(Path(path).name)
    if ngay and fd and ngay.year != fd.year:
        WARN.append(f'{Path(path).name}: ngày trong biên bản {ngay:%d/%m/%Y} lệch năm với tên file, dùng {fd:%d/%m/%Y}')
        ngay = fd
    return {
        'file': Path(path).name, 'title': title, 'is_sao': is_sao, 'unit': unit, 'so_bb': so_bb,
        'ngay': ngay, 'lan_sau': lan_sau, 'nhiet_do': int(temp.group(1)) if temp else '',
        'do_am': int(hum.group(1)) if hum else '', 'ly_do': clean(ly_do.group(1)).rstrip('.') if ly_do else '',
        'nguoi_lap': clean(nguoi.group(1)) if nguoi else '', 'rows': rows,
    }


def main():
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    base = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    out_path = Path(sys.argv[2])
    seed = json.loads((ROOT / 'seed' / 'don_vi.json').read_text(encoding='utf-8'))
    cycle = {d['ma']: int(d['chu_ky_thang']) for d in seed['loai_dc']}
    codes = {d['ten_viet_tat'] for d in seed['don_vi_ql']}
    by_name = {}
    for d in seed['don_vi_ql']:
        for n in (d['ten'], d['ten_cu']):
            by_name[squash(n)] = d['ten_viet_tat']

    def unit_of(code, name):
        if code in codes:
            return code
        ma = by_name.get(squash(name))
        if not ma:
            raise SystemExit(f'Không nhận ra đơn vị "{name}" / "{code}". Bổ sung vào seed/don_vi.json.')
        return ma

    dung_cu = {d['id']: dict(d) for d in base['tables']['DungCu']}
    by_key = {(d['don_vi_ql'], d['ma_hieu'].upper()): d['id'] for d in dung_cu.values()}
    new_dc, upd_dc, bien_ban, ket_qua, warnings, report = {}, {}, [], [], WARN, []
    claimed = set()
    pdfs = sorted(p for folder in sys.argv[3:] for p in Path(folder).glob('*.pdf'))
    for pdf in pdfs:
        bb = parse_pdf(pdf, unit_of)
        if not bb['rows']:
            warnings.append(f'{bb["file"]}: không đọc được bảng kết quả')
            continue
        bb_id = 'BB-' + short_hash('pdf', bb['file'])
        loai_bb = 'BBKD_SAO' if bb['is_sao'] else {'THAM': 'BBTN_THAM', 'GHE': 'BBTN_GHE', 'DAY_AT': 'BBTN_DAY'}.get(bb['rows'][0]['loai'], 'BBTN_GUB')
        bien_ban.append({
            'id': bb_id, 'so_bb': bb['so_bb'], 'loai_bb': loai_bb, 'don_vi_ql': bb['unit'], 'dot_id': '',
            'ngay_tn': bb['ngay'].isoformat(), 'ngay_ban_hanh': '', 'trang_thai': 'ban_hanh',
            'nhiet_do': bb['nhiet_do'], 'do_am': bb['do_am'], 'ly_do': bb['ly_do'], 'nguoi_lap': bb['nguoi_lap'],
            'file_docx': '', 'file_pdf': bb['file'], 'nguon': 'pdf',
        })
        for r in bb['rows']:
            if not r['loai']:
                warnings.append(f'{bb["file"]}: không xác định loại của {r["ma_hieu"]}, bỏ qua')
                continue
            key = (bb['unit'], r['ma_hieu'].upper())
            dc_id = by_key.get(key)
            if not dc_id:
                ck = code_key(r['ma_hieu'])
                cands = [d for d in dung_cu.values() if ck and d['don_vi_ql'] == bb['unit'] and d['loai'] == r['loai']
                         and d['id'] not in claimed and code_key(d['ma_hieu']) is not None
                         and code_key(d['ma_hieu'])[1:] == ck[1:]
                         and (not ck[0] or not code_key(d['ma_hieu'])[0] or code_key(d['ma_hieu'])[0] == ck[0])]
                if len(cands) == 1:
                    old = cands[0]
                    # Chỉ đổi sang mã trong biên bản khi mã mới có đúng mã đơn vị còn mã cũ thì không (vd DZGN → ĐZGN);
                    # còn lại (G1 ↔ G1.0, lỗi gõ trong biên bản) giữ mã cũ.
                    rename = bb['unit'] in r['ma_hieu'] and bb['unit'] not in old['ma_hieu']
                    report.append(['Ghép, đổi mã theo biên bản' if rename else 'Ghép, giữ mã cũ', bb['unit'], r['loai'],
                                   old['ma_hieu'], r['ma_hieu'], bb['file']])
                    by_key[key] = dc_id = old['id']
                    if rename:
                        old['ma_hieu'] = r['ma_hieu']
                    if old['id'] not in new_dc:
                        upd_dc[old['id']] = old
            if not dc_id:
                dc_id = 'DC-' + short_hash(bb['unit'], r['ma_hieu'])
                report.append(['Tạo mới', bb['unit'], r['loai'], '', r['ma_hieu'], bb['file']])
                d = {'id': dc_id, 'don_vi_ql': bb['unit'], 'vi_tri': '', 'ma_hieu': r['ma_hieu'], 'loai': r['loai'],
                     'cap_kv': r['cap_kv'], 'hieu': r['hieu'], 'kieu': r['kieu'], 'nam_sx': r['nam_sx'],
                     'so_seri': r['so_seri'], 'trang_thai': '', 'ngay_tn_gan_nhat': '', 'ngay_tn_tiep': ''}
                dung_cu[dc_id] = d
                by_key[key] = dc_id
                new_dc[dc_id] = d
            claimed.add(dc_id)
            d = dung_cu[dc_id]
            ngay = bb['ngay'].isoformat()
            if r['kq'] and ngay >= (d.get('ngay_tn_gan_nhat') or ''):
                tiep = bb['lan_sau'] or add_months(bb['ngay'], cycle.get(r['loai'], 12))
                d.update({'trang_thai': 'dang_dung' if r['kq'] == 'dat' else 'khong_dat', 'ngay_tn_gan_nhat': ngay,
                          'ngay_tn_tiep': tiep.isoformat() if r['kq'] == 'dat' else ''})
                if dc_id not in new_dc:
                    upd_dc[dc_id] = d
            kq_id = f'KQ-{bb_id[3:]}-{dc_id[3:]}'
            if any(k['id'] == kq_id for k in ket_qua):
                warnings.append(f'{bb["file"]}: {r["ma_hieu"]} xuất hiện 2 lần, giữ dòng đầu')
                continue
            ket_qua.append({
                'id': kq_id, 'bien_ban_id': bb_id, 'dung_cu_id': dc_id, 'kiem_tra_ngoai': r['ngoai'],
                'r_truoc': r['r_truoc'], 'r_sau': r['r_sau'], 'dien_ap_thoi_gian': r['dien_ap'],
                'dong_ro': r['dong_ro'], 'ket_qua': r['kq'], 'nguyen_nhan': r['nguyen_nhan'],
            })
        print(f'{len(bb["rows"]):3d} dòng  {bb["unit"]:<11} {bb["ngay"]}  {bb["file"]}')

    tables = {'DungCu': list(new_dc.values()) + list(upd_dc.values()), 'BienBan': bien_ban, 'KetQua': ket_qua}
    merged = {
        'DungCu': list(dung_cu.values()),
        'BienBan': base['tables']['BienBan'] + bien_ban,
        'KetQua': base['tables']['KetQua'] + ket_qua,
        'GiayCN': base['tables'].get('GiayCN', []),
    }
    n_ghep = sum(1 for r in report if r[0].startswith('Ghép'))
    warnings.insert(0, f'{n_ghep} dụng cụ ghép với mã cũ viết khác (xem file .chua_khop.csv), {len(new_dc)} dụng cụ mới (chưa có trong dữ liệu cũ), {len(upd_dc)} dụng cụ cập nhật lần thí nghiệm gần nhất')
    out = {'version': 1, 'nguon': 'PDF đã ban hành: ' + ', '.join(Path(f).name for f in sys.argv[3:]),
           'tao_luc': dt.datetime.now().isoformat(timespec='seconds'),
           'tables': tables, 'expected': compute_stats(merged), 'warnings': warnings}
    out_path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    with open(out_path.with_suffix('.chua_khop.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Xử lý', 'Đơn vị', 'Loại', 'Mã cũ (Excel)', 'Mã trong biên bản', 'File biên bản'])
        w.writerows(report)
    print(json.dumps({k: len(v) for k, v in tables.items()}, ensure_ascii=False), '| sau khi nạp:', json.dumps(out['expected']['ket_qua']))
    for x in warnings:
        print(' -', x)


if __name__ == '__main__':
    main()
