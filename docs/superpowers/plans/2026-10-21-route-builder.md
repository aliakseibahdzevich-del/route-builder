# Route Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Реализовать на iOS полный поток Stops → Instructions → создание маршрута с устойчивостью к текущему mock API.

**Architecture:** Два тонких маршрута Expo Router используют feature-компоненты, общий React Context и reducer черновика. Типизированный API-клиент отдельно отвечает за нормализацию и ограниченные повторы GET. Список адресов не перезаписывает черновик, POST защищён синхронной блокировкой.

**Tech Stack:** Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict, Expo Router, npm; для проверки Jest 30, jest-expo SDK 58 и React Native Testing Library 14+.

**Spec:** [Согласованный дизайн](../specs/2026-10-21-route-builder-design.md). Пользователь одобрил план, пять деталей спецификации и исполнение подагентами с отдельным ревью задач. Задачи 1–7 и итоговое review приняты; ограничения native-проверки перечислены ниже.

## Global Constraints

- Целевая ОС — iOS; смартфон, портретная ориентация.
- Интерфейс — английский, LTR.
- Инструкция — максимум 200 единиц UTF-16, как у серверного `String.slice(0, 200)`.
- Справочник — один `GET /v1/stops?page=1&page_size=50` на загрузку; без пагинации.
- Серверные `total`, `total_pages`, `has_more` не используются.
- Поиск — локальный, без учёта регистра через `.toLowerCase()`; `items: null` нормализуется в `[]`.
- `packages_max` нормализуется в положительное целое число либо `null`.
- POST не повторяется автоматически; двойное нажатие не создаёт два запроса.
- Навигация — Expo Router; маршруты только в `src/app/`, прочий код вне `src/app/`.
- Бэкенд не изменяется; `ios/` и `android/` вручную не создаются и не редактируются.
- Перед завершением реализации обязательны lint и typecheck.

## Review Focus

- Обрыв после отправки POST: результат неизвестен, черновик сохранён, автоматического повторения нет — Task 6.
- Поиск и переход назад после ввода инструкций: выбранные данные и порядок остаются прежними — Tasks 2, 3, 7.
- Переключение нескольких адресов в One stop: Cancel ничего не удаляет, подтверждение оставляет первый адрес — Tasks 2, 4.
- Вставка пробелов или emoji на границе 200: пустота не проходит валидацию, суррогатная пара не обрывается — Tasks 2, 5.
- Удаление последней карточки и открытие `/instructions` без выбора: возврат в Stops, отправка пустого маршрута невозможна — Tasks 5, 7.

## Перед исполнением

- План одобрен пользователем; исполнение началось после одобрения. Статус выполненных задач и review зафиксирован в [SDD ledger](../../ai/route-builder-sdd-ledger.md).
- Базовый сетап уже принят. Не повторять его и не сбрасывать текущие изменения. `AI_PROCESS.md` и `DECISIONS.md` уже существуют как пользовательские файлы — дополнять по смыслу, не перезаписывать.
- Перед реализацией применить `using-git-worktrees`: определить состояние checkout и безопасно сохранить принятый базовый сетап в рабочем контексте. Не переносить только HEAD, теряя незакоммиченные изменения; не создавать коммиты или ветки в этом этапе планирования.
- Исполнитель перечитывает AGENTS.md, package.json и документацию SDK 58 для затрагиваемых API. Использовать поддерживаемый Node (например, Node 24 LTS от 24.3); предупреждения npm audit из базового сетапа не исправлять массовым обновлением зависимостей внутри этой задачи.
- После каждого этапа — просмотр diff и проверки, перечисленные в этапе. Рекомендованные сообщения коммитов приведены для истории; выполнять коммиты только в согласованном рабочем процессе, без push и публикации.

## Карта файлов и контрактов

