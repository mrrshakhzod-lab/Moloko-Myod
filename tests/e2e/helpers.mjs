import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const BASE = process.env.BASE ?? 'http://localhost:3000';
export const MOCK = 'http://127.0.0.1:4010';
export const TOKEN = '100:LOCAL_TEST_TOKEN_000000';
const SDK = readFileSync(new URL('../../node_modules/@twa-dev/sdk/dist/telegram-web-apps.js', import.meta.url), 'utf8');

export function initData(user) {
  const f = { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user), signature: 'x' };
  const check = Object.entries(f).map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  return new URLSearchParams({ ...f, hash: createHmac('sha256', secret).update(check).digest('hex') }).toString();
}

export function client(user) {
  const authorization = user ? `tma ${initData(user)}` : undefined;
  return async (method, path, body, type = 'application/json') => {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { ...(authorization && { authorization }), ...(body !== undefined && { 'content-type': type }) },
      body: body === undefined ? undefined : type === 'application/json' ? JSON.stringify(body) : body,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, headers: res.headers };
  };
}

export const bot = (update) =>
  fetch(`${BASE}/api/bot`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-telegram-bot-api-secret-token': createHmac('sha256', TOKEN).update('webhook').digest('hex'),
    },
    body: JSON.stringify(update),
  });

export const calls = async () => (await fetch(`${MOCK}/calls`)).json();
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const TILE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eceae4"/><path d="M0 90H256M150 0V256M0 200H256" stroke="#fff" stroke-width="14"/></svg>';

/** Haqiqiy Telegram skripti bilan telefon oynasi (xarita plitkalari soxta). */
export async function phone(browser, user, { path = '/', scheme = 'light', width = 390, height = 844, version = '6.0' } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: Number(process.env.SCALE ?? 1), hasTouch: true, colorScheme: scheme,
    geolocation: { latitude: 41.325, longitude: 69.255 }, permissions: ['geolocation', 'clipboard-read', 'clipboard-write'],
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  await page.route('https://telegram.org/**', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK }));
  if (!process.env.REAL_MAP) await page.route('https://tile.openstreetmap.org/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: TILE }));
  const theme = scheme === 'dark' ? '&tgWebAppThemeParams=' + encodeURIComponent('{"bg_color":"#17212b"}') : '';
  const hash = user ? `#tgWebAppData=${encodeURIComponent(initData(user))}&tgWebAppVersion=${version}&tgWebAppPlatform=android${theme}` : '';
  await page.goto(`${BASE}${path}${hash}`);
  page.on('dialog', (d) => d.accept());
  return { page, errors, ctx };
}
