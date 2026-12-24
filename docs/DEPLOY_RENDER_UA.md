# Платформа в хмарі: Atlas + Render

Ціль: одна HTTPS-адреса, на якій працюють сайт (`/`), API (`/api`) та адмінпанель (`/admin`). До неї ж звертаються Android та iOS. Збірка мобільних застосунків описана окремо: [MOBILE_UA.md](MOBILE_UA.md).

## 1. Підготуйте репозиторій
Створіть приватний GitHub-репозиторій і завантажте ВМІСТ папки KLADKA. У корені репозиторію мають бути apps/backend/, apps/frontend/, render.yaml, package.json. Якщо завантажити ще одну зовнішню папку KLADKA, шляхи в Render не співпадуть.
Не завантажуйте .env, node_modules, .expo, dist, dist-api. Кореневий .gitignore уже виключає їх. Перед комітом перевірте перелік файлів.
Папка `apps/backend/public` має бути в репозиторії: це готовий сайт. Після змін у застосунку оновіть її командою `npm.cmd run build:web`.

## 2. Підготуйте Atlas
В Atlas використайте наявний Free cluster. Database Access: створіть/використайте користувача лише з readWrite для бази kladka. Пароль, який раніше публікували в чаті, замініть.
Connect → Drivers → скопіюйте URI. Вкажіть справжній пароль (спецсимволи потрібно URL-кодувати) і базу kladka. Не вставляйте URI в клієнтський застосунок.
Network Access: для локальної роботи додайте поточну зовнішню IP-адресу ноутбука. Для Render додайте outbound IP ranges вашого API-сервісу з його Dashboard. Не потрібно відкривати базу для всього інтернету за замовчуванням.

## 3. Розгорніть API
Найпростіше спочатку створити один Web Service вручну: Render → New → Web Service → виберіть репозиторій.

| Поле | Значення |
|---|---|
| Name | довільне вільне ім’я, наприклад kladka-api-yourname |
| Runtime | Node |
| Root Directory | apps/backend |
| Build Command | npm ci --omit=dev |
| Start Command | npm start |
| Instance Type | Free |
| Health Check Path | /health |

Environment:
- NODE_VERSION=24
- NODE_ENV=production
- MONGODB_URI=ваш повний секретний URI
- AUTH_SECRET=випадковий секрет 32+ символів; згенеруйте локально командою нижче
- APP_ORIGINS=адреси сайту, розміщеного окремо, наприклад на Netlify. Для сайту на адресі самого сервера змінна не потрібна
- OAUTH_REDIRECTS=https://ВАШ-API.onrender.com/auth/callback,onlyconstructions://auth/callback
- MAIL_MODE=resend
- RESEND_API_KEY=ваш ключ Resend (для справжніх листів)
- MAIL_FROM=адреса дозволеного відправника
- TERMS_URL=https://ВАШ-API.onrender.com/terms (сторінка вже є на сервері; прочитайте її або вкажіть адресу власних Умов). Без https-адреси реєстрація закрита
- TERMS_VERSION=2026-11-15 (або ваша версія документа)
- MODERATION_MODE=manual
- ADMIN_EMAILS=email тих, хто має доступ до адмінпанелі, через кому: [ADMIN_UA.md](ADMIN_UA.md)
- SUPPORT_EMAIL=контакт для сторінки /privacy

Генерація AUTH_SECRET, у будь-якому терміналі з Node:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Не надсилайте результат у чат. PUBLIC_API_URL на Render можна не задавати: сервер використовує RENDER_EXTERNAL_URL. Якщо згодом підключите власний домен API, задайте PUBLIC_API_URL явно і перевірте старі URL фотографій.
PORT встановлює Render; не прив’язуйте сервер лише до localhost. Код уже слухає 0.0.0.0.

Після створення сервісу скопіюйте його outbound IP ranges в Atlas Network Access і за потреби натисніть Redeploy. У Logs має бути «MongoDB підключено». Відкрийте https://ВАШ-API.onrender.com/health — очікується {"ok":true}. Якщо Mongo недоступна, сервер не повідомляє фальшивий успішний запуск.
На цій самій адресі вже є сайт, `/admin`, `/terms` і `/privacy`. Крок 4 можна пропустити.

