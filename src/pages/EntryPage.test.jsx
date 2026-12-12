// @vitest-environment jsdom
// Пункты 12–13 плана проверок: страница записи в имитации браузера.
// Supabase (storage.js) и название видео с YouTube заменены заглушками — сервер и интернет не нужны.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MantineProvider } from '@mantine/core';
import { theme } from '../theme.js';
import { UserContext } from '../lib/user.js';

vi.mock('../lib/storage.js', () => ({
  getEntry: vi.fn(),
  findByVideoId: vi.fn(),
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
}));

vi.mock('../lib/youtube.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchVideoInfo: vi.fn(),
}));

const storage = await import('../lib/storage.js');
const youtube = await import('../lib/youtube.js');
const { default: EntryPage } = await import('./EntryPage.jsx');

const USER = { id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', name: 'Тест', email: 'test@example.com' };
const ENTRY_ID = '11111111-2222-3333-4444-555555555555';
const ENTRY = {
  id: ENTRY_ID,
  videoId: 'dQw4w9WgXcQ',
  url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  title: 'Сохранённое видео',
  author: 'Автор',
  rating: 4,
  thoughts: 'старая мысль',
  timecodes: [{ id: 't1', time: 65, note: 'момент' }],
  createdAt: '2026-12-13T10:00:00Z',
  updatedAt: '2026-12-13T10:00:00Z',
};

const NEW_PATH = '/entry/new?v=dQw4w9WgXcQ';
const OLD_PATH = `/entry/${ENTRY_ID}`;
const LIBRARY = 'Библиотека (тестовая главная)';

// Рисует приложение с одной страницей записи; «/» — простая заглушка библиотеки
function open(path) {
  const user = userEvent.setup();
  render(
    <MantineProvider theme={theme} env="test">
      <MemoryRouter initialEntries={[path]}>
        <UserContext.Provider value={{ user: USER, logout() {} }}>
          <Routes>
            <Route path="/" element={<p>{LIBRARY}</p>} />
            <Route path="/entry/:id" element={<EntryPage />} />
          </Routes>
        </UserContext.Provider>
      </MemoryRouter>
    </MantineProvider>
  );
  return user;
}

const saveButton = () => screen.getByRole('button', { name: /Сохран/ });
const star = (n) => screen.getByLabelText(`${n} из 5`);
const backLink = () => screen.getByRole('link', { name: '← Назад' });
const leaveDialog = () => screen.queryByRole('dialog', { name: 'Уйти без сохранения?' });
const HINT = 'Поставьте оценку, чтобы сохранить запись.';

// Ждём, пока страница загрузит запись (или подтянет название нового видео)
const ready = (title) => screen.findByRole('heading', { name: title });

beforeEach(() => {
  vi.clearAllMocks();
  storage.findByVideoId.mockResolvedValue({ data: null });
  storage.getEntry.mockResolvedValue({ data: ENTRY });
  storage.createEntry.mockResolvedValue({ data: { ...ENTRY, id: 'new-id' } });
  storage.updateEntry.mockResolvedValue({ data: ENTRY });
  youtube.fetchVideoInfo.mockResolvedValue({ title: 'Тестовое видео', author: 'Тестовый автор' });
});

describe('кнопка «Сохранить» (п. 12)', () => {
  test('12.1 новое видео без оценки → кнопка неактивна, видна подсказка, нажатие ничего не отправляет', async () => {
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    expect(saveButton()).toBeDisabled();
    expect(screen.getByText(HINT)).toBeInTheDocument();
    await user.click(saveButton());
    expect(storage.createEntry).not.toHaveBeenCalled();
  });

  test('12.2 поставили «3 из 5» → кнопка активна, подсказка исчезла', async () => {
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    await user.click(star(3));
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  test('12.3 оценка 3 → «Сохранить» → запись отправлена с оценкой 3, открылась библиотека', async () => {
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    await user.click(star(3));
    await user.click(saveButton());

    expect(storage.createEntry).toHaveBeenCalledTimes(1);
    expect(storage.createEntry).toHaveBeenCalledWith({
      videoId: 'dQw4w9WgXcQ',
      title: 'Тестовое видео',
      author: 'Тестовый автор',
      rating: 3,
      thoughts: '',
      timecodes: [],
    });
    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
  });

  test('12.4 сервер ещё не ответил → «Сохраняем…», кнопка неактивна, второй раз не отправить', async () => {
    let answer;
    storage.createEntry.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    await user.click(star(3));
    await user.click(saveButton());

    expect(saveButton()).toHaveTextContent('Сохраняем…');
    expect(saveButton()).toBeDisabled();
    await user.click(saveButton());
    expect(storage.createEntry).toHaveBeenCalledTimes(1);

    answer({ data: { ...ENTRY, id: 'new-id' } });
    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
  });

  test('12.5 сохранённая запись с оценкой 4 → кнопка активна сразу', async () => {
    open(OLD_PATH);
    await ready('Сохранённое видео');

    expect(star(4)).toBeChecked();
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  test('12.6 сервер ответил ошибкой → текст ошибки, остаёмся на странице, введённое на месте, кнопка снова активна', async () => {
    const ERROR = 'Не удалось сохранить: нет связи с сервером. Проверьте интернет и попробуйте ещё раз.';
    storage.createEntry.mockResolvedValue({ error: ERROR });
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    await user.click(star(3));
    await user.type(screen.getByLabelText('Мысли'), 'важная мысль');
    await user.click(saveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(ERROR);
    expect(screen.queryByText(LIBRARY)).not.toBeInTheDocument();
    expect(star(3)).toBeChecked();
    expect(screen.getByLabelText('Мысли')).toHaveValue('важная мысль');
    expect(saveButton()).toBeEnabled();
    expect(saveButton()).toHaveTextContent('Сохранить');
  });
});

describe('окно «Уйти без сохранения?» (п. 13)', () => {
  test('13.1 сохранённая запись без правок → «← Назад» сразу открывает библиотеку', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(backLink());
    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
    expect(leaveDialog()).toBeNull();
  });

  test('13.2 поменяли оценку → «← Назад» → появилось окно', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(star(2));
    await user.click(backLink());

    expect(leaveDialog()).toBeInTheDocument();
    expect(screen.queryByText(LIBRARY)).not.toBeInTheDocument();
  });

  test('13.3 в окне «Остаться» → окно закрылось, новая оценка на месте, мы на странице записи', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(star(2));
    await user.click(backLink());
    await user.click(screen.getByRole('button', { name: 'Остаться' }));

    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(star(2)).toBeChecked();
    expect(screen.queryByText(LIBRARY)).not.toBeInTheDocument();
  });

  test('13.4 в окне «Уйти» → открылась библиотека, на сервер ничего не отправлено', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(star(2));
    await user.click(backLink());
    await user.click(screen.getByRole('button', { name: 'Уйти' }));

    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
    expect(storage.updateEntry).not.toHaveBeenCalled();
    expect(storage.createEntry).not.toHaveBeenCalled();
  });

  test('13.5 изменили мысли → «← Назад» → окно появляется', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.type(screen.getByLabelText('Мысли'), ' и новая');
    await user.click(backLink());

    expect(leaveDialog()).toBeInTheDocument();
  });

  test('13.6 изменили и вернули как было (оценка 4→2→4, мысли +«!» и стёрли) → окна нет', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(star(2));
    await user.click(star(4));
    const thoughts = screen.getByLabelText('Мысли');
    await user.type(thoughts, '!');
    await user.type(thoughts, '{Backspace}');
    await user.click(backLink());

    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
    expect(leaveDialog()).toBeNull();
  });

  test('13.7 добавили пустую строку тайм-кода → окна нет', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(screen.getByRole('button', { name: '+ Добавить тайм-код' }));
    expect(screen.getAllByLabelText('Время')).toHaveLength(2);
    await user.click(backLink());

    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
    expect(leaveDialog()).toBeNull();
  });

  test('13.8 новое видео, название подтянулось само, больше ничего не трогали → окна нет', async () => {
    const user = open(NEW_PATH);
    await ready('Тестовое видео');

    await user.click(backLink());
    expect(await screen.findByText(LIBRARY)).toBeInTheDocument();
    expect(leaveDialog()).toBeNull();
  });

  test('13.9 в открытом окне нажали Escape → окно закрылось, введённое на месте', async () => {
    const user = open(OLD_PATH);
    await ready('Сохранённое видео');

    await user.click(star(2));
    await user.type(screen.getByLabelText('Мысли'), ' и новая');
    await user.click(backLink());
    expect(leaveDialog()).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(leaveDialog()).toBeNull());
    expect(star(2)).toBeChecked();
    expect(screen.getByLabelText('Мысли')).toHaveValue('старая мысль и новая');
    expect(screen.queryByText(LIBRARY)).not.toBeInTheDocument();
  });
});
