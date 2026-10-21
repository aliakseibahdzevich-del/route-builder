# Route Builder — verification

Дата: 2026-10-21. Ветка: `codex/route-builder`; Task 7 начат от `6298913`. Статус: задачи 1–7 и итоговое code review приняты, автоматические проверки пройдены; native-приёмка ограничена перечисленными ниже сценариями. Физическое устройство и видео отсутствуют.

## Среда и воспроизведение

Node 24.3.0, npm; Expo SDK 58 / React Native 0.88 / React 19.3. Все npm/npx-команды Task 7 запускались из worktree с:

```bash
export PATH=/private/tmp/node-v24.3.0-darwin-arm64/bin:$PATH
export npm_config_cache=/private/tmp/route-builder-npm-cache
```

Это пути текущей среды; для воспроизведения достаточно установленного Node 24 LTS и команд из [README](../../README.md). Mock на `localhost:4000` и Metro на `8082` управляются контроллером; исполнитель Task 7 их не перезапускал. Для native QA контроллер временно остановил и затем запустил неизменённый mock (текущая session `9903`). `mock/server.js` — неизменённая копия предоставленного файла, без дополнительных зависимостей. Каталоги `ios/`/`android/` не создавались.

## Выполненные команды

| Команда | Фактический результат |
|---|---|
| `npm test -- --runInBand __tests__/route-builder/flow.test.tsx` | Exit 0; 1 suite, 3/3 tests |
| `npm test -- --runInBand` | Exit 0; 8 suites, 167/167 tests после финальной волны исправлений; 0 snapshots |
| `npm test -- --runInBand __tests__/route-builder/api.test.ts __tests__/route-builder/submission.test.tsx` | Финальная волна: RED 12 failed / 75 passed → GREEN 87/87 |
| `npm run typecheck` | Exit 0 после исправления типов новых файлов |
| `npm run lint -- --no-cache` | Exit 0, без ошибок/предупреждений, max-warnings 0 |
| `git diff --check` | Exit 0 |
| `cmp mock/server.js /Users/user/Downloads/server.js` | Exit 0, побайтовое совпадение |
| `env -u APP_VARIANT npx expo config --json` | Exit 0; без arbitrary HTTP и local-network additions |
| `APP_VARIANT=development npx expo config --json` | Exit 0; ATS `NSAllowsArbitraryLoads:true`, точный текст `Connect to the local Route Builder mock server.` |
| Python assertions по двум JSON config | Exit 0; проверены оба варианта, сохранение icon/plugins и отсутствие native-каталогов |
| `npx expo install --check` (sandbox) | Exit 0; offline: локальная карта, предупреждение, что validation unreliable |
| `npx --yes expo-doctor` (sandbox) | Exit 1; `ENOTFOUND registry.npmjs.org`, сетевое ограничение среды |
| `npx expo install --check` (с сетевым разрешением) | Exit 0; `Dependencies are up to date` |
| `npx --yes expo-doctor` (с сетевым разрешением) | Exit 0; `20/20 checks passed. No issues detected!` |
| `curl --max-time 5 --include http://localhost:4000/health` | HTTP 200, `{"ok":true,"requests":39}`; 2026-10-21 12:33 UTC |

Первый typecheck новых файлов выявил отсутствие декларации Router matcher и возврат `Partial<ExpoConfig>` из ConfigContext при заявленном `ExpoConfig`. Добавлена type-only reference к установленной декларации Router, тип config уточнён до partial. Runtime app не менялся. Первые flow-тесты сразу прошли на уже готовой реализации: искусственный RED не создавался.

Новые flow-тесты используют реальные root layout, маршруты, API-клиент, providers и reducer; заменён только `fetch`. Проверено: выбор трёх → Save количества 3 → инструкции → возврат в Stops → сохранение всех текстов/количества → удаление одной → точный упорядоченный POST двух → успех и ID. Также проверены deep link пустого draft и удаление последней карточки, без POST. Тесты предыдущих задач покрывают retry/cooldown, null-лимит, 200 UTF-16/emoji, Cancel, ошибки POST, блокировку двойного тапа и навигации. Это автоматическое покрытие, не доказательство native-жестов/сети.

