# QIURK · Реестр договоров

Внутренний аналитический дашборд по договорам, актам КС2, УПД, отчётам ГО и оплатам.
Проект переведён с vanilla HTML/JS на React + TypeScript и подготовлен к масштабированию.

## Возможности

- **Реестр на 13 231 строку** — виртуализированный скролл, липкая шапка, сортировка по колонкам.
- **Фильтры** — поиск по id/объекту/работе/договору/подрядчику, фильтры по объекту, подрядчику и группе статусов. Состояние хранится в URL: ссылку можно передать коллеге.
- **Карточка договора** — drill-down по `idA`: документы и допсоглашения, КС2, УПД, ГО и оплаты с суммами.
- **KPI** — сумма договоров, оплаты, остаток, закрытие актами, покрытие ГО.
- **Статусы КС2** — распределение актов по статусам с долями по количеству и сумме.
- **Аналитика** — динамика оплат по месяцам, структура КС2, топ объектов и подрядчиков.
- **Тёмная тема**, адаптивная вёрстка, состояния загрузки/ошибки/пустых данных, клавиатурная доступность.

## Стек

| Слой | Технология |
| --- | --- |
| Сборщик | Vite 8 |
| UI | React 19 + TypeScript |
| Стили | Tailwind CSS 4, собственные токены и примитивы |
| Таблица | TanStack Table 9 + TanStack Virtual |
| Роутинг | React Router |
| Графики | Recharts |
| Иконки | Lucide React |
| Шрифт | Inter Variable (self-hosted) |
| Тесты | Vitest |

## Быстрый старт

```bash
npm install
npm run dev
```

Откройте `http://localhost:5173`.

## Скрипты

| Команда | Назначение |
| --- | --- |
| `npm run dev` | Dev-сервер Vite |
| `npm run build` | Проверка типов и production-сборка |
| `npm run preview` | Локальный просмотр production-сборки |
| `npm run lint` | ESLint |
| `npm test` | Юнит-тесты (Vitest) |
| `npm run test:watch` | Тесты в watch-режиме |
| `npm run validate:data` | Проверка целостности JSON-выгрузки |
| `npm run report:data` | Подробный CSV-отчёт в `reports/data-issues.csv` |
| `npm run build:summary` | Генерация `public/data/summary.json` с агрегатами |

Перед коммитом: `npm run validate:data && npm test && npm run lint && npm run build`.

## Данные

Источник данных — шесть JSON-файлов в [`public/data`](./public/data):

| Файл | Строк | Назначение |
| --- | ---: | --- |
| `dogovory.json` | 13 231 | Реестр договоров и допсоглашений |
| `ks2.json` | 7 200 | Акты КС2 |
| `upd.json` | 7 407 | УПД |
| `go.json` | 6 184 | Отчёты ГО |
| `oplaty.json` | 20 567 | Оплаты |
| `meta.json` | — | Метаданные выгрузки и контрольные количества |

Ключи:

- `idA` — идентификатор договора. У одного `idA` может быть несколько строк: это допсоглашения и версии документов.
- `idH` — идентификатор конкретной строки/версии, используется для открытия карточки.
- Суммы — в рублях, даты — в формате `ГГГГ-ММ-ДД`, пустые значения приходят как `null` или `""`.

Нормализация выполняется на клиенте в [`src/data/source.ts`](./src/data/source.ts): пустые строки и нечисловые суммы приводятся к `null`, строки без `idA` отбрасываются.

**Обновление данных.** Замените файлы в `public/data` и запустите `npm test`: тест [`tests/dataset.test.ts`](./tests/dataset.test.ts) сверяет фактические количества строк с `meta.counts`. Если данные поменялись штатно — обновите и `meta.json`.

**Проверка целостности.** `npm run validate:data` (скрипт [`scripts/validate-data.mjs`](./scripts/validate-data.mjs)) проверяет количества, `idA`, числа и даты, а также предупреждает о `paid > cost`, дублях активных `idA` и ссылках на отсутствующие договоры. Ошибки валят проверку, предупреждения выводятся сводкой по типам. `npm run report:data` дополнительно пишет все замечания в `reports/data-issues.csv` для разбора в Excel.

**Быстрый первый экран.** При `dev`/`test`/`build` скрипт [`scripts/build-summary.mjs`](./scripts/build-summary.mjs) собирает `public/data/summary.json` — компактные агрегаты по `idA` (~0,4 МБ). KPI и аналитика считаются по ним, а полные `ks2/upd/go/oplaty` догружаются только при открытии карточки договора. `summary.json` генерируется и не коммитится.