| Путь | Назначение |
|---|---|
| `src/app/_layout.tsx`, `index.tsx`, `instructions.tsx` | Stack, общие провайдеры, два маршрута |
| `src/features/route-builder/types.ts` | Stop, RouteStop, RouteDraft, CreatedRoute |
| `src/features/route-builder/api/client.ts`, `normalize.ts` | API-клиент, ошибки, нормализация |
| `src/features/route-builder/api/catalog-provider.tsx` | Одна загрузка справочника на сессию, явное обновление, Retry-After |
| `src/features/route-builder/state/draft.ts`, `draft-provider.tsx` | Чистый reducer, валидация, общий черновик |
| `src/features/route-builder/state/use-route-submission.ts` | Блокировка POST и состояние результата, живёт в общем провайдере |
| `src/features/route-builder/stops/*` | StopsScreen, StopRow, SelectedStopsBar, QuantityModal, фильтр и секции |
| `src/features/route-builder/instructions/*` | InstructionsScreen, InstructionCard |
| `src/features/route-builder/components/RouteHeader.tsx`, `theme.ts` | Переключение шагов, сводка, визуальные токены |
| `__tests__/route-builder/*`, `__tests__/fixtures/stops.ts` | Поведенческие тесты и тестовые данные; вне src/app |
| `jest.config.js`, `.env.example`, `src/config/api.ts` | Конфигурация тестов и base URL |
| `app.config.ts` | Только конфигурация локального HTTP для development-варианта |
| `mock/server.js` | Неизменённая копия предоставленного mock для воспроизводимого запуска |
| `README.md`, `DECISIONS.md`, `AI_PROCESS.md`, `docs/ai/route-builder-verification.md` | Запуск, реальные решения и результаты проверки |

Базовые типы: `Stop = { id: string; name: string; address: string; phone: string; packagesMax: number | null }`; `RouteStop = { stop: Stop; packages: number; instructions: string }`; `RouteMode = 'single' | 'multi'`; `RouteDraft = { mode: RouteMode; stops: RouteStop[] }`; `CreatedRoute = { id: string; status: 'draft'; stops: { stop_id: string; packages: number; instructions: string }[] }`.

## Task 1: Надёжная загрузка справочника и API-контракт

**Files:** Create `src/features/route-builder/types.ts`, `api/client.ts`, `api/normalize.ts`, `src/config/api.ts`, `.env.example`, `jest.config.js`, `__tests__/fixtures/stops.ts`, `__tests__/route-builder/api.test.ts`; Modify `package.json`, `package-lock.json`, `tsconfig.json`.

**Interfaces:** `normalizeStops(payload: unknown): Stop[]`; `createApiClient(baseUrl: string, fetcher?: typeof fetch): ApiClient`; `ApiClient.loadStops(options?: { signal?: AbortSignal; onRetryAt?: (at: number | null) => void }): Promise<Stop[]>`; `ApiClient.createRoute(stops: RouteStop[], signal?: AbortSignal): Promise<CreatedRoute>`. `src/config/api.ts` экспортирует `API_BASE_URL: string`. `ApiError` содержит `kind: 'http' | 'network' | 'timeout' | 'invalid-response'`, `status?: number`, `retryAt?: number`, `fields?: Record<string, string>`; API-ошибки не хранят и не меняют черновик. Тестовые fixtures экспортируют `rawStop` (сырой Sova с packages_max 6), `stop`/`sova` (его нормализованная форма) и `rawStops24` (24 записи исходного mock без зависимости от файлов Downloads при запуске тестов).

- [x] **Step 1:** Установить тестовые зависимости через `npx expo install jest-expo jest@^30 @types/jest@^30 '@testing-library/react-native@^14' --dev`; настроить `jest-expo`, alias `@/`, `test: jest`, сохранить `expo/types` и добавить `jest` в tsconfig.types. Не добавлять react-test-renderer. Это инфраструктура тестов API данного этапа.
- [x] **Step 2:** Написать тесты нормализации и транспорта: строковый лимит, null, некорректный лимит → null; `items:null` → []; одинаковый id один раз; текущие 24 остановки с `24/7 Pharmacy`; неправильная форма ответа даёт ApiError. Ключевые проверки:

```ts
expect(normalizeStops({ items: [{ ...rawStop, packages_max: '6' }] })[0].packagesMax).toBe(6);
expect(normalizeStops({ items: null })).toEqual([]);
expect(normalizeStops({ items: [rawStop, rawStop] })).toHaveLength(1);
```

