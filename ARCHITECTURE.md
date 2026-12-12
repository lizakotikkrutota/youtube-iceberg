# ARCHITECTURE.md — как устроено приложение «YouTube Айсберг»

Описание **фактической реализации** (по коду на 13 декабря 2026, ветка `main`). Требования и описание данных «для людей» — в [PRD.md](PRD.md) (раздел 6), внешний вид — в [DESIGN.md](DESIGN.md).

## 1. Обзор

- Одностраничное веб-приложение (SPA) на **React 18 + Vite 6**, JavaScript, без TypeScript.
- **Сервер — Supabase**: база PostgreSQL (таблица `public.entries`) и Supabase Auth (почта + пароль). Своего бэкенда нет: браузер обращается к Supabase через `@supabase/supabase-js` с **publishable key**. Доступ к данным ограничивает сама база — права и политики RLS из [sql/schema.sql](sql/schema.sql).
- Маршрутизация — `react-router-dom` 6. Библиотека компонентов — **Mantine 8** (`@mantine/core`, `@mantine/hooks`).
- Внешние обращения из браузера:
  - Supabase `https://<проект>.supabase.co` — вход (`/auth/v1`) и записи (`/rest/v1/entries`);
  - YouTube oEmbed `https://www.youtube.com/oembed?url=…&format=json` — название и автор видео (без ключа);
  - обложки `https://img.youtube.com/vi/<videoId>/hqdefault.jpg`;
  - шрифты Google Fonts (Tiny5, Rubik) из `index.html`.
- Настройки: `.env.local` (не в Git) с `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY`; шаблон — `.env.example`. Vite читает файл при старте, после правки dev-сервер нужно перезапустить. Без настроек приложение показывает сообщение вместо экрана входа.
- Запуск: `npm install`, `npm run dev` → http://localhost:5174 (`strictPort: true`). Автотесты: `npm test` (Vitest, раздел 11). Сборка: `npm run build` → `dist/` (publishable key попадает в сборку — так и задумано; secret key не используется). Сборка рассчитана на подпапку `/youtube-iceberg/` (раздел 12).

## 2. Структура папок

