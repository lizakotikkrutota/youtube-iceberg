// Mock-авторизация: всё в браузере, без сервера и без обмена данными с внешними системами.
// Пользователи: localStorage «yt-diary.users» — [{ id, name, salt, passwordHash, createdAt }].
// Сессия: localStorage «yt-diary.session» — { userId, signedInAt }.
// Пароль не хранится текстом: только SHA-256 от «соль:пароль».

const USERS_KEY = 'yt-diary.users';
const SESSION_KEY = 'yt-diary.session';
const MOCK_DELAY_MS = 700; // имитация ответа «сервера»

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function loadUsers() {
  const list = read(USERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

function randomId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function hashPassword(salt, password) {
  const text = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // запасной вариант для старых браузеров (только для прототипа)
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (Math.imul(31, h) + text.charCodeAt(i)) | 0;
  return `weak-${h}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sameName = (a, b) => a.trim().toLocaleLowerCase('ru') === b.trim().toLocaleLowerCase('ru');

// Текущий пользователь по сохранённой сессии или null
export function getCurrentUser() {
  const session = read(SESSION_KEY, null);
  if (!session || !session.userId) return null;
  const user = loadUsers().find((u) => u.id === session.userId);
  return user ? { id: user.id, name: user.name } : null;
}

// Проверка полей формы. Возвращает текст ошибки или ''.
export function validateCredentials(name, password) {
  const n = name.trim();
  if (n.length < 2 || n.length > 30) return 'Имя — от 2 до 30 символов.';
  if (password.length < 4) return 'Пароль — не короче 4 символов.';
  return '';
}

// Вход. Новое имя — создаётся аккаунт; известное — проверяется пароль.
// Возвращает { user, created } или { error }.
export async function signIn(name, password) {
  await sleep(MOCK_DELAY_MS);

  const invalid = validateCredentials(name, password);
  if (invalid) return { error: invalid };

  const users = loadUsers();
  const existing = users.find((u) => sameName(u.name, name));
  let user = existing;
  let created = false;

  if (existing) {
    const hash = await hashPassword(existing.salt, password);
    if (hash !== existing.passwordHash) return { error: 'Неверный пароль для этого имени.' };
  } else {
    const salt = randomId();
    user = {
      id: randomId(),
      name: name.trim(),
      salt,
      passwordHash: await hashPassword(salt, password),
      createdAt: new Date().toISOString(),
    };
    if (!write(USERS_KEY, [...users, user])) {
      return { error: 'Не удалось сохранить аккаунт: браузер не дал записать данные.' };
    }
    created = true;
  }

  if (!write(SESSION_KEY, { userId: user.id, signedInAt: new Date().toISOString() })) {
    return { error: 'Не удалось войти: браузер не дал записать данные.' };
  }
  return { user: { id: user.id, name: user.name }, created };
}

export function signOut() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ничего: сессия просто останется до очистки данных сайта
  }
}
