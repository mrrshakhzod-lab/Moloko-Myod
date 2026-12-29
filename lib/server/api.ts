import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { after } from 'next/server';
import type { z } from 'zod';
import { cafeName } from '../shared/format.ts';
import type { Bootstrap, Order, Role } from '../shared/types.ts';
import { handleUpdate, setupBot, syncProfile } from './bot.ts';
import { getSettings, listBanners, listCategories, listProducts, listPromos, listReviews } from './catalog.ts';
import { db, transaction } from './db.ts';
import { UserError } from './errors.ts';
import { notifyJoined } from './notify.ts';
import * as orders from './orders.ts';
import { dropRole, getTeam, login, setCode } from './roles.ts';
import { getStats } from './stats.ts';
import { botToken } from './secrets.ts';
import { botUsername, safeEqual, verifyInitData, webhookSecret, type TgUser } from './telegram.ts';
import { getMe, touchUser } from './users.ts';
import * as v from './validate.ts';

type Env = { Variables: { user: TgUser; role: Role | null } };

const MAX_IMAGE = 4 * 1024 * 1024;

export const api = new Hono<Env>().basePath('/api');

api.onError((e, c) => {
  if (e instanceof UserError) return c.json({ error: e.message, code: e.code }, e.status);
  if (e instanceof HTTPException) return c.json({ error: 'Soʻrov qabul qilinmadi' }, e.status);
  console.error(e);
  return c.json({ error: 'Serverda xatolik. Birozdan keyin qayta urinib koʻring' }, 500);
});
api.notFound((c) => c.json({ error: 'Topilmadi' }, 404));

async function readUser(c: Context<Env>): Promise<TgUser | null> {
  const header = c.req.header('authorization') ?? '';
  return header.startsWith('tma ') ? verifyInitData(header.slice(4), await botToken()) : null;
}

async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.infer<S>> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  return parsed.data;
}

function idParam(c: Context, name = 'id'): number {
  const n = Number(c.req.param(name));
  if (!Number.isSafeInteger(n) || n <= 0) throw new UserError('Topilmadi', 404);
  return n;
}

/** Rasm turini fayl boshidagi baytlardan aniqlaydi, brauzer aytganiga ishonmaydi. */
export function sniffImage(b: Buffer): string | null {
  if (b.length > 12) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  }
  return null;
}

async function readImage(c: Context): Promise<{ mime: string; data: Buffer }> {
  const data = Buffer.from(await c.req.arrayBuffer());
  const mime = sniffImage(data);
  if (!mime) throw new UserError('Faqat rasm (JPG, PNG, WEBP) yuklash mumkin');
  return { mime, data };
}

const imageLimit = bodyLimit({
  maxSize: MAX_IMAGE,
  onError: () => {
    throw new UserError('Rasm juda katta', 413);
  },
});

/* ---------- Ochiq qism ---------- */

api.get('/bootstrap', async (c) => {
  const user = await readUser(c);
  if (user) await touchUser(user);
  const [settings, categories, products, banners, me, bot] = await Promise.all([
    getSettings(),
    listCategories(false),
    listProducts(false),
    listBanners(false),
    user ? getMe(user.id) : null,
    botUsername(),
  ]);
  c.header('cache-control', 'no-store');
  return c.json({ settings, categories, products, banners, me, botUsername: bot } satisfies Bootstrap);
});

api.get('/img/:id', async (c) => {
  const id = c.req.param('id');
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new UserError('Topilmadi', 404);
  const { rows } = await (await db()).query('SELECT mime, data FROM images WHERE id = $1 AND NOT private', [id]);
  if (!rows[0]) throw new UserError('Topilmadi', 404);
  return c.body(new Uint8Array(rows[0].data), 200, {
    'content-type': rows[0].mime,
    'x-content-type-options': 'nosniff',
    'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable',
  });
});

api.post('/bot', async (c) => {
  if (!safeEqual(c.req.header('x-telegram-bot-api-secret-token') ?? '', await webhookSecret())) return c.body(null, 401);
  try {
    await handleUpdate(await c.req.json());
  } catch (e) {
    // Xatoni logga yozamiz, lekin 200 qaytaramiz: aks holda Telegram shu xabarni takror yuboraveradi.
    console.error('bot:', e);
  }
  return c.json({ ok: true });
});

