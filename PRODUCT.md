# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Người quản lý DCAT** (Đội/Tổ quản lý vận hành đường dây và trạm biến áp, Truyền tải điện Lâm Đồng và Khánh Hòa): xem dụng cụ an toàn của đơn vị mình còn hạn hay không, đăng ký số lượng thí nghiệm trước mỗi đợt, báo bổ sung, hủy, đề xuất sửa biên bản nháp.
- **Người thí nghiệm, Kiểm định viên** (Trung tâm Sửa chữa, thí nghiệm điện 3): lập biên bản thí nghiệm, biên bản kiểm định sào, giấy chứng nhận kiểm định; nhập kết quả tại phòng thí nghiệm hoặc ngoài hiện trường trên điện thoại.
- **Quản trị**: người dùng, phân công, danh mục, chu kỳ, mẫu biên bản, nhắc hạn, duyệt đăng ký tài khoản.

Tất cả dùng tiếng Việt, đa số là kỹ sư, công nhân kỹ thuật ngành truyền tải điện; dùng máy tính văn phòng và điện thoại.

## Product Purpose

Quản lý thí nghiệm định kỳ dụng cụ an toàn (găng, ủng, bút thử điện, sào, thảm, ghế, dây an toàn, khóa) để không dụng cụ nào quá hạn thí nghiệm khi đem ra thao tác. Thành công: mọi dụng cụ đang dùng đều còn hạn; mỗi đợt thí nghiệm đăng ký, thí nghiệm, ban hành biên bản đúng hạn; tra được biên bản của từng dụng cụ bằng QR.

## Positioning

Gắn với quy trình thật của Công ty Truyền tải điện 3: chu kỳ theo loại (6 tháng, 1 năm, 2 năm, 3 năm), đợt thí nghiệm 1 và 2, biên bản theo mẫu DOCX của đơn vị, ký trên D-Office rồi nạp PDF, QR trên dụng cụ, dữ liệu trên Google Sheets/Drive của đơn vị.

## Operating Context

- Văn phòng đội/tổ: kiểm tra danh sách dụng cụ, đăng ký đợt, xem cảnh báo quá hạn, nhận email nhắc hạn.
- Phòng thí nghiệm và hiện trường (trạm, đường dây): nhập kết quả từng dụng cụ, thường trên điện thoại, có thể ngoài trời.
- Sau thí nghiệm: tải DOCX, ký trên D-Office, nạp PDF đã ký, lưu số và ngày biên bản.
- Báo cáo: xuất Excel thống kê theo đơn vị, loại, đợt, năm.

## Capabilities and Constraints

- Frontend Vite + JavaScript thuần, triển khai GitHub Pages; backend Google Apps Script; dữ liệu Google Sheets, file trên Google Drive; đăng nhập Google.
- Vai trò cộng dồn: Quản trị > Kiểm định viên > Người thí nghiệm > Người quản lý DCAT; phạm vi theo đơn vị.
- Trang: Tổng quan, Thiết bị (bảng và tủ dụng cụ), Kế hoạch (đến hạn, đợt và đăng ký), Ban hành (biên bản), Hiện trường (điện thoại), Tiêu chuẩn, Quản trị, Giới thiệu, Tra cứu QR, đăng nhập và đăng ký tài khoản.
- Thuật ngữ cố định: BBTN, BBKĐ, CNKĐ, DCAT, đợt thí nghiệm, đơn vị quản lý, đơn vị thí nghiệm, hạn thí nghiệm tiếp, quá hạn, sắp đến hạn.
- Điện thoại: thanh menu dưới 5 mục, bảng lọc dạng tấm trượt, danh sách gọn thay bảng (đã làm từ 1.19.0).

## Brand Commitments

- Tên phần mềm: **Quản lý, đăng ký thí nghiệm định kỳ DCAT**. Đơn vị: Trung tâm Sửa chữa, thí nghiệm điện 3; chân trang Công ty Truyền tải điện 3.
- Câu khẩu hiệu **"An toàn để phát triển bền vững"** chạy dưới header.
- Ảnh công nhân điện mặc đủ bảo hộ (ảnh người dùng cung cấp) trên màn đăng nhập.
- Ý nghĩa màu tình trạng giữ nguyên ở mọi trang: xanh lá đang dùng, vàng sắp đến hạn, cam quá hạn, đỏ không đạt, đỏ sẫm hư hỏng, xám xanh chưa thí nghiệm, xám đã hủy; luôn kèm icon và chữ.
- Spec yêu cầu "mã màu ngành điện". (Suy luận: xanh EVN và cam an toàn hiện dùng là cách hiểu đã được duyệt; có thể diễn giải lại trong bản làm mới nhưng không bỏ.)

## Evidence on Hand

- Dữ liệu thật trên Google Sheets của đơn vị (không đưa vào kho mã, không dùng trong ảnh hay bản mẫu). Ảnh hướng dẫn và bản mẫu dùng dữ liệu giả (example.com, mã giả).
- Mẫu biên bản DOCX của đơn vị, quy định 1713/NPT, TCVN 8084:2009.
- Không có số liệu, khách hàng hay lời khen nào để trích; không bịa.

## Product Principles

1. Hạn thí nghiệm là thông tin số một: dụng cụ quá hạn phải lộ ra trước mọi thứ khác.
2. Mỗi trang phục vụ một việc chính của một vai trò; không ép mọi trang vào cùng một khuôn.
3. Nhập liệu hiện trường phải nhanh và chịu được điện thoại, ngoài trời.
4. Đúng thuật ngữ và quy trình ngành; không thêm điều phần mềm không làm.

## Accessibility & Inclusion

WCAG 2.1 AA (kiểm tự động bằng axe trong e2e); màu tình trạng không bao giờ đứng một mình; tôn trọng chế độ giảm chuyển động.
