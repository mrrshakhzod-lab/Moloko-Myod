import type { Banner, Category, Product, Promo, Review, Settings } from '../shared/types.ts';
import { db, type Db } from './db.ts';
import { DEFAULT_SETTINGS } from './seed.ts';

export async function getSettings(c?: Db): Promise<Settings> {
  const { rows } = await (c ?? (await db())).query('SELECT data FROM settings WHERE id = 1');
  return { ...DEFAULT_SETTINGS, ...rows[0]?.data };
}

export async function listCategories(all: boolean): Promise<Category[]> {
  const { rows } = await (await db()).query(
    `SELECT id, name, sort, active FROM categories ${all ? '' : 'WHERE active'} ORDER BY sort, id`,
  );
  return rows;
}

export async function listProducts(all: boolean): Promise<Product[]> {
  const { rows } = await (await db()).query(
    `SELECT p.id, p.category_id AS "categoryId", p.name, p.description, p.price, p.old_price AS "oldPrice",
            p.unit, p.options, p.image, p.available, p.popular, p.is_sample AS "isSample",
            round(r.rating, 1) AS rating, coalesce(r.n, 0) AS "reviewCount"
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN (SELECT product_id, avg(rating) AS rating, count(*) AS n FROM reviews GROUP BY 1) r ON r.product_id = p.id
      ${all ? '' : 'WHERE c.active'}
      ORDER BY c.sort NULLS LAST, c.id, p.sort, p.id`,
  );
  return rows;
}

export async function listBanners(all: boolean): Promise<Banner[]> {
  const { rows } = await (await db()).query(
    `SELECT id, title, text, image, promo_code AS "promoCode", active, is_sample AS "isSample"
       FROM banners ${all ? '' : 'WHERE active'} ORDER BY sort, id`,
  );
  return rows;
}

const PROMO_COLS = `id, code, kind, value, min_total AS "minTotal", max_uses AS "maxUses", used_count AS "usedCount",
  once_per_user AS "oncePerUser", expires_at AS "expiresAt", active`;

export async function listPromos(): Promise<Promo[]> {
  const { rows } = await (await db()).query(`SELECT ${PROMO_COLS} FROM promos ORDER BY id DESC`);
  return rows;
}

export async function findPromo(c: Db, code: string, lock = false): Promise<Promo | null> {
  const { rows } = await c.query(
    `SELECT ${PROMO_COLS} FROM promos WHERE code = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [code.trim().toUpperCase()],
  );
  return rows[0] ?? null;
}

export async function listReviews(filter: { productId?: number; viewer?: number }): Promise<Review[]> {
  const { rows } = await (await db()).query(
    `SELECT r.id, r.product_id AS "productId", p.name AS "productName", u.first_name AS author, r.rating, r.text,
            r.created_at AS "createdAt", r.user_id = $2 AS mine
       FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id
      WHERE $1::int IS NULL OR r.product_id = $1
      ORDER BY r.created_at DESC LIMIT 100`,
    [filter.productId ?? null, filter.viewer ?? 0],
  );
  return rows;
}
