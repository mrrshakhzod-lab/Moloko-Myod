import { randomBytes, randomInt } from 'node:crypto';
import { LIMITS, PRICES, THEMES, TUNES, plain, total, usedExtras } from '../public/catalog.js';

export class UserError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const DAY = 86_400_000;
const ID = /^[\w-]{16}$/;
export const newId = () => randomBytes(12).toString('base64url');
export const isId = (s) => typeof s === 'string' && ID.test(s);

export async function getConfig(store) {
  const c = (await store.get('config')) ?? {};
  return { card: null, paused: false, trust: null, admins: [], code: null, ...c, prices: { ...PRICES, ...c.prices } };
}

function line(value, max, what, required = false) {
  if (value != null && typeof value !== 'string') throw new UserError(`${what} notoʻgʻri`);
  const s = (value ?? '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, (c) => (c === '\n' ? '\n' : ' ')).trim();
  if (required && !s) throw new UserError(`${what} yozilmagan`);
  if ([...s].length > max) throw new UserError(`${what} juda uzun: ${max} belgigacha`);
  return s;
}
const single = (...a) => line(...a).replace(/\s+/g, ' ');

/** Mijoz yuborgan tabrikni tozalaydi. Ortiqcha maydonlar tashlab yuboriladi. */
export async function cleanCard(store, raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') throw new UserError('Tabrik boʻsh');
  const pick = (list, id, what) => {
    if (!list.some((x) => x.id === id)) throw new UserError(`Bunday ${what} yoʻq`);
    return id;
  };
  const card = {
    theme: pick(THEMES, raw.theme, 'bezak'),
    to: single(raw.to, LIMITS.to, 'Kimga ekani', true),
    from: single(raw.from, LIMITS.from, 'Kimdan ekani', true),
    heading: single(raw.heading, LIMITS.heading, 'Sarlavha', true),
    text: line(raw.text, LIMITS.text, 'Tilak', true).replace(/\n{3,}/g, '\n\n'),
    music: raw.music ? pick(TUNES, raw.music, 'kuy') : null,
    gift: line(raw.gift, LIMITS.gift, 'Sovgʻa ichidagi xabar'),
    question: single(raw.question, LIMITS.question, 'Savol'),
    answer: single(raw.answer, LIMITS.answer, 'Javob'),
    photos: raw.photos ?? [],
    voice: raw.voice ?? null,
    opensAt: null,
  };
  if (Boolean(card.question) !== Boolean(plain(card.answer))) throw new UserError('Qulf uchun savol ham, javob ham kerak');
  if (raw.opensAt) {
    const t = Date.parse(raw.opensAt);
    if (!(t > now) || t > now + 366 * DAY) throw new UserError('Ochilish vaqti kelajakda boʻlsin');
    card.opensAt = new Date(t).toISOString();
  }
  if (!Array.isArray(card.photos) || card.photos.length > LIMITS.photos) throw new UserError(`${LIMITS.photos} tagacha rasm qoʻyiladi`);
  const files = [...card.photos.map((id) => ['rasm', id]), ...(card.voice ? [['ovoz', card.voice]] : [])];
  await Promise.all(files.map(async ([kind, id]) => {
    if (!isId(id) || (await store.get(`media-info/${id}`))?.kind !== kind) throw new UserError('Rasm yoki ovoz yuklanmagan, qayta urinib koʻring');
  }));
  return card;
}

/**
 * Har mijozga o'z summasi chiqadi (narx + 1..99 so'm), shunda egasi bank ilovasida kimning puli tushganini darrov ko'radi.
 * To'lanmagan buyurtma summasi bir kundan keyin bo'shaydi.
 */
async function reserveAmount(store, price, id, now) {
  const start = randomInt(99);
  for (let i = 0; i < 400; i++) {
    const amount = price + (i < 99 ? 1 + ((start + i) % 99) : i + 1);
    const key = `summa/${amount}`;
    if (await store.add(key, { id, at: now })) return amount;
    const held = await store.get(key);
    if (held && now - held.at < DAY) continue;
    await store.del(key);
    if (await store.add(key, { id, at: now })) return amount;
  }
  throw new UserError('Hozir buyurtma juda koʻp, birozdan keyin urinib koʻring', 503);
}

export async function createOrder(store, raw, now = Date.now()) {
  const config = await getConfig(store);
  if (!config.card) throw new UserError('Toʻlov hali yoqilmagan, keyinroq kiring', 503);
  if (config.paused) throw new UserError('Hozir yangi buyurtma olinmayapti, keyinroq kiring', 503);
  const card = await cleanCard(store, raw, now);
  const extras = usedExtras(card);
  const id = newId();
  const amount = await reserveAmount(store, total(extras, config.prices), id, now);
  const order = { id, amount, extras, status: 'tolov', card, payTo: config.card, createdAt: now, receipts: 0, receipt: null };
  await store.set(`buyurtma/${id}`, order);
  return order;
}

export async function getOrder(store, id) {
  const o = isId(id) ? await store.get(`buyurtma/${id}`) : null;
  if (!o) throw new UserError('Bunday tabrik topilmadi', 404);
  return o;
}

/**
 * To'lov qanday tekshiriladi:
 * `avto`: bank xabarini bot o'qiydi, `chek`: chek kelishi bilan ochiladi, egasi keyin solishtiradi, `qolda`: egasi tasdiqlaydi.
 */
export async function payMode(store) {
  const [c, auto] = await Promise.all([getConfig(store), store.get('avto')]);
  if (auto?.seen) return c.trust === true ? 'chek' : 'avto';
  return c.trust === false ? 'qolda' : 'chek';
}

export const orderView = (o, how) => ({ id: o.id, status: o.status, amount: o.amount, extras: o.extras, payTo: o.status === 'ochiq' ? null : o.payTo, to: o.card.to, how });

const tashkentDay = (t) => new Date(t + 5 * 3_600_000).toISOString().slice(0, 10);

/**
 * `ochiq` bo'lsa sotuvga yoziladi, `rad` bo'lsa o'chiriladi. Ikki marta bosilsa ham bitta sotuv bo'lib qoladi.
 * `paid: false`: tabrik chekka ishonib ochildi, puli hali ko'rilmadi. Summasi band turadi, bank xabari kelsa tasdiqlanadi.
 */
export async function settle(store, id, status, { paid = true, now = Date.now() } = {}) {
  const o = await getOrder(store, id);
  if (o.status === status && (status === 'rad' || o.paid || !paid)) return o;
  const next = { ...o, status, paid: status === 'ochiq' && paid, settledAt: now };
  if (status === 'ochiq') next.sale = o.sale ?? `sotuv/${tashkentDay(now)}/${o.amount}/${id}`;
  else next.sale = null;
  await store.set(`buyurtma/${id}`, next);
  const pending = `ishonch/${o.amount}/${id}`;
  if (next.sale) await store.set(next.sale, 1);
  else if (o.sale) await store.del(o.sale);
  if (status === 'ochiq' && !paid) await store.set(pending, { to: o.card.to, at: now });
  else await store.del(pending);
  if (next.paid) await store.del(`summa/${o.amount}`);
  else await store.add(`summa/${o.amount}`, { id, at: now });
  return next;
}

/** Kartaga tushgan summa kimning buyurtmasi ekanini topib, ochadi. Boshqa kirimlar (oylik, qarz) hech kimga mos kelmaydi. */
export async function settleByAmount(store, amount) {
  const held = await store.get(`summa/${amount}`);
  const o = held && (await store.get(`buyurtma/${held.id}`));
  if (!o || o.amount !== amount || o.paid) return null;
  return settle(store, o.id, 'ochiq');
}

/** Chekka ishonib ochilgan, puli hali tasdiqlanmagan tabriklar. */
export async function unpaid(store) {
  return Promise.all((await store.keys('ishonch/')).map(async (k) => ({ to: '', at: 0, ...(await store.get(k)), amount: Number(k.split('/')[1]), id: k.split('/')[2] })));
}

export async function sales(store, now = Date.now()) {
  const rows = (await store.keys('sotuv/')).map((k) => k.split('/')).map(([, day, amount]) => ({ day, amount: Number(amount) }));
  const sum = (list) => ({ count: list.length, total: list.reduce((n, r) => n + r.amount, 0) });
  return { today: sum(rows.filter((r) => r.day === tashkentDay(now))), all: sum(rows) };
}