api.post('/setup', async (c) => {
  const secret = process.env.SETUP_SECRET;
  if (!secret || !safeEqual(c.req.header('x-setup-secret') ?? '', secret)) return c.body(null, 401);
  const adminCode = c.req.header('x-admin-code');
  if (adminCode) await setCode('admin', adminCode);
  const bot = await setupBot(new URL(c.req.url).origin, c.req.header('x-bot-token')?.trim());
  return c.json({ ...bot, admins: (await getTeam()).people.filter((p) => p.role === 'admin').length });
});

/* ---------- Mijoz (Telegram imzosi shart) ---------- */

const auth = new Hono<Env>();
auth.use(async (c, next) => {
  const user = await readUser(c);
  if (!user) throw new UserError('Ilovani yopib, bot orqali qayta oching', 401, 'auth');
  const { role } = await touchUser(user);
  c.set('user', user);
  c.set('role', role);
  c.header('cache-control', 'no-store');
  await next();
});

auth.put('/favorites/:id', async (c) => {
  await (await db()).query(
    'INSERT INTO favorites SELECT $1, id FROM products WHERE id = $2 ON CONFLICT DO NOTHING',
    [c.get('user').id, idParam(c)],
  );
  return c.json({ ok: true });
});
auth.delete('/favorites/:id', async (c) => {
  await (await db()).query('DELETE FROM favorites WHERE user_id = $1 AND product_id = $2', [c.get('user').id, idParam(c)]);
  return c.json({ ok: true });
});

auth.get('/promo', async (c) => {
  const p = await orders.checkPromo(
    await db(),
    c.req.query('code') ?? '',
    c.get('user').id,
    Number(c.req.query('subtotal')) || 0,
  );
  return c.json({ code: p.code, kind: p.kind, value: p.value, minTotal: p.minTotal });
});

/** Kuryer kimligi mijozga kerak emas. */
const forCustomer = ({ courierId, courierName, ...o }: Order): Order => o;

auth.get('/orders', async (c) => c.json((await orders.listUserOrders(c.get('user').id)).map(forCustomer)));
auth.post('/orders', async (c) =>
  c.json(forCustomer(await orders.createOrder(c.get('user').id, await body(c, v.orderSchema))), 201),
);
auth.get('/orders/:id', async (c) => c.json(forCustomer(await orders.getOrder(idParam(c), c.get('user').id))));
auth.post('/orders/:id/cancel', async (c) => c.json(forCustomer(await orders.customerCancel(idParam(c), c.get('user').id))));
auth.post('/orders/:id/receipt', imageLimit, async (c) => {
  const { mime, data } = await readImage(c);
  return c.json(forCustomer(await orders.attachReceipt(idParam(c), c.get('user').id, mime, data)));
});

auth.get('/products/:id/reviews', async (c) => {
  const productId = idParam(c);
  const viewer = c.get('user').id;
  const [reviews, bought] = await Promise.all([
    listReviews({ productId, viewer }),
    (await db()).query(
      `SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE o.user_id = $1 AND i.product_id = $2 AND o.status = 'done' LIMIT 1`,
      [viewer, productId],
    ),
  ]);
  return c.json({ reviews, canReview: Boolean(bought.rowCount) });
});
auth.post('/reviews', async (c) => {
  const r = await body(c, v.reviewSchema);
  const { rowCount } = await (await db()).query(
    `INSERT INTO reviews (product_id, user_id, rating, text)
     SELECT $2, $1, $3, $4 WHERE EXISTS (
       SELECT 1 FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE o.user_id = $1 AND i.product_id = $2 AND o.status = 'done')
     ON CONFLICT (product_id, user_id) DO UPDATE
       SET rating = excluded.rating, text = excluded.text, created_at = now()`,
    [c.get('user').id, r.productId, r.rating, r.text],
  );
  if (!rowCount) throw new UserError('Faqat sotib olgan mahsulotingizni baholay olasiz', 403);
  return c.json({ ok: true });
});

/* ---------- Xodimlar: kirish va chiqish ---------- */

