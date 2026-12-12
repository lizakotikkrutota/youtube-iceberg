// Подготовка для тестов компонентов (файлы с пометкой `@vitest-environment jsdom`).
// В тестах без имитации браузера (среда node) ничего не делает.
import { afterEach } from 'vitest';

if (typeof window !== 'undefined') {
  // проверки вида expect(кнопка).toBeDisabled()
  await import('@testing-library/jest-dom/vitest');

  // после каждого теста убираем нарисованную страницу
  const { cleanup } = await import('@testing-library/react');
  afterEach(cleanup);

  // В jsdom нет нескольких браузерных функций, которые использует Mantine
  window.matchMedia ??= (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  });

  window.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  window.HTMLElement.prototype.scrollIntoView ??= function scrollIntoView() {};
}
