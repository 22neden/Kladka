// Уся платформа разом у справжньому браузері: сайт, API, тимчасова MongoDB та адмінпанель. Запуск: npm run test:platform
// Потрібні свіжа вебверсія (npm run build:web) і Chrome, Edge або Chromium (npx playwright install chromium в apps/frontend).
const { fork } = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('../apps/frontend/node_modules/playwright');
const PORT = process.env.DEMO_PORT || '3097', BASE = `http://localhost:${PORT}`, PASSWORD = 'Demo12345';
const TITLE = 'Перевірка: покласти плитку на кухні', stamp = Date.now() % 1e6, MAIL = `smoke${stamp}@example.com`;

let log = '';
const demo = fork(path.join(__dirname, '../apps/backend/scripts/demo.js'), [], { stdio: ['ignore', 'pipe', 'inherit', 'ipc'], env: { ...process.env, DEMO_PORT: PORT } });
demo.stdout.on('data', data => { log += data; });
async function until(check, label, seconds = 20) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise(r => setTimeout(r, 100))) { const value = await check(); if (value) return value; }
  throw new Error('Не дочекалися: ' + label);
}
// Листи демо друкує у свій термінал.
const code = email => until(() => [...log.matchAll(new RegExp(`${email.replace(/\./g, '\\.')}: код (\\d{6})`, 'g'))].pop()?.[1], 'код для ' + email);

async function browserNow() {
  const own = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  for (const options of own ? [{ executablePath: own }] : [{}, { channel: 'chrome' }, { channel: 'msedge' }]) try { return await chromium.launch(options); } catch { /* Пробуємо наступний браузер. */ }
  throw new Error('Не знайдено браузера. Виконайте в apps/frontend: npx playwright install chromium');
}
const problems = [];
async function open(browser, who, options = { viewport: { width: 390, height: 844 } }) {
  const page = await (await browser.newContext({ locale: 'uk-UA', ...options })).newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => problems.push(`${who}: ${error.message}`));
  page.on('response', response => { if (response.status() >= 400) problems.push(`${who}: ${response.status()} ${response.url()}`); });
  page.press = (name, exact = true) => page.getByRole('button', { name, exact }).filter({ visible: true }).first().click();
  page.api = (url, body) => page.evaluate(async ([url, body]) => {
    const { token } = JSON.parse(localStorage.getItem('kladka.api-session.v1'));
    const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    return response.json();
  }, [url, body]);
  return page;
}
const step = async (name, run) => { const started = Date.now(); await run(); console.log(`✔ ${name} (${((Date.now() - started) / 1000).toFixed(1)} с)`); };

