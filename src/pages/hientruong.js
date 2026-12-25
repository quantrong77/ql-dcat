// Hiện trường: cùng chức năng trang Ban hành, mở sẵn các biên bản nháp để nhập kết quả trên điện thoại.
import { render as renderBanHanh } from './banhanh.js';

export function render(el, params, ctx) {
  return renderBanHanh(el, params, ctx, {
    title: 'Nhập kết quả hiện trường',
    lead: 'Chọn biên bản nháp để nhập kết quả ngay tại nơi thí nghiệm, hoặc lập biên bản mới.',
    onlyDraft: true
  });
}
