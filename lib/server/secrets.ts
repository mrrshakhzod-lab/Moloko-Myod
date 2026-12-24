import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { db } from './db.ts';

/**
 * Bot tokeni bazada shifrlangan holda turadi, kaliti SETUP_SECRET dan olinadi:
 * baza nusxasi begona qo'lga tushsa ham bot tokeni ochilmaydi.
 */
function key(): Buffer {
  const secret = process.env.SETUP_SECRET;
  if (!secret) throw new Error('SETUP_SECRET sozlanmagan');
  return createHash('sha256').update(`bot-token:${secret}`).digest();
}

export function seal(text: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}

export function unseal(data: Buffer): string {
  const d = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf8');
}

const CACHE_MS = 60_000;
let cached: { token: string; at: number } | undefined;

/** BOT_TOKEN o'zgaruvchisi bo'lsa o'sha, bo'lmasa /api/setup orqali saqlangan token. */
export async function botToken(): Promise<string> {
  const env = process.env.BOT_TOKEN?.trim();
  if (env) return env;
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.token;
  const { rows } = await (await db()).query(`SELECT value FROM secrets WHERE name = 'bot_token'`);
  if (!rows[0]) throw new Error('Bot tokeni hali kiritilmagan');
  cached = { token: unseal(rows[0].value), at: Date.now() };
  return cached.token;
}

export async function saveBotToken(token: string): Promise<void> {
  await (await db()).query(
    `INSERT INTO secrets (name, value) VALUES ('bot_token', $1) ON CONFLICT (name) DO UPDATE SET value = excluded.value`,
    [seal(token)],
  );
  cached = { token, at: Date.now() };
}