- [x] **Step 3:** Запустить `npm test -- --runInBand __tests__/route-builder/api.test.ts`; увидеть ожидаемый FAIL из-за отсутствующей реализации. После появления первой реализации добавлять следующие тесты до соответствующего изменения.
- [x] **Step 4:** Реализовать интерфейсы; base URL — `process.env.EXPO_PUBLIC_API_BASE_URL`, по умолчанию `http://localhost:4000`, без завершающего `/`. Один запрос списка на попытку, без q/zone/следующих страниц; обязательные строковые поля проверяются, лишние notes/dates игнорируются. Пустой и ошибочный JSON различать.
- [x] **Step 5:** Добавить тесты с управляемым fetch и fake timers: 503 + Retry-After 2 не повторяется до 2000 ms; 429 + HTTP-date соблюдается; 500 без заголовка ждёт 1/2 s; всего максимум 3 попытки; 422/сетевой обрыв не повторяются; abort прекращает ожидание. Ввести эту политику только для GET, 10 s на попытку. Тестировать реальный API-клиент на границе HTTP, без подмены его собственных методов.
- [x] **Step 6:** Реализовать `createRoute`: одна попытка, 15 s, точное тело из RouteStop, проверка 201 и формы CreatedRoute. Тест 503 и истечения тайм-аута POST подтверждает `expect(fetcher).toHaveBeenCalledTimes(1)` после продвижения таймеров; некорректный ответ не считается успехом.
- [x] **Step 7:** Запустить тест файла, `npm run typecheck`, `npm run lint -- --no-cache`; все проходят. Просмотреть diff и lock-файл; версии существующих Expo/RN не менять. Рекомендуемый коммит: `feat: add resilient route builder API client`.

## Task 2: Черновик маршрута и правила редактирования

**Files:** Create `src/features/route-builder/state/draft.ts`, `state/draft-provider.tsx`, `__tests__/route-builder/draft.test.ts`.

**Interfaces:** `createEmptyDraft(): RouteDraft`; `draftReducer(draft: RouteDraft, action: DraftAction): RouteDraft`; `limitInstructions(text: string): string`; `validateDraft(draft: RouteDraft): { canSubmit: boolean; errorsByStopId: Record<string, string> }`; `RouteDraftProvider({ children }: PropsWithChildren)`; `useRouteDraft(): { draft: RouteDraft; dispatch: Dispatch<DraftAction> }`. Action union: `selectStop {stop}`, `removeStop {stopId}`, `setMode {mode}`, `setPackages {stopId,packages}`, `setInstructions {stopId,text}`, `clearInstructions {stopId}`, `reset`.

- [x] **Step 1:** Написать тесты: начальный режим multi; выбор без дублей в порядке добавления; повторный выбор снимает остановку; single заменяет выбранную; setMode(single) оставляет первую с её текстом; removeStop удаляет только нужную; reset создаёт пустой draft. Подтверждения выполняются UI до dispatch.
- [x] **Step 2:** Добавить точные проверки количества и инструкций:

```ts
expect(limitInstructions('a'.repeat(201))).toHaveLength(200);
expect(limitInstructions('a'.repeat(199) + '🚚')).toBe('a'.repeat(199));
expect(validateDraft({ mode: 'multi', stops: [{ stop, packages: 1, instructions: '  ' }] }).canSubmit).toBe(false);
```

Проверить setPackages: 0/NaN/дробь не применяются; максимум 6 нельзя превысить; при null допустимо 12, но не unsafe integer. `clearInstructions` не меняет соседние карточки; выбранный снимок не изменяется при новой загрузке справочника.
- [x] **Step 3:** Запустить `npm test -- --runInBand __tests__/route-builder/draft.test.ts`; убедиться в FAIL до реализации.
- [x] **Step 4:** Реализовать reducer и провайдер. Минимум 1, default 1; недопустимые действия не меняют состояние. `limitInstructions` обрезает по границе Unicode code point в пределах 200 UTF-16 единиц. Валидация проверяет непустой маршрут, целое количество в разрешённом диапазоне и `instructions.trim().length > 0`.
- [x] **Step 5:** Запустить тест файла, typecheck и lint; все проходят. Рекомендуемый коммит: `feat: add shared route draft state`.

