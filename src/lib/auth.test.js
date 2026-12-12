// Пункт 6 плана проверок: проверка полей формы входа и регистрации (без обращения к серверу).
import { describe, expect, test, vi } from 'vitest';

// Настоящий Supabase в тестах не нужен: подменяем подключение пустой заглушкой.
vi.mock('./supabase.js', () => ({ supabase: null, supabaseConfigured: false }));

const { validateCredentials } = await import('./auth.js');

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
