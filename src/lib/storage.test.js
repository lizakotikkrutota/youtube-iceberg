// Пункты 7–10 плана проверок: работа с таблицей entries.
// Вместо настоящего Supabase — заглушка: запоминает все вызовы (from, insert, update, eq, …)
// и отдаёт заранее заданный ответ в том же виде, что настоящий supabase-js:
// { data, error, status }, где error = { code, message } (номер ответа — в status, не в error).
import { beforeEach, describe, expect, test } from 'vitest';
import { vi } from 'vitest';

const db = vi.hoisted(() => ({ log: [], answer: null, throws: null }));

vi.mock('./supabase.js', () => {
  const finish = () => (db.throws ? Promise.reject(db.throws) : Promise.resolve(db.answer));
  const query = {};
  for (const name of ['select', 'insert', 'update', 'delete', 'eq', 'order']) {
    query[name] = (...args) => {
      db.log.push([name, ...args]);
      return query;
    };
  }
  query.maybeSingle = () => finish();
  query.single = () => finish();
  // запросы без single/maybeSingle (список, удаление) ждут ответ через await
  query.then = (resolve, reject) => finish().then(resolve, reject);
  return {
    supabaseConfigured: true,
    supabase: {
      from(table) {
        db.log.push(['from', table]);
        return query;
      },
    },
  };
});

const { createEntry, updateEntry, deleteEntry, loadEntries, getEntry } = await import('./storage.js');

const calls = (name) => db.log.filter((c) => c[0] === name).map((c) => c.slice(1));

const USER_ID = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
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
const ENTRY = {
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
};
const NEW_ENTRY = {
  videoId: 'dQw4w9WgXcQ',
  title: 'Видео',
  author: 'Автор',
  rating: 4,
  thoughts: 'мысль',
  timecodes: [],
};

// Ответы сервера в том виде, в каком их отдаёт supabase-js
const ok = (data) => ({ data, error: null, status: 200 });
const fail = (status, code, message) => ({ data: null, error: { code, message, details: null, hint: null }, status });
const NO_NETWORK = { data: null, error: { code: '', message: 'TypeError: Failed to fetch', details: '', hint: '' }, status: 0 };

beforeEach(() => {
  db.log.length = 0;
  db.answer = ok(ROW);
  db.throws = null;
});

describe('createEntry — новая запись и повтор видео (п. 7)', () => {
  test('обычное сохранение: в таблицу уходят только поля записи, без user_id, id и дат', async () => {
    const res = await createEntry(NEW_ENTRY);
    expect(calls('from')).toEqual([['entries']]);
    expect(calls('insert')).toEqual([
      [{ video_id: 'dQw4w9WgXcQ', title: 'Видео', author: 'Автор', rating: 4, thoughts: 'мысль', timecodes: [] }],
    ]);
    expect(res).toEqual({ data: ENTRY });
  });

  test('сервер: 409, код 23505 (видео уже есть) → «Это видео уже есть в вашей библиотеке.»', async () => {
    db.answer = fail(409, '23505', 'duplicate key value violates unique constraint "entries_user_id_video_id_key"');
    expect(await createEntry(NEW_ENTRY)).toEqual({ error: 'Это видео уже есть в вашей библиотеке.' });
  });

  test('сервер: 400, код 23514 (нарушена проверка поля) → общий текст «Попробуйте ещё раз»', async () => {
    db.answer = fail(400, '23514', 'new row violates check constraint "entries_rating_check"');
    expect((await createEntry(NEW_ENTRY)).error).toBe('Не удалось сохранить. Попробуйте ещё раз.');
  });
});

