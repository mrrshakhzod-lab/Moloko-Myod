import { after } from 'next/server';
import { itemName, variants } from '../shared/cart.ts';
import { deliveryLimit, money } from '../shared/format.ts';
import {
  deliveryFee,
  inDeliveryZone,
  isOpenAt,
  nextStatus,
  promoDiscount,
  roadKm,
  statusLabel,
} from '../shared/pricing.ts';
import type { CourierDesk, Order, OrderStatus, PaymentStatus, Promo } from '../shared/types.ts';
import { findPromo, getSettings } from './catalog.ts';
import { db, transaction, type Db } from './db.ts';
import { UserError } from './errors.ts';
import {
  notifyCourierCancelled, notifyCouriers, notifyCustomer, notifyNewOrder, notifyReceipt, refreshMessages,
} from './notify.ts';
import type { OrderInput } from './validate.ts';

const MAX_WAITING_ORDERS = 3;

const ORDER_SELECT = `
  SELECT o.id, o.status, o.type, o.subtotal, o.discount, o.promo_code AS "promoCode", o.delivery_fee AS "deliveryFee",
         o.distance_km AS "distanceKm", o.total, o.address, o.details, o.lat, o.lng, o.customer_name AS "customerName",
         o.phone, o.comment, o.payment_method AS "paymentMethod", o.payment_status AS "paymentStatus",
         o.change_from AS "changeFrom", o.receipt_image IS NOT NULL AS "hasReceipt", o.cancel_reason AS "cancelReason",
         o.created_at AS "createdAt", o.user_id AS "userId", u.username,
         o.courier_id AS "courierId", k.first_name AS "courierName",
         (SELECT json_agg(json_build_object('productId', i.product_id, 'name', i.name, 'option', i.option, 'unit', i.unit,
                 'price', i.price, 'qty', i.qty, 'image', i.image) ORDER BY i.id)
            FROM order_items i WHERE i.order_id = o.id) AS items,
         (SELECT json_agg(json_build_object('status', e.status, 'at', e.at) ORDER BY e.id)
            FROM order_events e WHERE e.order_id = o.id) AS events
    FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN users k ON k.id = o.courier_id`;

export async function getOrder(id: number, userId?: number): Promise<Order> {
  const { rows } = await (await db()).query(
    `${ORDER_SELECT} WHERE o.id = $1 AND ($2::bigint IS NULL OR o.user_id = $2)`,
    [id, userId ?? null],
  );
  if (!rows[0]) throw new UserError('Buyurtma topilmadi', 404);
  return rows[0];
}

export async function listUserOrders(userId: number): Promise<Order[]> {
  const { rows } = await (await db()).query(`${ORDER_SELECT} WHERE o.user_id = $1 ORDER BY o.id DESC LIMIT 50`, [
    userId,
  ]);
  return rows;
}

const GROUPS: Record<string, OrderStatus[]> = {
  new: ['new'],
  active: ['accepted', 'preparing', 'on_way', 'ready'],
  done: ['done'],
  cancelled: ['cancelled'],
};

export async function listCafeOrders(group: string, before?: number): Promise<Order[]> {
  const statuses = GROUPS[group];
  if (!statuses) throw new UserError('Notoʻgʻri filtr');
  // Navbatdagi ishlar: eng eski buyurtma tepada. Arxiv: eng yangisi tepada.
  const queue = group === 'new' || group === 'active';
  const { rows } = await (await db()).query(
    `${ORDER_SELECT} WHERE o.status = ANY($1) AND ($2::int IS NULL OR o.id < $2)
      ORDER BY o.id ${queue ? 'ASC LIMIT 200' : 'DESC LIMIT 30'}`,
    [statuses, before ?? null],
  );
  return rows;
}

/** Promokod shu mijozga shu summada mos kelmasa, sababini aytadi. */
export async function checkPromo(c: Db, code: string, userId: number, subtotal: number, lock = false): Promise<Promo> {
  const promo = await findPromo(c, code, lock);
  if (!promo || !promo.active) throw new UserError('Bunday promokod topilmadi');
  if (promo.expiresAt && new Date(promo.expiresAt) < new Date()) throw new UserError('Promokod muddati tugagan');
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) throw new UserError('Promokod tugab qolgan');
  if (subtotal < promo.minTotal)
    throw new UserError(`Bu promokod ${money(promo.minTotal)}dan boshlab ishlaydi`);
  if (promo.oncePerUser) {
    const { rowCount } = await c.query(
      `SELECT 1 FROM orders WHERE user_id = $1 AND promo_code = $2 AND status <> 'cancelled' LIMIT 1`,
      [userId, promo.code],
    );
    if (rowCount) throw new UserError('Siz bu promokoddan foydalangansiz');
  }
  return promo;
}