## Task 3: Навигация и справочник Stops

**Files:** Modify `src/app/_layout.tsx`, `src/app/index.tsx`; Create `src/app/instructions.tsx`, `src/features/route-builder/api/catalog-provider.tsx`, `stops/StopsScreen.tsx`, `stops/StopRow.tsx`, `stops/filter-stops.ts`, `components/RouteHeader.tsx`, `theme.ts`, `__tests__/route-builder/stops.test.tsx`, `__tests__/route-builder/search.test.ts`; Delete `src/app/explore.tsx`, `src/components/app-tabs.tsx`, `src/components/app-tabs.web.tsx`.

**Interfaces:** `filterStops(stops: Stop[], query: string): Stop[]`; `groupStops(stops: Stop[]): { title: string; data: Stop[] }[]`; `StopsCatalogProvider({ children, client }: PropsWithChildren<{ client: ApiClient }>)`; `useStopsCatalog(): { stops: Stop[]; status: 'loading' | 'ready' | 'error'; error: ApiError | null; retryAt: number | null; reload: () => void }`; `StopsScreen(): ReactElement`; `RouteHeader({ current }: { current: 'stops' | 'instructions' }): ReactElement`.

- [x] **Step 1:** Написать тест `search is case insensitive`: `expect(filterStops([sova], 'sOvA')).toEqual([sova])`; добавить поиск по адресу и цифрам телефона, пустой query даёт все; groupStops ставит `#` перед `A`, сортирует по имени, не мутирует исходный массив.
- [x] **Step 2:** Написать тест StopsScreen с реальными провайдерами и HTTP-заглушкой на границе fetch: загрузка → список; ошибка → Retry; `No stop found` при пустом фильтре; очистка поиска возвращает список; каждое изменение query не вызывает новый HTTP. Ошибка справочника не удаляет уже выбранное.
- [x] **Step 3:** Запустить оба тестовых файла; получить ожидаемый FAIL. Реализовать фильтр и каталог: загрузка при монтировании общего провайдера, coalescing параллельных reload, AbortController при уничтожении, удержание старых адресов во время обновления; Retry не обходит retryAt. В development Strict Mode отменённая загрузка не обновляет размонтированный компонент.
- [x] **Step 4:** Перевести root layout на Stack и два общих провайдера. При монтировании root создать стабильный клиент через createApiClient из Task 1 и передать его в StopsCatalogProvider; на Task 6 тот же экземпляр получит RouteDraftProvider. Удалить starter-tabs и explore; до Task 5 `/instructions` показывает минимальный выбранный список и Back to Stops — без неработающей кнопки отправки. Снять зависимость root от демонстрационного AnimatedSplashOverlay и его ручного удержания splash; использовать стандартное скрытие splash для обычного старта без загрузки шрифтов.
- [x] **Step 5:** Собрать Stops через SectionList и токены спецификации; инициалы, имя, адрес, телефон; выделение по id. RouteHeader показывает шаги и вычисляемые packages/stops, не вымышленные `38 packages`/`14 stops`. Выбор инструкции недоступен при пустом маршруте; переходы — через router из expo-router.
- [x] **Step 6:** Прогнать оба тестовых файла, typecheck и lint; проверить, что переход назад не загружает каталог заново. Рекомендуемый коммит: `feat: add stops directory and route navigation`.

## Task 4: Выбор остановок и количества

**Files:** Create `src/features/route-builder/stops/SelectedStopsBar.tsx`, `stops/QuantityModal.tsx`, `__tests__/route-builder/selection.test.tsx`; Modify `stops/StopsScreen.tsx`, `stops/StopRow.tsx`.

**Interfaces:** `QuantityModal({ stop: RouteStop | null, onSave, onClose }: { stop: RouteStop | null; onSave: (packages: number) => void; onClose: () => void }): ReactElement | null`; `SelectedStopsBar(): ReactElement`. Компоненты используют draft API Task 2; кнопка Continue ведёт на `/instructions`.

