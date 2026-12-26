import { navIcon } from '../components/icons3d.js';
import { APP_VERSION, COMPANY } from '../components/footer.js';
import { GUIDE_URL } from '../components/topbar.js';

/** Tính năng chính, theo thứ tự menu. [khóa icon, tên, mô tả, đường dẫn] */
export const FEATURES = [
  ['dashboard', 'Tổng quan', 'Số dụng cụ đạt, không đạt, hư hỏng, chưa thí nghiệm; danh sách sắp đến hạn và quá hạn; biểu đồ và xuất Excel theo đơn vị.', '#/'],
  ['thietbi', 'Thiết bị', 'Sổ theo dõi từng dụng cụ an toàn theo đơn vị: tủ dụng cụ, giá nón, trạng thái theo màu, lịch sử thí nghiệm, báo hư hỏng, điều chuyển, hủy.', '#/thiet-bi'],
  ['kehoach', 'Kế hoạch', 'Tự tính hạn thí nghiệm theo chu kỳ từng loại, lập đợt thí nghiệm, đơn vị đăng ký dụng cụ gửi thí nghiệm; nhắc hạn qua email.', '#/ke-hoach'],
  ['banhanh', 'Ban hành', 'Lập biên bản thí nghiệm, kiểm định từ mẫu Word, nhập kết quả, hoàn tất, nạp PDF đã ký; mỗi biên bản có mã QR để tra cứu.', '#/ban-hanh'],
  ['hientruong', 'Hiện trường', 'Nhập kết quả ngay trên điện thoại tại nơi thí nghiệm, đồng bộ vào biên bản.', '#/hien-truong'],
  ['tieuchuan', 'Tiêu chuẩn', 'Tra cứu tiêu chuẩn áp dụng, mức thử và chu kỳ thí nghiệm của từng loại dụng cụ.', '#/tieu-chuan'],
  ['quantri', 'Quản trị', 'Người dùng và vai trò, phân công đơn vị thí nghiệm, danh mục, chu kỳ, mẫu biên bản, cấu hình nhắc hạn.', '#/quan-tri']
];

const ROLES = [
  ['Quản trị', 'cấu hình hệ thống, tài khoản và phân công.'],
  ['Kiểm định viên', 'kiểm định, ký và ban hành biên bản.'],
  ['Người thí nghiệm', 'thí nghiệm và nhập kết quả.'],
  ['Người quản lý DCAT', 'theo dõi dụng cụ của đơn vị mình, đăng ký thí nghiệm.']
];

export function render(el) {
  el.innerHTML = `<div class="about">
    <header class="about-head">
      <h1>Quản lý dụng cụ an toàn</h1>
      <p class="about-lead">Phần mềm theo dõi dụng cụ an toàn điện của Truyền tải điện Lâm Đồng và Truyền tải điện Khánh Hòa, thuộc ${COMPANY}: từ lúc nhập sổ, thí nghiệm định kỳ, ban hành biên bản đến khi hủy, để dụng cụ đưa ra sử dụng luôn còn hạn và đạt yêu cầu.</p>
    </header>
    <section aria-labelledby="about-feat"><h2 id="about-feat">Tính năng chính</h2>
      <ul class="about-feat">${FEATURES.map(([k, name, text, href]) => `<li><a href="${href}">${navIcon(k, 32)}<span><strong>${name}</strong><span>${text}</span></span></a></li>`).join('')}</ul>
    </section>
    <div class="about-cols">
      <section aria-labelledby="about-roles"><h2 id="about-roles">Vai trò người dùng</h2>
        <ul class="about-list">${ROLES.map(([r, t]) => `<li><strong>${r}</strong>: ${t}</li>`).join('')}</ul>
        <p class="muted">Mỗi người chỉ thấy dữ liệu trong phạm vi đơn vị được giao.</p>
      </section>
      <section aria-labelledby="about-data"><h2 id="about-data">Dữ liệu và đăng nhập</h2>
        <ul class="about-list">
          <li>Đăng nhập bằng tài khoản Google do quản trị viên đơn vị cấp quyền.</li>
          <li>Dữ liệu lưu trên Google Sheets, biên bản lưu trên Google Drive của đơn vị.</li>
          <li>Dùng được trên máy tính và điện thoại, không cần cài đặt.</li>
        </ul>
        <p><a href="${GUIDE_URL}" target="_blank" rel="noopener">Xem hướng dẫn sử dụng đầy đủ</a></p>
      </section>
    </div>
    <p class="about-ver muted">Phiên bản ${APP_VERSION}. Phát triển cho ${COMPANY}.</p>
  </div>`;
}