export async function createOrder(userId: number, input: OrderInput): Promise<Order> {
  const created = await transaction(async (c) => {
    // Bir mijozning ikki so'rovi parallel kelsa, navbat bilan ishlansin.
    await c.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const dup = await c.query('SELECT id FROM orders WHERE user_id = $1 AND client_key = $2', [
      userId,
      input.clientKey,
    ]);
    if (dup.rows[0]) return { id: dup.rows[0].id as number, fresh: false };

    const s = await getSettings(c);
    if (!isOpenAt(s, new Date())) {
      throw new UserError(
        s.accepting ? `Hozir yopiqmiz. Ish vaqti: ${s.openTime}–${s.closeTime}` : 'Hozircha buyurtma qabul qilmayapmiz',
        409,
        'closed',
      );
    }
    const waiting = await c.query(`SELECT count(*) AS n FROM orders WHERE user_id = $1 AND status = 'new'`, [userId]);
    if (waiting.rows[0].n >= MAX_WAITING_ORDERS)
      throw new UserError('Avvalgi buyurtmalaringiz tasdiqlanishini kuting', 429);

    const ids = input.items.map((i) => i.productId);
    const { rows: products } = await c.query(
      `SELECT p.id, p.name, p.unit, p.price, p.options, p.image, p.available AND coalesce(c.active, false) AS ok
         FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ANY($1)`,
      [ids],
    );
    const byId = new Map(products.map((p) => [p.id, p]));
    const lines = input.items.map((i) => {
      const p = byId.get(i.productId);
      return { ...i, p, price: p && variants(p).find((v) => v.option === i.option)?.price };
    });
    const missing = lines.filter((l) => !l.p?.ok || l.price === undefined);
    if (missing.length) {
      const names = missing.filter((l) => l.p).map((l) => itemName({ name: l.p.name, option: l.option }));
      throw new UserError(
        names.length ? `Hozir mavjud emas: ${names.join(', ')}` : 'Savatdagi baʼzi mahsulotlar menyudan olingan',
        409,
        'stale',
      );
    }
    const subtotal = lines.reduce((sum, l) => sum + l.price! * l.qty, 0);
    if (subtotal < s.minOrder) throw new UserError(`Eng kam buyurtma: ${money(s.minOrder)}`);

    const promo = input.promoCode ? await checkPromo(c, input.promoCode, userId, subtotal, true) : null;
    const discount = promo ? promoDiscount(promo, subtotal) : 0;

    let distance: number | null = null;
    let fee = 0;
    if (input.type === 'delivery') {
      if (!s.deliveryEnabled) throw new UserError('Yetkazib berish hozir ishlamayapti', 409, 'stale');
      distance = roadKm(s.lat, s.lng, input.lat, input.lng);
      if (!inDeliveryZone(distance, s)) throw new UserError(deliveryLimit(s));
      fee = deliveryFee(distance, s);
    } else if (!s.pickupEnabled) {
      throw new UserError('Olib ketish hozir ishlamayapti', 409, 'stale');
    }
    if (input.paymentMethod === 'card' && !s.cardNumber)
      throw new UserError('Karta orqali toʻlov hozir ishlamayapti', 409, 'stale');

    const total = subtotal - discount + fee;
    if (total !== input.expectedTotal)
      throw new UserError(`Narxlar yangilandi. Yangi summa: ${money(total)}`, 409, 'stale');
    if (input.paymentMethod === 'cash' && input.changeFrom !== null && input.changeFrom < total)
      throw new UserError('Qaytim uchun summa buyurtmadan kam');

    const d = input.type === 'delivery' ? input : { address: '', details: '', lat: null, lng: null };
    const { rows } = await c.query(
      `INSERT INTO orders (client_key, user_id, type, subtotal, discount, promo_code, delivery_fee, distance_km, total,
                           address, details, lat, lng, customer_name, phone, comment, payment_method, change_from)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING id`,
      [
        input.clientKey, userId, input.type, subtotal, discount, promo?.code ?? null, fee, distance, total,
        d.address, d.details, d.lat, d.lng, input.customerName, input.phone, input.comment, input.paymentMethod,
        input.paymentMethod === 'cash' ? input.changeFrom : null,
      ],
    );
    const id: number = rows[0].id;
    for (const { p, option, price, qty } of lines) {
      await c.query(
        'INSERT INTO order_items (order_id, product_id, name, option, unit, price, qty, image) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, p.id, p.name, option, p.unit, price, qty, p.image],
      );
    }
    await c.query(`INSERT INTO order_events (order_id, status) VALUES ($1, 'new')`, [id]);
    if (promo) await c.query('UPDATE promos SET used_count = used_count + 1 WHERE id = $1', [promo.id]);
    await c.query('UPDATE users SET phone = $2, last_address = coalesce($3, last_address) WHERE id = $1', [
      userId,
      input.phone,
      input.type === 'delivery' ? JSON.stringify(d) : null,
    ]);
    return { id, fresh: true };
  });

  const order = await getOrder(created.id);
  if (created.fresh) after(() => notifyNewOrder(order));
  return order;
}

