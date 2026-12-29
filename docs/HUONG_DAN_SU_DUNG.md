# Hướng dẫn sử dụng phần mềm Quản lý, đăng ký thí nghiệm định kỳ DCAT

Phần mềm dùng để quản lý dụng cụ an toàn (DCAT), lập và ban hành biên bản thí nghiệm (BBTN), biên bản kiểm định (BBKĐ) và giấy chứng nhận kiểm định (GCN) cho sào cách điện, theo dõi hạn thí nghiệm và xem thống kê.

Ảnh minh họa trong tài liệu dùng dữ liệu giả.

## 1. Vai trò và quyền

Mỗi người được Quản trị gán một hoặc nhiều vai trò. Vai trò cao hơn có toàn bộ quyền của vai trò thấp hơn.

| Vai trò | Được làm |
|---|---|
| Người quản lý DCAT (QLDCAT) | Xem dụng cụ, biên bản, thống kê của đơn vị mình; thêm, sửa thông tin dụng cụ của đơn vị mình; đăng ký dụng cụ cần thí nghiệm theo đợt (từng dụng cụ hoặc số lượng theo loại); đề xuất hiệu chỉnh biên bản nháp |
| Người thí nghiệm (NTN) | Thêm, sửa dụng cụ của các đơn vị được phân công; ghi biến động (hư hỏng, điều chuyển, cấp mới); gộp dụng cụ trùng; lập và ban hành BBTN (găng, ủng, bút thử điện, thảm, ghế, dây an toàn); nạp biên bản cũ |
| Kiểm định viên (KDV) | Thêm quyền lập BBKĐ sào cách điện và cấp GCN kiểm định |
| Quản trị (Admin) | Quản lý người dùng, phân công thí nghiệm, danh mục, chu kỳ thí nghiệm, mẫu biên bản, tiêu chuẩn, cài đặt nhắc hạn, nạp dữ liệu |

Người quản lý DCAT chỉ thấy dụng cụ của đơn vị được giao. Người thí nghiệm và kiểm định viên thấy các đơn vị mà đội thí nghiệm của mình được phân công.

## 2. Đăng nhập

Mở địa chỉ phần mềm, bấm **Đăng nhập bằng Google** và chọn tài khoản Google đã được Quản trị đăng ký.

![Màn hình đăng nhập](img/01-dang-nhap.png)

Màn đăng nhập có hình công nhân điện mặc đủ bảo hộ lao động và danh sách trang bị cần kiểm tra trước khi thao tác. Câu khẩu hiệu **"An toàn để phát triển bền vững"** chạy ngang dưới header, ở màn đăng nhập và ở mọi trang sau khi đăng nhập: mỗi lượt một dòng, chạy hết màn hình rồi mới chạy lại. Rê chuột vào thì chữ dừng; máy bật chế độ giảm chuyển động thì chữ đứng yên.

**Chưa có tài khoản?** Vẫn bấm **Đăng nhập bằng Google** và chọn email Google của bạn. Phần mềm báo email chưa có trong danh sách người dùng và hiện form **đăng ký**:

1. Nhập **họ tên**, chọn **vai trò đề nghị** (Người quản lý DCAT, Người thí nghiệm hoặc Kiểm định viên) và **đơn vị** (đơn vị quản lý hoặc đơn vị thí nghiệm, tùy vai trò). Điện thoại và ghi chú không bắt buộc.
2. Bấm **Gửi yêu cầu đăng ký**. Quản trị nhận email báo có yêu cầu mới.
3. Màn hình chuyển sang **Đang chờ duyệt**. Bấm **Sửa yêu cầu** nếu cần đổi thông tin.
4. Quản trị duyệt xong, bạn nhận email **"Tài khoản đã được duyệt"**. Bấm **Kiểm tra lại** (hoặc tải lại trang) để vào phần mềm.

Gửi yêu cầu không cấp quyền gì: chưa được duyệt thì không xem được dữ liệu. Không đăng ký được vai trò Quản trị. Nếu bị từ chối, bạn nhận email kèm lý do; đăng nhập lại để sửa và gửi lại.

![Form đăng ký tài khoản](img/33-dang-ky-tai-khoan.png)

![Yêu cầu đang chờ duyệt](img/34-dang-ky-cho-duyet.png)

Khi trang đang tải dữ liệu, phần mềm hiện khung xám giữ chỗ đúng hình bảng, ô số liệu hoặc biểu đồ sắp hiện, thay cho dòng chữ "Đang tải…".

Chân trang ghi **Công ty Truyền tải điện 3**, liên kết **Giới thiệu** và số phiên bản. Header và chân trang luôn cố định khi cuộn trang lên xuống trên máy tính. Trên điện thoại không có chân trang (tên công ty và phiên bản nằm ở mục **Thêm**), xem mục 2.2. Trang Giới thiệu tóm tắt các tính năng chính (bấm vào từng mục để mở trang đó), các vai trò người dùng và cách phần mềm lưu dữ liệu.

![Trang Giới thiệu](img/27-gioi-thieu.png)

Nếu báo "Tài khoản … đã bị khóa" hoặc "chưa được gán vai trò", liên hệ Quản trị. Khi phiên đăng nhập Google hết hạn, phần mềm yêu cầu đăng nhập lại.

Thanh menu gồm: Tổng quan, Thiết bị, Kế hoạch, Ban hành, Hiện trường, Tiêu chuẩn và Quản trị (chỉ Quản trị thấy). Mỗi mục có icon riêng. Trên điện thoại, menu nằm ở cuối màn hình và chỉ có 5 mục: Tổng quan, Thiết bị, Kế hoạch, Hiện trường, **Thêm** (xem mục 2.2).

**Ô chọn đơn vị** ở mọi trang (lọc, thêm dụng cụ, điều chuyển, nạp biên bản cũ, đăng ký tài khoản, Quản trị) cho gõ để tìm khi có từ 6 đơn vị trở lên: bấm vào ô rồi gõ một phần tên, mã hoặc khối, không cần dấu, ví dụ *lam ha*, *tba*. Chọn bằng chuột, hoặc phím mũi tên và **Enter**. Xóa hết chữ trong ô lọc là xem lại tất cả đơn vị.

**Màu tình trạng dụng cụ** dùng giống nhau ở mọi trang (ô thống kê, bảng, tủ dụng cụ, chi tiết, Kế hoạch, Tổng quan). Mỗi màu luôn có icon và chữ đi kèm:

| Màu | Tình trạng | Khi nào |
|---|---|---|
| Xanh lá | Đang sử dụng | Đạt, còn hạn thí nghiệm trên 30 ngày |
| Vàng | Sắp đến hạn | Còn 0–30 ngày tới ngày thí nghiệm tiếp theo |
| Cam | Quá hạn thí nghiệm | Đã qua ngày thí nghiệm tiếp theo |
| Đỏ | Không đạt | Kết quả thí nghiệm lần gần nhất không đạt |
| Đỏ sẫm | Hư hỏng | Đã ghi nhận hư hỏng |
| Xám xanh | Chưa thí nghiệm | Chưa có ngày thí nghiệm |
| Xám | Đã hủy | Đã hủy khỏi danh sách |

Một dụng cụ chỉ có một màu, xét theo thứ tự: đã hủy, hư hỏng, không đạt, chưa thí nghiệm, quá hạn, sắp đến hạn, còn hạn. Ví dụ: dụng cụ không đạt mà cũng quá hạn vẫn hiện đỏ.

### 2.1. Thanh header

Thanh trên cùng của mọi trang:

- **Bên trái**: ở các trang Thiết bị, Kế hoạch, Hiện trường, Ban hành là **quy trình thí nghiệm 4 bước** theo đúng thứ tự tab. Bước đang mở được tô đậm, dòng dưới ghi việc cần làm ở bước đó; bấm một bước để sang trang của bước ấy. Trên điện thoại chỉ hiện dòng "Bước 3/4". Các trang khác hiện tên trang. Kèm theo là phạm vi của bạn. Khi đang mở một biên bản, chỗ này hiện loại biên bản, đơn vị, ngày thí nghiệm và nhãn trạng thái lưu: **Đã lưu 10:42** (xanh), **Có thay đổi chưa lưu** (vàng), **Đang lưu…**.
- **Đang nhập**: số biên bản nháp trong phạm vi của bạn. Bấm vào để xem từng biên bản (đơn vị, số dụng cụ đã nhập kết quả, lần cập nhật cuối, người lập) và mở lại để nhập tiếp.
- **Nút ?**: mở mục hướng dẫn của trang đang xem, quy trình ban hành hoặc câu hỏi thường gặp trong một khung ngay trên trang (không rời trang, dữ liệu đang nhập giữ nguyên); **Hướng dẫn sử dụng đầy đủ** mở trang hướng dẫn trong phần mềm, có mục lục bên trái (trên điện thoại là nút **Mục lục** gập lại), bấm mục nào thì tới ngay mục đó.
- **Thẻ tài khoản** (chữ viết tắt tên, chấm xanh là đang kết nối): bấm vào để xem email, vai trò, đơn vị, phạm vi, thời gian còn lại của phiên đăng nhập và nút **Đăng xuất**.

![Thanh header: danh sách biên bản đang nhập](img/18-header-dang-nhap.png)

![Thanh header: hướng dẫn sử dụng](img/19-header-huong-dan.png)

Các bảng có nền xen kẽ dòng chẵn, lẻ để dễ dò theo hàng; dòng đang rê chuột đậm hơn, dòng không đạt có nền đỏ nhạt.

Khi cuộn xuống ở bất kỳ trang nào, góc dưới bên phải hiện nút tròn **Về đầu trang** (mũi tên lên). Bấm để quay lại đầu trang. Trên điện thoại nút nằm ngay trên thanh menu dưới.

Trên điện thoại, header thu gọn còn tên trang (hoặc đơn vị của biên bản đang mở) kèm trạng thái lưu, nút ? và ảnh tài khoản; không có dải khẩu hiệu. Ngay dưới header là dải **n biên bản đang nhập**, chạm để chuyển biên bản. Hướng dẫn và tài khoản mở thành bảng từ dưới màn hình lên.

![Tài khoản trên điện thoại](img/20-dien-thoai-tai-khoan.png)

### 2.2. Giao diện trên điện thoại

Khi màn hình rộng từ 760 px trở xuống (điện thoại, máy tính bảng dựng đứng), phần mềm chuyển sang giao diện riêng cho điện thoại. Máy tính và máy tính bảng nằm ngang vẫn giữ giao diện như mục 2.1.

- **Thanh menu dưới 5 mục**: Tổng quan, Thiết bị, Kế hoạch, Hiện trường, **Thêm**. Mục Thêm chứa Ban hành biên bản, Tiêu chuẩn, Quản trị (chỉ Quản trị thấy), Hướng dẫn sử dụng, Giới thiệu, nút **Đăng xuất**, tên công ty và số phiên bản. Khi đang ở một trang trong mục Thêm, nút Thêm được tô sáng.
- **Tìm kiếm và nút Lọc**: các trang Thiết bị, Kế hoạch, Ban hành, Hiện trường và Tổng quan chỉ để ô tìm kiếm và nút **Lọc** (số nhỏ trên nút là số bộ lọc đang chọn). Chạm **Lọc** để mở bảng lọc từ dưới lên; danh sách đổi ngay khi chọn. Bấm **Xem n dụng cụ** (hoặc chạm ra ngoài, phím Esc) để đóng; **Xóa lọc** đưa các bộ lọc về mặc định.
- **Hàng chip tình trạng**: các ô thống kê ở Thiết bị và các mức hạn ở Kế hoạch thành một hàng nút kèm số lượng, vuốt ngang để xem hết, chạm để lọc, chạm lại để bỏ lọc.
- **Danh sách dòng gọn**: mỗi dụng cụ (hoặc biên bản, người dùng) là một dòng. Bên trái là chấm màu tình trạng, mã hiệu, loại và cấp điện áp; bên phải là tình trạng (ví dụ *Quá 22 ngày*) và ngày hạn. Chạm vào dòng để mở chi tiết. Danh sách nhóm theo đơn vị.
- **Tổng quan**: các chỉ số xếp 3 cột; mỗi biểu đồ gập lại thành một dòng, chạm để mở.

![Thiết bị trên điện thoại](img/29-dien-thoai-thiet-bi.png)

![Bảng lọc trên điện thoại](img/30-dien-thoai-bo-loc.png)

![Mục Thêm trên điện thoại](img/31-dien-thoai-them.png)

### 2.3. Biết app đang xử lý

Bấm một nút phải chờ máy chủ thì nút đó hiện vòng xoay, và đầu màn hình hiện **Đang lưu…** hoặc **Đang tải…**. Lưu xong hiện **Đã xong**; không lưu được thì hiện lý do. Trong lúc chờ, không bấm lại và không đóng trang.

## 3. Tổng quan và thống kê

Trang **Tổng quan** (giao diện Cổ điển) mở đầu bằng thanh giá treo mũ, rồi đến cảnh báo hạn và các ô số liệu. Ở giao diện **Tem kiểm định** (Quản trị chọn, xem 9.8), trang mở đầu bằng **số liệu tổng hợp**, trình bày như những tấm tem kiểm định: tổng dụng cụ, đạt (kèm tỷ lệ đạt trên tổng số), không đạt, hư hỏng, chưa thí nghiệm và quá hạn thí nghiệm. Ô **Đạt** tính theo kết quả thí nghiệm. Dưới mỗi tem là dải 12 tháng của năm nay: tháng tô cam là tháng có sự việc (có thí nghiệm, có kết quả không đạt, ghi nhận hư hỏng, hoặc hết hạn với tem quá hạn); tháng hiện tại có viền xanh. Tem quá hạn viền cam khi còn dụng cụ quá hạn. Bộ lọc khối, đơn vị, kỳ tính kết quả nằm ngay trên các tem.

**Thanh giá treo mũ** cho biết tiến độ của đợt thí nghiệm đang diễn ra theo từng đơn vị. Mỗi khối (Truyền tải điện Lâm Đồng, Khánh Hòa) là một thanh giá; mỗi đơn vị có dụng cụ là một chiếc mũ treo trên đó:

- **Mũ vàng**: đơn vị đã có biên bản ban hành trong đợt.
- **Mũ trắng viền vàng**: đơn vị đang có biên bản nháp.
- **Mũ viền nét đứt**: đơn vị chưa có biên bản trong đợt.
- **Dấu cam "!" trên mũ**: đơn vị còn dụng cụ quá hạn thí nghiệm.

Dưới mũ là loại đơn vị (ĐZ, TBA 500, TTLĐ…), địa danh và số dụng cụ. Rê chuột vào mũ để xem chi tiết; bấm vào mũ để mở danh sách thiết bị của đơn vị. Không có đợt nào đang diễn ra thì thanh giá hiện đợt gần nhất; chưa lập đợt nào thì tính theo cả năm.

Tiếp theo là cảnh báo dụng cụ quá hạn hoặc sắp đến hạn: bấm mã hiệu một dụng cụ trong danh sách để mở thẳng chi tiết dụng cụ đó ở trang Thiết bị. Sau đó là các biểu đồ. Ở giao diện Cổ điển, các ô số liệu gồm tổng dụng cụ, đạt, không đạt, hư hỏng, chưa thí nghiệm và tỷ lệ đạt.

![Trang Tổng quan](img/02-tong-quan.png)

Biểu đồ đầu tiên là **Tiến độ thí nghiệm theo đợt, năm**. Chọn kỳ ở ô **Kỳ** ngay trong khung: từng đợt thí nghiệm (Đợt 1, Đợt 2… lập ở Kế hoạch → Đợt thí nghiệm) hoặc từng năm. Mặc định là đợt đang diễn ra; chưa lập đợt thì là năm nay. Sang năm mới hoặc có đợt mới, ô Kỳ tự thêm lựa chọn, không cần làm gì.

Mỗi loại dụng cụ một dòng, kèm chu kỳ của loại (găng, ủng, bút, dây, khóa 6 tháng; sào 1 năm; thảm 2 năm; ghế 3 năm):