| Файл | Ответственность |
|---|---|
| `index.html` | HTML-оболочка, шрифты Google Fonts, заголовок вкладки, корень `#root` |
| `vite.config.js` | Vite + плагин React; порт 5174; `base`: `/` для `npm run dev`, `/youtube-iceberg/` для сборки; настройка Vitest (`test`: среда `node`, файлы `src/**/*.test.{js,jsx}`, подготовка `src/test/setup.js`) |
| `src/test/setup.js` | Подготовка тестов компонентов (раздел 11) |
| `playwright.config.js`, `e2e/smoke.spec.js` | Smoke-тест опубликованного сайта (раздел 13) |
| `.github/workflows/ci.yml` | GitHub Actions: проверки и публикация на GitHub Pages (раздел 12) |
| `.env.example` | шаблон настроек Supabase с пустыми значениями |
| `sql/schema.sql` | схема базы: таблица `entries`, проверки, триггер `updated_at`, права, политики RLS. Применяется вручную в Supabase → SQL Editor (папка не `supabase/`, чтобы GitHub-интеграция Supabase не применяла её сама) |
| `src/main.jsx` | Точка входа: `MantineProvider` (тема, светлая схема) → `BrowserRouter` (`basename` = `import.meta.env.BASE_URL`) → `App`; стили Mantine в CSS-слое, затем `index.css` |
| `src/App.jsx` | Корень: следит за сессией Supabase, показывает «Загружаем…», экран входа или маршруты; `UserContext` |
| `src/theme.js` | Тема Mantine: шрифты, скругления 0, цвета льда, своя рамка фокуса |
| `src/index.css` | Все стили по DESIGN.md |
| **Страницы** | |
| `src/pages/LoginPage.jsx` | Экран «ВХОД» / «НОВЫЙ АККАУНТ»: почта, пароль, имя при регистрации |
| `src/pages/HomePage.jsx` | Главная: имя и «ВЫЙТИ», строка ссылки, библиотека (загрузка, ошибка с «Повторить») |
| `src/pages/EntryPage.jsx` | `EntryPage` — загрузка записи / проверка дубля; `EntryForm` — создание, просмотр, редактирование, удаление |
| **Компоненты** | |
| `src/components/Iceberg.jsx` | Рамка страницы-айсберга с боковыми волнами; принимает `bar` (полоса) и `children` (тело) |
| `src/components/Pixel.jsx` | Пиксельные SVG-спрайты |
| `src/components/UrlInput.jsx` | Панель «НОВОЕ ВИДЕО»: поле ссылки + «ДОБАВИТЬ», показ ошибки |
| `src/components/VideoCard.jsx` | Карточка в библиотеке (ссылка на `/entry/:id`) |
| `src/components/StarRating.jsx` | Оценка: Mantine `Rating` или картинка из звёзд |
| `src/components/Timecodes.jsx` | Блок «Тайм-коды» и логика времени: `parseTime`, `formatTime`, `toRows`, `finalizeTimecodes` |
| **Логика и данные** | |
| `src/lib/supabase.js` | Клиент Supabase (`supabase`) и флаг `supabaseConfigured` |
| `src/lib/auth.js` | Вход, регистрация, выход, проверка полей, тексты ошибок |
| `src/lib/storage.js` | Чтение и запись таблицы `entries`, перевод строк в формат страниц |
| `src/lib/user.js` | `UserContext` и хук `useUser()` |
| `src/lib/youtube.js` | `parseVideoId`, `videoUrl`, `thumbnailUrl`, `fetchVideoInfo` |
| `public/favicon.svg` | Иконка вкладки |

## 3. Поток управления

```
index.html → main.jsx
  MantineProvider → BrowserRouter → App
    App: нет .env.local → сообщение о настройках
         user = undefined → «Загружаем…» (supabase.auth.getSession)
         onAuthStateChange → setUser(toUser(session.user) | null)   (вход, выход, обновление токена, другая вкладка)
      user = null → <LoginPage onLogin>     (адрес в строке не меняется)
      user       → <UserContext.Provider value={{ user, logout }}>
                     <Routes> HomePage | EntryPage </Routes>
```

- `user` — `{ id, name, email }`: `name` из `user_metadata.name`, иначе часть почты до `@`.
- `logout()`: `signOut()` (`scope: 'local'`, только этот браузер) → `setUser(null)` → `navigate('/')`.

## 4. Маршруты и экраны

| Адрес | Экран | Примечание |
|---|---|---|
| любой, пока нет входа | `LoginPage` | своего адреса нет; после входа открывается адрес из строки браузера |
| `/` | `HomePage` | |
| `/entry/new?v=<videoId>` | `EntryPage` (новая запись) | неверный `videoId` → редирект на `/`; если у пользователя уже есть запись с этим видео (запрос `findByVideoId`) → редирект на `/entry/<id>` |
| `/entry/:id` | `EntryPage` (существующая) | чужая или несуществующая → «Запись не найдена» (сервер чужую строку не отдаёт) |
| `*` | — | редирект на `/` |

У `EntryPage` `key` = id пользователя + путь + query, у `HomePage` — id пользователя: при переходе между записями и при смене аккаунта состояние создаётся заново.

## 5. Модель данных

### 5.1. Таблица `public.entries` (Supabase)