- [x] **Step 1:** Написать тест `selected stops can continue`: после двух выборов `expect(screen.getByRole('button', { name: 'Continue (2 stops)' })).toBeEnabled()` и показаны два чипа. Добавить проверки: удаление чипа обновляет строку и сумму; Save применяет количество; закрытие модального окна оставляет старое. Проверить disabled минус при 1 и плюс на packagesMax; null позволяет 12.
- [x] **Step 2:** Добавить тест смены режима: два адреса → One stop → Cancel оставляет два; подтверждение оставляет первый с количеством/инструкцией. Замена single с непустой инструкцией требует подтверждения; Cancel сохраняет её.
- [x] **Step 3:** Запустить `npm test -- --runInBand __tests__/route-builder/selection.test.tsx`; получить FAIL до реализации.
- [x] **Step 4:** Реализовать два режима, quantity modal с собственным временным значением и Save, чипы с доступным Remove-лейблом, фиксированный нижний Continue. Нажатие N× не переключает выбор строки. Невыбранная строка выбирается нажатием строки с количеством 1; N× появляется у выбранной.
- [x] **Step 5:** Прогнать тест файла, typecheck и lint; все проходят. Рекомендуемый коммит: `feat: add stop selection and package quantities`.

## Task 5: Карточки Instructions и валидация

**Files:** Create `src/features/route-builder/instructions/InstructionsScreen.tsx`, `instructions/InstructionCard.tsx`, `__tests__/route-builder/instructions.test.tsx`; Modify `src/app/instructions.tsx`.

**Interfaces:** `InstructionsScreen(): ReactElement`; `InstructionCard({ item, error, onChange, onClear, onRemove, inputRef }: { item: RouteStop; error?: string; onChange: (text: string) => void; onClear: () => void; onRemove: () => void; inputRef?: Ref<ComponentRef<typeof TextInput>> }): ReactElement`. Рендер использует draft/валидацию Task 2; focus-ref активного TextInput хранится экраном, не черновиком. Типы Ref/ComponentRef берутся из React, TextInput — из react-native.

- [x] **Step 1:** Написать тест `blank instruction blocks finishing`: после Finish на одной пустой карточке `expect(screen.getByText('Add instructions for this stop before finishing')).toBeVisible()`. Добавить случаи: пробелы также дают ошибку; корректная соседняя не помечается; ввод обновляет N/200; вставка 201 символа ограничивается; Clear all очищает только текущий текст; удаление последней остановки возвращает `/`; возврат в Stops сохраняет данные.
- [x] **Step 2:** Запустить `npm test -- --runInBand __tests__/route-builder/instructions.test.tsx`; увидеть FAIL до реализации.
- [x] **Step 3:** Реализовать вертикальный FlatList, карточки, TextInput и управление клавиатурой на iOS; адрес и количество всегда видны, основные зоны нажатия 44×44. Фон/карточки/акцент — из spec. Текст автосохранения: `Saved for this session`; нет фото-плейсхолдеров и обещания доставки уведомления.
- [x] **Step 4:** Реализовать проверку при Finish instructions и переход/фокус к первой ошибке; при пустом draft redirect в Stops. До Task 6 успешная локальная валидация показывает `Instructions ready`, не заявляя создания маршрута; Task 6 заменяет этот промежуточный результат реальным POST.
- [x] **Step 5:** Прогнать тест файла, typecheck и lint; все проходят. Рекомендуемый коммит: `feat: add instruction cards and validation`.

## Task 6: Создание маршрута без двойной отправки

**Files:** Create `src/features/route-builder/state/use-route-submission.ts`, `__tests__/route-builder/submission.test.tsx`; Modify `src/app/_layout.tsx`, `state/draft-provider.tsx`, `instructions/InstructionsScreen.tsx`, `components/RouteHeader.tsx`, `stops/StopsScreen.tsx`.

**Interfaces:** `SubmissionState = { status: 'idle' | 'submitting' | 'success' | 'error'; route: CreatedRoute | null; error: ApiError | null; outcomeUnknown: boolean; retryAt: number | null }`; `useRouteSubmission(draft: RouteDraft, client: ApiClient): { submission: SubmissionState; submit: () => Promise<void>; resetSubmission: () => void }`. RouteDraftProvider расширяет props до `PropsWithChildren<{ client: ApiClient }>` и вызывает hook внутри себя. `useRouteDraft` добавляет `submission`, `submit` и `startNewRoute(): void`; последний атомарно сбрасывает результат и черновик через внутренний dispatch. Обычные mutation-actions блокируются при submitting/success; UI не пытается сбрасывать success двумя независимыми действиями.

