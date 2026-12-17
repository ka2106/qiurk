const COOKIE_NAME = 'qiurk_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const encoder = new TextEncoder();

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function timingSafeEqual(left, right) {
  const a = String(left ?? '');
  const b = String(right ?? '');
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function signPayload(payload, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return toHex(signature);
}

async function createSessionToken(secret) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = String(expiresAt);
  return `${payload}.${await signPayload(payload, secret)}`;
}

async function verifySessionToken(token, secret) {
  if (!token) return false;
  const [payload, signature] = String(token).split('.');
  if (!payload || !signature) return false;
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Math.floor(Date.now() / 1000)) return false;
  const expected = await signPayload(payload, secret);
  return timingSafeEqual(signature, expected);
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return '';
}

function sessionCookie(token, url) {
  const secure = url.protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
}

function safeNextPath(value) {
  const candidate = String(value ?? '');
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) return '/';
  return candidate;
}

function securityHeaders(contentType) {
  return {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

function loginPage(nextPath, error = '') {
  const errorBlock = error
    ? `<p class="error" role="alert">${escapeHtml(error)}</p>`
    : '';
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>QIURK · Вход</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f3f5f9; color: #0d1424; font-family: "Segoe UI", Arial, sans-serif; padding: 16px; }
  .card { width: min(100%, 380px); background: #fff; border: 1px solid #e4e7ef; border-radius: 16px; padding: 24px; box-shadow: 0 1px 2px rgb(13 20 36 / 5%), 0 12px 28px -18px rgb(13 20 36 / 25%); }
  .eyebrow { margin: 0; font-size: 10px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: #4f46e5; }
  h1 { margin: 4px 0 0; font-size: 22px; font-weight: 600; letter-spacing: -.02em; }
  p { margin: 8px 0 0; font-size: 12px; line-height: 1.5; color: #5f6b80; }
  label { display: block; margin-top: 18px; font-size: 10px; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #5f6b80; }
  input[type=password] { width: 100%; height: 42px; margin-top: 6px; padding: 0 12px; border: 1px solid #e4e7ef; border-radius: 12px; font-size: 14px; color: #0d1424; background: #fff; outline: none; }
  input[type=password]:focus { border-color: #4f46e5; box-shadow: 0 0 0 4px rgb(79 70 229 / 15%); }
  button { width: 100%; height: 42px; margin-top: 14px; border: 0; border-radius: 12px; background: #4f46e5; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }
  button:hover { background: #4338ca; }
  .error { padding: 8px 10px; border-radius: 10px; background: #fdeeee; color: #cf3b3b; }
</style></head><body>
<form class="card" method="POST" action="/_auth/login">
  <p class="eyebrow">QIURK</p>
  <h1>Реестр договоров</h1>
  <p>Введите пароль доступа, чтобы открыть раздел.</p>
  ${errorBlock}
  <input type="hidden" name="next" value="${escapeHtml(nextPath)}">
  <label for="password">Пароль</label>
  <input id="password" name="password" type="password" autocomplete="current-password" autofocus required>
  <button type="submit">Войти</button>
</form>
</body></html>`;
}

function redirectResponse(location, cookie) {
  const headers = { Location: location, 'Cache-Control': 'no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return new Response(null, { status: 302, headers });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const password = String(env.SITE_PASSWORD ?? '');

  // Если пароль не задан — ограничение доступа отключено (например, используется только Cloudflare Access).
  if (!password) return next();

  const secret = String(env.SESSION_SECRET ?? `${password}:qiurk-session`);
  const accessKey = String(env.SITE_ACCESS_KEY ?? '');

  if (url.pathname === '/_auth/logout') {
    return redirectResponse('/', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  }

  if (accessKey && request.method === 'GET' && url.searchParams.has('key')) {
    const providedKey = url.searchParams.get('key') ?? '';
    if (timingSafeEqual(providedKey, accessKey)) {
      const clean = new URL(url);
      clean.searchParams.delete('key');
      const token = await createSessionToken(secret);
      return redirectResponse(`${clean.pathname}${clean.search}${clean.hash}`, sessionCookie(token, url));
    }
  }

  const existingToken = readCookie(request, COOKIE_NAME);
  if (await verifySessionToken(existingToken, secret)) return next();

  if (url.pathname === '/_auth/login') {
    if (request.method === 'POST') {
      const form = await request.formData();
      const submitted = String(form.get('password') ?? '');
      const nextPath = safeNextPath(form.get('next'));
      if (timingSafeEqual(submitted, password)) {
        const token = await createSessionToken(secret);
        return redirectResponse(nextPath, sessionCookie(token, url));
      }
      return new Response(loginPage(nextPath, 'Неверный пароль'), {
        status: 401,
        headers: securityHeaders('text/html; charset=utf-8'),
      });
    }
    return new Response(loginPage(safeNextPath(url.searchParams.get('next'))), {
      status: 200,
      headers: securityHeaders('text/html; charset=utf-8'),
    });
  }

  if (url.pathname.startsWith('/data/')) {
    return new Response(JSON.stringify({ error: 'Требуется авторизация' }), {
      status: 401,
      headers: securityHeaders('application/json; charset=utf-8'),
    });
  }

  const isAsset =
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/robots.txt';
  if (request.method === 'GET' && !isAsset) {
    return new Response(loginPage(`${url.pathname}${url.search}`), {
      status: 401,
      headers: securityHeaders('text/html; charset=utf-8'),
    });
  }

  return new Response('Требуется авторизация', {
    status: 401,
    headers: securityHeaders('text/plain; charset=utf-8'),
  });
}
