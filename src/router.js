function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseRoute(hash = '') {
  const path = (hash.startsWith('#') ? hash.slice(1) : hash).split('?')[0] || '/';
  if (path === '/') return { name: 'dashboard', params: {} };
  if (path === '/thiet-bi') return { name: 'thietbi', params: {} };
  let match = path.match(/^\/thiet-bi\/([^/]+)$/);
  if (match) return { name: 'thietbi', params: { donVi: safeDecode(match[1]) } };
  match = path.match(/^\/thiet-bi\/([^/]+)\/([^/]+)$/);
  if (match) return { name: 'thietbi', params: { donVi: safeDecode(match[1]), toolId: safeDecode(match[2]) } };
  if (path === '/ra-doi-ma') return { name: 'thietbi', params: { ra: true } };
  match = path.match(/^\/ra-doi-ma\/([^/]+)$/);
  if (match) return { name: 'thietbi', params: { ra: true, donVi: safeDecode(match[1]) } };
  if (path === '/ke-hoach') return { name: 'kehoach', params: {} };
  if (path === '/ban-hanh') return { name: 'banhanh', params: {} };
  match = path.match(/^\/ban-hanh\/([^/]+)$/);
  if (match) return { name: 'banhanh', params: { id: safeDecode(match[1]) } };
  if (path === '/nap-bien-ban') return { name: 'napbienban', params: {} };
  if (path === '/cap-giay') return { name: 'giaycn', params: { cap: true } };
  if (path === '/giay-cn') return { name: 'giaycn', params: {} };
  match = path.match(/^\/giay-cn\/([^/]+)$/);
  if (match) return { name: 'giaycn', params: { id: safeDecode(match[1]) } };
  if (path === '/hien-truong') return { name: 'hientruong', params: {} };
  match = path.match(/^\/tra-cuu\/([^/]+)$/);
  if (match) return { name: 'tracuu', params: { id: safeDecode(match[1]) } };
  if (path === '/tieu-chuan') return { name: 'tieuchuan', params: {} };
  match = path.match(/^\/tieu-chuan\/([^/]+)$/);
  if (match) return { name: 'tieuchuan', params: { loai: safeDecode(match[1]) } };
  if (path === '/quan-tri') return { name: 'quantri', params: {} };
  if (path === '/gioi-thieu') return { name: 'gioithieu', params: {} };
  if (path === '/them') return { name: 'them', params: {} };
  if (path === '/huong-dan') return { name: 'huongdan', params: {} };
  match = path.match(/^\/huong-dan\/([^/]+)$/);
  if (match) return { name: 'huongdan', params: { muc: safeDecode(match[1]) } };
  return { name: 'notfound', params: {} };
}
