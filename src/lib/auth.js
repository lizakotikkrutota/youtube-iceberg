// Вход по почте и паролю через Supabase Auth.
// Аккаунты хранит Supabase (пароль — только хешем на сервере), имя — в профиле (user_metadata.name).
import { supabase } from './supabase.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;

// Пользователь Supabase → то, что нужно страницам: { id, name, email }
export function toUser(authUser) {
  if (!authUser) return null;
  const email = authUser.email || '';
  const name = (authUser.user_metadata?.name || '').trim() || email.split('@')[0];
  return { id: authUser.id, name, email };
}

// Проверка полей формы. mode: 'signin' | 'signup'. Возвращает текст ошибки или ''.
export function validateCredentials({ mode, name = '', email, password }) {
  if (mode === 'signup') {
    const n = name.trim();
    if (n.length < 2 || n.length > 30) return 'Имя — от 2 до 30 символов.';
  }
  if (!EMAIL_RE.test(email.trim())) return 'Проверьте адрес почты: например, name@mail.ru.';
  if (mode === 'signup' && password.length < MIN_PASSWORD) {
    return `Пароль — не короче ${MIN_PASSWORD} символов.`;
  }
  if (!password) return 'Введите пароль.';
  return '';
}

// Ошибки Supabase Auth → понятный текст
function authMessage(error) {
  const code = error?.code || '';
  if (code === 'invalid_credentials') return 'Неверная почта или пароль.';
  if (code === 'user_already_exists' || code === 'email_exists') {
    return 'Аккаунт с этой почтой уже есть — войдите.';
  }
  if (code === 'email_not_confirmed') return 'Почта не подтверждена: откройте письмо от Supabase и перейдите по ссылке.';
  if (code === 'weak_password') return `Пароль слишком простой: нужно не меньше ${MIN_PASSWORD} символов.`;
  if (code === 'email_address_invalid') return 'Проверьте адрес почты.';
  if (code === 'signup_disabled' || code === 'email_provider_disabled') {
    return 'Регистрация сейчас закрыта.';
  }
  if (code.startsWith('over_') || error?.status === 429) {
    return 'Слишком много попыток. Подождите несколько минут и попробуйте снова.';
  }
  if (!error?.status || error?.name === 'AuthRetryableFetchError') {
    return 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.';
  }
  return 'Не получилось. Попробуйте ещё раз.';
}

// Вход. Возвращает { user } или { error }.
export async function signIn(email, password) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { error: authMessage(error) };
    return { user: toUser(data.user) };
  } catch (e) {
    return { error: authMessage(e) };
  }
}

// Регистрация. Возвращает { user }, { needsConfirm: true } (если в Supabase включено
// подтверждение почты) или { error }.
export async function signUp(name, email, password) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { name: name.trim() } },
    });
    if (error) return { error: authMessage(error) };
    if (!data.session) return { needsConfirm: true };
    return { user: toUser(data.user) };
  } catch (e) {
    return { error: authMessage(e) };
  }
}

// Выход только в этом браузере
export async function signOut() {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // сессию библиотека всё равно удаляет из браузера
  }
}
