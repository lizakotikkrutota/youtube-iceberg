# ARCHITECTURE.md — как устроено приложение «YouTube Айсберг»

Описание **фактической реализации** (по коду на 22 ноября 2026). Требования и описание данных «для людей» — в [PRD.md](PRD.md) (раздел 6), внешний вид — в [DESIGN.md](DESIGN.md).

## 1. Обзор

- Одностраничное веб-приложение (SPA) на **React 18 + Vite 6**, JavaScript, без TypeScript.
- **Сервера и базы данных нет.** Всё работает в браузере; данные — в `localStorage`.
- Маршрутизация — `react-router-dom` 6. Библиотека компонентов — **Mantine 8** (`@mantine/core`, `@mantine/hooks`).
- Внешние обращения из браузера (только чтение, без ключей):
  - YouTube oEmbed `https://www.youtube.com/oembed?url=…&format=json` — название и автор видео;
  - обложки `https://img.youtube.com/vi/<videoId>/hqdefault.jpg`;
  - шрифты Google Fonts (Tiny5, Rubik) из `index.html`.
- Запуск: `npm install`, `npm run dev` → http://localhost:5174 (порт закреплён в `vite.config.js`, `strictPort: true`). Сборка: `npm run build` → `dist/`.

## 2. Структура папок

| Файл | Ответственность |
|---|---|
| `index.html` | HTML-оболочка, шрифты Google Fonts, заголовок вкладки, корень `#root` |
| `vite.config.js` | Vite + плагин React; порт 5174 |
| `src/main.jsx` | Точка входа: `MantineProvider` (тема, светлая схема) → `BrowserRouter` → `App`; стили Mantine в CSS-слое (`styles.layer.css`), затем `index.css` |
| `src/App.jsx` | Корень: состояние «кто вошёл», экран входа или маршруты, `UserContext` |
| `src/theme.js` | Тема Mantine: шрифты, скругления 0, цвета льда, своя рамка фокуса |
| `src/index.css` | Все стили по DESIGN.md: токены, айсберг, фон-океан, компоненты, телефон (<600px) |
| **Страницы** | |
| `src/pages/LoginPage.jsx` | Экран «ВХОД» (mock): имя + пароль, вызов `signIn` |
| `src/pages/HomePage.jsx` | Главная: имя и «ВЫЙТИ», строка ссылки, библиотека карточек |
| `src/pages/EntryPage.jsx` | Страница записи: создание, просмотр, редактирование, удаление |
| **Компоненты** | |
| `src/components/Iceberg.jsx` | Обёртка `.screen` (обрезает по ширине окна) и рамка страницы-айсберга с боковыми волнами; принимает `bar` (полоса) и `children` (тело) |
| `src/components/Pixel.jsx` | Пиксельные SVG-спрайты: пик, котик, компьютер, звезда, закрученная волна `CurlWave` (два кадра пены для CSS-анимации) |
| `src/components/UrlInput.jsx` | Панель «НОВОЕ ВИДЕО»: поле ссылки + «ДОБАВИТЬ», показ ошибки |
| `src/components/VideoCard.jsx` | Карточка в библиотеке (ссылка на `/entry/:id`) |
| `src/components/StarRating.jsx` | Оценка: интерактивный Mantine `Rating` (стрелки сразу выбирают) или картинка из звёзд |
| `src/components/Timecodes.jsx` | Блок «Тайм-коды» и логика времени: `parseTime`, `formatTime`, `toRows`, `finalizeTimecodes` |
| **Логика и данные** | |
| `src/lib/storage.js` | Хранилище записей (`yt-diary.entries`) |
| `src/lib/auth.js` | Mock-вход: пользователи (`yt-diary.users`) и сессия (`yt-diary.session`) |
| `src/lib/user.js` | `UserContext` и хук `useUser()` |
| `src/lib/youtube.js` | `parseVideoId`, `videoUrl`, `thumbnailUrl`, `fetchVideoInfo` |
| `public/favicon.svg` | Иконка вкладки |

## 3. Поток управления

