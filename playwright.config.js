// Kiểm thử E2E: giao diện thật (bản build Vite) + backend Apps Script thật chạy trong Node (e2e/gas-sim.cjs).
import { defineConfig, devices } from '@playwright/test';

const PORT = 5181;
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}/`, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh', trace: 'retain-on-failure', acceptDownloads: true },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.js/ },
    // Ảnh cho tài liệu hướng dẫn (dữ liệu giả): npm run shots
    { name: 'shots', use: { ...devices['Desktop Chrome'] }, testMatch: /\.shots\.js/ }
  ],
  webServer: {
    // Chạy trên bản build thật (có CSP) để chắc CSP không chặn chức năng nào.
    command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    env: { VITE_API_URL: 'https://api.e2e.test/exec', VITE_GOOGLE_CLIENT_ID: 'e2e-client.apps.googleusercontent.com' }
  }
});