async function setStatus(id: number, from: OrderStatus, to: OrderStatus, reason = '', courierId?: number): Promise<Order> {
  await transaction(async (c) => {
    const { rows } = await c.query('SELECT status, type, promo_code, courier_id FROM orders WHERE id = $1 FOR UPDATE', [id]);
    const o = rows[0] as
      | { status: OrderStatus; type: Order['type']; promo_code: string | null; courier_id: number | null }
      | undefined;
    if (!o || (courierId && o.type !== 'delivery')) throw new UserError('Buyurtma topilmadi', 404);
    if (courierId && o.courier_id !== null && o.courier_id !== courierId)
      throw new UserError('Bu buyurtmani boshqa kuryer oldi', 409, 'stale');
    if (o.status !== from)
      throw new UserError(`Buyurtma holati allaqachon oʻzgargan: ${statusLabel(o.status, o.type)}`, 409, 'stale');
    const closed = o.status === 'done' || o.status === 'cancelled';
    const allowed = to === 'cancelled' ? !closed : nextStatus(o.status, o.type) === to;
    if (!allowed) throw new UserError('Holatni bunday oʻzgartirib boʻlmaydi');

    await c.query(
      `UPDATE orders SET status = $2, cancel_reason = $3, courier_id = coalesce(courier_id, $4),
              payment_status = CASE WHEN $2 = 'done' AND payment_method = 'cash' THEN 'paid' ELSE payment_status END
        WHERE id = $1`,
      [id, to, reason, courierId ?? null],
    );
    await c.query('INSERT INTO order_events (order_id, status) VALUES ($1, $2)', [id, to]);
    if (to === 'cancelled' && o.promo_code)
      await c.query('UPDATE promos SET used_count = greatest(used_count - 1, 0) WHERE code = $1', [o.promo_code]);
  });
  return getOrder(id);
}

/** Kafe holatni o'zgartirdi: mijozga xabar boradi, hamma xodimlarning xabari yangilanadi. */
export async function cafeSetStatus(id: number, from: OrderStatus, to: OrderStatus, reason = ''): Promise<Order> {
  const order = await setStatus(id, from, to, reason);
  after(() =>
    Promise.all([
      notifyCustomer(order, 'status'),
      refreshMessages(order),
      to === 'preparing' && order.type === 'delivery' && notifyCouriers(order),
      to === 'cancelled' && notifyCourierCancelled(order),
    ]),
  );
  return order;
}

/** Kuryer faqat ikki ish qiladi: tayyorlanayotgan buyurtmani olib yo'lga chiqadi va yetkazganini belgilaydi. */
export async function courierStep(id: number, from: string, courierId: number): Promise<Order> {
  if (from !== 'preparing' && from !== 'on_way') throw new UserError('Holatni bunday oʻzgartirib boʻlmaydi');
  const order = await setStatus(id, from, from === 'preparing' ? 'on_way' : 'done', '', courierId);
  after(() => Promise.all([notifyCustomer(order, 'status'), refreshMessages(order)]));
  return order;
}

