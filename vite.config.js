import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [react()],
  // На GitHub Pages сайт лежит в подпапке: https://lizakotikkrutota.github.io/youtube-iceberg/.
  // Подпапка нужна только сборке (npm run build); npm run dev работает от корня http://localhost:5174/.
  base: command === 'build' ? '/youtube-iceberg/' : '/',
  // Записи пользователя лежат в localStorage адреса http://localhost:5174 (он привязан к порту),
  // поэтому порт закреплён: если 5174 занят, сервер не стартует, а не переедет молча на другой.
  server: { port: 5174, strictPort: true },
  // Автотесты (npm test): файлы *.test.js(x) рядом с кодом. По умолчанию без браузера (node);
  // тесты компонентов включают имитацию браузера пометкой `@vitest-environment jsdom` в начале файла.
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
    setupFiles: ['src/test/setup.js'],
  },
}));