```
index.html → main.jsx
  MantineProvider → BrowserRouter → App
    App: user = getCurrentUser()            (читает yt-diary.session + yt-diary.users)
      нет user → <LoginPage onLogin>        (адрес в строке не меняется)
                   onLogin: claimOrphanEntries(user.id); setUser(user)
      есть user → <UserContext.Provider value={{ user, logout }}>
                    <Routes> HomePage | EntryPage </Routes>
    каждая страница → <Iceberg bar={…}>{…}</Iceberg>
```

- `logout()` в `App`: `signOut()` (удаляет сессию) → `setUser(null)` → `navigate('/')`.
- Страницы получают пользователя через `useUser()` и передают `user.id` во все функции `storage.js`.

## 4. Маршруты и экраны

| Адрес | Экран | Примечание |
|---|---|---|
| любой, пока нет входа | `LoginPage` | своего адреса нет; после входа открывается адрес из строки браузера |
| `/` | `HomePage` | |
| `/entry/new?v=<videoId>` | `EntryPage` (новая запись) | неверный `videoId` → редирект на `/`; если у пользователя уже есть запись с этим видео → редирект на `/entry/<id>` |
| `/entry/:id` | `EntryPage` (существующая) | чужая или несуществующая → «Запись не найдена» |
| `*` | — | редирект на `/` |

У `EntryPage` `key` = путь + query, поэтому при переходе между записями её состояние создаётся заново.

## 5. Модель данных

Всё хранится в `localStorage` как JSON. Ключи:

| Ключ | Значение | Модуль |
|---|---|---|
| `yt-diary.entries` | массив записей всех пользователей этого браузера | `storage.js` |
| `yt-diary.users` | массив пользователей mock-входа | `auth.js` |
| `yt-diary.session` | объект текущей сессии или ключа нет | `auth.js` |

### 5.1. Запись (`yt-diary.entries[]`)

| Поле | Тип | Обязательность | Откуда берётся |
|---|---|---|---|
| `id` | string (UUID) | всегда | `crypto.randomUUID()` в `saveEntry` при создании |
| `ownerId` | string (UUID пользователя) | у новых записей всегда | `user.id` в `EntryPage.handleSave`; старым записям проставляет `claimOrphanEntries` |
| `videoId` | string, 11 символов `[A-Za-z0-9_-]` | всегда | `parseVideoId(url)` |
| `url` | string | всегда | `videoUrl(videoId)` |
| `title` | string | всегда | oEmbed или ручной ввод; `trim()`, пусто → «Без названия» |
| `author` | string | может быть `''` | oEmbed; `trim()` |
| `rating` | number 1–5 | всегда | Mantine `Rating`; без оценки кнопка «Сохранить» неактивна |
| `thoughts` | string | может быть `''` | поле «Мысли», сохраняется как есть |
| `timecodes` | массив тайм-кодов | может быть `[]`; у старых записей поля нет | `finalizeTimecodes(rows)` |
| `createdAt` | string, ISO 8601 | всегда | `saveEntry` при создании, дальше не меняется |
| `updatedAt` | string, ISO 8601 | всегда | `saveEntry` при каждом сохранении |

### 5.2. Тайм-код (`entry.timecodes[]`)

| Поле | Тип | Обязательность |
|---|---|---|
| `id` | string (UUID) | всегда |
| `time` | integer ≥ 0, секунды от начала | всегда |
| `note` | string | может быть `''` |

Массив отсортирован по `time`. Одинаковое `time` допускается. В редакторе (только в памяти страницы) строка выглядит как `{ id, text, note }`, где `text` — время, как его набрали («12:30»).

### 5.3. Пользователь (`yt-diary.users[]`) и сессия

```json
{ "id": "86520d6b-…", "name": "Аня", "salt": "1f0c…", "passwordHash": "9b74…(64 hex)", "createdAt": "2026-11-22T17:40:00.000Z" }
```
- `name` — 2–30 символов, уникально без учёта регистра и пробелов по краям.
- `passwordHash` — SHA-256 от строки `«salt:пароль»` (`crypto.subtle`). Если `crypto.subtle` недоступен (страница не на `localhost` и не на https) — запасной хеш `weak-<число>`.

Сессия: `{ "userId": "86520d6b-…", "signedInAt": "2026-11-22T17:40:00.000Z" }`.

