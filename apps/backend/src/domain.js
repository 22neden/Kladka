// ЗГЕНЕРОВАНО з apps/frontend/src/domain (npm run build:domain). Не редагуйте вручну.
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/domain/server.ts
var server_exports = {};
__export(server_exports, {
  EXPERIENCED_YEARS: () => EXPERIENCED_YEARS,
  FRESH_MS: () => FRESH_MS,
  GOOD_RATING: () => GOOD_RATING,
  categories: () => categories,
  collectPicks: () => collectPicks,
  extrasFor: () => extrasFor,
  isMaster: () => isMaster,
  listingRelevance: () => listingRelevance,
  listingTerms: () => listingTerms,
  masterCard: () => masterCard,
  masterTerms: () => masterTerms,
  normalizeCriteria: () => normalizeCriteria,
  ownWorks: () => ownWorks,
  placeCriteria: () => placeCriteria,
  placeKeys: () => placeKeys,
  queryStems: () => queryStems,
  rankItems: () => rankItems,
  ratingRank: () => ratingRank,
  searchLocal: () => searchLocal,
  searchMasters: () => searchMasters,
  sortsFor: () => sortsFor,
  viewerOf: () => viewerOf,
  workItems: () => workItems
});
module.exports = __toCommonJS(server_exports);

// src/theme.ts
var categories = [
  { id: "demolition", title: "Підготовчі та демонтажні роботи", short: "Демонтаж", icon: "trash-2" },
  { id: "foundation", title: "Земляні роботи та фундамент", short: "Фундамент", icon: "layers" },
  { id: "building", title: "Загальнобудівельні та коробкові роботи", short: "Будівництво", icon: "tool" },
  { id: "roof", title: "Покрівельні роботи та навіси", short: "Покрівля", icon: "triangle" },
  { id: "electric", title: "Електромонтажні роботи", short: "Електрика", icon: "zap" },
  { id: "plumbing", title: "Сантехніка, опалення та водопостачання", short: "Сантехніка", icon: "droplet" },
  { id: "ventilation", title: "Вентиляція та кондиціонування", short: "Вентиляція", icon: "wind" },
  { id: "rough", title: "Чорнові оздоблювальні роботи", short: "Чорнові роботи", icon: "box" },
  { id: "drywall", title: "Гіпсокартонні роботи", short: "Гіпсокартон", icon: "columns" },
  { id: "tile", title: "Плиточні роботи", short: "Плитка", icon: "grid" },
  { id: "painting", title: "Малярні та декоративні роботи", short: "Оздоблення", icon: "edit-3" },
  { id: "flooring", title: "Підлогові покриття та стелі", short: "Підлоги", icon: "square" },
  { id: "windows", title: "Вікна, двері та зварні конструкції", short: "Вікна і двері", icon: "log-in" },
  { id: "landscape", title: "Благоустрій території та ландшафт", short: "Благоустрій", icon: "sun" }
];
var workItems = {
  demolition: ["Демонтаж стін та перегородок", "Демонтаж стяжки підлоги", "Демонтаж підлогових покриттів", "Демонтаж штукатурки, шпалер, фарби", "Демонтаж віконних та дверних блоків", "Демонтаж сантехніки та труб", "Демонтаж електропроводки та фурнітури", "Алмазне різання та свердління отворів", "Винос та вивіз будівельного сміття"],
  foundation: ["Розмітка ділянки та геодезія", "Риття котлованів та траншей", "Влаштування піщано-щебеневої подушки та трамбування", "Влаштування опалубки", "В’язання арматурного каркаса", "Заливка бетону", "Гідроізоляція та утеплення фундаменту", "Влаштування вимощення"],
  building: ["Мурування несучих стін", "Зведення міжкімнатних перегородок", "Влаштування монолітних поясів, перемичок, колон та перекриттів", "Монтаж плит перекриття", "Утеплення фасаду", "Оздоблення фасаду"],
  roof: ["Монтаж кроквяної системи та мауерлата", "Влаштування гідро- та паробар’єру, утеплення покрівлі", "Монтаж обрешітки та контробрешітки", "Укладання покрівельного покриття", "Монтаж водостічної системи та снігозатримувачів", "Підшивка звисів даху", "Монтаж мансардних вікон", "Виготовлення та монтаж металоконструкцій"],
  electric: ["Штроблення стін та стель під кабель", "Прокладання силового та слабкострумового кабелю", "Висвердлювання підрозетників та монтаж монтажних коробок", "Збірка та монтаж електрощитка", "Встановлення розеток, вимикачів, терморегуляторів", "Монтаж освітлення", "Влаштування контуру заземлення та блискавкозахисту", "Підключення побутової техніки та систем «Розумний дім»"],
  plumbing: ["Розведення труб водопостачання та каналізації", "Монтаж інсталяцій для підвісних унітазів та біде", "Встановлення чистової сантехніки", "Монтаж систем захисту від протікання та фільтрації води", "Монтаж радіаторів опалення та конвекторів", "Влаштування водяної теплої підлоги", "Обв’язка котельні"],
  ventilation: ["Прокладання магістралей під кондиціонери", "Встановлення внутрішніх та зовнішніх блоків кондиціонерів", "Монтаж повітроводів припливно-витяжної вентиляції", "Встановлення рекуператорів та витяжних вентиляторів"],
  rough: ["Влаштування стяжки підлоги", "Заливка самовирівнюючої суміші", "Влаштування гідроізоляції у вологих зонах", "Штукатурка стін та стель", "Штукатурка віконних та дверних укосів", "Шумоізоляція стін, стелі та підлоги"],
  drywall: ["Монтаж перегородок із гіпсокартону", "Обшивка стін гіпсокартоном", "Монтаж підвісних стель із гіпсокартону", "Монтаж коробів для приховування комунікацій та інсталяцій"],
  tile: ["Укладання керамічної плитки та керамограніту", "Укладання великоформатного керамограніту", "Укладання мозаїки та декоративного каменю", "Зарізка плитки під кутом 45°", "Свердління отворів у плитці", "Затирання швів", "Влаштування душового піддону з плитки та монтаж трапу"],
  painting: ["Ґрунтування поверхонь", "Шпаклювання стін та стель", "Поклейка склополотна або флізеліну", "Шліфування поверхонь", "Фарбування стін та стель", "Поклейка шпалер", "Нанесення декоративної штукатурки", "Монтаж багетів, молдингів, стінових 3D-панелей"],
  flooring: ["Укладання ламінату, паркетної або інженерної дошки", "Укладання кварц-вінілу", "Укладання ковроліну та лінолеуму", "Монтаж плінтусів", "Монтаж натяжних стель"],
  windows: ["Монтаж металопластикових та алюмінієвих вікон, балконних блоків", "Встановлення підвіконь та зовнішніх відливів", "Встановлення вхідних дверей", "Монтаж міжкімнатних дверей", "Монтаж сходів та огороджень"],
  landscape: ["Планування ділянки та підсипка ґрунту, щебеню, відсіву", "Укладання тротуарної плитки", "Встановлення бордюрів та поребриків", "Монтаж парканів та огорож", "Встановлення воріт та автоматики", "Влаштування систем автополиву та дренажу"]
};

