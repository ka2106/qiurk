# QIURK: доступ, приватность и данные

Инструкция по ручным шагам, которые нельзя сделать из кода. Замените `qiurk.example.com` на свой домен, а `C:\Projects\qiurk-react` — на путь к репозиторию, если он другой.

## 0. Текущее состояние

- Кодовая часть уже реализована и запушена; push в `main` обновляет GitHub Pages.
- `summary.json` (~0,4 МБ) генерируется при `dev/test/build`; первый экран не грузит 11,4 МБ связей.
- Связи `ks2/upd/go/oplaty` догружаются при открытии карточки договора.
- `noindex`, `robots.txt`, строгий TypeScript, CI на PR, Dependabot, `validate:data` и `report:data`.
- `VITE_BASE` можно переопределить repository variable — это нужно для custom domain.
- **Ещё не настроены:** Cloudflare Access, custom domain, private repo и исправление данных. Пока они не сделаны, сайт и JSON публичны.

## 1. Если меняете код — коммит и push

Из `C:\Projects\qiurk-react`:

```powershell
git status
git add -A
git commit -m "feat: описание изменений"
git push origin feature/react-app
git push origin feature/react-app:main
```

Перед push в `main` проверьте локально:

```powershell
npm run validate:data
npm test
npm run lint
npm run build
```

Push в `main` запускает деплой GitHub Pages. Пока Cloudflare Access не настроен, сайт остаётся публичным.

## 2. Custom domain в GitHub Pages

1. GitHub → репозиторий → **Settings → Pages**.
2. **Custom domain**: `qiurk.example.com` → **Save**.
3. **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - имя: `VITE_BASE`
   - значение: `/`
4. Запустите деплой заново: **Actions → Deploy to GitHub Pages → Run workflow** (workflow_dispatch), чтобы пересобрать ассеты с base `/`.
5. Дождитесь сборки/деплоя. Сайт должен открываться по `https://qiurk.example.com/`.
6. Если GitHub не сохраняет домен между деплоями, добавьте файл `public/CNAME` с одной строкой `qiurk.example.com` и запушьте его.

Почему `VITE_BASE=/`: Vite собирает ассеты с префиксом `/qiurk/` для project pages. На отдельном домене приложение живёт в корне, поэтому префикс должен быть `/`.

## 3. DNS и сертификат

1. Добавьте домен в Cloudflare (или используйте уже добавленный).
2. DNS → добавьте запись:
   - Type: `CNAME`
   - Name: `qiurk` (или `@` для apex)
   - Target: `ka2106.github.io`
   - Proxy status: **DNS only** (серое облако) на первом этапе.
3. GitHub → **Settings → Pages** → дождитесь `Certificate issued` и включите **Enforce HTTPS**.
4. После выпуска сертификата включите проксирование (оранжевое облако).
5. SSL/TLS в Cloudflare: режим **Full (strict)**.

Если включить прокси сразу, HTTP-01 проверка GitHub может не пройти. Поэтому сначала DNS only.

## 4. Cloudflare Access

1. Cloudflare Zero Trust → **Access → Applications → Add an application → Self-hosted**.
2. Application name: `QIURK`.
3. Domain: `qiurk.example.com`; путь оставьте пустым (весь сайт).
4. Session duration: например, 24 часа.
5. **Identity providers**: проще всего One-time PIN (письмо с кодом) или Google/Microsoft/Entra.
6. **Policies**: Add a policy:
   - Action: `Allow`
   - Include: `Emails` или `Emails ending in @your-company.com`
   - при необходимости добавьте `Require` → MFA.
7. Save.
8. Проверка в режиме инкогнито: сайт должен перенаправить на страницу входа Cloudflare, после входа — открыться дашборд.

Проверьте, что прямой адрес `https://ka2106.github.io/qiurk/` редиректит на custom domain. Если он продолжает отдавать приложение, Cloudflare Access его не защищает — в этом случае нужен private repo + Cloudflare Pages (раздел 6).

