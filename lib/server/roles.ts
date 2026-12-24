import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ROLES, type Role, type Team } from '../shared/types.ts';
import { db, transaction } from './db.ts';
import { UserError } from './errors.ts';
import { touchUser } from './users.ts';
import type { TgUser } from './telegram.ts';

const derive = promisify(scrypt) as (code: string, salt: Buffer, length: number) => Promise<Buffer>;

const TRIES_PER_USER = 5;
/** Ko'p akkauntdan taxmin qilishga qarshi umumiy chegara. */
const TRIES_TOTAL = 60;

/** Katta-kichik harf, bo'shliq va chiziqcha farq qilmaydi: telefonda terish oson bo'lsin. */
const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, '');

function assertStrongCode(raw: string): string {
  const code = normalizeCode(raw);
  if (code.length < 8) throw new UserError('Kod kamida 8 ta belgidan iborat boʻlsin');
  if (code.length > 64) throw new UserError('Kod juda uzun');
  if (/^(.)\1+$/.test(code) || '01234567890123456789'.includes(code) || '98765432109876543210'.includes(code))
    throw new UserError('Bu kodni topish juda oson. Harf va raqam aralashtiring');
  return code;
}

/** Kodlarning o'zi saqlanmaydi, faqat qaytarib bo'lmaydigan izi: tuz (16 bayt) + hash. */
async function savedCodes(): Promise<{ role: Role; value: Buffer }[]> {
  const { rows } = await (await db()).query(
    `SELECT left(name, -5) AS role, value FROM secrets WHERE name = ANY($1)`,
    [ROLES.map((r) => `${r}_code`)],
  );
  return rows;
}

/** Kod qaysi rolga tegishli? Har doim hammasi solishtiriladi. */
async function roleOfCode(code: string): Promise<Role | null> {
  const hits = await Promise.all(
    (await savedCodes()).map(async ({ role, value }) =>
      timingSafeEqual(await derive(code, value.subarray(0, 16), 32), value.subarray(16)) ? role : null,
    ),
  );
  return hits.find((r) => r !== null) ?? null;
}

/** `keepOnly` berilsa, shu roldagi qolgan odamlar chiqariladi. */
export async function setCode(role: Role, raw: string, keepOnly?: number): Promise<void> {
  const code = assertStrongCode(raw);
  const taken = await roleOfCode(code);
  if (taken && taken !== role) throw new UserError('Bu kod boshqa oyna uchun ishlatilgan. Boshqasini tanlang');
  const salt = randomBytes(16);
  const hash = await derive(code, salt, 32);
  await transaction(async (c) => {
    await c.query(
      `INSERT INTO secrets (name, value) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET value = excluded.value`,
      [`${role}_code`, Buffer.concat([salt, hash])],
    );
    if (keepOnly !== undefined) await c.query('UPDATE users SET role = NULL WHERE role = $1 AND id <> $2', [role, keepOnly]);
  });
}

export async function login(user: TgUser, raw: string): Promise<Role> {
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
  const role = await roleOfCode(normalizeCode(raw).slice(0, 64));
  if (!role) {
    const left = TRIES_PER_USER - rows[0].own;
    throw new UserError(left > 0 ? `Kod notoʻgʻri. Yana ${left} ta urinish qoldi` : 'Kod notoʻgʻri. 1 soatdan keyin qayta urinib koʻring', 403);
  }
  await touchUser(user);
  await p.query('UPDATE users SET role = $2 WHERE id = $1', [user.id, role]);
  await p.query(`DELETE FROM admin_attempts WHERE user_id = $1 OR at < now() - interval '1 day'`, [user.id]);
  return role;
}

export async function getTeam(): Promise<Team> {
  const [people, codes] = await Promise.all([
    (await db()).query(
      'SELECT id, first_name AS "firstName", username, role FROM users WHERE role IS NOT NULL ORDER BY created_at',
    ),
    savedCodes(),
  ]);
  return { people: people.rows, codes: codes.map((c) => c.role) };
}

export async function dropRole(id: number): Promise<void> {
  await (await db()).query('UPDATE users SET role = NULL WHERE id = $1', [id]);
}
