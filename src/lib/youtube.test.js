// Пункты 1–2 плана проверок: распознавание ссылки YouTube (первый шаг основного сценария).
import { describe, expect, test } from 'vitest';
import { parseVideoId } from './youtube.js';

const ID = 'dQw4w9WgXcQ';

describe('parseVideoId — обычные ссылки распознаются (п. 1)', () => {
  test.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ'],
    ['https://youtu.be/dQw4w9WgXcQ?si=abc123'],
    ['https://www.youtube.com/shorts/dQw4w9WgXcQ'],
    ['youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=750s'],
    ['https://www.youtube.com/watch?list=PL1&v=dQw4w9WgXcQ'],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ'],
    ['https://www.youtube.com/live/dQw4w9WgXcQ'],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    ['  https://youtu.be/dQw4w9WgXcQ  '],
  ])('%s → dQw4w9WgXcQ', (input) => {
    expect(parseVideoId(input)).toBe(ID);
  });
});

describe('parseVideoId — не ссылки YouTube отклоняются (п. 2)', () => {
  test.each([
    ['', 'пустая строка'],
    ['   ', 'одни пробелы'],
    ['hello', 'просто слово'],
    ['https://vimeo.com/123456789', 'другой видеосайт'],
    ['https://www.youtube.com.evil.com/watch?v=dQw4w9WgXcQ', 'поддельный домен'],
    ['https://notyoutube.com/watch?v=dQw4w9WgXcQ', 'похожий домен'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXc', 'id из 10 символов'],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQQ', 'id из 12 символов'],
    ['https://www.youtube.com/watch?v=dQw4w9Wg$cQ', 'недопустимый символ в id'],
    ['https://www.youtube.com/watch', 'нет id'],
    ['https://www.youtube.com/channel/UC1234567890', 'ссылка на канал'],
    ['javascript:alert(1)', 'не http-адрес'],
  ])('«%s» (%s) → null', (input) => {
    expect(parseVideoId(input)).toBeNull();
  });

  test('null и undefined → null, без ошибки', () => {
    expect(parseVideoId(null)).toBeNull();
    expect(parseVideoId(undefined)).toBeNull();
  });
});