/** Kuryer ko'radigani: o'zi olgan va hali hech kim olmagan yetkazishlar. Boshqalarniki va eskilari ko'rinmaydi. */
export async function courierDesk(courierId: number): Promise<CourierDesk> {
  const p = await db();
  const [orders, today] = await Promise.all([
    p.query(
      `${ORDER_SELECT} WHERE o.type = 'delivery' AND o.status IN ('preparing', 'on_way')
          AND (o.courier_id IS NULL OR o.courier_id = $1)
        ORDER BY o.courier_id NULLS LAST, o.id LIMIT 100`,
      [courierId],
    ),
    p.query(
      `SELECT count(*) AS count, coalesce(sum(o.total) FILTER (WHERE o.payment_method = 'cash'), 0) AS cash
         FROM orders o JOIN order_events e ON e.order_id = o.id AND e.status = 'done'
        WHERE o.courier_id = $1 AND o.status = 'done'
          AND (e.at AT TIME ZONE 'Asia/Tashkent')::date = (now() AT TIME ZONE 'Asia/Tashkent')::date`,
      [courierId],
    ),
  ]);
  return { orders: orders.rows, today: today.rows[0] };
}

export async function customerCancel(id: number, userId: number): Promise<Order> {
  await getOrder(id, userId); // egasi ekanini tekshiradi
  const order = await setStatus(id, 'new', 'cancelled', 'Mijoz bekor qildi').catch((e) => {
    if (e instanceof UserError && e.status === 409)
      throw new UserError('Buyurtma qabul qilingan. Bekor qilish uchun kafega qoʻngʻiroq qiling', 409, 'stale');
    throw e;
  });
  after(() => refreshMessages(order));
  return order;
}

export async function attachReceipt(id: number, userId: number, mime: string, data: Buffer): Promise<Order> {
  await transaction(async (c) => {
    const { rows } = await c.query(
      `SELECT payment_method, payment_status, status, receipt_image FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [id, userId],
    );
    const o = rows[0];
    if (!o) throw new UserError('Buyurtma topilmadi', 404);
    if (o.payment_method !== 'card' || o.payment_status === 'paid' || o.status === 'cancelled')
      throw new UserError('Bu buyurtmaga chek yuklab boʻlmaydi', 409, 'stale');
    const img = await c.query('INSERT INTO images (mime, data, private) VALUES ($1, $2, true) RETURNING id', [mime, data]);
    await c.query(`UPDATE orders SET receipt_image = $2, payment_status = 'receipt' WHERE id = $1`, [id, img.rows[0].id]);
    if (o.receipt_image) await c.query('DELETE FROM images WHERE id = $1', [o.receipt_image]);
    // Bepul bazada joy cheklangan (1 GB). Yopilgan buyurtmaning cheki 90 kundan keyin kerak emas.
    await c.query(
      `DELETE FROM images WHERE private AND id IN (
         SELECT receipt_image FROM orders
          WHERE status IN ('done', 'cancelled') AND created_at < now() - interval '90 days')`,
    );
  });
  const order = await getOrder(id);
  after(() => Promise.all([notifyReceipt(order, mime, data), refreshMessages(order)]));
  return order;
}

export async function getReceipt(id: number): Promise<{ mime: string; data: Buffer }> {
  const { rows } = await (await db()).query(
    'SELECT i.mime, i.data FROM orders o JOIN images i ON i.id = o.receipt_image WHERE o.id = $1',
    [id],
  );
  if (!rows[0]) throw new UserError('Chek topilmadi', 404);
  return rows[0];
}

export async function cafeSetPayment(id: number, to: Extract<PaymentStatus, 'paid' | 'rejected'>): Promise<Order> {
  const { rowCount } = await (await db()).query(
    `UPDATE orders SET payment_status = $2
      WHERE id = $1 AND payment_method = 'card' AND status <> 'cancelled'
        AND (payment_status = 'receipt' OR ($2 = 'paid' AND payment_status <> 'paid'))`,
    [id, to],
  );
  if (!rowCount) throw new UserError('Toʻlov holati allaqachon oʻzgargan', 409, 'stale');
  const order = await getOrder(id);
  after(() => Promise.all([notifyCustomer(order, 'payment'), refreshMessages(order)]));
  return order;
}