### 5.4. Связи

```
User 1 ──── * Entry          (Entry.ownerId → User.id)
Entry 1 ──── * Timecode      (вложены в Entry.timecodes)
Session 0..1 ──── 1 User     (Session.userId → User.id)
(ownerId, videoId) — уникальная пара: у пользователя одна запись на видео
```

### 5.5. Пример сохранённой записи

```json
{
  "id": "5fa0342b-cfb7-443b-810d-bc47683bef54",
  "ownerId": "86520d6b-8440-4fa7-8026-53a0ff4dc500",
  "videoId": "dQw4w9WgXcQ",
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "title": "Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)",
  "author": "Rick Astley",
  "rating": 4,
  "thoughts": "Пересматриваю уже десятый раз",
  "timecodes": [
    { "id": "8b1e…", "time": 45, "note": "" },
    { "id": "2c7a…", "time": 750, "note": "Здесь рассказывается о выгорании" },
    { "id": "f90d…", "time": 3735, "note": "Важный вывод в конце" }
  ],
  "createdAt": "2026-11-22T16:05:12.345Z",
  "updatedAt": "2026-11-22T16:20:40.123Z"
}
```

## 6. Слой хранения

### 6.1. `src/lib/storage.js`

Все функции синхронные; каждая читает и разбирает весь массив заново, кэша нет.

| Функция | Что делает |
|---|---|
| `loadAll()` *(внутр.)* | `JSON.parse(localStorage['yt-diary.entries'])`; ошибка или не массив → `[]` |
| `writeEntries(list)` *(внутр.)* | `JSON.stringify` всего массива → `localStorage`; ошибка → `false` |
| `loadEntries(ownerId)` | записи этого пользователя |
| `getEntry(id, ownerId)` | одна запись пользователя или `null` |
| `findByVideoId(videoId, ownerId)` | запись пользователя с этим видео или `null` |
| `claimOrphanEntries(ownerId)` | всем записям без `ownerId` проставляет этот `ownerId` |
| `saveEntry(entry)` | без `id` — создаёт (`id`, `createdAt`, `updatedAt`); с `id` — ищет по `id` **и** `ownerId`, сливает `{...старая, ...новая, updatedAt}`; не нашла → `null`. Возвращает сохранённую запись или `null`, если запись в хранилище не удалась |
| `deleteEntry(id, ownerId)` | удаляет запись только своего владельца |

### 6.2. `src/lib/auth.js`

| Функция | Что делает |
|---|---|
| `getCurrentUser()` | по сессии находит пользователя → `{ id, name }` или `null` |
| `validateCredentials(name, password)` | текст ошибки или `''` |
| `signIn(name, password)` *(async)* | ждёт 700 мс (имитация сервера) → проверка полей → известное имя: сверка хеша, иначе ошибка; новое имя: создание пользователя с солью → запись сессии. Возвращает `{ user, created }` или `{ error }` |
| `signOut()` | удаляет `yt-diary.session` |

Чтение/запись в `auth.js` и `storage.js` обёрнуты в `try/catch`.

## 7. Потоки данных

**Вход.** `LoginPage.handleSubmit` → `signIn` → (`yt-diary.users` при новом имени, `yt-diary.session`) → `App.onLogin` → `claimOrphanEntries` → `setUser` → маршруты.

**Добавление.**
1. `UrlInput` → `HomePage.handleAdd(url)` → `parseVideoId`. Ошибка → текст под полем.
2. `findByVideoId(videoId, user.id)` → есть → `/entry/<id>`, нет → `/entry/new?v=<videoId>`.
3. `EntryPage`: проверка `videoId` и дубля → `fetchVideoInfo` (oEmbed) → название/автор или поле ручного ввода.
4. Форма пишет в `useState`: `title`, `author`, `rating`, `thoughts`, `timecodeRows`.
5. «Сохранить» → `handleSave`: `rating ≥ 1` → `finalizeTimecodes(rows)` (пустые строки отброшены, «12:30» → 750, сортировка; неверное время → ошибка и выход) → `saveEntry({ ownerId, videoId, url, title, author, rating, thoughts, timecodes })` → `navigate('/')`.
6. `HomePage` при отрисовке заново читает `loadEntries(user.id)` и сортирует по `createdAt` (новые первыми).

