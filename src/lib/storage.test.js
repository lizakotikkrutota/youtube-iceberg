// Пункт 9 плана проверок: при изменении записи на сервер уходят только rating, thoughts и timecodes.
// Вместо настоящего Supabase — заглушка, которая запоминает, что ей передали.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const calls = vi.hoisted(() => ({ from: [], update: [], eq: [], answer: null }));

vi.mock('./supabase.js', () => {
  const query = {
    update(payload) {
      calls.update.push(payload);
      return query;
    },
    eq(column, value) {
      calls.eq.push([column, value]);
      return query;
    },
    select() {
      return query;
    },
    maybeSingle() {
      return Promise.resolve(calls.answer);
    },
  };
  return {
    supabaseConfigured: true,
    supabase: {
      from(table) {
        calls.from.push(table);
        return query;
      },
    },
  };
});

const { updateEntry } = await import('./storage.js');

const ENTRY_ID = '11111111-2222-3333-4444-555555555555';
const ROW = {
  id: ENTRY_ID,
  video_id: 'dQw4w9WgXcQ',
  url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Видео',
  author: 'Автор',
  rating: 2,
  thoughts: 'новая мысль',
  timecodes: [{ id: 't1', time: 750, note: 'момент' }],
  created_at: '2026-12-13T10:00:00Z',
  updated_at: '2026-12-13T11:00:00Z',
};

beforeEach(() => {
  calls.from.length = 0;
  calls.update.length = 0;
  calls.eq.length = 0;
  calls.answer = { data: ROW, error: null };
});

describe('updateEntry — отправляет только три поля (п. 9)', () => {
  test('обычное изменение: в запросе ровно rating, thoughts, timecodes', async () => {
    const changes = { rating: 2, thoughts: 'новая мысль', timecodes: ROW.timecodes };
    await updateEntry(ENTRY_ID, changes);

    expect(calls.from).toEqual(['entries']);
    expect(calls.update).toEqual([changes]);
    expect(calls.eq).toEqual([['id', ENTRY_ID]]);
  });

  test('лишние поля (название, видео, владелец, даты) в запрос не попадают', async () => {
    await updateEntry(ENTRY_ID, {
      rating: 5,
      thoughts: '',
      timecodes: [],
      title: 'Чужое название',
      videoId: 'aaaaaaaaaaa',
      video_id: 'aaaaaaaaaaa',
      user_id: '99999999-9999-9999-9999-999999999999',
      ownerId: 'кто-то',
      created_at: '2000-01-01',
      id: 'другой-id',
    });

    expect(calls.update).toHaveLength(1);
    expect(Object.keys(calls.update[0]).sort()).toEqual(['rating', 'thoughts', 'timecodes']);
    expect(calls.update[0]).toEqual({ rating: 5, thoughts: '', timecodes: [] });
  });

  test('ответ сервера переводится в формат страниц', async () => {
    const res = await updateEntry(ENTRY_ID, { rating: 2, thoughts: 'новая мысль', timecodes: ROW.timecodes });
    expect(res).toEqual({
      data: {
        id: ENTRY_ID,
        videoId: 'dQw4w9WgXcQ',
        url: ROW.url,
        title: 'Видео',
        author: 'Автор',
        rating: 2,
        thoughts: 'новая мысль',
        timecodes: ROW.timecodes,
        createdAt: ROW.created_at,
        updatedAt: ROW.updated_at,
      },
    });
  });

  test('сервер не нашёл запись (уже удалена) → понятная ошибка', async () => {
    calls.answer = { data: null, error: null };
    const res = await updateEntry(ENTRY_ID, { rating: 3, thoughts: '', timecodes: [] });
    expect(res).toEqual({ error: 'Не удалось сохранить: запись не найдена — возможно, её уже удалили.' });
  });
});