| Колонка | Тип | Правило в базе | В приложении |
|---|---|---|---|
| `id` | uuid | PK, `gen_random_uuid()` | `id` |
| `user_id` | uuid | NOT NULL, по умолчанию `auth.uid()`, FK → `auth.users(id)` ON DELETE CASCADE | не передаётся, сервер ставит сам |
| `video_id` | text | `^[A-Za-z0-9_-]{11}$` | `videoId` |
| `url` | text | генерируется из `video_id` | `url` |
| `title` | text | 1–300 символов | `title` |
| `author` | text | до 200, по умолчанию `''` | `author` |
| `rating` | smallint | 1–5 | `rating` |
| `thoughts` | text | до 50 000, по умолчанию `''` | `thoughts` |
| `timecodes` | jsonb | по умолчанию `[]`; `timecodes_valid()`: массив до 500 объектов `{ id: string, time: целое ≥ 0, note: string ≤ 2000 }` | `timecodes` |
| `created_at` | timestamptz | `now()` | `createdAt` |
| `updated_at` | timestamptz | `now()`, триггер `set_updated_at` при каждом UPDATE | `updatedAt` |

Ограничение `unique (user_id, video_id)` — у пользователя одна запись на видео (ошибка `23505` → «Это видео уже есть в вашей библиотеке.»). `storage.js` переводит строки в camelCase (`fromRow`), страницы работают с прежним форматом записи.

### 5.2. Тайм-код (`entry.timecodes[]`)

| Поле | Тип | Обязательность |
|---|---|---|
| `id` | string (UUID) | всегда |
| `time` | integer ≥ 0, секунды от начала | всегда |
| `note` | string | может быть `''` |

Массив отсортирован по `time`. Одинаковое `time` допускается. В редакторе (только в памяти страницы) строка выглядит как `{ id, text, note }`, где `text` — время, как его набрали («12:30»).

### 5.3. Аккаунт и сессия

- Аккаунты — Supabase Auth (`auth.users`): `id`, `email`, хеш пароля на сервере, `user_metadata.name` (задаётся в `signUp`).
- Сессия — в localStorage браузера под ключом `sb-<проект>-auth-token`; её создаёт, обновляет и удаляет `supabase-js`.
- Ключи старой версии `yt-diary.entries`, `yt-diary.users`, `yt-diary.session` приложение больше не читает и не удаляет.

### 5.4. Связи

```
auth.users 1 ──── * entries      (entries.user_id → auth.users.id, ON DELETE CASCADE)
entries    1 ──── * timecode     (вложены в entries.timecodes)
(user_id, video_id) — уникальная пара
```

### 5.5. Права и RLS (`sql/schema.sql`)

| Роль | Права на `entries` |
|---|---|
| `anon` (гость) | никаких (`revoke all`) → `permission denied`, HTTP 401 |
| `authenticated` | `select`, `delete`; `insert` только колонок `video_id, title, author, rating, thoughts, timecodes` (`created_at` и `updated_at` ставит сервер); `update` только `rating, thoughts, timecodes` |

RLS включён, четыре политики для `authenticated` (select / insert / update / delete) с условием `(select auth.uid()) = user_id`; у update — и `using`, и `with check`. Итог: пользователь видит и меняет только свои строки, не может указать чужой `user_id`, сменить владельца, видео, название и дату создания. Функцию `timecodes_valid` гость вызвать не может, `set_updated_at` не может вызвать никто напрямую.

## 6. Слой данных

### 6.1. `src/lib/storage.js`

Все функции асинхронные, исключений не бросают и возвращают `{ data }` или `{ error: 'текст для пользователя' }`. Запросы дополнительно фильтруются по `user_id` (для ясности; защита — RLS).

| Функция | Запрос |
|---|---|
| `loadEntries(userId)` | `select … order by created_at desc` |
| `getEntry(id, userId)` | одна строка или `{ data: null }`; id не в формате UUID → сразу `null` |
| `findByVideoId(videoId, userId)` | строка с этим видео или `null` |
| `createEntry({ videoId, title, author, rating, thoughts, timecodes })` | `insert … select … single` |
| `updateEntry(id, { rating, thoughts, timecodes })` | `update` **только этих трёх полей**; 0 строк → «запись не найдена» |
| `deleteEntry(id)` | `delete … select id`; 0 строк → «запись не найдена» |