async function main() {
  await until(() => { if (demo.exitCode !== null) throw new Error('Демо не запустилося:\n' + log); return log.includes('Демо працює'); }, 'запуск демо', 300);
  const browser = await browserNow();
  try {
    const customer = await open(browser, 'замовник'), master = await open(browser, 'майстер'), admin = await open(browser, 'адміністратор', { viewport: { width: 1280, height: 800 } });
    let listing;

    await step('Гість реєструється кодом із листа', async () => {
      await customer.goto(BASE); await customer.press('Зареєструватися');
      await customer.getByLabel('Ім’я').fill('Оксана Перевірка'); await customer.getByLabel('Email', { exact: true }).fill(MAIL);
      assert.equal(await customer.getByTestId('newsletter-checkbox').getAttribute('aria-checked'), 'false', 'новини без згоди вимкнені');
      await customer.getByLabel('Пароль', { exact: true }).fill(PASSWORD); await customer.getByLabel('Повторіть пароль').fill('Інший1');
      assert.ok(await customer.getByTestId('auth-submit').isDisabled(), 'різні паролі не приймаються');
      await customer.getByLabel('Повторіть пароль').fill(PASSWORD); await customer.getByTestId('auth-submit').click();
      await customer.getByLabel('Код із листа').fill(await code(MAIL)); await customer.getByTestId('auth-submit').click();
      await customer.getByText('Рекомендовані бригади').waitFor(); await customer.getByRole('button', { name: /^Обрати місто/ }).waitFor();
    });
    await step('Пошук: слово, ціна, місто й бригади збігаються з відповіддю сервера', async () => {
      const total = async criteria => (await customer.api('/api/search', { limit: 1, ...criteria })).total;
      await customer.getByLabel('Що шукаєте?').fill('плитка'); await customer.getByLabel('Що шукаєте?').press('Enter'); await customer.getByLabel('Пошук послуг').waitFor();
      await customer.getByLabel('Фільтри').click(); await customer.getByLabel('Ціна до').fill('900');
      const cheap = await total({ kind: 'service', query: 'плитка', max: 900 });
      await customer.getByRole('button', { name: new RegExp(`^Показати ${cheap} результат`) }).click();
      await customer.getByText(new RegExp(`^${cheap} результат`)).first().waitFor();
      await customer.press('Скинути все');
      await customer.getByRole('tab', { name: 'Майстри та бригади' }).click(); await customer.getByLabel('Фільтри').click();
      await customer.press('Бригади');
      const teams = await total({ kind: 'master', provider: 'team' });
      assert.ok(teams > 0 && teams < await total({ kind: 'master' }), 'у демо є і бригади, і майстри');
      await customer.getByRole('button', { name: new RegExp(`^Показати ${teams} результат`) }).click();
      await customer.getByText(new RegExp(`^${teams} результат`)).first().waitFor();
    });
    await step('Замовник публікує заявку, і її видно одразу', async () => {
      await customer.goto(BASE + '/edit?kind=request');
      await customer.getByLabel('Назва оголошення').fill(TITLE);
      await customer.press('Обрати перелік робіт');
      await customer.getByRole('button', { name: /Плиточні роботи/ }).filter({ visible: true }).last().click();
      await customer.getByRole('checkbox').nth(1).click(); await customer.getByTestId('works-submit').click();
      await customer.getByLabel('Опис робіт').fill('Фартух на кухні, чотири квадратні метри. Плитка куплена, стіна рівна.');
      await customer.getByLabel('Місто', { exact: true }).fill('Рівне'); await customer.getByLabel('Ціна', { exact: true }).fill('4000');
      await customer.getByRole('button', { name: /^Бажана дата/ }).click(); await customer.press('Наступний місяць'); await customer.getByRole('button', { name: /^15\./ }).click();
      await customer.getByTestId('save-listing').click(); await customer.waitForURL(/\/listing\//);
      listing = customer.url().split('/').pop();
      await customer.getByText(/Має бути готово: до 15\./).waitFor();
      assert.equal((await customer.api('/api/workspace?scope=own')).listings.find(l => l.id === listing).moderation_status, 'approved');
    });
    await step('Адміністратор входить за кодом, схвалює послугу й бачить нову заявку', async () => {
      await admin.goto(BASE + '/admin'); await admin.fill('#email', 'admin@example.com'); await admin.fill('#password', PASSWORD);
      await admin.getByText('Отримати код').click(); await admin.waitForSelector('#code');
      await admin.fill('#code', await code('admin@example.com')); await admin.getByRole('button', { name: 'Увійти' }).click(); await admin.waitForSelector('.tiles');
      await admin.goto(BASE + '/admin/#/listings');
      const item = admin.locator('.item', { hasText: 'Шпаклювання та фарбування під ключ' });
      await item.getByText('Схвалити').click(); await item.waitFor({ state: 'detached' });
      await admin.goto(BASE + '/admin/#/listings?status=approved&kind=request');
      await admin.locator('.item', { hasText: TITLE }).getByText('Зняти з публікації…').waitFor();
    });
    await step('Майстер знаходить заявку та надсилає ціну', async () => {
      await master.goto(BASE);
      await master.getByTestId('auth-email').fill('master@example.com'); await master.getByTestId('auth-password').fill(PASSWORD); await master.getByTestId('auth-submit').click();
      await master.getByRole('button', { name: /^Знайти\s+роботу/ }).click();
      // «Заявки» є і внизу екрана (власні), і в каталозі. Потрібні ті, що в каталозі.
      await master.getByRole('tablist').filter({ hasText: 'Майстри та бригади' }).getByRole('tab', { name: 'Заявки' }).click();
      await master.getByLabel('Пошук заявок').fill('плитка на кухні');
      await master.getByRole('button', { name: new RegExp(TITLE) }).first().click(); await master.waitForURL(new RegExp(listing));
      await master.getByLabel('Ваша ціна').fill('3800'); await master.getByLabel('Повідомлення замовнику').fill('Зроблю за день.');
      await master.press('Надіслати пропозицію'); await master.getByRole('button', { name: 'Оновити пропозицію' }).waitFor();
      await until(() => log.includes(`${MAIL}: offer, «${TITLE}»`), 'лист замовнику про пропозицію');
    });
    await step('Майстер публікує послугу, і замовник одразу знаходить її в пошуку', async () => {
      const title = 'Фундамент під гараж і паркан ' + Date.now();
      await master.goto(BASE + '/edit?kind=service'); await master.getByLabel('Назва оголошення').fill(title);
      await master.press('Обрати перелік робіт');
      await master.getByRole('button', { name: /фундамент/i }).filter({ visible: true }).last().click();
      await master.getByRole('checkbox').nth(1).click(); await master.getByTestId('works-submit').click();
      await master.getByLabel('Опис робіт').fill('Копаю траншеї, ставлю опалубку, в’яжу арматуру та заливаю бетон.');
      await master.getByLabel('Місто', { exact: true }).fill('Рівне'); await master.getByLabel('Ціна', { exact: true }).fill('5000');
      await master.getByText('Послугу одразу побачать інші користувачі.', { exact: false }).waitFor();
      await master.getByTestId('save-listing').click(); await master.waitForURL(/\/listing\//);
      await customer.goto(BASE + '/search'); await customer.getByLabel('Пошук послуг').fill(title);
      await customer.getByRole('button', { name: new RegExp(title) }).first().waitFor();
    });
    await step('Замовлення: прийняти, почати, завершити, оцінити', async () => {
      await customer.goto(`${BASE}/listing/${listing}`); await customer.press('Прийняти');
      await customer.getByRole('button', { name: 'Чат з виконавцем' }).waitFor();
      await master.goto(`${BASE}/listing/${listing}`); await master.press('Почати роботу'); await master.getByRole('button', { name: 'Завершити роботу' }).waitFor();
      await customer.goto(`${BASE}/listing/${listing}`); await customer.press('Підтвердити завершення');
      await customer.getByRole('radio', { name: /^5 з 5/ }).click(); await customer.getByLabel('Текст відгуку').fill('Швидко й рівно.');
      await customer.press('Опублікувати відгук'); await customer.getByRole('button', { name: 'Ваша оцінка: 5 з 5' }).first().waitFor();
      const { provider_id } = (await customer.api('/api/workspace?scope=own')).orders.find(o => o.request_id === listing);
      await customer.goto(`${BASE}/member/${provider_id}`); await customer.getByText('Швидко й рівно.').waitFor();
    });
    assert.deepEqual(problems, [], 'без помилок на сторінках і відмов сервера');
    console.log('Платформа працює: сайт, API, база та адмінпанель пройшли весь шлях замовлення.');
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); if (problems.length) console.error(problems); process.exitCode = 1; }).finally(() => {
  if (demo.exitCode !== null) return;
  demo.send('stop'); setTimeout(() => demo.kill(), 10000).unref();
});