- **Phải thí nghiệm**: dụng cụ đến hạn trong kỳ (lần thí nghiệm trước kỳ + chu kỳ ≤ ngày cuối kỳ), chưa từng thí nghiệm, hoặc đã thí nghiệm trong kỳ. Dụng cụ đã ghi hư hỏng trước kỳ không tính.
- **Đã thí nghiệm / Đạt / Không đạt**: theo biên bản đã ban hành có ngày thí nghiệm trong kỳ, lấy kết quả lần cuối trong kỳ.
- **Chưa thí nghiệm** = Phải thí nghiệm − Đã thí nghiệm. **Hoàn thành** = Đã / Phải.
- Mỗi dụng cụ chỉ đếm một lần. Cột **Lượt thí nghiệm** đếm số lần: găng thí nghiệm 2 lần trong năm thì ghi 2 lượt. Thảm, ghế chỉ hiện trong năm (hoặc đợt) chúng đến hạn.

![Tiến độ thí nghiệm theo đợt, năm](img/32-tong-quan-tien-do.png)

Bên dưới là các biểu đồ: tình trạng theo đơn vị và theo loại dụng cụ, nguyên nhân không đạt, kết quả theo tháng, các bảng loại × đơn vị và danh sách không đạt. Rê chuột (hoặc chạm) vào thanh để xem số liệu; bấm **Xem bảng số liệu** dưới mỗi biểu đồ để xem dạng bảng.

![Biểu đồ trên trang Tổng quan](img/03-tong-quan-bieu-do.png)

Cách dùng bộ lọc:

- **Khối**: Truyền tải điện Lâm Đồng hoặc Khánh Hòa.
- **Đơn vị**: một đơn vị quản lý.
- **Kỳ**: "Lần thí nghiệm gần nhất" (kết quả mới nhất của từng dụng cụ), "Mọi lần thí nghiệm" hoặc một năm.

Bấm **Xuất Excel** để lưu báo cáo gồm 9 sheet theo bộ lọc đang chọn (sheet **Tiến độ đợt, năm** theo kỳ đang chọn trong khung tiến độ). Trình duyệt mở hộp thoại để chọn thư mục lưu (Chrome, Edge); trình duyệt khác tải về thư mục Tải xuống.

Tỷ lệ đạt = số dụng cụ đạt / tổng số dụng cụ, giống cách tính trong file Excel thống kê cũ.

## 4. Thiết bị

Trang **Thiết bị** liệt kê dụng cụ theo đơn vị. Có thể tìm theo mã hiệu, lọc theo loại và trạng thái (Đạt, Không đạt, Hư hỏng, Chưa thí nghiệm, Quá hạn). Nhập **Từ ngày**, **Đến ngày** để lọc theo lần thí nghiệm gần nhất hoặc theo hạn thí nghiệm tiếp theo (cách nhập ngày: mục 6).

![Danh sách thiết bị](img/04-thiet-bi.png)

Bấm vào một dụng cụ để xem chi tiết: thông tin, lịch sử thí nghiệm (kèm liên kết biên bản), lịch sử thay đổi.

![Chi tiết thiết bị](img/05-thiet-bi-chi-tiet.png)

### 4.1. Tủ dụng cụ

Khi chọn một **Đơn vị**, trang hiện **Tủ dụng cụ** của đơn vị đó. Nút **Tủ dụng cụ | Bảng** chuyển qua lại với bảng danh sách.

- Mỗi loại dụng cụ một kệ riêng (găng, ủng, bút thử điện, dây an toàn, khóa chống ngã, thảm, ghế…), theo thứ tự trong danh mục loại. Mỗi loại sào có một khoang cao riêng bên phải.
- Đầu kệ ghi tên loại và số lượng (ví dụ "6 cái"), bên phải là số theo tình trạng kèm icon: còn hạn, sắp đến hạn, quá hạn, không đạt, hư hỏng, chưa thí nghiệm. Rê chuột vào từng số để xem tên tình trạng.
- Mỗi dụng cụ có hình theo loại, thẻ mã hiệu, đèn màu tình trạng theo bảng màu ở mục 2 (xanh: đang sử dụng; vàng: đến hạn trong 30 ngày; cam: quá hạn; đỏ: không đạt; đỏ sẫm: hư hỏng; xám: chưa thí nghiệm) và nhãn biên bản **BBTN** hoặc **BBKĐ** (chưa có biên bản thì ghi "Chưa có BB").
- Các ô thống kê, ô tìm kiếm và bộ lọc phía trên áp dụng cho cả tủ.
- Bấm một dụng cụ để mở chi tiết: hình dụng cụ, hạn thí nghiệm tiếp (số ngày còn lại hoặc quá hạn, theo chu kỳ của loại), thông số, các biên bản và giấy chứng nhận. Đóng khung chi tiết bằng nút **X** ở góc phải hoặc phím Esc.

![Tủ dụng cụ của đơn vị](img/24-thiet-bi-tu.png)

![Chi tiết dụng cụ trong tủ](img/25-thiet-bi-tu-chi-tiet.png)

Người quản lý DCAT (với đơn vị mình), người thí nghiệm (với các đơn vị được phân công) và Quản trị (mọi đơn vị) có các thao tác:

- **Thêm dụng cụ**: nhập mã hiệu, loại, đơn vị, thông số (cấp điện áp, chiều dài…). Đang lọc theo đơn vị nào thì ô **Đơn vị** hiện sẵn đơn vị đó. Thêm mới được ghi tự động là biến động "Cấp mới".
- **Sửa thông tin**: chỉnh thông tin dụng cụ. Mục **Lịch sử thay đổi** trong chi tiết ghi lại từng lần sửa: ngày, người ghi, giá trị cũ và mới (ví dụ *Số seri: A12 → A15*), cùng các lần đổi mã, điều chuyển, hư hỏng, hủy và gộp. Các lần sửa trước phiên bản 1.32.0 không có chi tiết này, trừ đổi mã hiệu.
- **Đổi mã hiệu**: đặt mã mới cho dụng cụ khi cần. Lịch sử và hạn thí nghiệm giữ nguyên, danh sách đăng ký thí nghiệm đổi theo mã mới. Mã cũ hiện ở dòng **Mã cũ** trong chi tiết và vẫn tìm được. Khi nạp biên bản cũ hoặc file đăng ký còn ghi mã cũ, phần mềm nhận đúng dụng cụ, không tạo thêm dòng mới.

Người thí nghiệm trở lên còn ghi được:

- **Biến động**: trong trang chi tiết, chọn **Báo hư hỏng**, **Điều chuyển** (sang đơn vị khác), **Hủy dụng cụ** hoặc **Đưa lại sử dụng**, nhập ngày và ghi chú. Dụng cụ hư hỏng được tính vào thống kê hư hỏng.
- **Gộp dụng cụ trùng**: dùng khi một dụng cụ có hai mã, xem mục 4.2.
- **Xóa dụng cụ ghi nhầm** (người thí nghiệm trở lên): dùng cho mã không có ngoài thực tế, ví dụ đọc nhầm từ biên bản cũ. Đối chiếu bản đã ký, nhập lý do rồi xác nhận; mã và kết quả ghi nhầm bị xóa hẳn, nội dung đã xóa được lưu trong nhật ký hệ thống. Phần mềm không cho xóa khi dụng cụ có trong từ hai biên bản trở lên, có trong biên bản lập trong phần mềm, đã có giấy chứng nhận, đang được đăng ký thí nghiệm, hoặc đã có điều chuyển, hư hỏng, hủy, gộp. Dụng cụ có thật nhưng không dùng nữa thì chọn **Hủy dụng cụ**.

### 4.2. Gộp dụng cụ trùng

Khi dụng cụ được đổi mã hiệu rồi thí nghiệm lại theo mã mới, danh sách có thể có hai dòng cho cùng một dụng cụ: mã cũ báo quá hạn, mã mới còn hạn. Người thí nghiệm trở lên gộp hai dòng thành một:

1. Mở chi tiết một trong hai mã, bấm **Gộp dụng cụ trùng**.
2. Chọn mã kia trong danh sách. Danh sách gồm dụng cụ cùng đơn vị, cùng loại, kể cả dụng cụ đã hủy; dụng cụ cùng số seri xếp trước.
3. Chọn **Mã hiệu giữ lại**. Phần mềm chọn sẵn mã có lần thí nghiệm mới hơn.
4. Xem phần **Sau khi gộp** (hạn thí nghiệm, trạng thái, số kết quả được chuyển), đánh dấu xác nhận rồi bấm **Gộp dụng cụ**.