auth.post('/login', async (c) => {
  const user = c.get('user');
  const role = await login(user, (await body(c, v.codeSchema)).code);
  after(() => notifyJoined(user, role));
  return c.json({ role });
});
auth.post('/logout', async (c) => {
  await dropRole(c.get('user').id);
  return c.json({ ok: true });
});

function desk(...roles: Role[]) {
  const app = new Hono<Env>();
  app.use(async (c, next) => {
    const role = c.get('role');
    if (!role || !roles.includes(role)) throw new UserError('Bu boʻlim siz uchun yopiq', 403);
    await next();
  });
  return app;
}

/* ---------- Kuryer ---------- */

const courier = desk('courier');
courier.get('/orders', async (c) => c.json(await orders.courierDesk(c.get('user').id)));
courier.post('/orders/:id/:from', async (c) => {
  await orders.courierStep(idParam(c), c.req.param('from'), c.get('user').id);
  return c.json(await orders.courierDesk(c.get('user').id));
});

/* ---------- Kafe: admin va xodim ---------- */

const cafe = desk('admin', 'staff');
cafe.get('/orders', async (c) =>
  c.json(await orders.listCafeOrders(c.req.query('group') ?? 'new', Number(c.req.query('before')) || undefined)),
);
cafe.get('/orders/:id', async (c) => c.json(await orders.getOrder(idParam(c))));
cafe.post('/orders/:id/status', async (c) => {
  const { from, to, reason } = await body(c, v.statusSchema);
  return c.json(await orders.cafeSetStatus(idParam(c), from, to, reason));
});
cafe.post('/orders/:id/payment/:to', async (c) => {
  const to = c.req.param('to');
  if (to !== 'paid' && to !== 'rejected') throw new UserError('Topilmadi', 404);
  return c.json(await orders.cafeSetPayment(idParam(c), to));
});
cafe.get('/orders/:id/receipt', async (c) => {
  const { mime, data } = await orders.getReceipt(idParam(c));
  return c.body(new Uint8Array(data), 200, { 'content-type': mime, 'x-content-type-options': 'nosniff' });
});
/** Mahsulot tugab qolsa, ro'yxatdan chiqmasdan bir bosishda o'chirib-yoqish. */
cafe.patch('/products/:id/available', async (c) => {
  const { available } = (await c.req.json()) as { available?: unknown };
  await (await db()).query('UPDATE products SET available = $2 WHERE id = $1', [idParam(c), available === true]);
  return c.json({ ok: true });
});

/* ---------- Faqat admin ---------- */

const admin = desk('admin');
admin.get('/stats', async (c) => c.json(await getStats()));

admin.get('/catalog', async (c) => {
  const [categories, products, banners, promos] = await Promise.all([
    listCategories(true),
    listProducts(true),
    listBanners(true),
    listPromos(),
  ]);
  return c.json({ categories, products, banners, promos });
});

admin.post('/images', imageLimit, async (c) => {
  const { mime, data } = await readImage(c);
  const { rows } = await (await db()).query('INSERT INTO images (mime, data) VALUES ($1, $2) RETURNING id', [mime, data]);
  return c.json({ url: `/api/img/${rows[0].id}` }, 201);
});

