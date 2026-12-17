# QIURK: приватный доступ, домен и данные

Сайт — статический SPA, поэтому настоящая защита данных должна стоять **на хостинге/CDN**, а не в клиентском коде.
В репозитории уже готова инфраструктура для Cloudflare Pages: пароль-гейт (`functions/_middleware.js`),
заголовки безопасности (`public/_headers`), SPA-фолбэк (`public/_redirects`).

> ⚠️ GitHub Pages не запускает Cloudflare Pages Functions. Пока сайт лежит на публичном GitHub Pages,
> а репозиторий публичный, JSON-файлы доступны напрямую. Для приватности выберите один из вариантов ниже.

## Что уже есть в проекте

- `functions/_middleware.js` — пароль-гейт на edge (Cloudflare Pages Function):
  - переменная окружения `SITE_PASSWORD` включает защиту всех страниц, ассетов и `/data/*.json`;
    если не задана — middleware пропускает запросы (удобно, если защита обеспечивается Cloudflare Access);
  - `SESSION_SECRET` — ключ подписи сессионной cookie (если не задан, выводится из пароля; лучше задать отдельно);
  - `SITE_ACCESS_KEY` — необязательный секретный ключ для ссылки-приглашения:
    `https://домен/?key=СЕКРЕТ` один раз ставит cookie и редиректит на чистый URL;
  - cookie `qiurk_session` — HttpOnly, Secure (на HTTPS), SameSite=Lax, 7 дней;
  - `/_auth/logout` — выход;
  - без авторизации `/data/*` отдаёт `401`, а навигация — страницу входа.
- `public/_headers` — HSTS, CSP, X-Frame-Options, Referrer-Policy, кэш для `/assets/*` и `no-store` для `/data/*`.
- `public/_redirects` — SPA-фолбэк `/* /index.html 200`.

## Вариант A. Cloudflare Pages + пароль (быстро, без почтовых кодов)

1. Сделайте репозиторий **приватным** (GitHub → Settings → General → Danger Zone → Change visibility),
   чтобы `public/data/*.json` не были доступны через `raw.githubusercontent.com` и историю Git.
2. Подключите репозиторий к Cloudflare Pages:
   - Workers & Pages → Create → Pages → Connect to Git;
   - Build command: `npm run build`;
   - Build output directory: `dist`;
   - Environment variables: `NODE_VERSION=22`, `SITE_PASSWORD=<сложный пароль>`, `SESSION_SECRET=<случайная строка ≥32 символов>`,
     при желании `SITE_ACCESS_KEY=<ключ для ссылки-приглашения>`.
3. Привяжите свой домен в Cloudflare Pages → Custom domains и настройте DNS (CNAME на `*.pages.dev`).
4. Проверьте в инкогнито: `https://<домен>/` → форма входа; `https://<домен>/data/dogovory.json` → `401`;
   после входа работают deep links (`/analytics`, `?contract=...`).
5. Для смены пароля/ключа обновите переменные окружения и передеплойте; старые cookie перестанут подходить.

**Плюсы:** полностью на edge, данные и JSON защищены, не нужен отдельный IdP.
**Нюансы:** общий пароль на всех; для персональных аккаунтов и аудита лучше вариант B.

## Вариант B. Cloudflare Access (рекомендуется для команды)

1. Репозиторий — приватный; хостинг — Cloudflare Pages (или GitHub Pages за Cloudflare-прокси).
2. Cloudflare Zero Trust → Access → Applications → Add → Self-hosted:
   - Application domain: ваш домен (весь путь);
   - Identity providers: One-time PIN (email) или Google/Microsoft/Entra;
   - Policy: Allow → Emails / Emails ending in `@company.com`, при желании Require MFA.
3. Если используете Cloudflare Access, `SITE_PASSWORD` можно не задавать — middleware пропустит запросы,
   а Access не пустит никого до проверки личности.
4. Проверьте, что прямой адрес `*.github.io` не обходит Access (для GitHub Pages нужен свой прокси/домен или отказ от него).

**Плюсы:** индивидуальный вход, журнал доступа, MFA, отзыв доступа.
**Нюанс:** статический бандл всё ещё отдаётся авторизованному клиенту; если нужно скрыть логику/структуру от пользователей,
данные стоит отдавать через API/Worker, а не статикой.

## Если оставляете GitHub Pages

- Закройте сайт Cloudflare Access через собственный домен (CNAME на `ka2106.github.io`, прокси Cloudflare + Access).
- Проверьте, что `https://ka2106.github.io/<repo>/` редиректит на ваш домен или возвращает 403; иначе Access не защищает прямой адрес.
- JSON-файлы всё равно останутся в публичном репозитории, если не сделать его приватным/не вынести данные.
- Для GitHub Pages `functions/_middleware.js` не работает; пароль-гейт доступен только на Cloudflare Pages.

## Деплой на Cloudflare Pages вручную

```powershell
npm ci
npm run validate:data
npm test
npm run lint
npm run build
npx wrangler pages deploy dist --project-name qiurk
```

`functions/` подхватывается автоматически при деплое через Git или Wrangler из корня проекта.

## Проверка качества данных

Сгенерируйте отчёт:

```powershell
npm run report:data
```

Файл `reports/data-issues.csv` (не коммитится) содержит замечания: `paid > cost`, некорректные даты,
сиротские `idA` и дубли. Исправляйте исходную выгрузку, затем:

```powershell
npm run validate:data
npm test
npm run build
```

`summary.json` генерируется автоматически и в `.gitignore`.