Ошибки: нет ответа / `Failed to fetch` → «нет связи с сервером…»; ответ `401` или коды `42501` / `PGRST301` / `PGRST303` → «вход устарел, обновите страницу»; остальное → «Попробуйте ещё раз». Номер ответа (`status`) supabase-js отдаёт рядом с ошибкой, а не внутри неё, — `run()` передаёт его в `errorText`.

### 6.2. `src/lib/auth.js`

| Функция | Что делает |
|---|---|
| `validateCredentials({ mode, name, email, password })` | имя 2–30 (только регистрация), почта `x@y.z`, пароль ≥ 8 при регистрации и не пустой при входе; текст ошибки или `''` |
| `signIn(email, password)` | `auth.signInWithPassword` → `{ user }` или `{ error }` |
| `signUp(name, email, password)` | `auth.signUp` с `user_metadata.name` → `{ user }`; если Supabase требует подтвердить почту (нет сессии) — `{ needsConfirm: true }` |
| `signOut()` | `auth.signOut({ scope: 'local' })` |
| `toUser(authUser)` | `{ id, name, email }` |

Коды ошибок Supabase переводятся в тексты: `invalid_credentials`, `user_already_exists` / `email_exists`, `email_not_confirmed`, `weak_password`, `email_address_invalid`, `signup_disabled`, `over_*` / 429, сетевая ошибка.

## 7. Потоки данных

**Вход.** `LoginPage.handleSubmit` → `validateCredentials` (без запроса к серверу) → `signIn` / `signUp` → `onLogin(user)`; параллельно `onAuthStateChange` в `App` обновляет `user`.

**Главная.** `HomePage` при открытии вызывает `loadEntries(user.id)`: «Загружаем библиотеку…» → карточки / «Пока пусто…» / ошибка с «Повторить». Дубль при добавлении ищется в уже загруженном списке; если список не загрузился, дубль проверит `EntryPage`.

**Добавление.**
1. `UrlInput` → `HomePage.handleAdd(url)` → `parseVideoId`. Ошибка → текст под полем.
2. Есть в загруженной библиотеке → `/entry/<id>`, нет → `/entry/new?v=<videoId>`.
3. `EntryPage`: `findByVideoId` → есть → редирект; нет → `EntryForm` → `fetchVideoInfo` (oEmbed) → название/автор или поле ручного ввода.
4. «Сохранить» → `finalizeTimecodes` → `createEntry` (кнопка «Сохраняем…», неактивна) → ответ сервера → `navigate('/')`. Ошибка → текст над кнопками, форма не меняется, можно нажать ещё раз.

**Редактирование.** `EntryPage` → `getEntry` → `EntryForm` с `existing` → правки в `useState` → `updateEntry(id, { rating, thoughts, timecodes })` → `navigate('/')` после ответа; ошибка — как при добавлении.

**Уход без сохранения.** «← НАЗАД» сравнивает форму с исходной записью (`hasChanges`): если есть правки — окно «Уйти без сохранения?». Кнопка «назад» браузера и закрытие вкладки не перехватываются.

**Удаление.** «Удалить» → `Modal` → `deleteEntry(id)` («Удаляем…», кнопки неактивны) → `navigate('/')`. Ошибка — текст в окне, окно остаётся открытым.

**Выход.** «ВЫЙТИ» → `signOut` → экран входа. Аккаунт и записи остаются на сервере.

**Тайм-коды → YouTube.** «▶» — ссылка `https://www.youtube.com/watch?v=<videoId>&t=<time>s` с `target="yt-<videoId>"` и `rel="noopener noreferrer"` (вкладка YouTube не получает доступа к странице приложения). Задумано, что все коды записи открываются в одной вкладке, но YouTube отвечает заголовком `Cross-Origin-Opener-Policy`, и браузер на деле открывает каждый раз новую вкладку — так было и до `rel` (проверено 2026-12-13, docs/SECURITY_AUDIT.md). Встроенного плеера нет. «Открыть на YouTube ↗» — та же ссылка без `t`, `target="_blank"`, `rel="noreferrer"`.

