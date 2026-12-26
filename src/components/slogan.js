// Câu khẩu hiệu chạy ngang: một dòng đi từ mép phải sang hết mép trái rồi mới chạy lại.
export const SLOGAN = 'An toàn để phát triển bền vững';

/** Dải chữ chạy. Trình đọc màn hình chỉ đọc câu một lần; chế độ giảm chuyển động thì đứng yên (CSS). */
export function sloganBar(extraClass = '') {
  return `<div class="mq${extraClass ? ` ${extraClass}` : ''}" data-slogan><span class="sr-only">${SLOGAN}</span><span class="mq-track" aria-hidden="true">${SLOGAN}</span></div>`;
}