Kết quả thí nghiệm, giấy chứng nhận, biến động và đăng ký thí nghiệm của mã cũ chuyển sang mã giữ lại. Hạn lấy theo lần thí nghiệm mới nhất, mã cũ không còn trong danh sách và không tính là hủy. Mã cũ được ghi trong mục Lịch sử thay đổi.

![Màn hình Rà dụng cụ nghi đổi mã](img/39-ra-doi-ma.png)

**Có nhiều dụng cụ báo quá hạn do đổi mã?** Bấm **Rà dụng cụ nghi đổi mã** ở thẻ Hạn thí nghiệm (Tổng quan), trang Thiết bị hoặc trang Kế hoạch. Màn hình này liệt kê mọi dụng cụ quá hạn trong phạm vi của bạn:

- **Có mã nghi trùng**: bên cạnh mã cũ là các mã có thể là mã mới, kèm điểm giống và khác (số seri, năm sản xuất, hiệu, kiểu, cấp điện áp, số cuối của mã). Mã trùng số seri đứng đầu. Bấm **Gộp với mã này**, xem trước kết quả, xác nhận rồi gộp. Gộp xong, dụng cụ tự rời danh sách.
- **Chưa thấy mã mới**: biên bản thí nghiệm mới có thể chưa nạp. Bấm **Đổi mã hiệu** rồi nạp biên bản đã ký (mục 6.8), hoặc đưa dụng cụ đi thí nghiệm.
- Bấm vào **mã hiệu bất kỳ** để mở chi tiết và làm mọi thao tác như ở trang Thiết bị: sửa thông tin, đổi mã, điều chuyển, báo hư hỏng, hủy, gộp. Lưu xong danh sách tự tính lại, ví dụ bổ sung số seri thì gợi ý chính xác hơn.

Phần mềm chỉ gợi ý mã cùng đơn vị, cùng loại, thí nghiệm sau mã cũ. Mã khác số seri, mã từng nằm chung biên bản với mã cũ và mã đã thí nghiệm từ khi mã cũ còn dùng bị loại. Người quản lý DCAT xem và sửa thông tin được, việc gộp cần người thí nghiệm trở lên.

- Gộp xong **không tách lại được**. Nếu phần mềm cảnh báo số seri, năm sản xuất hoặc thông số khác nhau, kiểm tra dụng cụ thật trước khi gộp.
- **Hai mã cùng có trong một biên bản** thường là hai dụng cụ khác nhau. Nếu là một dụng cụ bị ghi hai lần (ví dụ file Excel cũ và bản đã ký gõ mã khác nhau), mở bản đã ký để đối chiếu, đánh dấu thêm ô xác nhận **một dụng cụ bị ghi hai lần** rồi gộp. Phần mềm giữ một dòng kết quả, bỏ dòng ghi trùng và ghi vào Lịch sử thay đổi. Phần mềm vẫn không cho gộp khi hai dòng khác nhau về kết luận, dòng rò hoặc điện trở cách điện, khi cả hai mã đã có giấy chứng nhận theo biên bản đó, hoặc khi biên bản được lập trong phần mềm.
- Nếu dụng cụ chỉ có một dòng mang mã cũ thì không cần gộp: bấm **Đổi mã hiệu**, rồi lập hoặc nạp biên bản thí nghiệm mới.

## 5. Kế hoạch thí nghiệm

### 5.1. Dụng cụ đến hạn

Tab **Dụng cụ đến hạn** chia dụng cụ thành các nhóm Quá hạn, Gấp đến hạn, Còn thời gian và Chưa có ngày thí nghiệm. Hạn tính theo chu kỳ của từng loại (Danh mục → Loại dụng cụ). Lọc được theo đơn vị, loại và khoảng ngày đến hạn (**Hạn từ ngày**, **Hạn đến ngày**; cách nhập ngày: mục 6). Chỉ nhập Hạn đến ngày thì danh sách gồm cả dụng cụ chưa có ngày thí nghiệm.

**Ghi lý do quá hạn:** dòng dụng cụ quá hạn có cột **Lý do quá hạn**. Bấm **Ghi lý do**, chọn lý do thường gặp hoặc tự nhập, rồi **Lưu lý do**. Người quản lý DCAT ghi cho đơn vị mình, người thí nghiệm ghi cho các đơn vị được phân công. Cũng ghi được trong chi tiết dụng cụ và ở màn hình Rà dụng cụ nghi đổi mã; lý do hiện thêm ở thẻ Hạn thí nghiệm (Tổng quan) và trong email nhắc hạn. Muốn sửa hoặc xóa, bấm **Sửa lý do** (để trống rồi lưu là xóa). Ghi lý do không làm đổi hạn, dụng cụ vẫn tính là quá hạn. Khi có kết quả thí nghiệm mới, lý do tự hết hiệu lực; mọi lần ghi vẫn lưu trong **Lịch sử thay đổi**.

![Dụng cụ đến hạn](img/06-ke-hoach-den-han.png)

### 5.2. Đợt thí nghiệm và đăng ký

Ở tab **Đợt thí nghiệm và đăng ký**, người thí nghiệm tạo **đợt thí nghiệm** với ngày bắt đầu, ngày kết thúc và **hạn đăng ký**.

Người quản lý DCAT mở đợt (bấm **Đăng ký**) và thấy thẻ của đơn vị mình; Quản trị thấy thẻ của mọi đơn vị. Đăng ký đến hết hạn đăng ký của đợt; người thí nghiệm và Quản trị bổ sung được cả sau hạn.

**Đăng ký từng dụng cụ** (khuyên dùng). Trong thẻ đơn vị, mục **Dụng cụ đăng ký**:

1. Bấm **Thêm dụng cụ vào đăng ký**.
2. Gõ **Mã dụng cụ**. Danh sách gợi ý các dụng cụ của đơn vị chưa có trong đợt.
   - Mã đã có trong Thiết bị (không phân biệt chữ hoa, thường): phần mềm điền sẵn loại, tên, hiệu - kiểu, năm sản xuất, số chế tạo.
   - Mã mới: chọn **Loại**, nhập thêm thông tin nếu có. Bấm thêm xong, dụng cụ có luôn trong Thiết bị với trạng thái "Chưa thí nghiệm" (ghi biến động "Cấp mới").
3. Bấm **Thêm vào đăng ký**. Biểu mẫu vẫn mở, giữ loại vừa chọn, để nhập tiếp dụng cụ khác; bấm **Đóng** khi xong.
4. Dụng cụ đăng ký nhầm: bấm **Bỏ** ở dòng đó. Dụng cụ chỉ ra khỏi danh sách của đợt, vẫn còn trong Thiết bị.

Loại đã có dụng cụ trong danh sách thì ô **Số lượng thí nghiệm** tự bằng số dụng cụ (ghi "theo danh sách", không sửa tay).

**Đăng ký số lượng theo loại**. Với các loại chưa liệt kê từng dụng cụ, nhập số lượng thí nghiệm, số bổ sung mới, số hủy sau đợt rồi bấm **Lưu đăng ký**. Phần mềm gợi ý sẵn số dụng cụ sẽ đến hạn trong đợt.

![Đăng ký dụng cụ cho đợt thí nghiệm](img/07-ke-hoach-dang-ky.png)

Người thí nghiệm xem mục **Tổng đăng ký** của các đơn vị để chuẩn bị đợt.

### 5.3. Đăng ký theo danh sách dụng cụ (file Excel)

Ngoài cách nhập số lượng theo loại, các đơn vị có thể đăng ký **từng dụng cụ** bằng file Excel. Mở đợt, ở mục **Danh sách dụng cụ đăng ký**:

1. Bấm **Tải mẫu đăng ký**. File mẫu có các cột: STT, Đơn vị quản lý, Loại dụng cụ, Mã dụng cụ, Tên dụng cụ, Hiệu - kiểu, Năm sản xuất, Số chế tạo, Ngày đăng ký, Ghi chú. Đơn vị và loại chọn trong danh sách (lấy theo Danh mục hiện tại); sheet **Hướng dẫn** ghi cách điền.
2. Đơn vị điền mỗi dòng một dụng cụ.
   - **Mã dụng cụ** bắt buộc.
   - **Hiệu - kiểu** ghi dạng "Salisbury - E011B".
   - **Năm sản xuất** ghi dạng 2022 hoặc 11-2019.
   - **Ngày đăng ký** ghi ngày/tháng/năm; để trống thì lấy ngày nạp.
3. Bấm **Nạp file đăng ký**, chọn file (.xlsx). Phần mềm cho xem trước:
   - bao nhiêu dụng cụ hợp lệ;
   - bao nhiêu dụng cụ mới sẽ thêm vào Thiết bị;
   - bao nhiêu dụng cụ đã có được cập nhật thông tin;
   - các dòng lỗi, ghi số dòng trong Excel và lý do. Ví dụ: đơn vị không có trong danh mục hoặc ngoài phạm vi của bạn, thiếu mã, trùng mã, mã đã có nhưng khác loại.

   Còn lỗi thì sửa file rồi chọn lại.
4. Bấm **Nạp … dụng cụ vào đợt**. Phần mềm:
   - thêm hoặc cập nhật dụng cụ trong Thiết bị. Dụng cụ mới có trạng thái "Chưa thí nghiệm".
   - thay danh sách đăng ký của các đơn vị có trong file. Đơn vị không có trong file giữ nguyên.
   - tính lại cột **Số lượng thí nghiệm** theo loại. Cột Bổ sung mới, Hủy sau đợt, Ghi chú đã nhập giữ nguyên.
5. Bấm **Xuất Excel danh sách** để lấy danh sách tổng hợp của đợt: cùng các cột như file mẫu, sắp theo đơn vị, loại, mã, cuối file có tổng hợp theo loại và theo đơn vị. File xuất ra nạp lại được.

Mọi người xem được danh sách và tải mẫu trong phạm vi đơn vị của mình. Người quản lý DCAT nạp được file cho đơn vị mình (dòng của đơn vị khác bị báo lỗi); Quản trị nạp được cho mọi đơn vị. Nạp file thay toàn bộ danh sách của đơn vị có trong file, kể cả dụng cụ đã thêm từng cái.

## 6. Ban hành biên bản

Quy trình một biên bản:

1. Người thí nghiệm lập biên bản nháp.
2. Người thí nghiệm nhập kết quả.
3. Người quản lý DCAT xem và đề xuất hiệu chỉnh (nếu cần).
4. Người thí nghiệm bấm Hoàn tất.
5. Biên bản được ký trên D-Office.
6. Người thí nghiệm nạp PDF đã ký.
7. Phần mềm lưu số và ngày ban hành.

**Lọc biên bản theo khoảng ngày:** ở danh sách biên bản, nhập **Từ ngày**, **Đến ngày** để chỉ xem biên bản của một đợt ban hành (điện thoại: bấm **Lọc**). Gõ tay dạng *05/03/2026* (gõ *5/3* hoặc *05032026* cũng được, thiếu năm thì lấy năm nay) hoặc bấm biểu tượng lịch để chọn. Nhập một ô cũng lọc được; tính cả ngày đầu và ngày cuối. Khoảng ngày tính theo **Ngày ban hành**; muốn lọc theo ngày thí nghiệm thì đổi ở ô **Khoảng ngày tính theo**. Bản nháp và biên bản chờ ký chưa có ngày ban hành nên không hiện khi lọc theo ngày ban hành. Bộ lọc được giữ khi mở một biên bản rồi quay lại; bấm **Xóa khoảng ngày** để xem lại tất cả.

### 6.1. Lập biên bản nháp

Vào **Ban hành** → **Lập biên bản mới**. Chọn loại biên bản (BBTN găng/ủng/bút, thảm, ghế, dây an toàn; BBKĐ sào), đơn vị, ngày thí nghiệm. Ô **Đơn vị quản lý** vừa tìm vừa chọn: bấm vào ô (hoặc mũi tên bên phải) để mở danh sách đơn vị chia theo khối Lâm Đồng, Khánh Hòa; hoặc gõ vài chữ (không cần dấu, tìm cả tên khối, ví dụ *lam ha*, *khanh hoa*) để danh sách chỉ còn các đơn vị khớp. Bấm vào đơn vị, hoặc dùng mũi tên lên/xuống rồi Enter để chọn. Gõ khớp đúng một đơn vị rồi rời ô thì phần mềm chọn luôn. Chưa chọn đơn vị thì phần mềm không tạo bản nháp và nhắc chọn. Bấm **Thêm dụng cụ** để chọn dụng cụ của đơn vị (hoặc **Thêm tất cả**); bấm **Bỏ** để bớt dụng cụ không thí nghiệm.

![Lập biên bản mới](img/11-ban-hanh-lap-moi.png)

### 6.2. Nhập kết quả

Với mỗi dụng cụ, nhập các giá trị đo và chọn **Đạt** hoặc **Không đạt**. Nếu không đạt, ghi nguyên nhân.

- **Điện áp/thời gian** (kV/phút) được điền sẵn khi lập biên bản hoặc thêm dụng cụ, theo cấp điện áp của dụng cụ và bảng Mức thử (mục 9.4): găng 1kV **5/3**, găng 26,5kV **10/3**, ủng và thảm **20/3**. Dụng cụ để trống cấp điện áp thì phần mềm đoán theo mã: **G1…** là 5/3, **G26.5…** là 10/3, **U26.5…** là 20/3. Sửa được nếu thử khác.
- **Dòng rò (mA)**: ô dòng rò hiện mức cho phép (ví dụ *≤ 9 mA*) nếu Quản trị đã điền dòng rò tối đa cho loại và cấp điện áp đó. Nhập dòng rò xong, phần mềm tự chọn **Đạt** (trong mức) hoặc **Không đạt** (vượt mức, tự ghi nguyên nhân "Dòng rò … mA vượt mức … mA"). Trên điện thoại, kết quả được chọn khi rời ô. Kiểm tra bên ngoài không bình thường thì phần mềm không tự chọn Đạt. Vẫn đổi được kết quả bằng tay.
- **Ngày thí nghiệm lần sau** hiện dưới Thông tin chung: ngày thí nghiệm + chu kỳ của loại dụng cụ (mục 9.4), tự đưa vào biên bản. Các loại cùng chu kỳ (găng, ủng, bút 6 tháng) ban hành chung một biên bản. Nếu biên bản có loại khác chu kỳ, phần mềm lấy chu kỳ ngắn nhất và nhắc lập biên bản riêng.
- **Kết luận** được điền sẵn *"Các dụng cụ an toàn đạt yêu cầu kỹ thuật./."* (sửa được). Nút **Đạt yêu cầu** và **Có dụng cụ không đạt** điền nhanh kết luận soạn sẵn (nút sau tự đếm số dụng cụ không đạt). Kết luận còn ghi đạt mà có dụng cụ không đạt thì phần mềm cảnh báo và không cho hoàn tất cho đến khi sửa.

- **Điền nhanh cho mọi dòng**: nhập giá trị rồi bấm **Điền** để đặt cho cả cột; **Đánh dấu tất cả Đạt** chọn Đạt cho mọi dụng cụ.
- **Xem trước** mở biên bản đúng mẫu ngay trong app, theo dữ liệu đang nhập kể cả khi chưa lưu; chờ khoảng 10–20 giây. Trong khung có nút **Phóng to** và **Tải DOCX này**. Xem trước không lưu và không thay đổi biên bản. Trên điện thoại, nút nằm trong menu ba chấm ở góc trên; khung **Hoàn tất để trình ký** cũng có nút này.
- **Lưu nháp** lưu lại để làm tiếp sau.
- Thanh thao tác luôn nằm ở cuối màn hình.

![Nhập kết quả thí nghiệm](img/12-ban-hanh-nhap-ket-qua.png)

### 6.3. Đề xuất hiệu chỉnh