## 8. Валидация

| Что | Где | Правило |
|---|---|---|
| Ссылка | `youtube.js` `parseVideoId` | домены `youtube.com` (`www.`, `m.`, `music.`), `youtu.be`, `youtube-nocookie.com`; пути `/watch?v=`, `/shorts/`, `/embed/`, `/live/`, `/v/` |
| `videoId` | `EntryPage` и база | `^[A-Za-z0-9_-]{11}$` |
| Оценка | `EntryPage` и база | без оценки кнопка неактивна; в базе 1–5 |
| Время тайм-кода | `Timecodes.jsx` `parseTime` и база | в форме `м:сс` или `ч:мм:сс`; в базе — целое ≥ 0 |
| Длины полей | база | название 1–300, автор ≤ 200, мысли ≤ 50 000, заметка ≤ 2000, тайм-кодов ≤ 500 |
| Дубль видео | база | `unique (user_id, video_id)` |
| Почта, имя, пароль | `auth.js` и Supabase Auth | имя 2–30, почта `x@y.z`, пароль ≥ 8 при регистрации (минимум задаётся и в настройках Supabase) |

## 9. Ограничения и риски

- Нужен интернет: без связи библиотека не загружается, сохранение и удаление показывают ошибку (форма не теряется).
- Подтверждение почты выключено (встроенная почта Supabase пишет только участникам проекта): можно зарегистрироваться на чужую почту; восстановления пароля нет. Если подтверждение включено, регистрация отвечает «Подтвердите почту…».
- Администратор проекта Supabase видит все аккаунты и записи в панели.
- Если сессию не удалось обновить, `onAuthStateChange` возвращает экран входа — несохранённые правки на странице пропадают.
- Две вкладки не синхронизируются до перезагрузки; при сохранении побеждает последнее.
- Бесплатный проект Supabase засыпает после недели без активности.
- Записи старой версии в localStorage не переносятся на сервер.
- Схема применяется вручную; повторный запуск `sql/schema.sql` даёт «already exists» (файл выполняется одной транзакцией, поэтому ничего не ломает).
- Логика времени тайм-кодов живёт в `Timecodes.jsx`, а не в `src/lib/`.
- Аудит безопасности, принятые и известные риски — [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md).

## 10. Как проверить хранение

1. Создать аккаунт, добавить видео с оценкой, тайм-кодами и мыслями, сохранить.
2. Перезагрузить страницу и перезапустить `npm run dev` — вход и запись на месте; войти в другом браузере — та же библиотека.
3. Supabase → **Table Editor** → `entries`: строка с этими данными, `user_id` = id аккаунта (Authentication → Users).
4. Второй аккаунт: библиотека пустая, запись первого по прямой ссылке — «Запись не найдена».
5. Изменить запись — в таблице поменялись `rating` / `thoughts` / `timecodes` и `updated_at`; удалить — строка исчезла.
6. Гость: `curl "<URL>/rest/v1/entries?select=id" -H "apikey: <publishable key>"` → `401 permission denied for table entries`.

## 11. Автотесты

- **Vitest 3**, команда `npm test` (`vitest run`, один прогон). По умолчанию среда `node` — без браузера; тест страницы записи включает имитацию браузера пометкой `// @vitest-environment jsdom` в первой строке. К Supabase и YouTube тесты не обращаются.
- Тесты компонентов: `jsdom`, `@testing-library/react` (рисует страницу, ищет элементы по тексту и подписям), `@testing-library/user-event` (клики, ввод, клавиши), `@testing-library/jest-dom` (проверки `toBeDisabled`, `toBeChecked` и т.п.). Подготовка — `src/test/setup.js` (`setupFiles` в `vite.config.js`): подключает `jest-dom`, очищает страницу после каждого теста и добавляет в jsdom `matchMedia`, `ResizeObserver`, `scrollIntoView` для Mantine; в среде `node` ничего не делает.
- Файлы `*.test.js` лежат рядом с проверяемым кодом:

