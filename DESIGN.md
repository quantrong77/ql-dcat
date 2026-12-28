# Giao diện "Tem kiểm định"

Mỗi con số trong phần mềm là một tấm tem kiểm định treo trên dụng cụ: thẻ trắng viền xanh EVN, lỗ xỏ dây, dải 12 tháng được bấm lỗ ở tháng có sự việc. Người quản lý đọc hạn và tình trạng như đọc tem trên găng, ủng, sào.

Đây là giao diện thứ hai, bên cạnh giao diện **Cổ điển** (mặc định). Quản trị chọn ở **Quản trị → Giao diện**; lựa chọn lưu ở bảng CauHinh (khóa `giao_dien`: `co_dien`, `tem` hoặc `mem`), máy chủ trả về trong kết quả `me`, và áp cho mọi người dùng.

Giao diện thứ ba, **Nổi mềm**, mô tả ở cuối tài liệu.

Cách các giao diện cùng chạy:

- `src/theme.js` gắn `data-theme` lên `<html>` và lưu lựa chọn vào localStorage để lần mở sau không nháy giao diện.
- Mọi luật trong `src/styles/tem.css` đều bắt đầu bằng `[data-theme="tem"]`; file nạp sau `src/styles/app.css`. Thêm luật mới vào tem.css phải giữ tiền tố này, nếu không sẽ lọt sang giao diện Cổ điển.
- Chỗ khác nhau về cấu trúc thì JavaScript hỏi `isTem()`: icon menu (`menuIcon` trong `nav.js`), nút tình trạng (`statusIcon`), ô số liệu và thứ tự khối trên Tổng quan (`kpiMarkup`, `render` trong `dashboard.js`).
- Màu tình trạng vẫn lấy chung từ `src/styles/tokens.css`.

## Màu

| Vai trò | Giá trị | Dùng cho |
|---|---|---|
| Mực tem, header | `--brand-900` #0b3c7a | Header, viền tem, tab đang mở, tên tem |
| Nền trang | `--ground` #f2f4f6 | Nền dưới thẻ, lòng lỗ xỏ dây |
| Thẻ | `--panel` #fff, viền `--card-line` #dbe3ec | Thẻ biểu đồ, bảng, khung nội dung |
| Cam an toàn | `--spark` #f29200 | **Chỉ** lỗ bấm tháng và việc quá hạn (viền tem quá hạn, khung cảnh báo hạn) |
| Nền cảnh báo | `--alert-bg` #fff8ef, chữ `--alert-ink` #7a3d00 | Tem và khung quá hạn |
| Tình trạng | `--st-*` (đạt xanh lá, không đạt đỏ, hư hỏng đỏ sẫm, chưa TN xám) | Giữ nguyên nghĩa cũ, luôn kèm chữ hoặc hình ký hiệu |
| Khẩu hiệu | nền #082c58, chữ vàng | Dải "An toàn để phát triển bền vững" dưới header |

## Chữ

- **Archivo** (độ rộng 70–82%): tiêu đề trang, tiêu đề thẻ, số trên tem (đậm 800, hẹp 70%), tên app trên header.
- **Be Vietnam Pro**: mọi chữ còn lại.
- **Barlow Condensed**: mã hiệu dụng cụ trong bảng (giữ như cũ).
- Không dùng chữ hoa toàn bộ cho nhãn, không nhãn nhỏ phía trên tiêu đề.

## Khung trang

- **Màn hình rộng (> 760px):** một dải header xanh gồm logo, tên app, các tab ngang (tab đang mở nền trắng), nút Đang nhập, Hướng dẫn, tài khoản. Dưới là dải khẩu hiệu. Khi đang mở một biên bản, thêm một dòng trắng ghi loại, đơn vị, ngày TN, trạng thái lưu. Dưới 1500px nút tài khoản chỉ còn avatar; dưới 1300px ẩn tên app và chữ "Đang nhập".
- **Điện thoại (≤ 760px):** header gọn (logo, tên trang, hướng dẫn, tài khoản), menu dưới 5 mục có icon nét 2px, các trang còn lại vào mục Thêm. Tiêu đề trong trang chỉ để trình đọc màn hình vì tên trang đã có trên header.
- Footer chạy hết bề ngang, dính đáy màn hình.