Зависимости в Task 7 не менялись. Исторический npm audit при добавлении dev tooling в Task 1: **56** (26 moderate, 30 high), против сообщённого baseline **27**. Это не новый audit Task 7 и не результат Doctor; массовое обновление зависимостей не выполнялось.

## Native evidence контроллера

Устройства: **iPhone 17 Pro Max Simulator, iOS 26.4**, Expo Go SDK 58; для меньшего экрана — **iPhone 17e Simulator, iOS 26.4**, официальный Expo Go 58.0.5. Физический iPhone не проверялся. Источник этапов — [SDD ledger](route-builder-sdd-ledger.md).

| Проверка | Наблюдение |
|---|---|
| Запуск и каталог | Expo Go загрузил Stops от mock, видна `24/7 Pharmacy`, без runtime error |
| Поиск `sOvA` | Показана Sova; выбор включил Continue и обновил счётчики |
| Количество | Sova 1→6; плюс недоступен на max 6; Save обновил chip/header; AX label содержит `Package quantity: 6` |
| One stop / Cancel | После двух выборов Cancel оставил оба и количество Sova 6 |
| Инструкции и клавиатура | Четыре карточки, программная клавиатура; Finish последовательно фокусировал пустую вторую, третью и последнюю четвёртую карточку. Поле, ошибка и footer видны над клавиатурой; counters 19/200, 14/200, 20/200 |
| Телефон и длинное имя | Поиск `0100` нашёл Roma Pizza: полное имя перенеслось, адрес/телефон видны; `0808` нашёл Pharmacy |
| Полный flow и сохранение | Выбраны Roma, Sova и Pharmacy; Pharmacy 1→2 Save, итог 4 packages / 3 stops. Тексты `Use north elevator.` (19), `Ring reception.` (15), `Use side entrance.` (18) и количество сохранились через Back to Stops → Continue; удаление Roma дало 3 packages / 2 stops |
| API недоступен перед POST | Контроллер остановил owned mock перед Finish: показаны `Route creation could not be confirmed. Retrying may create a duplicate.` и Retry anyway; оба текста и количества сохранились |
| Явный повтор и успех | После старта неизменённого `mock/server.js` health показал requests=1; native Retry anyway с `clickCount:2` показал Route created / `rt_2000`. Следующий health requests=3: между двумя health выполнен ровно один POST |
| Завершение | После успеха tabs disabled; Start new route вернул Stops, 0 packages / 0 stops, Continue disabled, выбор очищен |
| Меньший экран и неизвестный лимит | iPhone 17e: длинный Roma переносится; Bluebell с null-лимитом 1→11, плюс остаётся enabled; Save даёт 12 packages / 2 stops, Instructions показывает Bluebell11 |
| Удаление последней карточки | На iPhone 17e удаление Roma, затем Bluebell возвращает пустой Stops, 0 packages / 0 stops, Continue disabled |
| Native GET 500 recovery | Health requests=8 → один Reload iPhone 17e → каталог загружен → health=11. По неизменённым условиям mock GET9=500, retry10; других HTTP между пробами не было |
| Native GET 503 recovery | Health requests=27 → один Reload iPhone 17e → Loading → каталог загружен → health=30. GET28=503/Retry-After2, retry29; других HTTP между пробами не было. Точное ожидание 2с подтверждено только unit-тестами |
| Native GET 429 recovery | Burst 12:53:16 UTC: health60 → 429/Retry-After60. Native Reload GET62 показал Loading в rate-limit окне; к 12:54:34 каталог загрузился, health65 соответствует GET62=429, GET63=500, GET64=200. Точные интервалы native не измерялись, проверены unit-тестами |
| Обрыв соединения при pending POST | На iPhone 17e Pharmacy с `Deliver to reception.` (21/200), qty1. После SIGSTOP owned mock нажатие Finish показало Creating route/spinner и disabled tabs/input/Clear/Remove/Finish/Back. SIGTERM+SIGCONT завершили mock: появились duplicate-warning/Retry anyway, текст и количество сохранены |
| Восстановление после pending POST | После запуска неизменённого mock первый health requests=1 подтвердил отсутствие автоматического POST. Явный Retry anyway создал `rt_2000`, Start new route вернул 0 packages / 0 stops. Проверен разрыв транспорта при pending POST; физический Wi-Fi не переключался |

