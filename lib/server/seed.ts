import { seedData } from '@brand/seed';
import type pg from 'pg';
import type { Settings } from '../shared/types.ts';

export const DEFAULT_SETTINGS: Settings = seedData.settings;

/** Yangi bazani restoranning boshlang'ich menyusi bilan to'ldiradi. */
export async function seed(c: pg.PoolClient): Promise<void> {
  const { menu, sampleMenu, promo, banners } = seedData;
  await c.query('INSERT INTO settings (id, data) VALUES (1, $1)', [DEFAULT_SETTINGS]);
  for (const [sort, [category, items]] of Object.entries(menu).entries()) {
    const { rows } = await c.query('INSERT INTO categories (name, sort, is_sample) VALUES ($1, $2, $3) RETURNING id', [
      category, sort, sampleMenu,
    ]);
    for (const [i, p] of items.entries()) {
      const options = typeof p.price === 'number' ? [] : p.price;
      const price = typeof p.price === 'number' ? p.price : Math.min(...p.price.map((o) => o.price));
      await c.query(
        `INSERT INTO products (category_id, name, description, price, old_price, unit, image, popular, sort, is_sample, options)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          rows[0].id, p.name, p.description ?? '', price, p.oldPrice ?? null, p.unit ?? '', p.image, p.popular ?? false,
          i, sampleMenu, JSON.stringify(options),
        ],
      );
    }
  }
  await c.query(`INSERT INTO promos (code, kind, value, min_total, is_sample) VALUES ($1, 'percent', $2, $3, true)`, [
    promo.code, promo.percent, promo.minTotal,
  ]);
  for (const [i, b] of banners.entries()) {
    await c.query('INSERT INTO banners (title, text, image, promo_code, sort, is_sample) VALUES ($1, $2, $3, $4, $5, true)', [
      b.title, b.text, b.image, b.withPromo ? promo.code : null, i,
    ]);
  }
}