### Нова версія на сервері
Render розгортає кожен push у `main`, якщо в Settings → Auto-Deploy вибрано On Commit. Інакше на сторінці Deploys натисніть Manual Deploy → Deploy latest commit.
Яка версія зараз на сайті, показує `https://ВАШ-API.onrender.com/build.txt`: вміст має збігатися з файлом `apps/backend/public/build.txt` у репозиторії.
Після переходу з v1.2 сервер сам готує наявні оголошення й профілі до нового пошуку. У Logs з’явиться рядок «Пошуковий індекс». База лишається сумісною, нічого видаляти не треба.

## 4. Необов’язково: окрема адреса для сайту
Render → New → Static Site → той самий репозиторій.

| Поле | Значення |
|---|---|
| Root Directory | apps/frontend |
| Build Command | npm ci --include=dev && npx expo export --platform web |
| Publish Directory | dist |

Environment (ці значення не секретні й потрапляють у вебкод):
- NODE_VERSION=24
- EXPO_PUBLIC_API_URL=https://ВАШ-API.onrender.com
- EXPO_PUBLIC_SUPPORT_EMAIL=ваш контакт
- EXPO_PUBLIC_TERMS_URL та EXPO_PUBLIC_PRIVACY_URL потрібні, лише якщо документи опубліковано не на сервері

