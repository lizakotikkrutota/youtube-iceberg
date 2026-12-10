const KEY = 'yt-diary.entries';

// Запись: { id, ownerId, videoId, url, title, author, rating, thoughts, timecodes, createdAt, updatedAt }
// ownerId — id пользователя (см. auth.js); у записей, созданных до входа, его нет — их забирает
// первый вошедший пользователь (claimOrphanEntries).
// timecodes: [{ id, time (секунды), note }], по возрастанию времени; у старых записей поля нет

function loadAll() {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeEntries(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// Записи только этого пользователя
export function loadEntries(ownerId) {
  return loadAll().filter((e) => e.ownerId === ownerId);
}

export function getEntry(id, ownerId) {
  return loadEntries(ownerId).find((e) => e.id === id) || null;
}

export function findByVideoId(videoId, ownerId) {
  return loadEntries(ownerId).find((e) => e.videoId === videoId) || null;
}

// Записи без владельца (созданные до появления входа) переходят к этому пользователю
export function claimOrphanEntries(ownerId) {
  const list = loadAll();
  if (!list.some((e) => !e.ownerId)) return true;
  return writeEntries(list.map((e) => (e.ownerId ? e : { ...e, ownerId })));
}

// Создаёт новую запись (если нет id) или обновляет существующую своего владельца.
// Возвращает сохранённую запись или null.
export function saveEntry(entry) {
  const list = loadAll();
  const now = new Date().toISOString();
  let saved;

  if (entry.id) {
    const i = list.findIndex((e) => e.id === entry.id && e.ownerId === entry.ownerId);
    if (i === -1) return null;
    saved = { ...list[i], ...entry, updatedAt: now };
    list[i] = saved;
  } else {
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    saved = { ...entry, id, createdAt: now, updatedAt: now };
    list.push(saved);
  }

  return writeEntries(list) ? saved : null;
}

export function deleteEntry(id, ownerId) {
  return writeEntries(loadAll().filter((e) => !(e.id === id && e.ownerId === ownerId)));
}