Khi biên bản còn nháp, người quản lý DCAT của đơn vị mở biên bản và gửi **đề xuất hiệu chỉnh** (ví dụ sai mã hiệu, thiếu dụng cụ). Người thí nghiệm thấy đề xuất ngay trên biên bản, sửa và trả lời.

![Đề xuất hiệu chỉnh](img/17-de-xuat-hieu-chinh.png)

### 6.4. Hoàn tất và ký trên D-Office

Bấm **Hoàn tất, trình ký…** khi đã nhập kết quả cho mọi dụng cụ (còn thiếu thì cạnh nút ghi rõ còn bao nhiêu dụng cụ). Màn hình cuộn tới khung **Hoàn tất để trình ký**: đọc lại rồi bấm **Hoàn tất**, chờ khoảng 20 giây. Hoàn tất xong thì không sửa được biên bản. Phần mềm:

- tạo file DOCX và PDF theo mẫu biên bản, lưu vào Google Drive;
- cập nhật ngày thí nghiệm, hạn thí nghiệm tiếp theo và trạng thái của từng dụng cụ;
- chuyển biên bản sang trạng thái **Chờ ký D-Office**.

Biên bản chỉ ghi "Số:" để trống. Số và ngày do D-Office cấp khi ký. Bấm **Tải lại DOCX** để chọn thư mục lưu file DOCX đưa lên D-Office.

![Biên bản đã hoàn tất](img/13-ban-hanh-hoan-tat.png)

### 6.5. Nạp PDF đã ký, lưu số và ngày

Sau khi ký trên D-Office, tải PDF đã ký về rồi bấm **Nạp PDF đã ký** trên biên bản. Phần mềm tự đọc số và ngày ở ô ký; kiểm tra lại rồi bấm lưu. Nếu không đọc được, nhập tay.

Nếu PDF đã ký được đặt sẵn trên Drive, bấm **Đọc số, ngày từ PDF đang lưu**. Ở danh sách biên bản, nút **Lấy số, ngày D-Office cho … biên bản chờ ký** làm hàng loạt.

![Biên bản chờ ký D-Office](img/14-ban-hanh-cho-ky.png)

### 6.6. Giấy chứng nhận kiểm định sào

Với BBKĐ sào đã có số và ngày, kiểm định viên bấm **Cấp … giấy chứng nhận còn thiếu (lưu Drive)** để cấp giấy cho các sào đạt. Mỗi giấy ghi số, ngày của BBKĐ và có mã QR dẫn tới PDF biên bản. Bấm **Lưu DOCX về máy** cho từng giấy, hoặc **Lưu tất cả … giấy về máy (ZIP)**.

**Chọn từng biên bản để cấp:** ở trang Ban hành bấm **Giấy chứng nhận sào**, mở mục **Cấp giấy theo BBKĐ**. Danh sách gồm các BBKĐ đã có số, kèm số giấy theo trạng thái. Đánh dấu biên bản cần cấp, bấm **Mở PDF** để chắc đó là bản đã ký, rồi bấm **Cấp … giấy** và giữ trang mở đến khi xong. Mỗi sào đạt có một giấy riêng. Bấm **Dừng** để ngừng sau giấy đang làm; cấp lại sau thì phần mềm chỉ làm những giấy còn thiếu.

| Trạng thái | Ý nghĩa | Chuyển sang bước sau |
|---|---|---|
| Đang soạn | Phần mềm đã tạo file, chưa đưa lên D-Office | Ban hành trên D-Office xong, bấm **Chuyển sang chờ số** |
| Chờ số | Đã ban hành trên D-Office, chưa ghi số vào phần mềm | Ghi số giấy hoặc nạp PDF đã ký |
| Đã cấp | Đã có số | |

Giấy có từ trước mà chưa có số được xếp vào Chờ số.

**Xem và quản lý giấy đã cấp:** ở trang Ban hành bấm **Giấy chứng nhận sào** (điện thoại: **Thêm → Giấy chứng nhận**). Mục **Danh sách giấy** tìm theo mã sào, số giấy, số biên bản; lọc theo trạng thái, đơn vị, khoảng ngày (ngày ban hành BBKĐ, ngày thí nghiệm hoặc hiệu lực đến). Bấm mã hiệu để mở giấy. Kiểm định viên làm được:

- **Đổi trạng thái:** giấy đang soạn đã ban hành trên D-Office thì chuyển sang chờ số; chuyển nhầm thì trả về đang soạn.
- **Ghi số và bản đã ký:** bấm **Nạp PDF đã ký**, phần mềm đọc số trên bản ký D-Office; không đọc được thì nhập tay. Kiểm tra rồi bấm **Lưu**. Số trùng với giấy khác cùng năm thì phần mềm hỏi lại.
- **Sửa ngày hiệu lực:** đổi ngày rồi bấm **Lưu**. Ngày in trên file cũ không tự đổi; cần file mới thì cấp lại.
- **Cấp lại giấy:** tạo file mới theo thông tin sào, biên bản và mẫu hiện tại. Dùng khi biên bản hoặc thông tin sào đã sửa, khi đổi mẫu, hoặc khi giấy chưa có file trên Drive.
- **Xóa giấy:** sào trở lại chưa có giấy và cấp mới được. File cũ vẫn còn trên Drive.

Giấy đã có số thì chỉ Quản trị được cấp lại, xóa hoặc bỏ số. Mọi thay đổi được ghi nhật ký. Sào đã điều chuyển sang đơn vị khác thì đơn vị mới xem được giấy, còn sửa giấy vẫn theo đơn vị của biên bản.

### 6.7. Mã QR và tra cứu

Biên bản đã có PDF có nút **Mã QR của biên bản**. Quét mã để mở trang tra cứu biên bản (cần đăng nhập).

### 6.8. Nạp biên bản cũ

Biên bản ban hành trước khi dùng phần mềm được nạp qua **Ban hành** → **Nạp biên bản cũ (DOCX/PDF)**.

1. Chọn file DOCX hoặc PDF. Phần mềm đọc loại biên bản, số, ngày, đơn vị và bảng kết quả.
2. Xem trước, sửa chỗ đọc sai.
3. Chọn cách xử lý:
   - **Nạp mới**: tạo biên bản và các dụng cụ chưa có;
   - **Thay thế biên bản đã có**: dùng khi số văn bản đã có trong hệ thống (xem dưới);
   - **Bổ sung dụng cụ vào biên bản đã có**: thêm những dụng cụ biên bản trong hệ thống còn thiếu, không tạo biên bản trùng, không đổi kết quả đã có;
   - **Chỉ gắn file vào biên bản đã có**: chỉ lưu file, không thêm dụng cụ.

**Thêm dụng cụ từ biên bản cũ:** nạp file DOCX hoặc PDF, để Xử lý là **Nạp mới** hoặc **Bổ sung dụng cụ vào biên bản đã có**. Mở **Xem … dòng kết quả**, dòng ghi *Dụng cụ mới* sẽ được thêm vào danh sách thiết bị của đơn vị, kèm ngày thí nghiệm và hạn tiếp theo; dụng cụ đã có thì không thêm trùng. So số dụng cụ đọc được với biên bản trước khi bấm Nạp. PDF là ảnh quét thì phần mềm không đọc được bảng: dùng file DOCX, hoặc thêm bằng nút **Thêm dụng cụ** ở trang Thiết bị.

**Biên bản đã nạp nhưng ghi 0 dụng cụ:** chọn lại đúng file PDF đó, để Xử lý như phần mềm đề nghị, rồi bấm Nạp.

**Trùng số văn bản:** một số văn bản trong một năm chỉ ứng với một biên bản. File có số đã nằm trong hệ thống thì phần mềm cảnh báo và để sẵn **Thay thế biên bản đã có**: số, ngày, file và kết quả được thay bằng nội dung file mới; giấy chứng nhận và mã QR đã cấp vẫn dùng được. Phần mềm để **Bỏ qua** và nêu lý do khi có chỗ cần xem lại, ví dụ khác ngày thí nghiệm hoặc file thiếu dụng cụ so với biên bản đã có. Với BBKĐ, BBTN lập trong phần mềm, bản đã ký chỉ cập nhật số, ngày ban hành và PDF; kết quả đã nhập giữ nguyên.