| Файл | Что проверяет |
|---|---|
| `src/lib/youtube.test.js` | `parseVideoId`: варианты ссылок (`watch`, `youtu.be`, `shorts`, `embed`, `live`, `m.`, `music.`, без `https://`, с `&t=`) → id; пустая строка, слово, Vimeo, поддельный и похожий домен, id из 10/12 символов, канал, `javascript:` → `null` |
| `src/components/Timecodes.test.js` | `parseTime` / `formatTime` в обе стороны; неверное время → `null`; `finalizeTimecodes`: сортировка, отбрасывание пустых строк, одинаковое время, `{ ok: false }` при ошибке |
| `src/lib/auth.test.js` | `validateCredentials`: регистрация (имя 2–30, почта, пароль ≥ 8, границы) и вход (пароль не пустой); `signIn` / `signUp`: коды ошибок Supabase Auth → русские тексты, нет сети, исключение, `needsConfirm`, имя из почты, обрезка пробелов |
| `src/pages/EntryPage.test.jsx` | Страница записи в `MantineProvider env="test"` (без анимаций и порталов) + `MemoryRouter` + `UserContext`; `storage.js` и `fetchVideoInfo` — `vi.fn()`. Кнопка «Сохранить»: неактивна без оценки (подсказка, `createEntry` не вызывается), активна после выбора, отправка и переход на `/`, «Сохраняем…» и защита от второго нажатия, активна у сохранённой записи, ошибка сервера не теряет введённое. Окно «Уйти без сохранения?» (`hasChanges`): без правок / возврат прежних значений / пустая строка тайм-кода / новое видео без правок — уход сразу; оценка или мысли изменены — окно; «Остаться», Escape, «Уйти» |
| `src/lib/storage.test.js` | `createEntry`: что уходит в `insert` (без `user_id`), `23505` → «уже есть в библиотеке»; нет сети и исключение для всех пяти функций → «нет связи»; `401` с `42501` / `PGRST301` / `PGRST303` → «вход устарел»; `updateEntry`: в `update` ровно `rating`, `thoughts`, `timecodes`, 0 строк → «запись не найдена»; `getEntry`: кривой id → `null` без запроса, не найдено → `null` |

- Заглушки: `vi.mock('./supabase.js')`. В `auth.test.js` — `auth.signInWithPassword` / `auth.signUp`, которые запоминают аргументы и отдают заданный `{ data, error }` или бросают исключение. В `storage.test.js` — цепочка `from → insert/update/delete/select → eq/order → single/maybeSingle/await`, которая записывает все вызовы и отдаёт ответ в форме supabase-js: `{ data, error: { code, message }, status }`.
- `Timecodes.test.js` импортирует функции из `Timecodes.jsx` (вместе с React и Mantine) — это работает в среде `node`, потому что компонент при импорте не рисуется.

## 12. GitHub Actions и публикация

- Файл `.github/workflows/ci.yml`, две задачи:
  - **check** («Тесты и сборка») — на каждый push в любую ветку, на pull request и вручную: Node 24, `npm ci` → `npm test` → `npm run build`. Настройки Supabase для сборки — из секретов репозитория `VITE_SUPABASE_URL` и `VITE_SUPABASE_PUBLISHABLE_KEY` (Settings → Secrets and variables → Actions → Secrets). Без секретов сборка проходит, но сайт показывает сообщение о настройках.
  - **deploy** («Публикация на GitHub Pages») — только при push в `main` и только после успешной check (`needs: check`): check копирует `dist/index.html` в `dist/404.html` и загружает `dist` (`actions/upload-pages-artifact`), deploy публикует (`actions/deploy-pages`, окружение `github-pages`). Одновременно идёт одна публикация (`concurrency: pages`).
  - **smoke** («Smoke-тест опубликованного сайта») — только после успешной deploy (`needs: deploy`): `npm ci`, `npx playwright install --with-deps chromium`, `npm run test:smoke` (раздел 13). Адрес опубликованной версии передаётся из deploy (`outputs.page_url` → `SMOKE_BASE_URL`). `SMOKE_TEST_EMAIL` и `SMOKE_TEST_PASSWORD` — секреты репозитория, подключены только к шагу «Smoke-тест». Задача без окружения (`environment`), поэтому секреты должны быть на уровне репозитория, а не окружения `github-pages`. При падении отчёт `playwright-report/` сохраняется артефактом запуска `playwright-report` на 7 дней.
