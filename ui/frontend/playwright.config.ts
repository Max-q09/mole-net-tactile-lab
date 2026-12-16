import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:8000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'python -m uvicorn ui.backend.app:create_app --factory --host 127.0.0.1 --port 8000',
    cwd: '../..',
    env: {
      PYTHONPATH: process.platform === 'win32' ? 'src;.' : 'src:.',
      MOLENET_SMOKE: '1',
    },
    url: 'http://127.0.0.1:8000/api/health',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
