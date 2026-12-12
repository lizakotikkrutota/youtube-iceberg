import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Записи пользователя лежат в localStorage адреса http://localhost:5174 (он привязан к порту),
  // поэтому порт закреплён: если 5174 занят, сервер не стартует, а не переедет молча на другой.
  server: { port: 5174, strictPort: true },
  // Автотесты (npm test): только файлы *.test.js рядом с кодом, без браузера.
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
  },
});