- [x] **Step 1:** Написать тест `double press submits once` с реальными API-клиентом и draft-provider, управляемым fetch: после двух нажатий в одном act до следующего рендера `expect(fetcher).toHaveBeenCalledTimes(1)`. Проверить отдельно, что невалидный draft не вызывает POST, а точное тело содержит правильные порядок, количество и текст.
- [x] **Step 2:** Добавить тесты результатов: 201 показывает `Route created` и ID; второй POST невозможен даже между разрешением fetch и следующим рендером; Start new route сбрасывает всё. 422 сохраняет ввод; 429 блокирует ручной повтор до retryAt. Обрыв/тайм-аут/503/невалидный ответ показывают неизвестный результат и Retry anyway, никогда не запускают POST по таймеру. Удержать fetch незавершённым и проверить блокировку редактирования и навигации.
- [x] **Step 3:** Запустить `npm test -- --runInBand __tests__/route-builder/submission.test.tsx`; убедиться в FAIL до реализации.
- [x] **Step 4:** Реализовать hook с синхронным ref-lock и отдельным синхронным флагом завершённого маршрута, обновлением статуса и finally для освобождения lock; submit сначала валидирует draft, фиксирует снимок, затем вызывает createRoute из Task 1 ровно один раз. Не полагаться только на disabled в React state. При 201 поставить флаг завершения до обновления React state; снять его только в resetSubmission. Передать из root один client обоим провайдерам.
- [x] **Step 5:** Подключить состояние к обеим страницам и шапке; while submitting блокировать жест возврата Stack и UI-навигацию. Ошибку показывать вне полей, сохраняя черновик. Неизвестный исход и подтверждённый HTTP-отказ различаются текстом; повтор — только явное действие пользователя. 422 `fields.stops` выводить рядом с Finish; POST 429 не повторять автоматически.
- [x] **Step 6:** Запустить тест файла, затем всю suite `npm test -- --runInBand`, typecheck и lint; всё проходит. Рекомендуемый коммит: `feat: submit routes with duplicate request protection`.

## Task 7: Проверка полного потока на iOS и передача результата

**Files:** Create `__tests__/route-builder/flow.test.tsx`, `app.config.ts`, `mock/server.js`, `docs/ai/route-builder-verification.md`; Modify `README.md`, `DECISIONS.md`, `AI_PROCESS.md`.

**Interfaces:** Полный поток использует реальные root layout, `/` и `/instructions`; тестирование через асинхронный `renderRouter` из expo-router/testing-library. Конфиг `APP_VARIANT=development` добавляет development-only ATS-разрешение HTTP и `NSLocalNetworkUsageDescription`; без переменной разрешение arbitrary HTTP не добавляется. Base URL — контракт Task 1.

