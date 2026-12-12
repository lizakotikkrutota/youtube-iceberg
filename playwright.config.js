import { defineConfig, devices } from '@playwright/test';

// Smoke-тест опубликованного сайта (npm run test:smoke), тесты — в папке e2e/.
// Почта и пароль тестового аккаунта — SMOKE_TEST_EMAIL и SMOKE_TEST_PASSWORD.
// Локально они берутся из .env.local; уже заданные переменные окружения (например, в GitHub Actions) не перезаписываются.
try {
  process.loadEnvFile('.env.local');
} catch {
  // файла нет — значит, переменные заданы окружением
}

// Не сохранять текст страницы в error-context.md при падении: в нём были бы значения полей входа.
// Вторая защита — тест очищает поля перед завершением (e2e/smoke.spec.js).
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1';

export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  // Сайт и Supabase в интернете — даём запасу больше, чем по умолчанию
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.SMOKE_BASE_URL || 'https://lizakotikkrutota.github.io/youtube-iceberg/',
    // Трассировка, видео и встроенные снимки выключены: в них попали бы введённые почта и пароль.
    // Снимок при падении делает сам тест, закрашивая поля ввода (e2e/smoke.spec.js).
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