Redirects/Rewrites: Source /* → Destination /index.html → Action Rewrite. Це потрібно для прямого відкриття /auth/callback і інших маршрутів.
Після створення скопіюйте фактичну адресу вебверсії в APP_ORIGINS та OAUTH_REDIRECTS API, збережіть налаштування. APP_ORIGINS — origin без / наприкінці; кілька значень через кому. Встановлювати CORS '*' замість цього не потрібно.
Після зміни EXPO_PUBLIC_* зробіть нову збірку Static Site: ці змінні вбудовуються під час export.

Альтернатива: у корені є render.yaml для Blueprint із двома сервісами. Він містить поля sync:false для ваших значень. Перший запуск вручну зручніший, бо потрібно отримати фактичні адреси обох сервісів.

## 5. Перевірте реальні акаунти
1. Відкрийте вебадресу на ноутбуці, зареєструйте A, отримайте справжній лист, введіть код.
2. Заповніть профіль, додайте оголошення.
3. Схваліть оголошення в адмінпанелі: [ADMIN_UA.md](ADMIN_UA.md).
4. Відкрийте вебадресу на телефоні/іншому браузері, створіть B. Не використовуйте спільний акаунт.
5. Перевірте оголошення, чат, фото, блокування, відновлення і видалення тестового акаунта.
6. Закрийте VS Code і вимкніть ноутбук. Вебадреса має відкриватися; API може потребувати часу на пробудження.

## Листи, безкоштовні тарифи та межі
Resend використовується через HTTPS API, тому бекенд не покладається на SMTP-порти. Перевірте дозволених одержувачів/відправника у вашому акаунті: тестовий домен провайдера не означає право надсилати будь-якій людині. Для загального доступу зазвичай потрібно підтвердити власний домен. Конкретні квоти й потребу в домені перевірте перед витратами; код не створює домен чи поштовий акаунт автоматично.

### Листи через Gmail (без власного домену)
Resend не приймає безкоштовні домени, зокрема `pp.ua`. Поки власного домену немає, листи може надсилати ваш Gmail через Google Apps Script. Ліміт звичайного Gmail — близько 100 листів на добу; отримувачі бачать адресу цього Gmail, тому краще завести окрему.

1. Увійдіть у потрібний Gmail і створіть проєкт на https://script.google.com.
2. Замініть вміст `Code.gs` на файл `apps/backend/scripts/gmail-sender.gs` і збережіть.
3. Виберіть функцію `setup`, натисніть Run і дозвольте скрипту надсилати листи. У журналі з’явиться `GMAIL_SCRIPT_KEY`.
4. Deploy → New deployment → Web app. Execute as: **Me**. Who has access: **Anyone**. Скопіюйте адресу, що закінчується на `/exec`.
5. Render → Environment: `MAIL_MODE=gmail`, `GMAIL_SCRIPT_URL` — адреса з кроку 4, `GMAIL_SCRIPT_KEY` — ключ із кроку 3. Збережіть і розгорніть сервіс.

Адреса скрипта відкрита для всіх, але без ключа він нічого не надсилає. Якщо ключ потрапив до сторонніх, запустіть `setup` ще раз і замініть його на Render. Після зміни коду скрипта: Deploy → Manage deployments → Edit → New version, інакше працює стара версія.

| У лозі `Gmail: лист не надіслано, …` | Що зробити |
|---|---|
| `unauthorized` | `GMAIL_SCRIPT_KEY` на Render відрізняється від ключа скрипта, або `setup` не запускали |
| `daily_quota_exceeded` | Вичерпано добовий ліміт Gmail, дочекайтеся наступної доби |
| `HTTP 200, unknown` або `HTTP 401`, `HTTP 403`, `HTTP 404` | Відповів не скрипт: перевірте адресу й доступ **Anyone** |
| `script_error` | Відкрийте Executions у Apps Script; найчастіше скрипту не дозволено надсилати листи |

### «Не вдалося надіслати лист»
Користувач завжди бачить цей текст, а причина є в Render → Logs у рядку `Resend: лист не надіслано, …`. Там лише HTTP-статус і назва помилки, без адреси, коду, ключа й тексту листа.

| У лозі | Що означає | Що зробити |
|---|---|---|
| `HTTP 401, validation_error` або `missing_api_key` | Ключ неправильний, видалений або неактивний | Створіть новий ключ у Resend → API Keys (достатньо Sending access) і замініть `RESEND_API_KEY` без лапок і пробілів |
| `HTTP 403, validation_error` | Домен із `MAIL_FROM` не підтверджено. Або відправник тестовий (`resend.dev`): тоді листи доходять лише на email власника акаунта Resend | Додайте домен у Resend → Domains, внесіть показані DNS-записи, дочекайтеся статусу Verified і вкажіть у `MAIL_FROM` адресу саме цього домену |
| `HTTP 403, restricted_api_key` або `suspended_api_key` | Ключ неактивний або призупинений | Створіть новий ключ; якщо його призупинив Resend, зверніться до їхньої підтримки |
| `HTTP 429, rate_limit_exceeded` | Забагато запитів за секунду | Повторіть пізніше |
| `HTTP 429, daily_quota_exceeded` або `monthly_quota_exceeded` | Вичерпано денну або місячну квоту | Денна оновлюється опівночі за UTC; для місячної дочекайтеся нового періоду або змініть тариф |
| `HTTP 500` або `HTTP 503` | Збій на боці Resend | Перевірте https://resend-status.com і повторіть пізніше |
| `таймаут 15 с` | Resend не відповів за 15 секунд | Повторіть; якщо триває, перевірте статус Resend і Render |
| `збій мережі, КОД` | З’єднання не встановлено, наприклад `ENOTFOUND` — не знайдено адресу | Повторіть пізніше. Якщо замість коду `unknown`, перевірте, чи немає в `RESEND_API_KEY` перенесення рядка або зайвих символів |

Точний текст відмови видно в Resend → Logs. Після зміни змінних у Render збережіть їх із новим розгортанням.
Якщо у відповіді «Сервіс листів ще не налаштовано», порожні `RESEND_API_KEY` або `MAIL_FROM`. Для Gmail — порожній `GMAIL_SCRIPT_KEY` або неправильна адреса в `GMAIL_SCRIPT_URL`.
На одну адресу сервер робить не більше 4 спроб за годину, і невдалі теж рахуються. Після «Забагато спроб» зачекайте до години.

На Render production console-mail заблокована: реєстрація не повинна вимагати читання секретних кодів у хмарному логу.
Render Free засинає після 15 хвилин без трафіку; пробудження може тривати близько хвилини. Є місячні квоти. Не використовуйте штучні keep-alive пінги для обходу тарифу. Фото зберігаються в MongoDB, тому не губляться від перезапуску Render, але витрачають ліміт Atlas.
Статична вебверсія й сервер — різні сервіси. Безкоштовна розробка не означає гарантовану безперебійну роботу 24/7.

## Google/Facebook та iOS
### Вхід через Google
Такий вхід не потребує листів, тож працює й тоді, коли Resend ще не налаштовано.

1. Відкрийте https://console.cloud.google.com, створіть проєкт і перейдіть у Google Auth Platform.
2. Branding: назва застосунку, контактний email, сторінки `https://ВАШ-API.onrender.com/privacy` і `https://ВАШ-API.onrender.com/terms`.
3. Audience: External. У режимі Testing увійдуть лише додані Test users; для всіх інших натисніть Publish app.
4. Data Access: `openid`, `email`, `profile`. Інших дозволів сервер не просить.
5. Clients → Create client → тип **Web application**. Він потрібен і для мобільних застосунків, бо Google повертає користувача на сервер.
6. Authorized redirect URIs — точно ця адреса, із https і без `/` наприкінці:

```text
https://ВАШ-API.onrender.com/api/auth/oauth/google/callback
```

Для чинного сервера це `https://kladka.onrender.com/api/auth/oauth/google/callback`. Authorized JavaScript origins не потрібні.
Сервер складає адресу з `PUBLIC_API_URL`, а якщо її немає — з `RENDER_EXTERNAL_URL`. Після підключення власного домену змініть її і в Google.

7. Скопіюйте Client ID та Client secret у Render → Environment і розгорніть сервіс знову:
   - GOOGLE_CLIENT_ID=ваш Client ID
   - GOOGLE_CLIENT_SECRET=ваш Client secret (лише тут: не в репозиторії й не в EXPO_PUBLIC_*)
   - OAUTH_REDIRECTS=https://ВАШ-API.onrender.com/auth/callback,onlyconstructions://auth/callback
   - TERMS_URL має бути https-адресою, інакше вхід закритий

`OAUTH_REDIRECTS` — інша адреса: сюди сервер повертає користувача після Google. У Google її не додавайте. Для сайту на окремому домені допишіть через кому `https://ВАШ-САЙТ/auth/callback`.

Перевірка: `https://ВАШ-API.onrender.com/api/auth/providers` має показати `{"providers":["google"]}`, а на екрані входу з’явиться кнопка Google.

| Що видно | Причина |
|---|---|
| Google: `redirect_uri_mismatch` | Адреса в кроці 6 відрізняється від тієї, яку надіслав сервер |
| Google: `access_denied` | Користувача немає в Test users або вхід скасовано |
| «Адреса повернення не дозволена.» | Адреси сайту немає в `OAUTH_REDIRECTS` |
| «Провайдер відхилив вхід.» | Найчастіше неправильний `GOOGLE_CLIENT_SECRET` |
| «Цей email уже має акаунт…» | Email уже підтверджено в іншому способі входу. Сервер не об’єднує їх автоматично: увійдіть із паролем. Незавершена реєстрація без коду з листа входу через Google не заважає |
| «Спроба входу прострочена…» | Від натискання кнопки минуло понад 10 хвилин; почніть знову |

### Facebook та iOS
Facebook налаштовується за [MONGODB_UA.md](MONGODB_UA.md). Email-вхід достатній для першого тесту повного сценарію. Соціальний вхід у Expo Go на фізичному телефоні не підтримується цим проєктом; використайте вебверсію або власну development build.
Без ключів Google і Facebook їхніх кнопок на екрані входу немає. Збірка й публікація для Android та iPhone: [MOBILE_UA.md](MOBILE_UA.md).

Офіційні джерела, перевірені 15.11.2026:
- https://render.com/docs/free
- https://render.com/docs/deploy-node-express-app
- https://render.com/docs/blueprint-spec
- https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/
- https://docs.expo.dev/guides/publishing-websites/
- https://docs.expo.dev/build/internal-distribution/
- https://resend.com/docs/api-reference/emails/send-email
- https://resend.com/docs/api-reference/errors (перевірено 24.12.2026)
