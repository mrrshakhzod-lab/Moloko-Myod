import type pg from 'pg';
import { seed } from './seed.ts';

const VERSION = 6;

const DDL = `
CREATE TABLE settings (
  id int PRIMARY KEY CHECK (id = 1),
  data jsonb NOT NULL
);
CREATE TABLE users (
  id bigint PRIMARY KEY,
  first_name text NOT NULL DEFAULT '',
  username text,
  phone text NOT NULL DEFAULT '',
  last_address jsonb,
  is_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE admin_invites (
  token text PRIMARY KEY,
  created_by bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_by bigint
);
CREATE TABLE images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mime text NOT NULL,
  data bytea NOT NULL,
  private boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE categories (
  id serial PRIMARY KEY,
  name text NOT NULL,
  sort int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  is_sample boolean NOT NULL DEFAULT false
);
CREATE TABLE products (
  id serial PRIMARY KEY,
  category_id int REFERENCES categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price int NOT NULL CHECK (price > 0),
  old_price int,
  unit text NOT NULL DEFAULT '',
  image text,
  available boolean NOT NULL DEFAULT true,
  popular boolean NOT NULL DEFAULT false,
  is_sample boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0
);
CREATE TABLE banners (
  id serial PRIMARY KEY,
  title text NOT NULL,
  text text NOT NULL DEFAULT '',
  image text,
  promo_code text,
  active boolean NOT NULL DEFAULT true,
  is_sample boolean NOT NULL DEFAULT false,
  sort int NOT NULL DEFAULT 0
);
CREATE TABLE promos (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('percent', 'fixed')),
  value int NOT NULL CHECK (value > 0),
  min_total int NOT NULL DEFAULT 0,
  max_uses int,
  used_count int NOT NULL DEFAULT 0,
  once_per_user boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  is_sample boolean NOT NULL DEFAULT false
);
CREATE TABLE favorites (
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id int NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, product_id)
);
CREATE TABLE orders (
  id serial PRIMARY KEY,
  client_key uuid NOT NULL,
  user_id bigint NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'new',
  type text NOT NULL CHECK (type IN ('delivery', 'pickup')),
  subtotal int NOT NULL,
  discount int NOT NULL DEFAULT 0,
  promo_code text,
  delivery_fee int NOT NULL DEFAULT 0,
  distance_km real,
  total int NOT NULL,
  address text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  lat double precision,
  lng double precision,
  customer_name text NOT NULL,
  phone text NOT NULL,
  comment text NOT NULL DEFAULT '',
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'card')),
  payment_status text NOT NULL DEFAULT 'unpaid',
  change_from int,
  receipt_image uuid REFERENCES images(id) ON DELETE SET NULL,
  cancel_reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_key)
);
ALTER SEQUENCE orders_id_seq RESTART WITH 1001;
CREATE INDEX orders_user_idx ON orders (user_id, id DESC);
CREATE INDEX orders_status_idx ON orders (status, id DESC);
CREATE INDEX orders_created_idx ON orders (created_at);
CREATE TABLE order_items (
  id serial PRIMARY KEY,
  order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id int REFERENCES products(id) ON DELETE SET NULL,
  name text NOT NULL,
  unit text NOT NULL DEFAULT '',
  price int NOT NULL,
  qty int NOT NULL CHECK (qty > 0),
  image text
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE TABLE order_events (
  id serial PRIMARY KEY,
  order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order_idx ON order_events (order_id);
-- Bitta buyurtma xabari har bir adminda bor: holat o'zgarsa hammasi yangilanadi.
CREATE TABLE admin_messages (
  order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  chat_id bigint NOT NULL,
  message_id bigint NOT NULL,
  PRIMARY KEY (order_id, chat_id)
);
CREATE TABLE reviews (
  id serial PRIMARY KEY,
  product_id int NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, user_id)
);
`;

export async function migrate(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Bir vaqtda ikkita server ishga tushsa, jadvallar ikki marta yaratilmasin.
    await client.query('SELECT pg_advisory_xact_lock(770011)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_version (version int NOT NULL)');
    const { rows } = await client.query('SELECT max(version) AS v FROM schema_version');
    const current: number = rows[0].v ?? 0;
    if (current < 1) {
      await client.query(DDL);
    }
    if (current < 2) {
      await client.query('CREATE TABLE secrets (name text PRIMARY KEY, value bytea NOT NULL)');
    }
    if (current < 3) {
      // Adminlik endi faqat kod bilan. Eski havola orqali kirganlar ham kodni kiritishi kerak.
      await client.query('DROP TABLE admin_invites');
      await client.query('UPDATE users SET is_admin = false');
      await client.query(
        `CREATE TABLE admin_attempts (id serial PRIMARY KEY, user_id bigint NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
      );
      await client.query('CREATE INDEX admin_attempts_at_idx ON admin_attempts (at)');
    }
    if (current < 4) {
      await client.query(`ALTER TABLE users ADD COLUMN role text CHECK (role IN ('admin', 'staff', 'courier'))`);
      await client.query(`UPDATE users SET role = 'admin' WHERE is_admin`);
      await client.query('ALTER TABLE users DROP COLUMN is_admin');
      await client.query('ALTER TABLE orders ADD COLUMN courier_id bigint REFERENCES users(id)');
      await client.query('CREATE INDEX orders_courier_idx ON orders (courier_id) WHERE courier_id IS NOT NULL');
    }
    if (current >= 1 && current < 5) {
      // Bot Vobkent filiali uchun: kafe hali o'z manzilini kiritmagan bo'lsa, namuna joy ham Vobkentda tursin.
      await client.query(
        `UPDATE settings SET data = data || '{"branch": "Vobkent"}' ||
                CASE WHEN (data->>'configured')::boolean THEN '{}'::jsonb
                     ELSE '{"address": "Vobkent, Namuna koʻchasi, 1-uy", "lat": 40.0198, "lng": 64.5228}' END`,
      );
    }
    if (current < 6) {
      // Tanlanadigan turlar: muzqaymoq taʼmi, pitsa oʻlchami. [{ name, price }]
      await client.query(`ALTER TABLE products ADD COLUMN options jsonb NOT NULL DEFAULT '[]'`);
      await client.query(`ALTER TABLE order_items ADD COLUMN option text NOT NULL DEFAULT ''`);
    }
    if (current < 1) await seed(client);
    if (current < VERSION) {
      await client.query('INSERT INTO schema_version VALUES ($1)', [VERSION]);
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
