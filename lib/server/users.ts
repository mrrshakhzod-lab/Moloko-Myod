import { randomBytes } from 'node:crypto';
import type { Me } from '../shared/types.ts';
import { db, transaction } from './db.ts';
import { UserError } from './errors.ts';
import { safeEqual, type TgUser } from './telegram.ts';

export async function touchUser(u: TgUser): Promise<{ isAdmin: boolean }> {
  const { rows } = await (await db()).query(
    `INSERT INTO users (id, first_name, username) VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username
     RETURNING is_admin AS "isAdmin"`,
    [u.id, (u.first_name ?? '').slice(0, 100), u.username ?? null],
  );
  return rows[0];
}

export async function getMe(id: number): Promise<Me> {
  const { rows } = await (await db()).query(
    `SELECT u.id, u.first_name AS "firstName", u.phone, u.is_admin AS "isAdmin", u.last_address AS "lastAddress",
            coalesce((SELECT array_agg(product_id) FROM favorites WHERE user_id = u.id), '{}') AS favorites,
            (SELECT count(*) FROM orders WHERE user_id = u.id AND status NOT IN ('done', 'cancelled')) AS "activeOrders"
       FROM users u WHERE u.id = $1`,
    [id],
  );
  return rows[0];
}

/**
 * Birinchi admin ADMIN_CODE orqali biriktiriladi va shundan keyin bu kod ishlamaydi.
 * Keyingi adminlar panelda yaratilgan bir martalik havola orqali qo'shiladi.
 */
export async function claimAdmin(user: TgUser, token: string): Promise<boolean> {
  await touchUser(user);
  return transaction(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(770012)');
    const invite = await c.query(
      'UPDATE admin_invites SET used_by = $2 WHERE token = $1 AND used_by IS NULL AND expires_at > now() RETURNING token',
      [token, user.id],
    );
    let ok = Boolean(invite.rowCount);
    const code = process.env.ADMIN_CODE;
    if (!ok && code && safeEqual(token, code)) {
      const admins = await c.query('SELECT 1 FROM users WHERE is_admin LIMIT 1');
      ok = !admins.rowCount;
    }
    if (ok) await c.query('UPDATE users SET is_admin = true WHERE id = $1', [user.id]);
    return ok;
  });
}

export async function createInvite(by: number): Promise<string> {
  const token = randomBytes(18).toString('base64url');
  await (await db()).query(`INSERT INTO admin_invites VALUES ($1, $2, now() + interval '24 hours')`, [token, by]);
  return token;
}

export async function listAdmins(): Promise<{ id: number; firstName: string; username: string | null }[]> {
  const { rows } = await (await db()).query(
    'SELECT id, first_name AS "firstName", username FROM users WHERE is_admin ORDER BY created_at',
  );
  return rows;
}

export async function removeAdmin(id: number, by: number): Promise<void> {
  if (id === by) throw new UserError('Oʻzingizni oʻchira olmaysiz');
  await (await db()).query('UPDATE users SET is_admin = false WHERE id = $1', [id]);
}
