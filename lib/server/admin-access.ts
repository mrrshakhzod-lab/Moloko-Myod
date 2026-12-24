import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db, transaction } from './db.ts';
import { UserError } from './errors.ts';
import { touchUser } from './users.ts';
import type { TgUser } from './telegram.ts';

const derive = promisify(scrypt) as (code: string, salt: Buffer, length: number) => Promise<Buffer>;

const TRIES_PER_USER = 5;
/** Ko'p akkauntdan taxmin qilishga qarshi umumiy chegara. */
const TRIES_TOTAL = 60;

/** Katta-kichik harf, bo'shliq va chiziqcha farq qilmaydi: telefonda terish oson bo'lsin. */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, '');

export function assertStrongCode(raw: string): string {
  const code = normalizeCode(raw);
  if (code.length < 8) throw new UserError('Kod kamida 8 ta belgidan iborat boʻlsin');
  if (code.length > 64) throw new UserError('Kod juda uzun');
  if (/^(.)\1+$/.test(code) || '01234567890123456789'.includes(code) || '98765432109876543210'.includes(code))
    throw new UserError('Bu kodni topish juda oson. Harf va raqam aralashtiring');
  return code;
}

/** Kodning o'zi saqlanmaydi, faqat qaytarib bo'lmaydigan izi. */
export async function setAdminCode(raw: string, keepOnly?: number): Promise<void> {
  const salt = randomBytes(16);
  const hash = await derive(assertStrongCode(raw), salt, 32);
  await transaction(async (c) => {
    await c.query(
      `INSERT INTO secrets (name, value) VALUES ('admin_code', $1) ON CONFLICT (name) DO UPDATE SET value = excluded.value`,
      [Buffer.concat([salt, hash])],
    );
    if (keepOnly !== undefined) await c.query('UPDATE users SET is_admin = false WHERE is_admin AND id <> $1', [keepOnly]);
  });
}

export async function loginAdmin(user: TgUser, raw: string): Promise<void> {
  const p = await db();
  // Avval urinish yoziladi, keyin sanaladi: parallel so'rovlar bilan chegarani aylanib o'tib bo'lmaydi.
  const { rows: mine } = await p.query('INSERT INTO admin_attempts (user_id) VALUES ($1) RETURNING id', [user.id]);
  const { rows } = await p.query(
    `SELECT count(*) FILTER (WHERE user_id = $1) AS own, count(*) AS total
       FROM admin_attempts WHERE at > now() - interval '1 hour'`,
    [user.id],
  );
  if (rows[0].own > TRIES_PER_USER || rows[0].total > TRIES_TOTAL) {
    await p.query('DELETE FROM admin_attempts WHERE id = $1', [mine[0].id]);
    throw new UserError('Juda koʻp xato urinish. 1 soatdan keyin qayta urinib koʻring', 429);
  }
  const saved = await p.query(`SELECT value FROM secrets WHERE name = 'admin_code'`);
  if (!saved.rows[0]) throw new UserError('Admin kodi hali oʻrnatilmagan', 409);
  const value: Buffer = saved.rows[0].value;
  const hash = await derive(normalizeCode(raw).slice(0, 64), value.subarray(0, 16), 32);
  if (!timingSafeEqual(hash, value.subarray(16))) {
    const left = TRIES_PER_USER - rows[0].own;
    throw new UserError(left > 0 ? `Kod notoʻgʻri. Yana ${left} ta urinish qoldi` : 'Kod notoʻgʻri. 1 soatdan keyin qayta urinib koʻring', 403);
  }
  await touchUser(user);
  await p.query('UPDATE users SET is_admin = true WHERE id = $1', [user.id]);
  await p.query(`DELETE FROM admin_attempts WHERE user_id = $1 OR at < now() - interval '1 day'`, [user.id]);
}
