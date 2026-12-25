// Tra cứu một biên bản theo mã (#/tra-cuu/<id>): mở biên bản ở chế độ xem theo quyền của người dùng.
import { render as renderBanHanh } from './banhanh.js';

export function render(el, params = {}, ctx = {}) {
  return renderBanHanh(el, { id: params.id }, ctx, { title: 'Tra cứu biên bản', lead: 'Biên bản và kết quả thí nghiệm.' });
}