## Thành phần

- **Tem số liệu** (`.kpi.tag`, Tổng quan): viền 2px xanh, bo 10px, lỗ xỏ dây góc phải trên, tên, số lớn, ghi chú, dải 12 tháng ngăn bằng nét đứt. Tháng bấm lỗ nền cam; tháng hiện tại viền xanh. Tem quá hạn viền cam, nền cam nhạt. Trên điện thoại tem xếp 2 cột, dải tháng chỉ còn vạch (số tháng đọc qua nhãn cho trình đọc màn hình).
- **Ô đếm** (Thiết bị `.st-tile`, Kế hoạch `.kh-chip`): tem không có dải tháng, viền 2px xanh nhạt; đang chọn thì viền xanh đậm; ô quá hạn viền cam.
- **Thẻ nội dung**: một viền 1px, bo 10px, không bóng đổ, không thẻ lồng thẻ.
- **Nút tình trạng**: tròn phẳng một màu, hình ký hiệu bên trong khác nhau (dấu tích, đồng hồ, chấm than, dấu nhân…).
- **Thanh giá treo mũ**: giữ nguyên hình vẽ và ý nghĩa.

## Không làm

- Sọc màu một bên ở thẻ, ô, khung cảnh báo (dùng viền đều hoặc nền nhạt).
- Icon 3D, gradient, bóng đổ trang trí.
- Dùng cam cho thứ không phải hạn hoặc quá hạn.
- `transition: all`; hiệu ứng chạy khi người dùng chọn giảm chuyển động (dải khẩu hiệu đứng yên).

## Kiểm tra

- Không tràn ngang ở 1440px và 390px (mọi trang).
- Quét axe (`e2e/a11y.spec.js`) chạy cho cả ba giao diện, tương phản chữ đạt WCAG 2.1 AA.
- `e2e/giaodien.spec.js`: admin đổi giao diện, người dùng khác nhận đúng giao diện.
- `impeccable detect` không báo lỗi trên các file giao diện mới.
- Ảnh hướng dẫn (`docs/img`) chụp bằng dữ liệu giả: `npx playwright test --project=shots`.

# Giao diện "Nổi mềm" (Soft UI)

Khóa `mem`, luật nằm trong `src/styles/mem.css`, mọi luật bắt đầu bằng `[data-theme="mem"]`. Các quy tắc bóng đổ, header của phần "Tem kiểm định" ở trên không áp dụng cho giao diện này. Màu tình trạng, thuật ngữ, khẩu hiệu và ý nghĩa thanh giá treo mũ giữ nguyên.

Khi hai điều mâu thuẫn, chọn điều đứng trước:

1. Quá hạn lộ ra trước: thẻ Hạn thí nghiệm đứng đầu Tổng quan, viền cam 2px, nền cam nhạt.
2. Đọc được ngoài trời: header điện thoại vẫn xanh đậm, màn nhập kết quả hiện trường giữ phẳng.
3. Êm mắt: nổi và lõm chỉ để tách lớp, không thay viền hay chữ.

| Thành phần | Cách làm |
|---|---|
| Nền, thẻ, ô nhập và bảng | `--bg` #e7ebef, `--panel` #f3f6f8, `--inset` #fbfcfd |
| Thẻ, menu trái, ô đếm | Nổi (`--raise`), viền trong suốt để chế độ tương phản cao vẫn thấy khung |
| Ô nhập, mục menu và ô đếm đang chọn, rãnh tab | Lõm (`--press`); ô nhập **luôn có viền** `--line-strong` #74828f, tương phản từ 3:1 |
| Bảng, nhãn tình trạng | Phẳng |
| Icon | Nét 2px ở menu, tròn phẳng ở tình trạng (`flatIcons()` trong `theme.js`) |
| Focus | Vòng 3px `--focus` #0b63ce |

Không làm: thẻ nổi trong thẻ nổi, sọc màu một bên, gradient, dùng cam cho thứ không phải quá hạn, bỏ viền ô nhập.
