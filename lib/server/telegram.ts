import { createHmac, timingSafeEqual } from 'node:crypto';
import { botToken } from './secrets.ts';

const MAX_AGE_SEC = 48 * 3600;

export interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

/** Telegram imzosini tekshiradi. Imzo soxta yoki eskirgan bo'lsa null. */
export function verifyInitData(initData: string, botToken: string, now = Date.now()): TgUser | null {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  params.delete('hash');
  const check = [...params]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  const expected = hmac(hmac('WebAppData', botToken), check);
  if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) return null;
  const authDate = Number(params.get('auth_date'));
  if (!authDate || now / 1000 - authDate > MAX_AGE_SEC) return null;
  try {
    const user = JSON.parse(params.get('user') ?? '') as TgUser;
    return Number.isSafeInteger(user.id) ? user : null;
  } catch {
    return null;
  }
}

export async function webhookSecret(): Promise<string> {
  return hmac(await botToken(), 'webhook').toString('hex');
}

export function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(hmac('cmp', a), hmac('cmp', b));
}

export function appUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.URL) return process.env.URL; // Netlify saytning asosiy manzilini shu yerga yozadi
  throw new Error('APP_URL sozlanmagan');
}

export class TelegramError extends Error {}

export async function tg<T = unknown>(method: string, payload: Record<string, unknown> | FormData = {}, token?: string): Promise<T> {
  const base = process.env.TELEGRAM_API ?? 'https://api.telegram.org';
  const form = payload instanceof FormData;
  const res = await fetch(`${base}/bot${token ?? (await botToken())}/${method}`, {
    method: 'POST',
    headers: form ? undefined : { 'content-type': 'application/json' },
    body: form ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new TelegramError(`${method}: ${json.description}`);
  return json.result;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let username: Promise<string> | undefined;
/** Token almashganda eski bot nomi qolib ketmasin. */
export function forgetUsername(): void {
  username = undefined;
}
export function botUsername(): Promise<string> {
  username ??= tg<{ username: string }>('getMe')
    .then((m) => m.username)
    .catch(() => {
      username = undefined;
      return '';
    });
  return username;
}