// src/domain/ukraine.ts
var regionRows = [
  { name: "Автономна Республіка Крим", centre: "Сімферополь", raions: [
    ["Бахчисарайський", "Бахчисарай|Інкерман"],
    ["Білогірський", "Білогірськ"],
    ["Джанкойський", "Джанкой"],
    ["Євпаторійський", "Євпаторія|Саки"],
    ["Керченський", "Керч|Щолкіне"],
    ["Курманський", ""],
    ["Перекопський", "Армянськ|Яни Капу"],
    ["Сімферопольський", "Сімферополь"],
    ["Феодосійський", "Старий Крим|Судак|Феодосія"],
    ["Ялтинський", "Алупка|Алушта|Ялта"]
  ] },
  { name: "Вінницька область", centre: "Вінниця", raions: [
    ["Вінницький", "Вінниця|Гнівань|Іллінці|Липовець|Немирів|Погребище"],
    ["Гайсинський", "Бершадь|Гайсин|Ладижин"],
    ["Жмеринський", "Бар|Жмеринка|Шаргород"],
    ["Могилів-Подільський", "Могилів-Подільський|Ямпіль"],
    ["Тульчинський", "Тульчин"],
    ["Хмільницький", "Калинівка|Козятин|Хмільник"]
  ] },
  { name: "Волинська область", centre: "Луцьк", raions: [
    ["Володимирський", "Володимир|Нововолинськ|Устилуг"],
    ["Камінь-Каширський", "Камінь-Каширський"],
    ["Ковельський", "Ковель|Любомль"],
    ["Луцький", "Берестечко|Горохів|Ківерці|Луцьк|Олика|Рожище"]
  ] },
  { name: "Дніпропетровська область", centre: "Дніпро", raions: [
    ["Дніпровський", "Дніпро|Підгороднє"],
    ["Кам’янський", "Верхівцеве|Верхньодніпровськ|Вільногірськ|Жовті Води|Кам’янське|П’ятихатки"],
    ["Криворізький", "Апостолове|Зеленодольськ|Кривий Ріг"],
    ["Нікопольський", "Марганець|Нікополь|Покров"],
    ["Павлоградський", "Павлоград|Тернівка"],
    ["Самарівський", "Перещепине|Самар"],
    ["Синельниківський", "Синельникове|Шахтарське"]
  ] },
  { name: "Донецька область", centre: "Донецьк", raions: [
    ["Бахмутський", "Бахмут|Залізне|Світлодарськ|Сіверськ|Соледар|Торецьк|Часів Яр"],
    ["Волноваський", "Волноваха|Вугледар"],
    ["Горлівський", "Бунге|Вуглегірськ|Горлівка|Дебальцеве|Єнакієве|Жданівка|Сніжне|Хрестівка|Чистякове|Шахтарськ"],
    ["Донецький", "Амвросіївка|Донецьк|Зугрес|Іловайськ|Макіївка|Моспине|Харцизьк|Ясинувата"],
    ["Кальміуський", "Докучаєвськ|Кальміуське|Новоазовськ"],
    ["Краматорський", "Дружківка|Костянтинівка|Краматорськ|Лиман|Миколаївка|Святогірськ|Слов’янськ"],
    ["Маріупольський", "Маріуполь"],
    ["Покровський", "Авдіївка|Білицьке|Білозерське|Гірник|Добропілля|Красногорівка|Курахове|Мар’їнка|Мирноград|Новогродівка|Покровськ|Родинське|Селидове|Українськ"]
  ] },
  { name: "Житомирська область", centre: "Житомир", raions: [
    ["Бердичівський", "Андрушівка|Бердичів"],
    ["Житомирський", "Житомир|Коростишів|Радомишль|Чуднів"],
    ["Звягельський", "Баранівка|Звягель"],
    ["Коростенський", "Коростень|Малин|Овруч|Олевськ"]
  ] },
  { name: "Закарпатська область", centre: "Ужгород", raions: [
    ["Берегівський", "Берегове|Виноградів"],
    ["Мукачівський", "Мукачево|Свалява"],
    ["Рахівський", "Рахів"],
    ["Тячівський", "Тячів"],
    ["Ужгородський", "Перечин|Ужгород|Чоп"],
    ["Хустський", "Іршава|Хуст"]
  ] },
  { name: "Запорізька область", centre: "Запоріжжя", raions: [
    ["Бердянський", "Бердянськ|Приморськ"],
    ["Василівський", "Василівка|Дніпрорудне|Енергодар|Кам’янка-Дніпровська"],
    ["Запорізький", "Вільнянськ|Запоріжжя"],
    ["Мелітопольський", "Мелітополь"],
    ["Пологівський", "Гуляйполе|Молочанськ|Оріхів|Пологи|Токмак"]
  ] },
  { name: "Івано-Франківська область", centre: "Івано-Франківськ", raions: [
    ["Верховинський", ""],
    ["Івано-Франківський", "Бурштин|Галич|Івано-Франківськ|Рогатин|Тисмениця|Тлумач"],
    ["Калуський", "Болехів|Долина|Калуш"],
    ["Коломийський", "Городенка|Коломия|Снятин"],
    ["Косівський", "Косів"],
    ["Надвірнянський", "Надвірна|Яремче"]
  ] },
  { name: "Київська область", centre: "Київ", raions: [
    ["Білоцерківський", "Біла Церква|Сквира|Тараща|Тетіїв|Узин"],
    ["Бориспільський", "Бориспіль|Переяслав|Яготин"],
    ["Броварський", "Березань|Бровари"],
    ["Бучанський", "Буча|Вишневе|Ірпінь"],
    ["Вишгородський", "Вишгород|Славутич"],
    ["Обухівський", "Богуслав|Васильків|Кагарлик|Миронівка|Обухів|Ржищів|Українка"],
    ["Фастівський", "Боярка|Фастів"]
  ] },
  { name: "Кіровоградська область", centre: "Кропивницький", raions: [
    ["Голованівський", "Благовіщенське|Гайворон"],
    ["Кропивницький", "Бобринець|Долинська|Знам’янка|Кропивницький"],
    ["Новоукраїнський", "Мала Виска|Новомиргород|Новоукраїнка|Помічна"],
    ["Олександрійський", "Олександрія|Світловодськ"]
  ] },
  { name: "Луганська область", centre: "Луганськ", raions: [
    ["Алчевський", "Алмазна|Алчевськ|Брянка|Голубівка|Зимогір’я|Зоринськ|Ірміно|Кадіївка|Кипуче|Перевальськ|Сокологірськ"],
    ["Довжанський", "Вознесенівка|Довжанськ|Сорокине|Суходільськ"],
    ["Луганський", "Луганськ|Лутугине|Олександрівськ|Отаманівка"],
    ["Ровеньківський", "Антрацит|Боково-Хрустальне|Міусинськ|Петрово-Красносілля|Ровеньки|Хрустальний"],
    ["Сватівський", "Сватове"],
    ["Сіверськодонецький", "Гірське|Золоте|Кремінна|Лисичанськ|Новодружеськ|Попасна|Привілля|Рубіжне|Сіверськодонецьк"],
    ["Старобільський", "Старобільськ"],
    ["Щастинський", "Щастя"]
  ] },
  { name: "Львівська область", centre: "Львів", raions: [
    ["Дрогобицький", "Борислав|Дрогобич|Стебник|Трускавець"],
    ["Золочівський", "Броди|Буськ|Золочів"],
    ["Львівський", "Бібрка|Винники|Глиняни|Городок|Дубляни|Жовква|Кам’янка-Бузька|Комарно|Львів|Перемишляни|Пустомити|Рава-Руська"],
    ["Самбірський", "Добромиль|Новий Калинів|Рудки|Самбір|Старий Самбір|Турка|Хирів"],
    ["Стрийський", "Жидачів|Миколаїв|Моршин|Новий Розділ|Сколе|Стрий|Ходорів"],
    ["Шептицький", "Белз|Великі Мости|Радехів|Сокаль|Соснівка|Угнів|Шептицький"],
    ["Яворівський", "Мостиська|Новояворівськ|Судова Вишня|Яворів"]
  ] },
  { name: "Миколаївська область", centre: "Миколаїв", raions: [
    ["Баштанський", "Баштанка|Новий Буг|Снігурівка"],
    ["Вознесенський", "Вознесенськ|Південноукраїнськ"],
    ["Миколаївський", "Миколаїв|Нова Одеса|Очаків"],
    ["Первомайський", "Первомайськ"]
  ] },
  { name: "Одеська область", centre: "Одеса", raions: [
    ["Березівський", "Березівка"],
    ["Білгород-Дністровський", "Білгород-Дністровський|Татарбунари"],
    ["Болградський", "Арциз|Болград"],
    ["Ізмаїльський", "Вилкове|Ізмаїл|Кілія|Рені"],
    ["Одеський", "Біляївка|Одеса|Південне|Теплодар|Чорноморськ"],
    ["Подільський", "Ананьїв|Балта|Кодима|Подільськ"],
    ["Роздільнянський", "Роздільна"]
  ] },
  { name: "Полтавська область", centre: "Полтава", raions: [
    ["Кременчуцький", "Глобине|Горішні Плавні|Кременчук"],
    ["Лубенський", "Гребінка|Лубни|Пирятин|Хорол"],
    ["Миргородський", "Гадяч|Заводське|Лохвиця|Миргород"],
    ["Полтавський", "Зіньків|Карлівка|Кобеляки|Полтава|Решетилівка"]
  ] },
  { name: "Рівненська область", centre: "Рівне", raions: [
    ["Вараський", "Вараш"],
    ["Дубенський", "Дубно|Радивилів"],
    ["Рівненський", "Березне|Здолбунів|Корець|Костопіль|Острог|Рівне"],
    ["Сарненський", "Дубровиця|Сарни"]
  ] },
  { name: "Сумська область", centre: "Суми", raions: [
    ["Конотопський", "Буринь|Конотоп|Кролевець|Путивль"],
    ["Охтирський", "Охтирка|Тростянець"],
    ["Роменський", "Ромни"],
    ["Сумський", "Білопілля|Ворожба|Лебедин|Суми"],
    ["Шосткинський", "Глухів|Середина-Буда|Хутір-Михайлівський|Шостка"]
  ] },
  { name: "Тернопільська область", centre: "Тернопіль", raions: [
    ["Кременецький", "Кременець|Ланівці|Почаїв|Шумськ"],
    ["Тернопільський", "Бережани|Збараж|Зборів|Підгайці|Скалат|Теребовля|Тернопіль"],
    ["Чортківський", "Борщів|Бучач|Заліщики|Копичинці|Монастириська|Хоростків|Чортків"]
  ] },
  { name: "Харківська область", centre: "Харків", raions: [
    ["Берестинський", "Берестин"],
    ["Богодухівський", "Богодухів|Валки"],
    ["Ізюмський", "Балаклія|Барвінкове|Ізюм"],
    ["Куп’янський", "Куп’янськ"],
    ["Лозівський", "Златопіль|Лозова"],
    ["Харківський", "Дергачі|Люботин|Мерефа|Південне|Харків"],
    ["Чугуївський", "Вовчанськ|Зміїв|Слобожанське|Чугуїв"]
  ] },
  { name: "Херсонська область", centre: "Херсон", raions: [
    ["Бериславський", "Берислав"],
    ["Генічеський", "Генічеськ"],
    ["Каховський", "Каховка|Нова Каховка|Таврійськ"],
    ["Скадовський", "Гола Пристань|Скадовськ"],
    ["Херсонський", "Олешки|Херсон"]
  ] },
  { name: "Хмельницька область", centre: "Хмельницький", raions: [
    ["Кам’янець-Подільський", "Дунаївці|Кам’янець-Подільський"],
    ["Хмельницький", "Волочиськ|Городок|Деражня|Красилів|Старокостянтинів|Хмельницький"],
    ["Шепетівський", "Ізяслав|Нетішин|Полонне|Славута|Шепетівка"]
  ] },
  { name: "Черкаська область", centre: "Черкаси", raions: [
    ["Звенигородський", "Багачеве|Звенигородка|Тальне|Шпола"],
    ["Золотоніський", "Золотоноша"],
    ["Уманський", "Жашків|Монастирище|Умань|Христинівка"],
    ["Черкаський", "Городище|Кам’янка|Канів|Корсунь-Шевченківський|Сміла|Черкаси|Чигирин"]
  ] },
  { name: "Чернівецька область", centre: "Чернівці", raions: [
    ["Вижницький", "Вашківці|Вижниця"],
    ["Дністровський", "Новодністровськ|Сокиряни|Хотин"],
    ["Чернівецький", "Герца|Заставна|Кіцмань|Новоселиця|Сторожинець|Чернівці"]
  ] },
  { name: "Чернігівська область", centre: "Чернігів", raions: [
    ["Корюківський", "Корюківка|Мена|Сновськ"],
    ["Ніжинський", "Батурин|Бахмач|Бобровиця|Борзна|Ніжин|Носівка"],
    ["Новгород-Сіверський", "Новгород-Сіверський|Семенівка"],
    ["Прилуцький", "Ічня|Прилуки"],
    ["Чернігівський", "Городня|Остер|Чернігів"]
  ] }
];
var specialCities = ["Київ", "Севастополь"];