Финальный native flow выполнен контроллером 2026-10-21 примерно 12:36–12:41 UTC после восстановления CUA binding. Артефакты: [Stops](native/stops.png), [inline error с клавиатурой](native/instructions-error.png), [состояние при возобновлении](native/resume-state.png), [неподтверждённый результат](native/submission-error.png), [Route created / rt_2000](native/route-created.png), [обрыв pending POST с сохранённым текстом](native/post-interrupted.png). Это скриншоты, не видео. Во время HMR Expo Go однажды сообщил missing ExpoAsset/Constants; полный Reload восстановил работу без изменения зависимостей.

[HTTP chaos probe](native/mock-chaos.json) зафиксировал 500, 503 с Retry-After 2 и 429 на `/health` с Retry-After 59. Это запросы к исходному mock с глобальным счётчиком, **не native-доказательство восстановления UI**. Health запрос в таблице команд относится к исходному процессу mock; после перезапуска счётчик начался заново.

## Исправление по native QA меньшего экрана

Первое Finish на пустом Roma в iPhone 17e показало дефект: длинный заголовок занял верх списка, часть поля и ошибка оказались ниже viewport, под footer ([до исправления](native/small-keyboard-before.png)). Footer находился над клавиатурой; ошибочной была прокрутка к началу карточки. Теперь карточка сообщает измеренный y поля, Finish выравнивает редактор вместо заголовка, а изменение viewport после появления клавиатуры повторяет выравнивание. Пользовательский drag, ввод и навигация отменяют повторный focus.

Регрессионный тест с реальным Router/FlatList и заданными native layout events воспроизвёл отсутствие offset (10 passed / 1 failed), затем прошёл (11/11). Он проверяет offset для поля ниже длинного заголовка, повтор после сужения viewport и отмену после ввода. После Back → Continue на свежем Instructions первое Finish автоматически сфокусировало Roma с программной клавиатурой: весь input, inline error, counter/Clear all, Remove и footer видны выше клавиатуры ([после исправления](native/small-keyboard-fixed.png)). Native-перепроверка пройдена контроллером. Общая suite после последующего lifecycle-исправления — 156 tests; финальные результаты команд отражены в таблице выше.

Scoped re-review нашёл регрессию: после успешного focus target оставался активным, поэтому drag для скрытия клавиатуры до ввода мог вызвать прокрутку/refocus при расширении viewport. `onScrollBeginDrag` теперь отменяет target и queued timer до изменения layout. Два регрессионных случая (с queued realignment и без него) сначала упали: 11 passed / 2 failed, затем прошли: 13/13. Повторное явное Finish по-прежнему запускает validation focus; прежний тест первого keyboard-open alignment также проходит. Эта проверка автоматическая; native drag не заявлен проверенным.

## Исправления после итогового read-only review

Неожиданные POST 200/202/204 ошибочно считались подтверждённым HTTP-отказом: UI показывал `Route was not created` и обычный Finish, хотя запись могла произойти. Клиент теперь классифицирует неожиданный non-error status как `invalid-response`, сохраняя status; ответ 302 также покрыт как неподтверждённый результат. Подтвердить создание по-прежнему может только валидный 201. Настоящие HTTP-отказы, включая 422 с fields и 429 с cooldown, сохраняют прежнее поведение.