- Адрес: https://lizakotikkrutota.github.io/youtube-iceberg/. В Settings → Pages выбран Source: GitHub Actions.
- Подпапка: `base: '/youtube-iceberg/'` только при сборке — пути к скриптам, стилям и `favicon.svg` в `index.html` получают префикс; `BrowserRouter basename={import.meta.env.BASE_URL}` — роутер понимает адреса вида `/youtube-iceberg/entry/...`, а ссылки в коде остаются `/` и `/entry/...`. В `npm run dev` `BASE_URL` = `/`, адрес http://localhost:5174 прежний.
- Обновление `/entry/...`: GitHub Pages не знает маршрутов приложения и отдаёт на них `404.html` — это копия `index.html`, так что открывается приложение и роутер показывает нужную страницу. Код ответа при этом 404 (пользователю не виден; учитывать в автоматических проверках). `vite preview` так себя не ведёт — он сам отдаёт `index.html` на любой адрес.

## 13. Smoke-тест (Playwright)

- `@playwright/test` (devDependencies), браузер Chromium ставится один раз: `npx playwright install chromium`. Запуск: `npm run test:smoke` (`playwright test`). Vitest папку `e2e/` не трогает (`include` — только `src/`).
- `playwright.config.js`: тесты в `e2e/`, адрес — `SMOKE_BASE_URL` или https://lizakotikkrutota.github.io/youtube-iceberg/; только Chromium, без повторов; отчёты `list` (терминал) и `html` (`playwright-report/`, открыть: `npx playwright show-report`). Переменные читаются из `.env.local` (`process.loadEnvFile`), уже заданные в окружении не перезаписываются.
- `e2e/smoke.spec.js`, один тест из подписанных шагов: «Открыть сайт» (код 200 у главной, экран «Вход») → «Войти тестовым аккаунтом» → «Проверить, что открылась библиотека» (заголовок «Библиотека», кнопка «Выйти») → «Обновить страницу» → «Проверить, что пользователь всё ещё в библиотеке». Записи не создаются. Прямой адрес `/entry/...` не открывается: GitHub Pages отдаёт его с кодом 404 (раздел 12), его код ответа проверять нельзя.
- Отдельный тестовый аккаунт: `SMOKE_TEST_EMAIL`, `SMOKE_TEST_PASSWORD` — только из окружения / `.env.local`, в коде и отчётах их нет. Защита от утечки:
  - трассировка, видео и встроенные снимки выключены; поля заполняются через `evaluate` (у обычного `fill` значение может попасть в название шага отчёта);
  - Playwright при падении сохраняет текст страницы в `error-context.md` вместе со значениями полей: снимок при завершении выключен (`PLAYWRIGHT_NO_COPY_PROMPT` в конфиге), а снимок, который прикладывает неудачный `expect(...)`, обходится — пока поля входа заполнены, результат входа ждётся через `locator.or(...).waitFor()`, и при ошибке поля очищаются до остановки теста;
  - при падении тест сам делает снимок экрана с очищенными и закрашенными полями.
  - Проверено поиском по `test-results/` и распакованному HTML-отчёту: при успехе, при падении на последнем шаге и при неверном пароле почты и пароля там нет.