describe('нет интернета и устаревший вход (п. 8)', () => {
  const NET = (action) => `Не удалось ${action}: нет связи с сервером. Проверьте интернет и попробуйте ещё раз.`;
  const OLD = (action) => `Не удалось ${action}: вход устарел. Обновите страницу и войдите снова.`;

  const actions = [
    ['createEntry', () => createEntry(NEW_ENTRY), 'сохранить'],
    ['updateEntry', () => updateEntry(ENTRY_ID, { rating: 3, thoughts: '', timecodes: [] }), 'сохранить'],
    ['deleteEntry', () => deleteEntry(ENTRY_ID), 'удалить'],
    ['loadEntries', () => loadEntries(USER_ID), 'загрузить библиотеку'],
    ['getEntry', () => getEntry(ENTRY_ID, USER_ID), 'загрузить запись'],
  ];

  test.each(actions)('%s, нет сети (status 0, «Failed to fetch») → «Не удалось %s: нет связи…»', async (_n, run, action) => {
    db.answer = NO_NETWORK;
    expect(await run()).toEqual({ error: NET(action), code: '' });
  });

  test.each(actions)('%s, библиотека бросила исключение → не падает, «…нет связи…»', async (_n, run, action) => {
    db.throws = new TypeError('Failed to fetch');
    expect(await run()).toEqual({ error: NET(action) });
  });

  test.each([
    ['42501', 'permission denied for table entries'],
    ['PGRST301', 'JWSError JWSInvalidSignature'],
    ['PGRST303', 'JWT expired'],
  ])('сохранение, сервер: 401, код %s («%s») → «…вход устарел…»', async (code, message) => {
    db.answer = fail(401, code, message);
    const res = await createEntry(NEW_ENTRY);
    expect(res.error).toBe(OLD('сохранить'));
  });
});

describe('updateEntry — отправляет только три поля (п. 9)', () => {
  test('обычное изменение: в запросе ровно rating, thoughts, timecodes, фильтр по id', async () => {
    const changes = { rating: 2, thoughts: 'новая мысль', timecodes: ROW.timecodes };
    await updateEntry(ENTRY_ID, changes);

    expect(calls('from')).toEqual([['entries']]);
    expect(calls('update')).toEqual([[changes]]);
    expect(calls('eq')).toEqual([['id', ENTRY_ID]]);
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

    const sent = calls('update');
    expect(sent).toHaveLength(1);
    expect(Object.keys(sent[0][0]).sort()).toEqual(['rating', 'thoughts', 'timecodes']);
    expect(sent[0][0]).toEqual({ rating: 5, thoughts: '', timecodes: [] });
  });

  test('ответ сервера переводится в формат страниц', async () => {
    const res = await updateEntry(ENTRY_ID, { rating: 2, thoughts: 'новая мысль', timecodes: ROW.timecodes });
    expect(res).toEqual({ data: ENTRY });
  });

  test('сервер не нашёл запись (уже удалена) → понятная ошибка', async () => {
    db.answer = ok(null);
    const res = await updateEntry(ENTRY_ID, { rating: 3, thoughts: '', timecodes: [] });
    expect(res).toEqual({ error: 'Не удалось сохранить: запись не найдена — возможно, её уже удалили.' });
  });
});

describe('getEntry — кривой id и запись не найдена (п. 10)', () => {
  test.each([
    ['new', 'слово вместо id'],
    ['', 'пусто'],
    ['123', 'число'],
    ['11111111-2222-3333-4444-55555555555', 'на символ короче'],
    ["1' or '1'='1", 'попытка подставить условие'],
  ])('id «%s» (%s) → { data: null }, запроса к серверу нет', async (id) => {
    expect(await getEntry(id, USER_ID)).toEqual({ data: null });
    expect(db.log).toEqual([]);
  });

  test('верный id, сервер ничего не вернул (чужая или удалённая) → { data: null }', async () => {
    db.answer = ok(null);
    expect(await getEntry(ENTRY_ID, USER_ID)).toEqual({ data: null });
    expect(calls('eq')).toEqual([
      ['id', ENTRY_ID],
      ['user_id', USER_ID],
    ]);
  });

  test('верный id, запись есть → запись в формате страниц', async () => {
    expect(await getEntry(ENTRY_ID, USER_ID)).toEqual({ data: ENTRY });
  });

  test('id большими буквами тоже подходит', async () => {
    expect(await getEntry(ENTRY_ID.toUpperCase(), USER_ID)).toEqual({ data: ENTRY });
  });
});
