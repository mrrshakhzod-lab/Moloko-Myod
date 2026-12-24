import type { Me, Role } from '../shared/types.ts';
import { db } from './db.ts';
import type { TgUser } from './telegram.ts';

export async function touchUser(u: TgUser): Promise<{ role: Role | null }> {
  const { rows } = await (await db()).query(
    `INSERT INTO users (id, first_name, username) VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username
     RETURNING role`,
    [u.id, (u.first_name ?? '').slice(0, 100), u.username ?? null],
  );
  return rows[0];
}

export async function getMe(id: number): Promise<Me> {
  const { rows } = await (await db()).query(
    `SELECT u.id, u.first_name AS "firstName", u.phone, u.role, u.last_address AS "lastAddress",
            coalesce((SELECT array_agg(product_id) FROM favorites WHERE user_id = u.id), '{}') AS favorites,
            (SELECT count(*) FROM orders WHERE user_id = u.id AND status NOT IN ('done', 'cancelled')) AS "activeOrders"
       FROM users u WHERE u.id = $1`,
    [id],
  );
  return rows[0];
}
