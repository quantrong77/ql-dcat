import './styles/app.css';
import { API_URL } from './config.js';
import { call } from './api.js';
import { parseRoute } from './router.js';
import { renderNav } from './components/nav.js';
import * as dashboard from './pages/dashboard.js';
import * as thietbi from './pages/thietbi.js';
import * as kehoach from './pages/kehoach.js';
import * as banhanh from './pages/banhanh.js';
import * as hientruong from './pages/hientruong.js';
import * as tracuu from './pages/tracuu.js';
import * as notfound from './pages/notfound.js';

const PAGES = { dashboard, thietbi, kehoach, banhanh, hientruong, tracuu, notfound };
const app = document.querySelector('#app');

async function renderRoute() {
  const route = parseRoute(location.hash);
  const page = PAGES[route.name] || notfound;
  app.innerHTML = `<div class="shell">${renderNav(route.name)}<main class="content"><section class="page" id="page-content"></section></main></div>`;
  const target = app.querySelector('#page-content');
  page.render(target, route.params);
  if (route.name === 'dashboard') {
    const status = target.querySelector('#connection-status');
    if (!API_URL) status.textContent = 'Chưa cấu hình máy chủ';
    else {
      try {
        const result = await call('ping');
        if (status.isConnected) status.textContent = `Kết nối máy chủ thành công${result?.time ? ` (${result.time})` : ''}`;
      } catch {
        if (status.isConnected) status.textContent = 'Không thể kết nối máy chủ';
      }
    }
  }
}

window.addEventListener('hashchange', renderRoute);
renderRoute();