**Dọn biên bản trùng đã có (Quản trị):** ở trang Ban hành bấm **Dọn … biên bản trùng số**. Phần mềm chọn sẵn các bản nạp từ file chưa có dụng cụ mà số đó đã có biên bản đầy đủ. Xem danh sách rồi bấm **Xóa**. Bản khác ngày thí nghiệm không được chọn sẵn, vì có thể chỉ bị ghi nhầm số: mở biên bản đó và nạp lại đúng PDF đã ký. File trên Drive không bị xóa.

File được lưu vào thư mục `Bien ban cu/<năm>` trên Drive.

![Nạp biên bản cũ](img/15-nap-bien-ban-cu.png)

## 7. Hiện trường (điện thoại)

Trang **Hiện trường** dành cho thí nghiệm tại chỗ trên điện thoại và chỉ hiện các biên bản nháp. Khi mở một biên bản nháp trên điện thoại (ở trang Hiện trường hoặc Ban hành), màn hình chuyển sang chế độ nhập gọn:

- **Header gọn**: nút quay lại danh sách, loại biên bản, đơn vị và trạng thái lưu (chấm xanh: đã lưu; chấm vàng: chưa lưu). Nút **⋮** chứa Tải DOCX nháp, Hướng dẫn và Xóa nháp. Thanh khẩu hiệu, thanh menu dưới và chân trang tạm ẩn để có thêm chỗ nhập.
- **Tiến độ**: "Đã nhập x/y dụng cụ", thanh màu (xanh: đạt, đỏ: không đạt) và nút lọc **Tất cả / Chưa nhập / Không đạt**.
- **Thông tin chung** (ngày, lý do, nhiệt độ, độ ẩm, người ký…) thu thành một dòng; bấm **Sửa** để mở.
- **Mỗi dụng cụ một thẻ.** Thẻ đang nhập có nhãn phía trên ô nhập; ô điện trở và dòng rò mở bàn phím số. Bấm nút lớn **Đạt** hoặc **Không đạt**. Chọn Đạt thì phần mềm tự chuyển sang dụng cụ chưa nhập tiếp theo. Dụng cụ đã nhập thu lại một dòng (mã, số đo, kết quả); bấm vào để sửa lại.
- **Không đạt**: thẻ chuyển đỏ, ô **Nguyên nhân không đạt** hiện ra và bắt buộc; bấm các gợi ý bên dưới để điền nhanh rồi sửa thêm nếu cần. Bấm **Tiếp: dụng cụ N** để sang dụng cụ khác.
- **Thanh thao tác ở cuối màn hình**: nút **Điền nhanh** (cây đũa) mở bảng điền chung *kiểm tra bên ngoài* và *điện áp/thời gian* cho các dụng cụ chưa nhập, chỉ điền vào ô còn trống, có thể đánh dấu Đạt luôn; **Lưu nháp**; nút **Hoàn tất** ghi còn bao nhiêu dụng cụ chưa nhập, nhập đủ thì chuyển xanh thành **Hoàn tất, trình ký**. Phần mềm không cho hoàn tất khi còn dụng cụ không đạt chưa ghi nguyên nhân.

![Hiện trường trên điện thoại](img/16-hien-truong-dien-thoai.png)

![Dụng cụ không đạt](img/28-hien-truong-khong-dat.png)

Trên máy tính, trang Ban hành vẫn dùng bảng như cũ.

Nên bấm **Lưu nháp** thường xuyên khi sóng yếu. Nếu lưu không được, phần mềm báo lỗi; không tải lại trang, chờ có sóng rồi bấm lưu lại.

## 8. Tra cứu tiêu chuẩn

Trang **Tiêu chuẩn** chứa các tiêu chuẩn, quy trình thí nghiệm và kiểm định áp dụng cho từng loại dụng cụ. Mọi người dùng đều xem được.

- Bấm một loại dụng cụ ở hàng nút lọc để chỉ xem tiêu chuẩn của loại đó; **Tất cả loại** nhóm tiêu chuẩn theo từng loại. Số bên cạnh là số tiêu chuẩn.
- Ô **Tìm theo tên, số hiệu** tìm cả khi gõ không dấu, ví dụ `gang 8084`.
- **Mở** xem file PDF trong thẻ mới; file DOCX thì **Tải về**.
- Trong khung chi tiết dụng cụ ở trang Thiết bị, liên kết **Tiêu chuẩn áp dụng cho …** mở thẳng tiêu chuẩn của loại dụng cụ đó.

![Tra cứu tiêu chuẩn](img/21-tieu-chuan.png)

Quản trị nạp tiêu chuẩn:

1. Bấm **Nạp tiêu chuẩn**, chọn file `.pdf` hoặc `.docx` (tối đa 15 MB). Tên tiêu chuẩn tự điền theo tên file, sửa lại nếu cần.
2. Nhập số hiệu (nếu có), chọn các loại dụng cụ áp dụng (một tiêu chuẩn có thể áp dụng cho nhiều loại), ghi chú.
3. Bấm **Nạp tiêu chuẩn**. File được lưu trong thư mục `Tieu chuan` trên Google Drive của phần mềm.

**Sửa** để đổi thông tin hoặc thay file (file cũ chuyển vào thùng rác Drive). **Xóa** để gỡ tiêu chuẩn.

![Nạp tiêu chuẩn](img/22-tieu-chuan-nap.png)

## 9. Quản trị

Trang **Quản trị** chỉ dành cho Quản trị, gồm các tab.

### 9.1. Người dùng

**Yêu cầu đăng ký.** Khi có người tự đăng ký (mục 2), Quản trị nhận email, tab **Người dùng** hiện số yêu cầu đang chờ, và đầu tab có khung **Yêu cầu đăng ký**: họ tên, email, điện thoại, vai trò và đơn vị đề nghị, ngày gửi.

- **Duyệt và phân quyền**: mở form người dùng đã điền sẵn theo yêu cầu. Kiểm tra (sửa nếu cần) vai trò, đơn vị rồi bấm **Lưu người dùng**: tài khoản được kích hoạt, yêu cầu chuyển sang "Đã duyệt", người đăng ký nhận email báo. Người thí nghiệm, kiểm định viên: xem thêm tab Phân công thí nghiệm (mục 9.2).
- **Từ chối**: nhập lý do (có thể để trống). Người đăng ký nhận email kèm lý do và có thể gửi lại.
- Bấm **Xem … yêu cầu đã xử lý** để xem lại yêu cầu đã duyệt hoặc từ chối, ai xử lý, ngày nào.

![Yêu cầu đăng ký trong Quản trị](img/35-quan-tri-yeu-cau.png)

Thêm người dùng trực tiếp (không qua đăng ký) bằng email Google, họ tên, vai trò và đơn vị.

Phía trên bảng có ô **Tìm** (email hoặc họ tên, gõ không dấu cũng được) và hai ô lọc **Vai trò**, **Trạng thái**; dòng "Hiển thị x/y người dùng" cho biết đang lọc bao nhiêu. Vai trò hiện thành chip màu (Quản trị tím, Kiểm định viên xanh dương, Người thí nghiệm xanh ngọc, Người quản lý DCAT cam); trạng thái là chip **Hoạt động** (xanh) hoặc **Đã khóa** (xám). Trên thanh tab Quản trị, dùng phím mũi tên trái/phải để chuyển tab.

- Người quản lý DCAT cần gán đơn vị quản lý.
- Người thí nghiệm và kiểm định viên cần gán đơn vị thí nghiệm.
- Tắt **Đang hoạt động** để khóa tài khoản mà vẫn giữ lịch sử.

![Quản lý người dùng](img/09-quan-tri-nguoi-dung.png)

### 9.2. Phân công thí nghiệm

Phân công là một bảng: mỗi dòng là một đơn vị quản lý (có **STT**, xếp theo khối Truyền tải điện Lâm Đồng / Khánh Hòa), cột **Đơn vị QL** ghi tên và mã; bên phải là một cột ô đánh dấu cho mỗi đội thí nghiệm. Tích ô ở cột của đội phụ trách đơn vị đó; dòng cuối bảng đếm số đơn vị mỗi đội đang phụ trách. Bấm **Lưu phân công** một lần cho cả bảng: phần mềm chỉ lưu các cột có thay đổi, không có thay đổi thì báo "Không có thay đổi.". Phân công quyết định người thí nghiệm thấy và lập biên bản cho đơn vị nào.

