# Android та iOS

Обидва застосунки збираються з тієї самої папки `apps/frontend`, що й сайт, і працюють з тим самим сервером. Збирає їх хмарний сервіс Expo (EAS), тому Android Studio та Mac не потрібні.

Адресу сервера для збірок записано в `apps/frontend/eas.json`: `https://kladka.onrender.com`. Якщо сервер переїде, змініть її в профілях `preview` і `production`.

## Що потрібно

| Для чого | Що | Вартість |
|---|---|---|
| Будь-яка збірка | акаунт на expo.dev | є безкоштовний тариф із чергою та лімітом збірок |
| Google Play | акаунт розробника Google | 25 $ один раз |
| iPhone, TestFlight, App Store | Apple Developer Program | 99 $ на рік |

Проєкт уже прив’язано до Expo (`projectId` в `app.json`). Увійдіть тим акаунтом, якому він належить.

## Перша збірка: Android для перевірки

```powershell
cd D:\KLADKA\apps\frontend
npx.cmd eas-cli@latest login
npx.cmd eas-cli@latest build --platform android --profile preview
```

На запитання про ключ підпису дозвольте створити його автоматично. Після збірки ви отримаєте посилання на APK. Його можна встановити на будь-який телефон Android без магазину.

Перед збіркою переконайтеся, що сервер працює: `https://kladka.onrender.com/health` показує `{"ok":true}`. Інакше застосунок відкриється, але увійти не вдасться.

## iPhone

```powershell
npx.cmd eas-cli@latest device:create
npx.cmd eas-cli@latest build --platform ios --profile preview
```

Перша команда додає ваш iPhone до списку тестових, друга збирає застосунок для нього. Обидві попросять увійти в акаунт Apple Developer. Щоб роздати застосунок більшій кількості людей, користуйтеся TestFlight.

## Магазини

```powershell
npx.cmd eas-cli@latest build --platform all --profile production
npx.cmd eas-cli@latest submit --platform android
npx.cmd eas-cli@latest submit --platform ios
```

Номер збірки збільшується сам. Версію, яку бачать люди, змінюйте в `app.json`, поле `version`.

Перед поданням:

- [ ] Політика приватності: `https://ВАШ-СЕРВЕР/privacy`. Умови: `/terms`. Обидві сторінки вже є на сервері; перечитайте їх, бо відповідаєте за них ви.
- [ ] Посилання для видалення акаунта (його вимагає Google Play): та сама `/privacy`, розділ «Видалення». У застосунку видалення є в меню профілю.
- [ ] Тестовий акаунт для перевірки Apple і Google: email і пароль уже підтвердженого користувача. Код із листа вони не отримають.
- [ ] Скриншоти з телефона, опис, іконка. Теперішня іконка ще в старих кольорах.
- [ ] Скарги й блокування користувачів працюють, і хтось щодня дивиться адмінпанель. Для застосунків із контентом користувачів це вимога обох магазинів.
- [ ] Google Play: особистий акаунт, створений після 13 листопада 2023 року, спершу проводить закритий тест. Потрібні щонайменше 12 людей протягом 14 днів поспіль.
- [ ] Apple: якщо ввімкнете вхід через Google або Facebook, потрібен ще один спосіб входу, що приховує email, наприклад «Вхід з Apple» (правило 4.8). Його в застосунку поки немає. Без ключів Google та Facebook цих кнопок люди не побачать, і правило вас не стосується.

## Розробка

- `npm.cmd run frontend` із кореня: застосунок в Expo Go, зміни видно одразу.
- Профіль `development` збирає власний Expo Go з усіма модулями проєкту.
- `npm.cmd run export:android` та `export:ios` в `apps/frontend`: швидка перевірка, що код збирається. Телефонної збірки вони не створюють.

Довідка Expo: [збірка](https://docs.expo.dev/build/setup/), [тестові збірки](https://docs.expo.dev/build/internal-distribution/), [Google Play](https://docs.expo.dev/submit/android/), [App Store](https://docs.expo.dev/submit/ios/). Вимоги: [закритий тест Google Play](https://support.google.com/googleplay/android-developer/answer/14151465), [правила App Store](https://developer.apple.com/app-store/review/guidelines/).
