import { test, expect } from '@playwright/test';

// Smoke-тест опубликованного сайта: вход отдельным тестовым аккаунтом → библиотека → обновление страницы.
// Записи не создаёт и не меняет.
// Почта и пароль — только из переменных окружения; в коде, журнале и отчёте их быть не должно.
const email = process.env.SMOKE_TEST_EMAIL;
const password = process.env.SMOKE_TEST_PASSWORD;

// Вводит текст в поле так, чтобы значение не попало в название шага отчёта
// (у обычного fill введённый текст может попасть в название шага). Поле — управляемое React,
// поэтому значение ставится через родной сеттер и отправляется событие input.
async function typeSecret(locator, value) {
  await locator.evaluate((input, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

async function expectLibrary(page) {
  await expect(page.getByRole('heading', { name: 'Библиотека' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Вход' })).toHaveCount(0);
}

// Очищает все поля ввода на странице. Нужна потому, что при неудачной проверке expect(...)
// Playwright прикладывает к ошибке текст страницы вместе со значениями полей.
async function clearFields(page) {
  await page
    .locator('input, textarea')
    .evaluateAll((fields) => {
      for (const field of fields) {
        const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
        Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(field, '');
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })
    .catch(() => {});
}

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status === testInfo.expectedStatus) return;
  // Снимок экрана при падении: поля очищены и вдобавок закрашены
  await clearFields(page);
  const shot = await page.screenshot({ fullPage: true, mask: [page.locator('input, textarea')] });
  await testInfo.attach('снимок при падении', { body: shot, contentType: 'image/png' });
});

test('вход тестовым аккаунтом открывает библиотеку и переживает обновление страницы', async ({ page }) => {
  expect(Boolean(email && password), 'Нет SMOKE_TEST_EMAIL / SMOKE_TEST_PASSWORD в .env.local или окружении').toBeTruthy();

  await test.step('Открыть сайт', async () => {
    // Главная отдаётся с кодом 200. Прямой адрес /entry/... GitHub Pages отдаёт через 404.html
    // с кодом 404, хотя страница работает, — поэтому код ответа проверяем только у главной.
    const response = await page.goto('./');
    expect(response?.status(), 'код ответа главной страницы').toBe(200);
    await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  });

  await test.step('Войти тестовым аккаунтом', async () => {
    await typeSecret(page.getByLabel('Почта'), email);
    await typeSecret(page.getByLabel('Пароль'), password);
    await page.getByRole('button', { name: 'Войти' }).click();
  });

  await test.step('Проверить, что открылась библиотека', async () => {
    // Пока поля входа заполнены, проверки expect(...) не используем (см. clearFields):
    // ждём библиотеку или сообщение об ошибке через waitFor — он текст страницы не прикладывает.
    const library = page.getByRole('heading', { name: 'Библиотека' });
    const loginError = page.getByRole('alert');
    try {
      await library.or(loginError).first().waitFor({ timeout: 20_000 });
    } catch (err) {
      await clearFields(page);
      throw new Error(`Не дождались ни библиотеки, ни сообщения об ошибке: ${err.message.split('\n')[0]}`);
    }
    if (await loginError.isVisible()) {
      const text = await loginError.innerText();
      await clearFields(page);
      throw new Error(`Вход не удался, приложение показало: «${text}»`);
    }
    await expectLibrary(page);
  });

  await test.step('Обновить страницу', async () => {
    await page.reload();
  });

  await test.step('Проверить, что пользователь всё ещё в библиотеке', async () => {
    await expectLibrary(page);
  });
});
