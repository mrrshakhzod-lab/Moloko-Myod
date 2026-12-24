import type { Stats } from '../shared/types.ts';
import { db } from './db.ts';

/** Savdo = bekor qilinmagan barcha buyurtmalar, Toshkent vaqti bo'yicha. */
export async function getStats(): Promise<Stats> {
  const p = await db();
  const [days, month, top, misc] = await Promise.all([
    p.query(
      `SELECT to_char(d, 'YYYY-MM-DD') AS date, coalesce(sum(o.total), 0) AS revenue, count(o.id) AS orders
         FROM generate_series((now() AT TIME ZONE 'Asia/Tashkent')::date - 13,
                              (now() AT TIME ZONE 'Asia/Tashkent')::date, interval '1 day') d
         LEFT JOIN orders o ON (o.created_at AT TIME ZONE 'Asia/Tashkent')::date = d::date AND o.status <> 'cancelled'
        GROUP BY d ORDER BY d`,
    ),
    p.query(
      `SELECT coalesce(sum(total), 0) AS revenue, count(*) AS orders, coalesce(round(avg(total)), 0) AS average
         FROM orders WHERE status <> 'cancelled' AND created_at > now() - interval '30 days'`,
    ),
    p.query(
      `SELECT i.name, sum(i.qty) AS qty, sum(i.qty * i.price) AS revenue
         FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE o.status <> 'cancelled' AND o.created_at > now() - interval '30 days'
        GROUP BY i.name ORDER BY qty DESC, revenue DESC LIMIT 5`,
    ),
    p.query(
      `SELECT (SELECT count(*) FROM orders WHERE status = 'new') AS "newOrders",
              (SELECT count(DISTINCT user_id) FROM orders WHERE status <> 'cancelled') AS customers,
              (SELECT count(*) FROM products WHERE is_sample) + (SELECT count(*) FROM banners WHERE is_sample)
                + (SELECT count(*) FROM promos WHERE is_sample) AS samples`,
    ),
  ]);
  const d = days.rows as Stats['days'];
  return { days: d, today: d[d.length - 1], yesterday: d[d.length - 2], month: month.rows[0], top: top.rows, ...misc.rows[0] };
}