**Редактирование.** `EntryPage` один раз читает `getEntry(id, user.id)` в начальное состояние → правки в `useState` → `saveEntry` с `id` (обновляется `updatedAt`; `createdAt`, `videoId`, `url` не меняются). Название и автор у существующей записи не редактируются.

**Уход без сохранения.** «← НАЗАД» сравнивает форму с исходной записью (`hasChanges` в `EntryPage`): если есть правки, открывается окно «Уйти без сохранения?», «Уйти» ведёт на главную без записи в хранилище. Подтянутое из oEmbed название и пустые строки тайм-кодов правками не считаются. Кнопка «назад» браузера и закрытие вкладки не перехватываются — там правки теряются без предупреждения.

**Удаление.** «Удалить» → Mantine `Modal` → `deleteEntry(id, user.id)` → `navigate('/')`. Запись удаляется целиком вместе с тайм-кодами.

**Выход.** «ВЫЙТИ» → `signOut` → экран входа. Записи и аккаунт остаются.

**Тайм-коды → YouTube.** «▶» — ссылка `https://www.youtube.com/watch?v=<videoId>&t=<time>s` с `target="yt-<videoId>"` (все коды записи открываются в одной вкладке). Встроенного плеера нет. «Открыть на YouTube ↗» — та же ссылка без `t`, `target="_blank"`.

## 8. Валидация

| Что | Где | Правило |
|---|---|---|
| Ссылка | `youtube.js` `parseVideoId` | домены `youtube.com` (`www.`, `m.`, `music.`), `youtu.be`, `youtube-nocookie.com`; пути `/watch?v=`, `/shorts/`, `/embed/`, `/live/`, `/v/`; `https://` можно не писать |
| `videoId` | `youtube.js`, `EntryPage` | `^[A-Za-z0-9_-]{11}$` |
| Оценка | `EntryPage` | без оценки кнопка неактивна, `handleSave` выходит |
| Время тайм-кода | `Timecodes.jsx` `parseTime` | `м:сс` (минуты до 999) или `ч:мм:сс`; секунды и минуты в `ч:мм:сс` — 00–59. Длина видео не проверяется |
| Имя и пароль | `auth.js` `validateCredentials` | имя 2–30 символов, пароль от 4 |
| Данные при чтении | — | **не проверяются**: приложение доверяет содержимому `localStorage` |

## 9. Ограничения и риски

- Данные видны только в этом браузере, на этом компьютере и на этом адресе с портом (`localhost:5174`). Встроенный браузер Claude и обычный браузер — разные хранилища.
- Объём `localStorage` ~5 МБ; нет резервной копии, синхронизации, экспорта.
- Очистка данных сайта удаляет записи и аккаунты.
- Повреждённый JSON в `yt-diary.entries` → библиотека пустая, а следующее сохранение перезапишет ключ (старые данные пропадут).
- Запись без `createdAt` (после ручной правки) → главная падает на сортировке.
- Две вкладки не синхронизируются до перезагрузки; последняя сохранённая побеждает.
- Mock-вход — не защита: хранилище читается в инструментах разработчика; запасной хеш при отсутствии `crypto.subtle` несовместим с основным.
- Логика времени тайм-кодов живёт в файле компонента (`Timecodes.jsx`), а не в `src/lib/` — сделано так исторически, работает, но при развитии её стоит вынести.

## 10. Как проверить хранение

1. Войти, добавить видео с оценкой, тайм-кодами и мыслями, сохранить.
2. Перезагрузить страницу (Cmd+R) — вход и запись на месте.
3. Остановить `npm run dev` (Ctrl+C), запустить снова, открыть http://localhost:5174 — данные на месте.
4. Инструменты разработчика (Cmd+Option+I) → **Application** (Safari: **Storage**) → **Local Storage** → `http://localhost:5174` → ключи `yt-diary.entries`, `yt-diary.users`, `yt-diary.session`. Или в **Console**: `JSON.parse(localStorage.getItem('yt-diary.entries'))`.
5. Изменить и удалить запись — изменения видны в ключе и сохраняются после перезагрузки.