// src/domain/places.ts
var formerNames = {
  "Володимир-Волинський": "Володимир",
  "Дніпропетровськ": "Дніпро",
  "Кіровоград": "Кропивницький",
  "Красноград": "Берестин",
  "Новоград-Волинський": "Звягель",
  "Новомосковськ": "Самар",
  "Первомайський": "Златопіль",
  "Сєвєродонецьк": "Сіверськодонецьк",
  "Червоноград": "Шептицький",
  "Южне": "Південне",
  "Южноукраїнськ": "Південноукраїнськ"
};
var normalizePlace = (text) => text.trim().toLocaleLowerCase("uk").replace(/['`ʼ‘]/g, "’").replace(/\s+/g, " ").replace(/^(?:м\.\s*|с\.\s*|смт\.?\s+|місто\s+|село\s+|селище\s+)/, "").replace(/\s(?:р-н|р\.)$/, " район").replace(/\sобл\.?$/, " область");
var regions = regionRows.map((r) => ({ name: r.name, centre: r.centre, raions: r.raions.map(([name]) => `${name} район`) }));
var cities = [
  ...specialCities.map((name) => ({ name, area: { region: name }, centre: true })),
  ...regionRows.flatMap((r) => r.raions.flatMap(([raion, list]) => list.split("|").filter(Boolean).map((name) => ({ name, area: { region: r.name, raion: `${raion} район` }, centre: false }))))
];
for (const region of regionRows) {
  const centre = cities.find((c) => c.name === region.centre && c.area.region === region.name);
  if (centre) centre.centre = true;
}
var citiesByName = /* @__PURE__ */ new Map();
for (const city of cities) {
  const key = normalizePlace(city.name);
  citiesByName.set(key, [...citiesByName.get(key) || [], city]);
}
var former = new Map(Object.entries(formerNames).map(([old, name]) => [normalizePlace(old), normalizePlace(name)]));
var areas = /* @__PURE__ */ new Map();
for (const region of regions) {
  areas.set(normalizePlace(region.name), { kind: "region", area: { region: region.name } });
  for (const raion of region.raions) areas.set(normalizePlace(raion), { kind: "raion", area: { region: region.name, raion } });
}
var cityValue = (city) => !city.centre && citiesByName.get(normalizePlace(city.name)).length > 1 ? `${city.name}, ${city.area.raion}` : city.name;
var cityPlace = (city) => ({ value: cityValue(city), title: city.name, hint: city.area.raion ? `${city.area.raion}, ${city.area.region}` : "Місто зі спеціальним статусом", kind: "city" });
var centres = [...specialCities, ...regionRows.map((r) => r.centre)].filter((name, index, all) => all.indexOf(name) === index).sort((a, b) => Number(b === "Київ") - Number(a === "Київ") || a.localeCompare(b, "uk"));
var places = [
  ...cities.map(cityPlace),
  ...regions.flatMap((r) => r.raions.map((raion) => ({ value: raion, title: raion, hint: r.name, kind: "raion" }))),
  ...regions.map((r) => ({ value: r.name, title: r.name, hint: r.raions.length < 5 ? `${r.raions.length} райони` : `${r.raions.length} районів`, kind: "region" }))
];
var centreValues = new Set(centres);
var overlaps = (a, b) => a.region === b.region && (!a.raion || !b.raion || a.raion === b.raion);
var cache = /* @__PURE__ */ new Map();
function resolve(text) {
  const cached = cache.get(text);
  if (cached) return cached;
  const [head = "", ...rest] = text.split(",").map(normalizePlace);
  const area = areas.get(head);
  let result;
  if (area) result = { kind: area.kind, name: head, areas: [area.area] };
  else {
    const name = former.get(head) ?? head;
    const found = citiesByName.get(name) || [];
    const given = rest.map((part) => areas.get(part)?.area).filter((a) => Boolean(a));
    if (given.length) {
      const matching = found.filter((c) => given.every((a) => overlaps(a, c.area)));
      const raion = given.find((a) => a.raion);
      result = { kind: "city", name, areas: matching.length ? matching.map((c) => c.area) : raion ? [raion] : given };
    } else {
      const centre = found.find((c) => c.centre);
      result = { kind: "city", name, areas: (centre ? [centre] : found).map((c) => c.area) };
    }
  }
  if (cache.size > 2e3) cache.clear();
  cache.set(text, result);
  return result;
}
function matchesPlace(listingCity, chosen) {
  if (!chosen.trim()) return true;
  const wanted = resolve(chosen);
  const actual = resolve(listingCity);
  if (wanted.kind === "region") return actual.areas.some((a) => a.region === wanted.areas[0].region);
  if (wanted.kind === "raion") return actual.areas.some((a) => a.raion === wanted.areas[0].raion);
  return actual.kind === "city" && actual.name === wanted.name && (!actual.areas.length || !wanted.areas.length || actual.areas.some((a) => wanted.areas.some((b) => overlaps(a, b))));
}
function placeKeys(city) {
  if (!city.trim()) return [];
  const { kind, name, areas: known } = resolve(city);
  const keys = known.flatMap((a) => [`область:${a.region}`, ...a.raion ? [`район:${a.raion}`] : []]);
  if (kind === "city") keys.push(`місто:${name}`, ...known.length ? known.flatMap((a) => [`місто:${name}|${a.region}`, `місто:${name}|${a.region}|${a.raion ?? ""}`]) : [`місто:${name}|?`]);
  return [...new Set(keys)];
}
function placeCriteria(chosen) {
  if (!chosen.trim()) return null;
  const { kind, name, areas: known } = resolve(chosen);
  if (kind === "region") return [`область:${known[0].region}`];
  if (kind === "raion") return [`район:${known[0].raion}`];
  if (!known.length) return [`місто:${name}`];
  return [`місто:${name}|?`, ...known.flatMap((a) => a.raion ? [`місто:${name}|${a.region}|${a.raion}`, `місто:${name}|${a.region}|`] : [`місто:${name}|${a.region}`])];
}
var metropolitan = { "Київ": "Київська область", "Севастополь": "Автономна Республіка Крим" };
function closeness(a, b) {
  if (!a.trim() || !b.trim()) return 0;
  const x = resolve(a), y = resolve(b);
  if (x.kind === "city" && matchesPlace(b, a)) return 3;
  const share = (key) => x.areas.some((p) => y.areas.some((q) => key(p) !== void 0 && key(p) === key(q)));
  return share((p) => p.raion) ? 2 : share((p) => metropolitan[p.region] ?? p.region) ? 1 : 0;
}
var regionOf = (text) => text.trim() ? resolve(text).areas[0]?.region ?? "" : "";

// src/domain/recommend.ts
var unique = (list) => [...new Set(list)];
function viewerOf(profile, own, saved) {
  const active = own.filter((l) => l.status === "active");
  return {
    id: profile.id,
    city: profile.city,
    trades: unique([...profile.role === "professional" ? profile.specialties ?? [] : [], ...active.filter((l) => l.kind === "service").map((l) => l.category)]),
    needs: active.filter((l) => l.kind === "request").map(({ category, city }) => ({ category, city })),
    likes: unique(saved.map((l) => l.category))
  };
}
var NEAR = [0, 10, 18, 30];
var nearReason = ["", "Ваша область", "Ваш район", "Ваше місто"];
var days = (value, now) => Math.max(0, now - new Date(value).getTime()) / 864e5;
function scoreOffer(l, viewer, now) {
  const reasons = [];
  const request = l.kind === "request";
  let score = request ? 20 * Math.exp(-days(l.created_at, now) / 14) : 12 * Math.exp(-days(l.created_at, now) / 30);
  if (l.price !== null) score += 5;
  if (l.images.length) score += request ? 3 : 7;
  if (request && l.urgency === "urgent") score += 6;
  if (!viewer) return { score, reasons };
  const need = request ? void 0 : viewer.needs.filter((n) => n.category === l.category).map((n) => closeness(n.city, l.city)).sort((a, b) => b - a)[0];
  if (need !== void 0) {
    score += 35;
    reasons.push([35, "Для вашої заявки"]);
  }
  if (request && viewer.trades.includes(l.category)) {
    score += 40;
    reasons.push([40, "Ваш фах"]);
  }
  if (need === void 0 && viewer.likes.includes(l.category)) {
    score += 10;
    reasons.push([10, "Схоже на збережене"]);
  }
  const home = closeness(viewer.city, l.city);
  if (need && need > home) {
    score += NEAR[need];
    reasons.push([NEAR[need], "Поруч із вашою заявкою"]);
  } else if (home) {
    score += NEAR[home];
    reasons.push([NEAR[home], nearReason[home]]);
  }
  return { score, reasons };
}
function scoreOwner(p) {
  const reasons = [];
  let score = 0;
  if (p?.reviews && p.rating) {
    const weight = (p.rating - 3.5) * 14 * Math.min(1, 0.5 + p.reviews / 10);
    score += weight;
    if (p.rating >= 4.5) reasons.push([weight, "Високий рейтинг"]);
  }
  score += Math.min(p?.experience_years ?? 0, 10) * 0.6;
  if (p?.availability === "busy") score -= 18;
  return { score, reasons };
}
var REPEAT = 8;
function rankItems(items, subject, viewer, now) {
  const rows = items.map((item) => {
    const { owner, offers, relevance = 0 } = subject(item);
    const reader = owner && owner.id === viewer?.id ? null : viewer;
    const trades = offers.length ? offers : (owner?.specialties ?? []).map((category) => ({ id: "", kind: "service", category, city: owner.city, price: null, images: [], created_at: (/* @__PURE__ */ new Date(0)).toISOString() }));
    const best = trades.map((l) => scoreOffer(l, reader, now)).sort((a, b) => b.score - a.score)[0] ?? { score: 0, reasons: [] };
    const person = offers[0]?.kind === "request" ? { score: 0, reasons: [] } : scoreOwner(owner);
    const reasons = [...best.reasons, ...person.reasons].sort((a, b) => b[0] - a[0]).slice(0, 2).map((r) => r[1]);
    return { item, owner: owner?.id, score: best.score + person.score + relevance, reasons };
  }).sort((a, b) => b.score - a.score);
  const seen = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (!row.owner) continue;
    const repeats = seen.get(row.owner) ?? 0;
    row.score -= repeats * REPEAT;
    seen.set(row.owner, repeats + 1);
  }
  return rows;
}

// src/domain/text.ts
var normalizeText = (text) => text.toLocaleLowerCase("uk").replace(/['`ʼ‘]/g, "’").replace(/ґ/g, "г");
var wordsOf = (text) => normalizeText(text).split(/[^\p{L}\p{N}’]+/u).map((w) => w.replace(/^’+|’+$/g, "")).filter(Boolean);
var termsOf = (parts) => [...new Set(parts.flatMap((part) => part ? wordsOf(part) : []))].filter((w) => w.length > 1);
var endings = [
  [/ни(?:к|ка|ки|ків|ця|ці|ком)$/, 4],
  [/(?:ами|ями|ими|ого|ому|ів|ом|ем|ам|ям|ах|ях|им|их|ей|к?[аеєиіїйоуюяь]+)$/, 4],
  [/(?:ок|к[аиоу])$/, 3],
  [/[аеиіїоуюя]$/, 3]
];
function stem(word) {
  for (const [ending, min] of endings) {
    const short = word.replace(ending, "");
    if (short !== word && short.length >= min) return short;
  }
  return word;
}
var stopWords = /* @__PURE__ */ new Set([
  "без",
  "біля",
  "від",
  "для",
  "до",
  "за",
  "зі",
  "із",
  "як",
  "на",
  "не",
  "об",
  "по",
  "під",
  "при",
  "про",
  "та",
  "то",
  "цей",
  "чи",
  "що",
  "потрібен",
  "потрібна",
  "потрібно",
  "потрібні",
  "треба",
  "шукаю",
  "знайти",
  "майстер",
  "майстра",
  "майстри",
  "майстрів",
  "бригада",
  "бригаду",
  "бригади",
  "бригад",
  "послуга",
  "послуги",
  "роботи",
  "робота"
]);
function queryStems(query) {
  const words = wordsOf(query).filter((w) => w.length > 1);
  const meaningful = words.filter((w) => !stopWords.has(w));
  return [...new Set((meaningful.length ? meaningful : words).map(stem))].slice(0, 8);
}
var has = (terms, stem2) => terms.some((t) => t.startsWith(stem2));
var matchesStems = (terms, stems, anyWord = false) => anyWord ? stems.some((s) => has(terms, s)) : stems.every((s) => has(terms, s));
var textScore = (stems, title, terms) => stems.reduce((sum, s) => sum + (has(title, s) ? 20 : has(terms, s) ? 8 : 0), 0);

// src/domain/works.ts
var totalWorks = Object.values(workItems).reduce((sum, list) => sum + list.length, 0);
var ownWorks = (l) => (l.work_items ?? []).filter((work) => workItems[l.category]?.includes(work));
var alsoCalled = {
  building: "муляр цегла газоблок",
  roof: "дах шифер черепиця",
  electric: "електрик проводка",
  plumbing: "сантехнік бойлер каналізація",
  ventilation: "кондиціонер",
  drywall: "гкл гіпсокартонник",
  tile: "кахель плиточник",
  painting: "маляр штукатур",
  windows: "сходи зварник зварювання",
  landscape: "паркан бруківка"
};
var categoryTerms = new Map(categories.map((c) => [c.id, termsOf([c.title, c.short, alsoCalled[c.id]])]));
var directoryTerms = new Map(categories.map((c) => [c.id, termsOf([c.title, c.short, alsoCalled[c.id], ...workItems[c.id]])]));
var workTerms = (category, works = []) => works.length ? [...categoryTerms.get(category) ?? [], ...termsOf(works)] : directoryTerms.get(category) ?? [];

// src/domain/search.ts
var emptyFilters = { query: "", city: "", category: "all", workItems: [], minPrice: "", maxPrice: "", unit: "", urgency: "any", provider: "any", extras: [], sort: "recommended" };
var EXPERIENCED_YEARS = 5;
var GOOD_RATING = 4;
var FRESH_MS = 7 * 864e5;
var sortsFor = {
  service: ["recommended", "newest", "price", "price_desc", "rating"],
  request: ["recommended", "newest", "price_desc", "price"],
  master: ["recommended", "rating", "experience"]
};
var extrasFor = {
  service: ["photos", "priced", "fresh", "available", "experienced", "rated"],
  request: ["photos", "priced", "fresh"],
  master: ["available", "photos", "priced", "experienced", "rated"]
};
var price = (text) => {
  const n = Number(text.replace(",", "."));
  return text.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};
function priceRange(f) {
  const min = price(f.minPrice), max = price(f.maxPrice);
  return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
}
function normalizeCriteria(c) {
  const professional = c.kind !== "request";
  return {
    ...c,
    query: c.query.trim(),
    city: c.city.trim(),
    works: c.category === "all" ? [] : c.works,
    unit: professional ? c.unit : "",
    urgency: professional ? "any" : c.urgency,
    provider: professional ? c.provider : "any",
    extras: extrasFor[c.kind].filter((e) => c.extras.includes(e)),
    sort: sortsFor[c.kind].includes(c.sort) ? c.sort : "recommended",
    anyWord: c.anyWord === true
  };
}
var toCriteria = (kind, f) => normalizeCriteria({
  kind,
  query: f.query,
  city: f.city,
  category: f.category,
  works: f.workItems,
  ...priceRange(f),
  unit: f.unit,
  urgency: f.urgency,
  provider: f.provider,
  extras: f.extras,
  sort: f.sort
});
var TERMS_LIMIT = 240;
var MASTER_TERMS_LIMIT = 600;
var listingTerms = (l) => [.../* @__PURE__ */ new Set([...termsOf([l.title, l.team_name, l.city]), ...workTerms(l.category, l.work_items), ...termsOf([l.description])])].slice(0, TERMS_LIMIT);
var isPublished = (l) => l.status === "active" && (!l.moderation_status || l.moderation_status === "approved");
var matchesOffer = (l, c) => (c.category === "all" || l.category === c.category) && (!c.works.length || c.works.some((w) => l.work_items?.includes(w))) && (c.min === null || l.price !== null && l.price >= c.min) && (c.max === null || l.price !== null && l.price <= c.max) && (!c.unit || l.unit === c.unit) && (!c.extras.includes("photos") || l.images.length > 0) && (!c.extras.includes("priced") || l.price !== null) && matchesPlace(l.city, c.city);
var matchesProvider = (p, c) => (c.provider === "any" || p !== void 0 && (p.provider_type === "team" ? "team" : "master") === c.provider) && (!c.extras.includes("available") || p !== void 0 && p.availability !== "busy") && (!c.extras.includes("experienced") || (p?.experience_years ?? 0) >= EXPERIENCED_YEARS) && (!c.extras.includes("rated") || (p?.rating ?? 0) >= GOOD_RATING);
function matchesListing(l, owner, c, now = Date.now()) {
  const stems = queryStems(c.query);
  return l.kind === c.kind && matchesOffer(l, c) && matchesProvider(owner, c) && (c.urgency === "any" || l.urgency === c.urgency) && (!c.extras.includes("fresh") || now - time(l.created_at) <= FRESH_MS) && (!stems.length || matchesStems(listingTerms(l), stems, c.anyWord));
}
var listingRelevance = (l, stems, terms) => stems.length ? textScore(stems, [...termsOf([l.title, l.team_name]), ...workTerms(l.category, l.work_items)], terms) : 0;
var hasTrade = (p) => p.role === "professional" && Boolean(p.specialties?.length) && Boolean(p.city.trim());
var isMaster = ({ profile, services }) => services.length > 0 || hasTrade(profile);
var masterTerms = ({ profile: p, services }) => [.../* @__PURE__ */ new Set([
  ...termsOf([p.name, p.city, ...services.flatMap((s) => [s.team_name, s.title, s.city])]),
  ...(p.role === "professional" ? p.specialties ?? [] : []).flatMap((id) => workTerms(id)),
  ...services.flatMap((s) => workTerms(s.category, s.work_items)),
  ...termsOf([p.bio])
])].slice(0, MASTER_TERMS_LIMIT);
function matchesMaster(m, c) {
  if (!isMaster(m) || !matchesProvider(m.profile, c)) return false;
  if (m.services.some((s) => matchesOffer(s, c))) return true;
  return hasTrade(m.profile) && !c.works.length && c.min === null && c.max === null && !c.unit && !c.extras.includes("photos") && !c.extras.includes("priced") && (c.category === "all" || Boolean(m.profile.specialties?.includes(c.category))) && matchesPlace(m.profile.city, c.city);
}
function masterCard({ profile, services }, c) {
  const fitting = services.filter((s) => matchesOffer(s, c));
  const shown = fitting.length ? fitting : services;
  const cheapest = shown.filter((s) => s.price !== null).sort((a, b) => a.price - b.price)[0];
  const categories2 = [.../* @__PURE__ */ new Set([...fitting.map((s) => s.category), ...profile.role === "professional" ? profile.specialties ?? [] : [], ...services.map((s) => s.category)])];
  return { id: profile.id, profile, services: services.length, price: cheapest?.price ?? null, unit: cheapest?.unit ?? "", photos: [...new Set(shown.flatMap((s) => s.images))].slice(0, 3), categories: categories2 };
}
var time = (value) => new Date(value).getTime();
var newest = (a, b) => time(b.created_at) - time(a.created_at) || a.id.localeCompare(b.id);
var ratingRank = (rating = 0, reviews = 0) => reviews ? (rating * reviews + 4 * 5) / (reviews + 5) : 0;
var rankOf = (p) => ratingRank(p?.rating, p?.reviews);
function sortRows(rows, compare, otherwise) {
  return rows.sort((a, b) => (compare ? compare(a.item, b.item) : b.score - a.score) || otherwise(a.item, b.item));
}
var tally = (values) => {
  const counts = {};
  for (const own of values) for (const value of new Set(own)) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
};
function countFacets(wanted, find) {
  const facets = {};
  if (wanted.includes("category") || wanted.includes("work")) {
    const rows = find({ category: "all", works: [] });
    if (wanted.includes("category")) facets.category = { all: rows.length, ...tally(rows.map((r) => r.categories)) };
    if (wanted.includes("work")) facets.work = tally(rows.map((r) => r.works));
  }
  if (wanted.includes("city")) {
    const groups = /* @__PURE__ */ new Map();
    for (const { cities: cities2 } of find({ city: "" })) {
      const own = [...new Set(cities2)].sort();
      const group = groups.get(own.join("\n"));
      if (group) group[1]++;
      else groups.set(own.join("\n"), [own, 1]);
    }
    facets.city = [...groups.values()];
  }
  return facets;
}
var reasonsOf = (rows) => Object.fromEntries(rows.filter((r) => r.reasons.length).map((r) => [r.item.id, r.reasons]));
function searchMasters(matched, c, page, viewer, now = Date.now()) {
  const stems = queryStems(c.query);
  const found = matched.filter((m) => matchesMaster(m, c)).map((m) => ({ ...m, id: m.profile.id }));
  const compare = c.sort === "rating" ? (a, b) => rankOf(b.profile) - rankOf(a.profile) || (b.profile.reviews ?? 0) - (a.profile.reviews ?? 0) : c.sort === "experience" ? (a, b) => (b.profile.experience_years ?? 0) - (a.profile.experience_years ?? 0) || rankOf(b.profile) - rankOf(a.profile) : null;
  const rows = compare ? found.map((item) => ({ item, score: 0, reasons: [] })) : rankItems(found, (m) => ({
    owner: m.profile,
    offers: m.services.filter((s) => matchesOffer(s, c)),
    relevance: stems.length ? textScore(stems, termsOf([m.profile.name, ...m.services.flatMap((s) => [s.team_name, s.title])]), m.terms ?? masterTerms(m)) : 0
  }), viewer, now);
  const top = sortRows(rows, compare, (a, b) => b.services.length - a.services.length || a.id.localeCompare(b.id)).slice(page.offset, page.offset + page.limit);
  return {
    total: found.length,
    anyWord: c.anyWord === true,
    items: [],
    profiles: [],
    masters: top.map((r) => masterCard(r.item, c)),
    reasons: reasonsOf(top),
    facets: countFacets(page.facets, (changes) => {
      const wider = { ...c, ...changes };
      return matched.filter((m) => matchesMaster(m, wider)).map((m) => {
        const offers = m.services.filter((s) => matchesOffer(s, wider));
        const trade = matchesMaster({ profile: m.profile, services: [] }, wider);
        return { categories: [...offers.map((s) => s.category), ...trade ? m.profile.specialties ?? [] : []], works: offers.flatMap(ownWorks), cities: [...offers.map((s) => s.city), ...trade ? [m.profile.city] : []] };
      });
    })
  };
}
function searchLocal(data, c, page, viewer, now = Date.now()) {
  const exact = searchOnce(data, c, page, viewer, now);
  return exact.total || c.anyWord || queryStems(c.query).length < 2 ? exact : searchOnce(data, { ...c, anyWord: true }, page, viewer, now);
}
function searchOnce({ listings, profiles, blocked }, c, page, viewer, now) {
  const stems = queryStems(c.query);
  const people = new Map(profiles.filter((p) => !blocked.includes(p.id)).map((p) => [p.id, p]));
  const visible = listings.filter((l) => isPublished(l) && !blocked.includes(l.owner_id));
  if (c.kind === "master") {
    const services = /* @__PURE__ */ new Map();
    for (const l of [...visible].sort(newest)) if (l.kind === "service") services.set(l.owner_id, [...services.get(l.owner_id) ?? [], l]);
    const sources = [...people.values()].map((profile) => ({ profile, services: services.get(profile.id) ?? [] }));
    return searchMasters(stems.length ? sources.filter((m) => matchesStems(masterTerms(m), stems, c.anyWord)) : sources, c, page, viewer, now);
  }
  const find = (criteria) => visible.filter((l) => matchesListing(l, people.get(l.owner_id), criteria, now));
  const found = find(c);
  const owner = (l) => people.get(l.owner_id);
  const priced = (a, b) => Number(b.price !== null) - Number(a.price !== null);
  const compare = c.sort === "newest" ? () => 0 : c.sort === "price" ? (a, b) => priced(a, b) || (a.price ?? 0) - (b.price ?? 0) : c.sort === "price_desc" ? (a, b) => priced(a, b) || (b.price ?? 0) - (a.price ?? 0) : c.sort === "rating" ? (a, b) => rankOf(owner(b)) - rankOf(owner(a)) : null;
  const rows = compare ? found.map((item) => ({ item, score: 0, reasons: [] })) : rankItems(found, (l) => ({ owner: owner(l), offers: [l], relevance: stems.length ? listingRelevance(l, stems, listingTerms(l)) : 0 }), viewer, now);
  const top = sortRows(rows, compare, newest).slice(page.offset, page.offset + page.limit);
  return {
    total: found.length,
    anyWord: c.anyWord === true,
    items: top.map((r) => r.item),
    masters: [],
    profiles: [...new Set(top.map((r) => owner(r.item)))].filter((p) => p !== void 0),
    reasons: reasonsOf(top),
    facets: countFacets(page.facets, (changes) => find({ ...c, ...changes }).map((l) => ({ categories: [l.category], works: ownWorks(l), cities: [l.city] })))
  };
}

// src/domain/picks.ts
var LIMIT = 8;
function around(kind, city, filters = {}) {
  const region = regionOf(city);
  return [...region ? [region] : [], ""].map((place) => toCriteria(kind, { ...emptyFilters, ...filters, city: place }));
}
function plan(viewer, own) {
  const request = own.find((l) => l.kind === "request" && isPublished(l));
  const plans = [];
  if (request) plans.push({ id: "for-request", kind: "master", title: "Майстри для вашої заявки", hint: request.title, listing_id: request.id, attempts: around("master", request.city, { category: request.category }) });
  if (viewer.trades.length) plans.push({ id: "for-trade", kind: "request", title: "Заявки за вашим фахом", reason: "Ваш фах", attempts: around("request", viewer.city) });
  if (!plans.length && regionOf(viewer.city)) plans.push({ id: "nearby", kind: "master", title: "Майстри поруч", attempts: around("master", viewer.city).slice(0, 1) });
  return plans;
}
async function collectPicks(viewer, own, search) {
  const picks = [];
  for (const { attempts, reason, hint, ...about } of plan(viewer, own)) {
    for (const criteria of attempts) {
      const result = await search(criteria, { offset: 0, limit: 30, facets: [] });
      const fits = (id) => !reason || Boolean(result.reasons[id]?.includes(reason));
      const items = result.items.filter((l) => l.owner_id !== viewer.id && fits(l.id)).slice(0, LIMIT);
      const masters = result.masters.filter((m) => m.id !== viewer.id && fits(m.id)).slice(0, LIMIT);
      if (!items.length && !masters.length) continue;
      picks.push({ ...about, hint: hint ?? (criteria.city || "Уся Україна"), category: criteria.category, city: criteria.city, result: { ...result, items, masters } });
      break;
    }
  }
  return picks;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  EXPERIENCED_YEARS,
  FRESH_MS,
  GOOD_RATING,
  categories,
  collectPicks,
  extrasFor,
  isMaster,
  listingRelevance,
  listingTerms,
  masterCard,
  masterTerms,
  normalizeCriteria,
  ownWorks,
  placeCriteria,
  placeKeys,
  queryStems,
  rankItems,
  ratingRank,
  searchLocal,
  searchMasters,
  sortsFor,
  viewerOf,
  workItems
});
