// Пункт 6 плана проверок: проверка полей формы входа и регистрации (без обращения к серверу).
// Пункт 11: ошибки Supabase Auth переводятся в понятные тексты.
import { beforeEach, describe, expect, test, vi } from 'vitest';

// Настоящий Supabase в тестах не нужен: заглушка запоминает, с чем её вызвали,
// и отдаёт заданный ответ { data, error } или бросает исключение.
const auth = vi.hoisted(() => ({ calls: [], result: null, throws: null }));

vi.mock('./supabase.js', () => {
  const answer = (name) => async (args) => {
    auth.calls.push([name, args]);
    if (auth.throws) throw auth.throws;
    return auth.result;
  };
  return {
    supabaseConfigured: true,
    supabase: { auth: { signInWithPassword: answer('signIn'), signUp: answer('signUp') } },
  };
});

const { validateCredentials, signIn, signUp } = await import('./auth.js');

beforeEach(() => {
  auth.calls.length = 0;
  auth.result = null;
  auth.throws = null;
});

const GOOD = { name: 'Тест', email: 'test@example.com', password: '12345678' };

describe('validateCredentials — регистрация (п. 6)', () => {
  test('всё верно → пустая строка (ошибок нет)', () => {
    expect(validateCredentials({ mode: 'signup', ...GOOD })).toBe('');
  });

  test.each([
    [{ password: '1234567' }, 'Пароль — не короче 8 символов.', 'пароль 7 символов'],
    [{ password: '' }, 'Пароль — не короче 8 символов.', 'пустой пароль'],
    [{ name: 'А' }, 'Имя — от 2 до 30 символов.', 'имя 1 символ'],
    [{ name: '  А  ' }, 'Имя — от 2 до 30 символов.', 'имя 1 символ с пробелами'],
    [{ name: 'А'.repeat(31) }, 'Имя — от 2 до 30 символов.', 'имя 31 символ'],
    [{ name: '' }, 'Имя — от 2 до 30 символов.', 'пустое имя'],
    [{ email: 'test@example' }, 'Проверьте адрес почты: например, name@mail.ru.', 'почта без точки'],
    [{ email: 'testexample.com' }, 'Проверьте адрес почты: например, name@mail.ru.', 'почта без @'],
    [{ email: 'te st@example.com' }, 'Проверьте адрес почты: например, name@mail.ru.', 'пробел в почте'],
  ])('%o → «%s» (%s)', (patch, message) => {
    expect(validateCredentials({ mode: 'signup', ...GOOD, ...patch })).toBe(message);
  });

  test('ровно 8 символов пароля, имя 2 и 30 символов — подходят (границы)', () => {
    expect(validateCredentials({ mode: 'signup', ...GOOD, password: '12345678' })).toBe('');
    expect(validateCredentials({ mode: 'signup', ...GOOD, name: 'Ая' })).toBe('');
    expect(validateCredentials({ mode: 'signup', ...GOOD, name: 'А'.repeat(30) })).toBe('');
  });

  test('пробелы вокруг почты не мешают', () => {
    expect(validateCredentials({ mode: 'signup', ...GOOD, email: '  test@example.com ' })).toBe('');
  });
});

describe('validateCredentials — вход (п. 6)', () => {
  test('почта и любой непустой пароль → ошибок нет (длину пароля проверяет сервер)', () => {
    expect(validateCredentials({ mode: 'signin', email: GOOD.email, password: '1' })).toBe('');
  });

  test('имя при входе не проверяется', () => {
    expect(validateCredentials({ mode: 'signin', email: GOOD.email, password: 'x' })).toBe('');
  });

  test('пустой пароль → «Введите пароль.»', () => {
    expect(validateCredentials({ mode: 'signin', email: GOOD.email, password: '' })).toBe('Введите пароль.');
  });

  test('неверная почта → подсказка про почту', () => {
    expect(validateCredentials({ mode: 'signin', email: 'hello', password: 'x' })).toBe(
      'Проверьте адрес почты: например, name@mail.ru.'
    );
  });
});