![Bảng phân công thí nghiệm](img/26-quan-tri-phan-cong.png)

### 9.3. Danh mục

- **Đơn vị quản lý**: mã, tên, khối trực thuộc, **Email nhận cảnh báo** (nhiều email cách nhau bằng dấu phẩy hoặc xuống dòng).
  - **Đổi mã đơn vị**: bấm **Sửa**, gõ mã mới vào ô Mã rồi **Lưu**. Phần mềm cập nhật mã mới cho mọi dụng cụ, biên bản, đăng ký, biến động, phân công và người dùng của đơn vị đó, rồi báo số dòng đã cập nhật. Nếu lỗi mạng giữa chừng, mở lại đơn vị (vẫn mã cũ) và lưu lần nữa để phần mềm làm tiếp.
  - **Mã trùng**: khi thêm mới hoặc đổi mã, nếu mã đã có ở đơn vị khác (không phân biệt chữ hoa, chữ thường), ô Mã báo đỏ *Mã … đã có (tên đơn vị). Chọn mã khác.* và nút Lưu bị khóa. Máy chủ cũng từ chối mã trùng.
- **Đơn vị thí nghiệm**.
- **Loại dụng cụ**: chu kỳ thí nghiệm (tháng) và mẫu biên bản áp dụng.

### 9.4. Chu kỳ thí nghiệm

Tab **Chu kỳ thí nghiệm** liệt kê mọi loại dụng cụ, số dụng cụ đang có và chu kỳ (tháng). Chu kỳ dùng để tính **hạn thí nghiệm tiếp theo** khi hoàn tất biên bản và để lập Kế hoạch thí nghiệm.

1. Sửa số tháng (1 đến 120) ở dòng của loại cần đổi. Nút **Lưu** của dòng đó sáng lên.
2. Giữ ô **Khi đổi chu kỳ, tính lại hạn TN tiếp của dụng cụ đang có** nếu muốn áp chu kỳ mới cho cả dụng cụ hiện có: hạn mới = lần thí nghiệm gần nhất + chu kỳ mới. Dụng cụ đã hủy hoặc chưa thí nghiệm lần nào không bị đổi.
3. Bấm **Lưu**, xác nhận. Phần mềm báo số dụng cụ đã được tính lại hạn.

Bỏ chọn ô trên nếu chỉ muốn chu kỳ mới áp dụng từ lần thí nghiệm sau. Sửa loại dụng cụ ở tab Danh mục cũng có ô chọn tương tự.

**Mức thử theo loại và cấp điện áp** (bảng dưới cùng của tab): mỗi dòng gồm loại dụng cụ, cấp điện áp (kV; để trống là áp dụng mọi cấp của loại), **điện áp/thời gian** điền sẵn vào biên bản và **dòng rò tối đa (mA)** để tự đánh giá Đạt/Không đạt, kèm căn cứ (ví dụ 1713/NPT, TCVN 8084:2009). Bảng có sẵn điện áp/thời gian mặc định (găng 1kV 5/3, găng 26,5kV 10/3, ủng 20/3, thảm 20/3); dòng rò tối đa để trống cho Quản trị điền theo tiêu chuẩn. Bấm **Thêm dòng** để thêm loại hoặc cấp điện áp khác, **Xóa** để bỏ, rồi **Lưu mức thử**. Loại chưa có dòng rò tối đa thì người thí nghiệm tự chọn kết quả.

![Chu kỳ thí nghiệm](img/23-quan-tri-chu-ky.png)

### 9.5. Mẫu biên bản

Nạp file DOCX mẫu cho từng loại biên bản. Mẫu chứa các trường `{{...}}` và vòng lặp bảng kết quả. Phần mềm kiểm tra mẫu có đủ trường bắt buộc trước khi nhận. Khi nạp mẫu mới, mẫu cũ cùng loại được tắt nhưng vẫn lưu.

![Mẫu biên bản](img/08-quan-tri-mau.png)

### 9.6. Nhắc hạn

Mỗi ngày phần mềm gửi email tới "Email nhận cảnh báo" của từng đơn vị:

- dụng cụ còn 30, 7 hoặc 0 ngày đến hạn;
- dụng cụ quá hạn: nhắc lại mỗi thứ Hai;
- đơn vị chưa đăng ký đợt thí nghiệm: nhắc khi còn 2 tháng đến ngày bắt đầu đợt, và 7 ngày, 1 ngày trước hạn đăng ký.

Công tắc **Gửi email nhắc hạn** bật hoặc tắt toàn bộ email. Mục **Email nhắc hạn hôm nay** cho xem trước nội dung sẽ gửi.

![Cài đặt nhắc hạn](img/10-quan-tri-nhac-han.png)

### 9.7. Nạp dữ liệu

Dùng khi chuyển dữ liệu từ file Excel cũ. Chọn file JSON do công cụ chuyển đổi tạo ra, xem tóm tắt số dòng từng bảng rồi bấm **Nạp lên hệ thống**. Có thể gắn file PDF có sẵn trên Google Drive vào biên bản đã nạp.

### 9.8. Giao diện

Quản trị chọn một trong ba giao diện, áp dụng cho mọi người dùng:

- **Cổ điển** (mặc định): menu bên trái, ô số liệu có icon, thanh giá treo mũ đứng đầu Tổng quan.
- **Tem kiểm định**: header xanh có các tab ngang, số liệu tổng hợp lên đầu Tổng quan dạng tem kiểm định (mỗi tem có dải 12 tháng, tháng tô cam là tháng có sự việc), icon tình trạng tròn phẳng. Thanh giá treo mũ vẫn giữ, nằm ngay dưới các tem.
- **Nổi mềm**: menu bên trái, nền xám dịu, thẻ và menu nổi nhẹ, ô nhập lõm xuống, icon phẳng. Cảnh báo hạn thí nghiệm đứng đầu Tổng quan, rồi đến các ô số liệu và thanh giá treo mũ.

Chọn rồi bấm **Lưu giao diện**: máy của Quản trị đổi ngay. Người đang mở phần mềm thấy giao diện mới khi tải lại trang hoặc đăng nhập lại (chậm nhất khoảng 10 phút). Màn đăng nhập có cùng bố cục ở cả ba giao diện; dữ liệu, quyền và chức năng không đổi.

![Quản trị → Giao diện](img/36-quan-tri-giao-dien.png)

![Tổng quan theo giao diện Tem kiểm định](img/37-tong-quan-tem-kiem-dinh.png)

![Tổng quan theo giao diện Nổi mềm](img/38-tong-quan-noi-mem.png)

## 10. Câu hỏi thường gặp

**Người dùng mới đăng ký thế nào?** Đăng nhập bằng Google rồi điền form đăng ký (mục 2). Quản trị duyệt và phân quyền ở Quản trị → Người dùng → Yêu cầu đăng ký (mục 9.1); người đăng ký nhận email khi được duyệt hoặc bị từ chối. Quản trị vẫn có thể thêm người dùng trực tiếp bằng nút Thêm người dùng.

**Không thấy dụng cụ của đơn vị?** Kiểm tra vai trò, đơn vị (người quản lý DCAT) hoặc phân công thí nghiệm (người thí nghiệm) trong Quản trị.

**Dụng cụ đã đổi mã và thí nghiệm lại mà vẫn báo quá hạn?** Danh sách đang có cả mã cũ và mã mới. Mở **Rà dụng cụ nghi đổi mã** trên trang Tổng quan để xem mã nghi trùng và gộp (mục 4.2).

**Bấm Hoàn tất báo thiếu mẫu?** Quản trị cần nạp mẫu biên bản cho loại đó (mục 9.5).

**Không nhận được email nhắc hạn?** Kiểm tra công tắc ở Quản trị → Nhắc hạn, email đơn vị ở Danh mục, và thư mục Thư rác.

**Dữ liệu nằm ở đâu?** Trong Google Sheet và thư mục Google Drive của đơn vị. Chỉ người có quyền mới xem được.