/** Bir xil tuzilishdagi jadvallar uchun qo'shish / o'zgartirish / o'chirish. */
function crud(path: string, table: string, schema: z.ZodType, columns: Record<string, string>) {
  const fields = Object.keys(columns);
  const cols = Object.values(columns);
  // pg massivni Postgres massiviga aylantiradi, jsonb ustunga esa JSON matni kerak.
  const values = (data: Record<string, unknown>) => fields.map((f) => (Array.isArray(data[f]) ? JSON.stringify(data[f]) : data[f]));
  const guard = (e: { code?: string; constraint?: string }) => {
    if (e.code === '23505') throw new UserError('Bunday kod allaqachon bor');
    if (e.code === '23503') throw new UserError('Boʻlim topilmadi');
    throw e;
  };
  admin.post(path, async (c) => {
    const data = (await body(c, schema)) as Record<string, unknown>;
    const { rows } = await (await db())
      .query(
        `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
        values(data),
      )
      .catch(guard);
    return c.json({ id: rows[0].id }, 201);
  });
  admin.put(`${path}/:id`, async (c) => {
    const data = (await body(c, schema)) as Record<string, unknown>;
    const { rowCount } = await (await db())
      .query(
        `UPDATE ${table} SET ${cols.map((col, i) => `${col} = $${i + 2}`).join(', ')}, is_sample = false WHERE id = $1`,
        [idParam(c), ...values(data)],
      )
      .catch(guard);
    if (!rowCount) throw new UserError('Topilmadi', 404);
    return c.json({ ok: true });
  });
  admin.delete(`${path}/:id`, async (c) => {
    await (await db()).query(`DELETE FROM ${table} WHERE id = $1`, [idParam(c)]);
    return c.json({ ok: true });
  });
}

crud('/products', 'products', v.productSchema, {
  categoryId: 'category_id', name: 'name', description: 'description', price: 'price', oldPrice: 'old_price',
  unit: 'unit', image: 'image', available: 'available', popular: 'popular', options: 'options',
});
admin.delete('/categories/:id', async (c) => {
  const { rowCount } = await (await db()).query(
    'DELETE FROM categories WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM products WHERE category_id = $1)',
    [idParam(c)],
  );
  if (!rowCount) throw new UserError('Avval boʻlimdagi mahsulotlarni oʻchiring yoki boshqa boʻlimga oʻtkazing', 409);
  return c.json({ ok: true });
});
crud('/categories', 'categories', v.categorySchema, { name: 'name', active: 'active' });
crud('/banners', 'banners', v.bannerSchema, {
  title: 'title', text: 'text', image: 'image', promoCode: 'promo_code', active: 'active',
});
crud('/promos', 'promos', v.promoSchema, {
  code: 'code', kind: 'kind', value: 'value', minTotal: 'min_total', maxUses: 'max_uses',
  oncePerUser: 'once_per_user', expiresAt: 'expires_at', active: 'active',
});

admin.post('/categories/order', async (c) => {
  const { ids } = (await c.req.json()) as { ids?: unknown };
  if (!Array.isArray(ids) || !ids.every(Number.isSafeInteger)) throw new UserError('Notoʻgʻri tartib');
  await (await db()).query(
    'UPDATE categories c SET sort = o.n FROM unnest($1::int[]) WITH ORDINALITY o(id, n) WHERE c.id = o.id',
    [ids],
  );
  return c.json({ ok: true });
});

admin.delete('/samples', async (c) => {
  await transaction(async (t) => {
    await t.query('DELETE FROM products WHERE is_sample');
    await t.query('DELETE FROM banners WHERE is_sample');
    await t.query('DELETE FROM promos WHERE is_sample');
  });
  return c.json({ ok: true });
});

admin.put('/settings', async (c) => {
  const data = { ...(await body(c, v.settingsSchema)), configured: true };
  const before = await getSettings();
  await (await db()).query('UPDATE settings SET data = $1 WHERE id = 1', [data]);
  const saved = await getSettings();
  if (cafeName(before) !== cafeName(saved) || before.about !== saved.about)
    after(() => syncProfile(saved).catch((e) => console.error('bot tavsifi:', String(e))));
  return c.json(saved);
});
admin.post('/accepting', async (c) => {
  const { accepting } = (await c.req.json()) as { accepting?: unknown };
  await (await db()).query(`UPDATE settings SET data = data || jsonb_build_object('accepting', $1::boolean) WHERE id = 1`, [
    accepting === true,
  ]);
  return c.json(await getSettings());
});

admin.get('/reviews', async (c) => c.json(await listReviews({})));
admin.delete('/reviews/:id', async (c) => {
  await (await db()).query('DELETE FROM reviews WHERE id = $1', [idParam(c)]);
  return c.json({ ok: true });
});

admin.get('/team', async (c) => c.json(await getTeam()));
admin.put('/code', async (c) => {
  const { role, code, removeOthers } = await body(c, v.newCodeSchema);
  await setCode(role, code, removeOthers ? c.get('user').id : undefined);
  return c.json({ ok: true });
});
admin.delete('/team/:id', async (c) => {
  await dropRole(idParam(c));
  return c.json({ ok: true });
});

auth.route('/courier', courier);
auth.route('/cafe', cafe);
auth.route('/admin', admin);
api.route('/', auth);