## 5. Заголовки безопасности в Cloudflare

Cloudflare → Rules → **Transform Rules → Modify Response Header** (или Configuration Rules) для `qiurk.example.com`.

Добавьте:

- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`

`unsafe-inline` для script нужен из-за inline-скрипта темы в `index.html`; для style — из-за inline-стилей Recharts/ширины прогресс-баров. Позже можно перейти на хеши/nonce и убрать `unsafe-inline` для script.

## 6. Приватность репозитория и данных (критично)

Cloudflare Access защищает сайт, но **не** публичный git-репозиторий: файлы `public/data/*.json` доступны через `raw.githubusercontent.com` и в истории git.

1. GitHub → **Settings → General → Danger Zone → Change repository visibility → Private**.
2. Учтите тариф: GitHub Pages для private-репозиториев доступен на платных планах. Если Pages отключится — перейдите на Cloudflare Pages (ниже).
3. Если репозиторий уже был публичным, считайте, что данные могли быть скачаны/проиндексированы. Удаление из истории не отменяет уже сделанные копии.
4. При необходимости очистки истории (необратимо):
   - сделайте зеркальную резервную копию;
   - установите `git-filter-repo`;
   - удалите данные из истории: `git filter-repo --path public/data --invert-paths`;
   - force-push всех ветвей и тегов, предупредите команду.
   - После этого данные должны жить в приватном хранилище/API, иначе сборка останется без JSON.

### Если private Pages недоступен — Cloudflare Pages

1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Выберите private-репозиторий.
3. Build command: `npm run build`; output directory: `dist`.
4. Environment variables: `NODE_VERSION=22`, `VITE_BASE=/`.
5. Deploy, добавьте custom domain и Cloudflare Access на новый hostname.
6. Отключите `.github/workflows/deploy.yml` (или оставьте как резерв, но не публикуйте GitHub Pages).

## 7. Данные: разбор замечаний

Сгенерируйте отчёт:

```powershell
npm run report:data
```

Файл `reports/data-issues.csv` (не коммитится) содержит все замечания:

- `paid > cost` — 2005 строк. Проверьте с финансами: возможно, `paid` включает авансы/версии, а `cost` — только текущую версию. Если данные корректны, скорректируйте правило/подписи KPI; если нет — исправьте выгрузку.
- `Некорректные даты` — 47 строк (`19..05.25`, `31.04.2026`, `13.03.2026 г.` и т.п.). Исправляйте в источнике выгрузки, формат — `ГГГГ-ММ-ДД`.
- `Сиротские idA` — 2923 оплаты и десятки КС2/УПД/ГО ссылаются на договоры, которых нет в `dogovory.json`. Решите: включать архивные договоры в выгрузку или исключать такие оплаты из аналитики. Сейчас они не попадают в KPI.

Цикл исправления:

1. Исправьте исходную выгрузку (лучше не руками в JSON).
2. Замените файлы в `public/data`, обновите `meta.json` (counts, exportedAt).
3. `npm run validate:data` → `npm test` → `npm run build`.
4. `summary.json` пересоберётся автоматически, коммитить его не нужно (он в `.gitignore`).
5. Запушьте изменения; deploy workflow прогонит проверки.

## 8. Чек-лист проверки

- [ ] `https://qiurk.example.com/` в инкогнито → страница входа Cloudflare.
- [ ] После входа открывается дашборд, deep links (`/analytics`, `?contract=...`) работают.
- [ ] `https://ka2106.github.io/qiurk/` редиректит на custom domain.
- [ ] `raw.githubusercontent.com/.../public/data/dogovory.json` недоступен (private repo).
- [ ] `curl -I https://qiurk.example.com/` не отдаёт HTML без авторизации.
- [ ] securityheaders.com не показывает критичных пропусков.
- [ ] `npm run validate:data`, `npm test`, `npm run lint`, `npm run build` — зелёные.
- [ ] В Actions зелёные CI (PR) и Deploy (main).
