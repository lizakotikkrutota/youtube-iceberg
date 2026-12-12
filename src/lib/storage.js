// Записи в таблице Supabase public.entries (схема — sql/schema.sql).
// Каждый пользователь видит и меняет только свои строки: это проверяет сервер (RLS),
// фильтр по user_id здесь — для ясности. Все функции асинхронные и возвращают
// { data } или { error: 'текст для пользователя' } — исключений не бросают.
import { supabase } from './supabase.js';

const COLUMNS = 'id, video_id, url, title, author, rating, thoughts, timecodes, created_at, updated_at';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Строка таблицы → запись в виде, привычном страницам
function fromRow(r) {
  return {
    id: r.id,
    videoId: r.video_id,
    url: r.url,
    title: r.title,
    author: r.author || '',
    rating: r.rating,
    thoughts: r.thoughts || '',
    timecodes: Array.isArray(r.timecodes) ? r.timecodes : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function errorText(error, action) {
  if (!error?.code || error?.message?.includes('Failed to fetch')) {
    return `Не удалось ${action}: нет связи с сервером. Проверьте интернет и попробуйте ещё раз.`;
  }
  // 401 — вход устарел или его нет. Номер ответа supabase-js отдаёт рядом с ошибкой (status), run() его добавляет.
  if (['PGRST301', 'PGRST303', '42501'].includes(error.code) || error.status === 401) {
    return `Не удалось ${action}: вход устарел. Обновите страницу и войдите снова.`;
  }
  return `Не удалось ${action}. Попробуйте ещё раз.`;
}

async function run(action, query) {
  try {
    const { data, error, status } = await query;
    if (error) return { error: errorText({ ...error, status }, action), code: error.code };
    return { data };
  } catch (e) {
    return { error: errorText(e, action) };
  }
}

// Все записи пользователя, новые первыми
export async function loadEntries(userId) {
  const res = await run(
    'загрузить библиотеку',
    supabase.from('entries').select(COLUMNS).eq('user_id', userId).order('created_at', { ascending: false })
  );
  return res.error ? res : { data: res.data.map(fromRow) };
}

// Одна запись пользователя; { data: null }, если её нет
export async function getEntry(id, userId) {
  if (!UUID_RE.test(id)) return { data: null };
  const res = await run(
    'загрузить запись',
    supabase.from('entries').select(COLUMNS).eq('id', id).eq('user_id', userId).maybeSingle()
  );
  return res.error ? res : { data: res.data && fromRow(res.data) };
}

// Запись пользователя с этим видео или { data: null }
export async function findByVideoId(videoId, userId) {
  const res = await run(
    'проверить библиотеку',
    supabase.from('entries').select(COLUMNS).eq('video_id', videoId).eq('user_id', userId).maybeSingle()
  );
  return res.error ? res : { data: res.data && fromRow(res.data) };
}

// Новая запись. user_id, id и даты ставит сервер.
export async function createEntry({ videoId, title, author, rating, thoughts, timecodes }) {
  const res = await run(
    'сохранить',
    supabase
      .from('entries')
      .insert({ video_id: videoId, title, author, rating, thoughts, timecodes })
      .select(COLUMNS)
      .single()
  );
  if (res.code === '23505') return { error: 'Это видео уже есть в вашей библиотеке.' };
  return res.error ? res : { data: fromRow(res.data) };
}

// Изменение записи: отправляются только rating, thoughts и timecodes.
export async function updateEntry(id, { rating, thoughts, timecodes }) {
  const res = await run(
    'сохранить',
    supabase.from('entries').update({ rating, thoughts, timecodes }).eq('id', id).select(COLUMNS).maybeSingle()
  );
  if (res.error) return res;
  if (!res.data) return { error: 'Не удалось сохранить: запись не найдена — возможно, её уже удалили.' };
  return { data: fromRow(res.data) };
}

// Удаление. { data: true }, если строка удалена.
export async function deleteEntry(id) {
  const res = await run('удалить', supabase.from('entries').delete().eq('id', id).select('id'));
  if (res.error) return res;
  if (!res.data.length) return { error: 'Не удалось удалить: запись не найдена — возможно, её уже удалили.' };
  return { data: true };
}
