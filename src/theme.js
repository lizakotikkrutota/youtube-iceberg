import { createTheme } from '@mantine/core';

// Тема Mantine по токенам DESIGN.md. Основное оформление — в index.css,
// стили Mantine подключены в CSS-слое, поэтому наши правила всегда главнее.
export const theme = createTheme({
  fontFamily: "'Rubik', system-ui, -apple-system, 'Segoe UI', sans-serif",
  headings: { fontFamily: "'Tiny5', 'Pixelify Sans', monospace", fontWeight: '400' },
  defaultRadius: 0,
  black: '#1E3449',
  white: '#FFFDF7',
  primaryColor: 'ice',
  colors: {
    // от светлого к тёмному: лёд айсберга
    ice: ['#FFFFFF', '#B4F7FF', '#5CECFF', '#00D2F2', '#00A8E0', '#0AB4EC', '#0A94DA', '#0074BC', '#005A9C', '#24577F'],
  },
  primaryShade: 9,
  focusRing: 'never', // фокус рисуем сами (оранжевая рамка в index.css)
  cursorType: 'pointer',
  respectReducedMotion: true,
});
