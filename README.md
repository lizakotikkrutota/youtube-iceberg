# YouTube Айсберг

Дневник просмотренных YouTube-видео: добавляете видео по ссылке, ставите оценку от 1 до 5, записываете мысли и тайм-коды. У каждого пользователя своя библиотека, видна только ему.

**Сайт:** https://lizakotikkrutota.github.io/youtube-iceberg/

## Стек

- React 18 + Vite 6, маршруты — React Router 6
- Mantine 8 — компоненты интерфейса
- Supabase — вход по почте и паролю и хранение записей (PostgreSQL с RLS)
- YouTube oEmbed — название и автор видео (без API-ключа)
- Vitest + Testing Library (jsdom) — автотесты; Playwright — smoke-тест сайта
- GitHub Actions + GitHub Pages — проверки и публикация

## Запуск локально

Нужен Node.js 24 и проект в Supabase.

1. Установить зависимости:
   ```bash
   npm install
   ```
2. Настроить Supabase (один раз):
   - создать проект на https://supabase.com;
   - открыть **SQL Editor** и выполнить целиком файл [`sql/schema.sql`](sql/schema.sql) — он создаёт таблицу `entries`, права и политики RLS.
3. Создать файл `.env.local` по образцу [`.env.example`](.env.example) и вписать:
   - `VITE_SUPABASE_URL` — адрес проекта (Project Settings → Data API);
   - `VITE_SUPABASE_PUBLISHABLE_KEY` — publishable key (Project Settings → API Keys).

   Secret key и пароль базы сюда не вставлять. `.env.local` в Git не попадает.
4. Запустить:
   ```bash
   npm run dev
   ```
   Приложение откроется на http://localhost:5174 (порт закреплён). Без `.env.local` вместо экрана входа будет сообщение о настройках.

Проверить сборку: `npm run build` (результат — в папке `dist/`).

## Тесты

**Автотесты (Vitest)** — без сервера и интернета, Supabase в них подменяется заглушкой:
```bash
npm test
```
Файлы тестов — `src/**/*.test.js(x)`.

**Smoke-тест (Playwright)** — открывает опубликованный сайт, входит тестовым аккаунтом, проверяет библиотеку и что вход сохраняется после обновления страницы. Записи тест не создаёт и не меняет.

Один раз перед первым запуском:
```bash
npx playwright install chromium
```
Нужны переменные в `.env.local` (или в окружении):
- `SMOKE_TEST_EMAIL`, `SMOKE_TEST_PASSWORD` — **отдельный тестовый аккаунт**, не личный;
- `SMOKE_BASE_URL` — необязательно: адрес проверяемого сайта, по умолчанию https://lizakotikkrutota.github.io/youtube-iceberg/.

```bash
npm run test:smoke
```

## CI/CD

Файл [`.github/workflows/ci.yml`](.github/workflows/ci.yml), три задачи по цепочке:

1. **Тесты и сборка** — на каждый push и pull request: `npm ci`, `npm test`, `npm run build`.
2. **Публикация на GitHub Pages** — только при push в `main` и только после успешной первой задачи.
3. **Smoke** — только после успешной публикации: `npm run test:smoke` по адресу только что опубликованной версии.

Нужно в репозитории:
- **Settings → Pages → Source:** GitHub Actions.
- **Settings → Secrets and variables → Actions → Secrets:**

  | Секрет | Для чего |
  |---|---|
  | `VITE_SUPABASE_URL` | адрес проекта Supabase — для сборки |
  | `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key — для сборки (он рассчитан на браузер и попадает на сайт) |
  | `SMOKE_TEST_EMAIL` | почта тестового аккаунта — для smoke |
  | `SMOKE_TEST_PASSWORD` | пароль тестового аккаунта — для smoke |

Secret key Supabase не нужен нигде.

## Документы

- [`sql/schema.sql`](sql/schema.sql) — схема базы: таблица `entries`, права, политики RLS (каждый видит только свои записи)
- [`docs/SECURITY_AUDIT.md`](docs/SECURITY_AUDIT.md) — аудит безопасности: что проверено, найдено, исправлено и какие риски приняты
- [`PRD.md`](PRD.md) — требования и ход работы
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — как устроен код
- [`DESIGN.md`](DESIGN.md) — внешний вид