## Архитектура

```text
src/
  components/
    analytics/     графики Recharts и списки
    contracts/     KPI, фильтры, виртуализированная таблица, карточка договора
    layout/        AppShell, навигация, тема
    ui/            примитивы дизайн-системы
  data/
    source.ts      загрузка и нормализация JSON
    indices.ts     индексы Map<idA, rows[]> для drill-down
    selectors.ts   чистые функции: фильтры, KPI, агрегаты для графиков
  hooks/           провайдер данных, фильтры в URL, тема, заголовки страниц
  lib/             форматирование, статусы, классы
  pages/           Contracts, Ks2Statuses, Analytics, NotFound, RouteError
  types/           доменные типы
tests/             юнит-тесты селекторов и контроль целостности данных
```

Принципы:

- Компоненты не считают бизнес-метрики — это делают чистые функции в `selectors.ts`, их легко тестировать.
- Связанные документы индексируются по `idA` один раз при загрузке, поэтому карточка открывается мгновенно.
- Тяжёлая аналитика вынесена в отдельный lazy-chunk: реестр загружается быстрее.
- Фильтры и выбранный договор живут в URL (`?status=active&q=Минск&contract=...&row=...`).

## Дизайн-система

Все цвета, тени и радиусы — CSS-переменные в [`src/index.css`](./src/index.css), прокинутые в Tailwind через `@theme inline`. Тема переключается атрибутом `data-theme="light|dark"` на `<html>`; выбор сохраняется в `localStorage`, до первого рендера применяется inline-скрипт из `index.html` (без мигания).

Примитивы: `Button`, `Badge`, `Card`, `Controls`, `Drawer`, `Meter`, `StatCard`, `Skeleton`, `EmptyState`, `ErrorNotice`.

## Маршруты

| URL | Страница |
| --- | --- |
| `/contracts` | Реестр договоров (по умолчанию) |
| `/ks2-statuses` | Статусы КС2 |
| `/analytics` | Аналитика |

## Деплой на GitHub Pages

В репозитории есть workflow [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml): при пуше в `main` он прогоняет тесты, линтер и сборку, затем публикует `dist`.

1. В настройках репозитория: **Settings → Pages → Source = GitHub Actions**.
2. При необходимости поправьте имя ветки в `deploy.yml`.
3. `VITE_BASE` вычисляется автоматически: `/<имя-репозитория>/` для project pages, `/` для `username.github.io`.

### Доступ и безопасность

Данные внутренние, поэтому сайт должен быть закрыт **Cloudflare Access**:

1. Добавьте custom domain в **Settings → Pages → Custom domain**.
2. Задайте repository variable `VITE_BASE=/` (**Settings → Secrets and variables → Actions → Variables**), иначе ассеты останутся под `/qiurk/`.
3. В Cloudflare создайте DNS-запись на GitHub Pages; сначала **DNS only**, чтобы GitHub выпустил сертификат, затем включите прокси.
4. Создайте Access application на этот домен и policy (email-домен или IdP).
5. Проверьте, что `ka2106.github.io/qiurk` редиректит на защищённый домен.
6. Заголовки безопасности (`CSP`, `HSTS`, `X-Frame-Options`, `Referrer-Policy`) задайте в Cloudflare.

Важно: Access защищает сайт, но **не** публичный git-репозиторий — файлы `public/data/*.json` доступны через `raw.githubusercontent.com`. Репозиторий нужно сделать private или вынести данные в приватное хранилище. `noindex` и `public/robots.txt` — только дополнительная мера, а не авторизация.

Пошаговая инструкция по домену, DNS, Access, private repo и разбору данных — [`docs/access-setup.md`](./docs/access-setup.md).

Для ручной сборки под подпапку:

```bash
# Windows PowerShell
$env:VITE_BASE='/qiurk-react/'; npm run build
```

Сборка автоматически создаёт `dist/404.html` — SPA-фолбэк, чтобы прямые ссылки вроде `/qiurk-react/analytics` открывались на GitHub Pages. Для собственного сервера (nginx/VPS) настройте fallback на `index.html` и при необходимости `VITE_BASE=/`.

## Дорожная карта

См. [`ROADMAP.md`](./ROADMAP.md).
