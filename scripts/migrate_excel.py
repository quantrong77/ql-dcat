"""Chuyển file Excel thống kê DCAT cũ thành file JSON để nạp vào hệ thống (Quản trị → Nạp dữ liệu).

Cách dùng:
    python scripts/migrate_excel.py "<đường dẫn .xlsx>" "<file .json đầu ra>"

File JSON chứa dữ liệu thật (tên kiểm định viên, đơn vị...), KHÔNG commit vào repo.
Đọc các sheet: DCAT(GUBTS), DM BBTN GUBT, DM BBKĐ Sào, DM Giấy CN Sào.
"""
import datetime as dt
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
LOAI = {
    'GĂNG CÁCH ĐIỆN': 'GANG', 'ỦNG CÁCH ĐIỆN': 'UNG', 'BÚT THỬ ĐIỆN': 'BUT',
    'SÀO CÁCH ĐIỆN': 'SAO_CD', 'SÀO THỬ ĐIỆN': 'SAO_TD', 'THẢM CÁCH ĐIỆN': 'THAM',
    'DÂY AN TOÀN': 'DAY_AT', 'GHẾ CÁCH ĐIỆN': 'GHE',
}
LOAI_BB = {'SAO_CD': 'BBKD_SAO', 'SAO_TD': 'BBKD_SAO', 'THAM': 'BBTN_THAM', 'DAY_AT': 'BBTN_DAY', 'GHE': 'BBTN_GHE'}


def clean(v):
    if v is None:
        return ''
    if isinstance(v, str):
        return re.sub(r'\s+', ' ', v).strip()
    return v


def iso(v):
    return v.strftime('%Y-%m-%d') if isinstance(v, dt.datetime) else ''


def norm_ma_hieu(v):
    return re.sub(r'\s*-\s*', '-', clean(str(v)))


def ket_qua_code(v):
    s = clean(v).lower()
    if not s:
        return ''
    return 'khong_dat' if s.startswith('không') else 'dat'


def short_hash(*parts):
    return hashlib.sha1('|'.join(parts).upper().encode('utf-8')).hexdigest()[:10]


def table_rows(ws, header_row):
    """Các dòng dữ liệu sau hàng tiêu đề (đánh số từ 1), bỏ dòng trống."""
    return [r for r in ws.iter_rows(min_row=header_row + 1, values_only=True) if any(c not in (None, '') for c in r)]


def compute_stats(tables):
    """Thống kê đối soát; backend (Import.js computeStats) tính đúng cùng công thức."""
    dc, kq = tables['DungCu'], tables['KetQua']
    tested = {r['dung_cu_id'] for r in kq}
    kq_count = Counter(r['ket_qua'] or 'trong' for r in kq)
    return {
        'bang': {k: len(v) for k, v in tables.items()},
        'loai': dict(sorted(Counter(r['loai'] for r in dc).items())),
        'don_vi': dict(sorted(Counter(r['don_vi_ql'] for r in dc).items())),
        'ket_qua': {
            'dat': kq_count.get('dat', 0),
            'khong_dat': kq_count.get('khong_dat', 0),
            'chua_tn': sum(1 for r in dc if r['id'] not in tested),
        },
    }