// Ошибка Supabase Auth в том виде, в каком её отдаёт supabase-js
const authError = (status, code, name = 'AuthApiError') => ({
  data: { user: null, session: null },
  error: { name, status, code, message: code || 'error' },
});
const AUTH_USER = { id: 'u-1', email: 'test@example.com', user_metadata: { name: 'Тест' } };

const NET = 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.';
const MANY = 'Слишком много попыток. Подождите несколько минут и попробуйте снова.';

describe('signIn — тексты ошибок входа (п. 11)', () => {
  test.each([
    [400, 'invalid_credentials', 'Неверная почта или пароль.'],
    [400, 'email_not_confirmed', 'Почта не подтверждена: откройте письмо от Supabase и перейдите по ссылке.'],
    [429, 'over_request_rate_limit', MANY],
    [429, '', MANY],
    [500, 'unexpected_failure', 'Не получилось. Попробуйте ещё раз.'],
  ])('сервер: %i, код «%s» → «%s»', async (status, code, message) => {
    auth.result = authError(status, code);
    expect(await signIn('test@example.com', 'secret12')).toEqual({ error: message });
  });

  test('нет сети (AuthRetryableFetchError, status 0) → «Нет связи…»', async () => {
    auth.result = authError(0, '', 'AuthRetryableFetchError');
    expect(await signIn('test@example.com', 'secret12')).toEqual({ error: NET });
  });

  test('библиотека бросила исключение → не падает, «Нет связи…»', async () => {
    auth.throws = new TypeError('Failed to fetch');
    expect(await signIn('test@example.com', 'secret12')).toEqual({ error: NET });
  });

  test('успешный вход: почта без пробелов уходит на сервер, возвращается { id, name, email }', async () => {
    auth.result = { data: { user: AUTH_USER, session: {} }, error: null };
    expect(await signIn('  test@example.com ', 'secret12')).toEqual({
      user: { id: 'u-1', name: 'Тест', email: 'test@example.com' },
    });
    expect(auth.calls).toEqual([['signIn', { email: 'test@example.com', password: 'secret12' }]]);
  });

  test('у аккаунта нет имени → имя берётся из почты до @', async () => {
    auth.result = { data: { user: { id: 'u-2', email: 'liza@example.com', user_metadata: {} }, session: {} }, error: null };
    expect(await signIn('liza@example.com', 'secret12')).toEqual({ user: { id: 'u-2', name: 'liza', email: 'liza@example.com' } });
  });
});

describe('signUp — тексты ошибок регистрации (п. 11)', () => {
  test.each([
    [422, 'user_already_exists', 'Аккаунт с этой почтой уже есть — войдите.'],
    [422, 'email_exists', 'Аккаунт с этой почтой уже есть — войдите.'],
    [422, 'weak_password', 'Пароль слишком простой: нужно не меньше 8 символов.'],
    [400, 'email_address_invalid', 'Проверьте адрес почты.'],
    [422, 'signup_disabled', 'Регистрация сейчас закрыта.'],
    [429, 'over_email_send_rate_limit', MANY],
  ])('сервер: %i, код «%s» → «%s»', async (status, code, message) => {
    auth.result = authError(status, code);
    expect(await signUp('Тест', 'test@example.com', 'secret12')).toEqual({ error: message });
  });

  test('успех без сессии (нужно подтвердить почту) → { needsConfirm: true }', async () => {
    auth.result = { data: { user: AUTH_USER, session: null }, error: null };
    expect(await signUp('Тест', 'test@example.com', 'secret12')).toEqual({ needsConfirm: true });
  });

  test('успех с сессией → пользователь; имя и почта уходят без пробелов', async () => {
    auth.result = { data: { user: AUTH_USER, session: {} }, error: null };
    expect(await signUp('  Тест ', ' test@example.com ', 'secret12')).toEqual({
      user: { id: 'u-1', name: 'Тест', email: 'test@example.com' },
    });
    expect(auth.calls).toEqual([
      ['signUp', { email: 'test@example.com', password: 'secret12', options: { data: { name: 'Тест' } } }],
    ]);
  });
});