- [x] **Step 1:** Написать flow-тесты, не подменяя навигацию: выбрать 3 остановки, сохранить количество, перейти к инструкциям, вернуться и найти текст/количество неизменными, удалить одну, отправить оставшиеся 2, увидеть ID. Тест `empty instructions deep link returns to stops`: открыть `/instructions` с пустым draft и дождаться `expect(screen).toHavePathname('/')`. Fetch подменяется только как HTTP-граница; модуль API и reducer работают реально.
- [x] **Step 2:** Запустить `npm test -- --runInBand __tests__/route-builder/flow.test.tsx`; если интеграция выявит ошибку, исправить её минимально и повторить тест. Если уже проходит, не вносить искусственных изменений ради красного теста.
- [x] **Step 3:** Скопировать исходный server.js без изменений в mock/server.js; сравнить `cmp mock/server.js /Users/user/Downloads/server.js`. В app.config.ts расширить входной config из app.json: только при `APP_VARIANT=development` добавить `ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads: true` и текст `Connect to the local Route Builder mock server.` в NSLocalNetworkUsageDescription. Дважды выполнить `npx expo config --json` с переменной и без неё; проверить различие ATS. Директории native не генерировать вручную.
- [x] **Step 4:** Прогнать всю suite, `npm run typecheck`, `npm run lint -- --no-cache`, `git diff --check`; ожидаются exit 0, отсутствие предупреждений линтера. После новых зависимостей выполнить `npx expo install --check` и `npx expo-doctor`; сетевую недоступность или известные исходные проблемы зафиксировать отдельно от новых ошибок.
- [x] **Step 5:** Поднять неизменённый mock командой `node mock/server.js`; проверить /health и полный поток на iOS через Expo Go SDK 58. Для симулятора base URL localhost, для iPhone — LAN IP компьютера в EXPO_PUBLIC_API_BASE_URL, одна Wi-Fi сеть. Команда старта: `APP_VARIANT=development EXPO_PUBLIC_API_BASE_URL=http://localhost:4000 npx expo start --ios` для симулятора; для iPhone заменить host и открыть QR. Info.plist проекта не меняет оболочку Expo Go; если потребуется development build, отдельно подготовить проверяемую EAS-конфигурацию перед запуском сборки, не обещать уже проверенный бинарник.
- [x] **Step 6:** Проверить вручную маленький экран, длинное имя Roma Pizza, поиск `sOvA`, телефон, null-лимит, смену режима с Cancel, ошибку пустой карточки, клавиатуру, удаление последней карточки, двойной тап и отключение сети во время POST. Повторять GET контролируемо для 500/503/429 с учётом глобального счётчика сервера; не менять сервер ради демонстрации. Сверить ключевые состояния с HTML, исключая явно отложенные функции. Физическое устройство предпочтительно; отсутствие устройства честно отметить. Сетевой обрыв во время POST воспроизведён остановкой соединения с mock; физический Wi-Fi не переключался.
- [x] **Step 7:** Обновить README точными командами, Node/base URL и границами локального черновика; DECISIONS.md — локальный поиск вместо q, лимит 50, 200 символов и отложенные функции; AI_PROCESS.md — только реальные этапы и ошибки, без выдуманных трёх эпизодов. Не более одной страницы на каждый из двух последних файлов. В verification.md перечислить реально выполненные команды, результаты, устройство/симулятор и непроверенное. Подготовить сценарий видео 60–90 секунд; саму запись отмечать выполненной только после её появления.
- [x] **Step 8:** Провести итоговое code review перед интеграцией; исправления проверить соответствующими тестами и повторить suite/lint/typecheck при изменениях. При SDD сохранить ledger в docs/ai до его удаления. Рекомендуемый коммит: `docs: document iOS route builder verification`; итог — оставить рабочую ветку, без автоматического push/merge.

Примечание Task 7: Step 5 выполнен на iPhone 17 Pro Max Simulator / iOS 26.4: полный flow, сохранение через навигацию, удаление, ошибка при API unavailable до POST, ручной retry с double click и одним POST → rt_2000, Start new route. Step 6: телефонный поиск, длинный Roma, маленький iPhone 17e, null-cap до11 и удаление последней карточки проверены; дефект прокрутки к полю/ошибке Roma при клавиатуре исправлен и перепроверен на native; GET500/503/429 recovery и прерывание соединения при pending POST (завершением mock, не физическим Wi-Fi) проверены, точный Retry-After timing только unit. Ключевые состояния/значения HTML сверены статически со скриншотами, без попиксельной приёмки rendered HTML. Back-жест (CUA noWindowsAvailable), >10 unmeasured target, VoiceOver и физический iPhone не проверены. Видео не записано; есть сценарий. Итоговое review обнаружило неопределённый POST 2xx и дубль base URL; оба исправлены и приняты scoped review. Подробности — [verification](../../ai/route-builder-verification.md).

## Принятие плана

Пользователь согласовал пять деталей spec: начальный режим/сокращение выбора, неизвестный packages_max, черновик только в памяти, бюджет повторов и состав первой версии. План утверждён до начала реализации; выбран `subagent-driven-development` с отдельным ревью задач. Итоговый review и решение оставить ветку фиксирует контроллер после Task 7.