def migrate(xlsx_path):
    seed = json.loads((ROOT / 'seed' / 'don_vi.json').read_text(encoding='utf-8'))
    unit_by_name = {clean(d['ten_cu']): d['ten_viet_tat'] for d in seed['don_vi_ql']}
    unit_by_name.update({clean(d['ten']): d['ten_viet_tat'] for d in seed['don_vi_ql']})
    renamed = {clean(d['ten_cu']): d['ten'] for d in seed['don_vi_ql'] if clean(d['ten_cu']) != d['ten']}
    wb = openpyxl.load_workbook(xlsx_path, data_only=True, read_only=True)
    warnings = []

    def unit(name, where):
        ma = unit_by_name.get(clean(name))
        if not ma:
            raise SystemExit(f'Không nhận ra đơn vị "{name}" ({where}). Bổ sung vào seed/don_vi.json.')
        return ma

    # --- Danh mục biên bản: số BB, ngày ban hành, link file ---
    bb_info = {}
    tham_bb_by_unit = {}
    for r in table_rows(wb['DM BBTN GUBT'], 4):
        if not r[1]:
            continue
        ma = unit(r[2], 'DM BBTN GUBT')
        is_tham = bool(r[6]) and not any(r[3:6])
        bb_info[str(r[1])] = {'so_bb': clean(r[8]), 'ngay_ban_hanh': iso(r[9]), 'file': '', 'don_vi': ma,
                              'loai_bb': 'BBTN_THAM' if is_tham else 'BBTN_GUB'}
        if is_tham:
            tham_bb_by_unit[ma] = str(r[1])
    for r in table_rows(wb['DM BBKĐ Sào'], 4):
        if not r[1]:
            continue
        bb_info[str(r[1])] = {'so_bb': clean(r[4]), 'ngay_ban_hanh': iso(r[7]), 'file': clean(r[5]),
                              'don_vi': unit(r[2], 'DM BBKĐ Sào'), 'loai_bb': 'BBKD_SAO'}

    # --- Dụng cụ + kết quả ---
    dung_cu, ket_qua, bb_rows = [], [], defaultdict(list)
    seen = {}
    for i, r in enumerate(table_rows(wb['DCAT(GUBTS)'], 1), start=2):
        if not r[1]:
            continue
        ma_dv = unit(r[1], f'DCAT dòng {i}')
        loai = LOAI.get(clean(r[4]).upper())
        if not loai:
            raise SystemExit(f'Không nhận ra loại dụng cụ "{r[4]}" ở dòng {i}.')
        ma_hieu = norm_ma_hieu(r[3])
        if ma_hieu != clean(str(r[3])):
            warnings.append(f'Dòng {i}: chuẩn hóa mã hiệu "{clean(str(r[3]))}" → "{ma_hieu}"')
        dc_id = 'DC-' + short_hash(ma_dv, ma_hieu)
        if dc_id in seen:
            raise SystemExit(f'Trùng dụng cụ {ma_dv}/{ma_hieu} ở dòng {seen[dc_id]} và {i}.')
        seen[dc_id] = i
        kq = ket_qua_code(r[20])
        nam_sx = r[8]
        if isinstance(nam_sx, dt.datetime):
            warnings.append(f'Dòng {i}: năm SX là ngày {iso(nam_sx)}, lấy năm {nam_sx.year}')
            nam_sx = nam_sx.year
        dung_cu.append({
            'id': dc_id, 'don_vi_ql': ma_dv, 'vi_tri': renamed.get(clean(r[2]), clean(r[2])), 'ma_hieu': ma_hieu, 'loai': loai,
            'cap_kv': clean(r[5]), 'hieu': clean(r[6]), 'kieu': clean(r[7]), 'nam_sx': clean(nam_sx),
            'so_seri': clean(r[9]),
            'trang_thai': {'dat': 'dang_dung', 'khong_dat': 'khong_dat'}.get(kq, 'chua_tn'),
            'ngay_tn_gan_nhat': iso(r[11]) if kq else '', 'ngay_tn_tiep': iso(r[12]) if kq else '',
        })
        if not kq:
            continue
        bb_key = str(r[26]) if r[26] else (tham_bb_by_unit.get(ma_dv) if loai == 'THAM' else None)
        if not bb_key:
            warnings.append(f'Dòng {i}: có kết quả nhưng không có biên bản, chỉ nạp dụng cụ')
            continue
        if bb_key not in bb_info:
            warnings.append(f'Dòng {i}: biên bản {bb_key} không có trong danh mục BB')
        bb_rows[bb_key].append(r)
        ket_qua.append({
            'id': f'KQ-{bb_key}-{dc_id[3:]}', 'bien_ban_id': 'BB-' + bb_key, 'dung_cu_id': dc_id,
            'kiem_tra_ngoai': clean(r[15]), 'r_truoc': clean(r[16]), 'r_sau': clean(r[17]),
            'dien_ap_thoi_gian': clean(r[18]), 'dong_ro': clean(r[19]), 'ket_qua': kq, 'nguyen_nhan': clean(r[21]),
        })

    bien_ban = []
    for key, rows in sorted(bb_rows.items()):
        info = bb_info.get(key, {})
        units = {unit(r[1], 'BB ' + key) for r in rows}
        if len(units) > 1:
            warnings.append(f'Biên bản {key} gồm nhiều đơn vị: {sorted(units)}')
        loai_bb = info.get('loai_bb') or LOAI_BB.get(LOAI[clean(rows[0][4]).upper()], 'BBTN_GUB')
        for f, idx in (('nhiệt độ', 13), ('độ ẩm', 14)):
            if len({r[idx] for r in rows}) > 1:
                warnings.append(f'Biên bản {key}: {f} khác nhau giữa các dụng cụ, lấy giá trị đầu')
        so_bb = info.get('so_bb', '')
        bien_ban.append({
            'id': 'BB-' + key, 'so_bb': so_bb, 'loai_bb': loai_bb, 'don_vi_ql': sorted(units)[0], 'dot_id': '',
            'ngay_tn': min(iso(r[11]) for r in rows if r[11]), 'ngay_ban_hanh': info.get('ngay_ban_hanh', ''),
            'trang_thai': 'ban_hanh' if so_bb else 'nhap', 'nhiet_do': clean(rows[0][13]), 'do_am': clean(rows[0][14]),
            'ly_do': clean(rows[0][10]), 'nguoi_lap': clean(rows[0][23]), 'file_docx': '', 'file_pdf': info.get('file', ''),
            'nguon': 'excel',
        })
    for key in sorted(set(bb_info) - set(bb_rows)):
        warnings.append(f'Biên bản {key} ({bb_info[key]["so_bb"]}) trong danh mục nhưng không có dụng cụ nào')

    # --- Giấy chứng nhận kiểm định sào ---
    dc_by_key = {(d['don_vi_ql'], d['ma_hieu'].upper()): d for d in dung_cu}
    giay_cn = []
    for r in table_rows(wb['DM Giấy CN Sào'], 4):
        if not r[1] or ket_qua_code(r[6]) != 'dat':
            continue
        ma_dv = unit(r[1], 'DM Giấy CN Sào')
        d = dc_by_key.get((ma_dv, norm_ma_hieu(r[2]).upper()))
        if not d:
            warnings.append(f'Giấy CN: không tìm thấy sào {ma_dv}/{r[2]}')
            continue
        year = r[5].year if isinstance(r[5], dt.datetime) else ''
        giay_cn.append({
            'id': f'CN-{d["id"][3:]}-{year}', 'dung_cu_id': d['id'], 'bien_ban_id': 'BB-' + str(r[7]) if r[7] else '',
            'so_giay': '', 'hieu_luc_den': d['ngay_tn_tiep'], 'file_docx': clean(r[8]), 'file_pdf': '',
        })

    tables = {'DungCu': dung_cu, 'BienBan': bien_ban, 'KetQua': ket_qua, 'GiayCN': giay_cn}
    return {
        'version': 1, 'nguon': Path(xlsx_path).name,
        'tao_luc': dt.datetime.now().isoformat(timespec='seconds'),
        'tables': tables, 'expected': compute_stats(tables), 'warnings': warnings,
    }


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    out = migrate(sys.argv[1])
    Path(sys.argv[2]).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps(out['expected'], ensure_ascii=False, indent=1))
    print(f'{len(out["warnings"])} cảnh báo:')
    for w in out['warnings']:
        print(' -', w)


if __name__ == '__main__':
    main()