Регрессии проверяют реальные API-клиент, provider и Router/UI; заменён только fetch. Для каждого 200/202/204/302 подтверждены unknown outcome, duplicate-warning/Retry anyway, сохранение текста/количества и один POST даже после 60 секунд. Только явное Retry anyway делает второй POST с прежним телом; валидный 201 после него показывает ID. RED воспроизвёл 12 ожидаемых ошибок; GREEN — 87 focused tests. Полная suite — 167/167, typecheck, lint с `--no-cache` и diff check — exit 0. GREEN и финальные проверки запущены на Node 24.3.0; RED — на системном Node 25.9.0. Это автоматическая проверка; неожиданные статусы не воспроизводились на Simulator.

Root layout теперь импортирует `API_BASE_URL` из `src/config/api.ts`, устраняя вторую настройку default и расхождение при пустой переменной окружения. Навигационные API и native-конфигурация не менялись. Scoped re-review `38ca06f..4d71646` приняло оба исправления без новых замечаний.

## Сравнение ключевых состояний с HTML

Контроллер сверил decoded HTML (`/private/tmp/route-screens.html`) с native-скриншотами: фоны Stops `#EEF1F3` и Instructions `#CBD7DD`, акцент `#0D6E76`, текст `#16232E`, границы `#DFE5E9`, основные формы controls/tabs/rows/cards/footer соответствуют. Согласованные отличия: 200 UTF-16 вместо шаблонных250, отложенные photo blocks и swipe, `Morning route` вместо примерного названия маршрута в шаблоне. Это статическая сверка значений и ключевых состояний; попиксельная визуальная приёмка отрендеренного HTML не проводилась.

## Оставшиеся проверки

Первоначальный `cgWindowNotFound` преодолён после подтверждения пользователя, что Simulator открыт, и повторной привязки CUA. Попытка edge-drag позже не выполнилась из-за `noWindowsAvailable`; AX reset после повторной привязки сработал. Остаются непроверенными:

- native edge-swipe/back-жест, в том числе во время незавершённого POST;
- фокус на дальнем (>10) ещё не измеренном элементе, полноценный VoiceOver-проход;
- полная попиксельная визуальная приёмка отрендеренного HTML; ключевые состояния и статические значения сверены;
- физический iPhone/LAN-доступ, development binary/EAS build, Android/web QA;
- запись видео 60–90 секунд; сценарий подготовлен, запись не сделана.

Точный Retry-After timing подтверждён unit-тестами; native QA подтвердил восстановление 500/503/429 без измерения точных интервалов. Прерывание pending POST проверено завершением mock, а не переключением физического Wi-Fi.

## Сценарий видео — 80 секунд, запись НЕ сделана

Один дубль на физическом iPhone, либо на явно подписанном Simulator при отсутствии устройства. Перед дублем дождаться готового каталога и завершения rate-limit окна; не менять mock ради успеха.

| Время | Действие |
|---|---|
| 0–15 с | Показать Stops, выбрать Sova, Bluebell и North Cafe |
| 15–25 с | Открыть Sova N×, увеличить до 3, Save; показать сумму и Continue |
| 25–45 с | Перейти в Instructions, ввести короткие инструкции во все три карточки |
| 45–55 с | Back to Stops → Continue; показать сохранённые текст и количество |
| 55–65 с | Удалить North Cafe; показать оставшиеся две карточки и сумму |
| 65–80 с | Finish instructions один раз, дождаться Route created и ID; показать Start new route |

Если сеть/mock отказали, сохранить наблюдение, дождаться разрешённого ручного повтора и перезаписать весь дубль после проверки результата. Не обрезать ошибку монтажом и не выдавать сценарий за готовую запись.

## Использованная документация

Перед конфигурацией прочитаны [SDK 58](https://docs.expo.dev/versions/v58.0.0/), [Expo index](https://docs.expo.dev/llms.txt), [Router testing для SDK 58](https://docs.expo.dev/router/reference/testing/), [dynamic app config](https://docs.expo.dev/workflow/configuration/) и [SDK 58 infoPlist reference](https://docs.expo.dev/versions/v58.0.0/config/app/#infoplist). ConfigContext и matcher types дополнительно сверены с установленными декларациями.
