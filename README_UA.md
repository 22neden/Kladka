# Kladka.UA v1.3

Майданчик для будівництва й ремонту: замовники шукають майстрів і бригади, майстри знаходять заявки. Сайт, Android та iOS зроблено з одного коду, і всі вони працюють з одним сервером та однією базою.

| Частина | Де в проєкті | Як відкрити |
|---|---|---|
| Сайт | `apps/frontend` | адреса сервера, наприклад `https://ВАШ-API.onrender.com` |
| Android та iOS | `apps/frontend` | збірка через EAS: [docs/MOBILE_UA.md](docs/MOBILE_UA.md) |
| API | `apps/backend` | та сама адреса, `/api` |
| Адмінпанель | `apps/backend/admin` | та сама адреса, `/admin`: [docs/ADMIN_UA.md](docs/ADMIN_UA.md) |
| База | MongoDB Atlas | одна для всіх частин |

## Спробувати за дві команди

Потрібен Node.js 24 або новіший. База, пошта й ключі не потрібні.

```powershell
cd D:\KLADKA
npm.cmd run setup
npm.cmd run demo
```

Відкрийте http://localhost:3000. Перший запуск завантажує MongoDB і може тривати кілька хвилин. Усі дані вигадані й зникають після зупинки (Ctrl+C), ваш `.env` демо не читає.

| Хто | Email | Пароль |
|---|---|---|
| Замовник | customer@example.com | Demo12345 |
| Майстер | master@example.com | Demo12345 |
| Адміністратор, http://localhost:3000/admin | admin@example.com | Demo12345 і код, який з’явиться в терміналі |

## Запуск зі своєю базою

```powershell
npm.cmd run init-env
```

Команда створює `apps/backend/.env` та `apps/frontend/.env` і не чіпає наявні. У `apps/backend/.env` заповніть:

- `MONGODB_URI`: адреса Atlas із назвою бази `kladka`;
- `ADMIN_EMAILS`: email тих, хто матиме доступ до адмінпанелі.

Решта вже придатна для роботи на комп’ютері. `MAIL_MODE=console` друкує коди з листів у терміналі сервера, справжніх листів немає.

Термінал 1, сервер:

```powershell
npm.cmd run backend
```

На http://localhost:3000 уже є сайт, API та адмінпанель. Термінал 2 потрібен, лише коли ви змінюєте застосунок і хочете бачити зміни одразу:

```powershell
npm.cmd run web
```

### На телефоні через Expo Go

1. Дізнайтеся IPv4 комп’ютера командою `ipconfig`.
2. Замініть `localhost` на цю адресу: `PUBLIC_API_URL` у `apps/backend/.env` та `EXPO_PUBLIC_API_URL` у `apps/frontend/.env`.
3. Перезапустіть сервер і виконайте `npm.cmd run frontend`.

Телефон і комп’ютер мають бути в одній мережі, а брандмауер має пропускати Node.js. Перевірка: `http://IP:3000/health` у браузері телефона показує `{"ok":true}`.

## Що вміє пошук

- Послуги, майстри та бригади, заявки: три окремі каталоги з одним рядком пошуку.
- 14 видів робіт і 91 робота всередині них; слова знаходяться в різних формах.
- Місто, район або область.
- Бюджет «від» і «до», одиниця виміру, терміновість, досвід, рейтинг, фото, доступність.
- Сортування за ціною, новизною, рейтингом, досвідом або рекомендаціями.
- Рекомендації враховують місто, фах, власні заявки та збережене. На картці написано, чому її радять.

Правила пошуку спільні для сервера й застосунку. Вони лежать в `apps/frontend/src/domain`, а `npm.cmd run build:domain` переносить їх на сервер.

## Перед тим як надсилати зміни на GitHub

```powershell
npm.cmd run build:web
npm.cmd run verify
```

`build:web` оновлює сайт в `apps/backend/public`: саме його віддає сервер. Без цього кроку застосунок зміниться, а сайт залишиться старим. `verify` перевіряє спільні правила, типи, код і всі тести. Після push те саме робить GitHub Actions, а ще збирає Android та iOS.

| Команда | Що перевіряє |
|---|---|
| `npm.cmd run verify` | усе основне, близько хвилини |
| `npm.cmd run test:integration` | сервер на справжній тимчасовій MongoDB |
| `npm.cmd run test:platform` | повний шлях замовлення в браузері: реєстрація, пошук, заявка, адмінпанель, пропозиція, відгук |
| `npm.cmd run test:remote` | реєстрація, профіль і налаштування зібраного застосунку |

## Документація

- [docs/DEPLOY_RENDER_UA.md](docs/DEPLOY_RENDER_UA.md): сервер, сайт і база в хмарі.
- [docs/DEPLOY_NETLIFY_UA.md](docs/DEPLOY_NETLIFY_UA.md): сайт окремо на Netlify.
- [docs/ADMIN_UA.md](docs/ADMIN_UA.md): адмінпанель.
- [docs/MOBILE_UA.md](docs/MOBILE_UA.md): Android та iOS.
- [docs/MONGODB_UA.md](docs/MONGODB_UA.md): база, входи, пошук, маршрути API.
- [docs/BACKUP_UA.md](docs/BACKUP_UA.md): резервні копії бази та відновлення.
- [docs/ACCEPTANCE_UA.md](docs/ACCEPTANCE_UA.md): що перевірити після розміщення.
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md): що вже перевірено, а що ні.
- [docs/ROADMAP_UA.md](docs/ROADMAP_UA.md): що далі. [docs/CHANGELOG_UA.md](docs/CHANGELOG_UA.md): що змінилося.

## Межі цієї версії

- Чати й замовлення оновлюються кожні 10 секунд, поки застосунок відкритий. Push-сповіщень немає.
- Фото зберігаються в MongoDB: до 5 МБ кожне, 20 МБ на людину. Для тисяч портфоліо потрібне окреме сховище.
- Безкоштовний сервер Render засинає без відвідувачів, і перший запит після цього триває до хвилини.
- Вхід через Google та Facebook запрацює лише після налаштування ваших ключів.
