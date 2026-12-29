import { LIMITS, plain } from '../public/catalog.js';
import { notifyReceipt, previewKey, setupBot } from './bot.mjs';
import { createHash } from 'node:crypto';
import { UserError, createOrder, getConfig, getOrder, isId, newId, orderView, payMode, settle } from './orders.mjs';
import { pull } from './pochta.mjs';
import { esc, safeEqual } from './telegram.mjs';

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

const KINDS = {
  rasm: { max: 700_000, type: 'image/jpeg', ok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ovoz: { max: 44 + 32_000 * (LIMITS.voiceSec + 1), type: 'audio/wav', ok: (b) => String.fromCharCode(...b.slice(0, 4), ...b.slice(8, 12)) === 'RIFFWAVE' },
};

async function readFile(req, kind) {
  const rule = Object.hasOwn(KINDS, kind) ? KINDS[kind] : null;
  if (!rule) throw new UserError('Fayl turi notoʻgʻri');
  if (Number(req.headers.get('content-length') ?? 0) > rule.max) throw new UserError('Fayl juda katta', 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > rule.max) throw new UserError('Fayl juda katta', 413);
  if (!rule.ok(bytes)) throw new UserError('Fayl buzilgan yoki notoʻgʻri turda');
  return { bytes, type: rule.type };
}

/** Bitta odam omborni to'ldirib yubormasin. Server uxlab uyg'onsa hisob noldan boshlanadi, shunisi yetarli. */
const hits = new Map();
let pulled = 0;
function limit(ip, what, max, minutes) {
  if (!under(ip, what, max, minutes)) throw new UserError('Juda koʻp soʻrov, birozdan keyin urinib koʻring', 429);
}
function under(ip, what, max, minutes) {
  const now = Date.now();
  const key = `${what}:${ip}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < minutes * 60_000);
  if (recent.length >= max) return false;
  hits.set(key, [...recent, now]);
  if (hits.size > 5000) hits.clear();
  return true;
}

const TITLE = (c) => `${c.to}, sizga tabrik bor`;

/** Qabul qiluvchi ko'radigan mazmun. Qulf ochilmaguncha matn, rasm va ovoz umuman yuborilmaydi. */
async function openCard(store, id, url, ip) {
  const o = await getOrder(store, id);
  const c = o.card;
  const owner = url.searchParams.get('k');
  const preview = owner !== null && safeEqual(owner, previewKey(id));
  const cover = { theme: c.theme, to: c.to, from: c.from };
  if (!preview) {
    if (o.status !== 'ochiq') return { state: 'yopiq' };
    if (c.opensAt && Date.now() < Date.parse(c.opensAt)) return { state: 'vaqt', ...cover, opensAt: c.opensAt, now: new Date().toISOString() };
    if (c.question) {
      const answer = url.searchParams.get('javob');
      if (answer === null) return { state: 'savol', ...cover, question: c.question };
      limit(ip, `javob-${id}`, 15, 10);
      if (plain(answer) !== plain(c.answer)) return { state: 'savol', ...cover, question: c.question, wrong: true };
    }
  }
  const { answer, question, opensAt, ...open } = c;
  const media = (m) => `/api/fayl/${m}`;
  return { state: 'ochiq', card: { ...open, photos: c.photos.map(media), voice: c.voice && media(c.voice) } };
}

async function route(req, { store, page, ip, talk }) {
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean);
  const [root, what, id, action] = parts;
  const is = (method, ...path) => req.method === method && parts.length === path.length && path.every((p, i) => p === '*' || p === parts[i]);

  if (root === 't' && parts.length === 2 && req.method === 'GET') {
    const o = isId(what) ? await store.get(`buyurtma/${what}`) : null;
    const live = o?.status === 'ochiq';
    const title = live ? TITLE(o.card) : 'Tabriknoma';
    const html = (await page())
      .replaceAll('{{sarlavha}}', esc(title))
      .replaceAll('{{tavsif}}', live ? esc(`${o.card.from} sizga tabrik yubordi. Ochish uchun bosing.`) : 'Yaqiningizga havola qilib yuboriladigan tabrik.')
      .replaceAll('{{rasm}}', `${url.origin}/og/${live ? o.card.theme : 'tun'}.jpg`);
    return new Response(html, { status: o ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }

  if (is('GET', 'api', 'narxlar')) {
    const c = await getConfig(store);
    return json({ prices: c.prices, open: Boolean(c.card) && !c.paused && c.admins.length > 0 });
  }
  if (is('POST', 'api', 'fayl', '*')) {
    limit(ip, 'fayl', 40, 10);
    const file = await readFile(req, id);
    const key = newId();
    await store.setFile(`media/${key}`, file.bytes, file.type);
    await store.set(`media-info/${key}`, { kind: id, at: Date.now() });
    return json({ id: key }, 201);
  }
  if (is('GET', 'api', 'fayl', '*')) {
    const f = isId(id) ? await store.getFile(`media/${id}`) : null;
    if (!f) throw new UserError('Topilmadi', 404);
    // iPhone ovozni faqat bo'laklab so'rab o'ynaydi
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') ?? '');
    const headers = { 'content-type': f.type, 'cache-control': 'public, max-age=31536000, immutable', 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff' };
    if (!m || Number(m[1]) >= f.bytes.length) return new Response(f.bytes, { headers });
    const start = Number(m[1]);
    const end = Math.min(m[2] ? Number(m[2]) : Infinity, f.bytes.length - 1);
    return new Response(f.bytes.slice(start, end + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${f.bytes.length}` } });
  }
  if (is('POST', 'api', 'buyurtma')) {
    limit(ip, 'buyurtma', 15, 60);
    return json(orderView(await createOrder(store, await req.json().catch(() => null)), await payMode(store)), 201);
  }
  if (is('GET', 'api', 'buyurtma', '*')) {
    const [o, how] = await Promise.all([getOrder(store, id), payMode(store)]);
    // Mijoz kutib turibdi: bank xabari yoki egasining javobi kelgan bo'lsa, daqiqani kutmay olib kelamiz
    if (!(o.status === 'tekshiruv' || (o.status === 'tolov' && how === 'avto')) || Date.now() - pulled < 4000) return json(orderView(o, how));
    pulled = Date.now();
    const r = await pull(store, url.origin).catch((e) => void console.error('pochta:', String(e)));
    if (r?.owner) await talk?.();
    return json(orderView(r?.count ? await getOrder(store, id) : o, how));
  }
  if (is('POST', 'api', 'buyurtma', '*', 'chek')) {
    limit(ip, 'chek', 12, 60);
    const o = await getOrder(store, id);
    const how = await payMode(store);
    if (o.status === 'ochiq' || o.status === 'tekshiruv') return json(orderView(o, how));
    if (o.receipts >= 5) throw new UserError('Chek juda koʻp yuborildi. Tabrikni qaytadan yasang', 429);
    const file = Number(req.headers.get('content-length') ?? 0) > 0 || req.headers.get('content-type') === 'image/jpeg' ? await readFile(req, 'rasm') : null;
    const used = file && !(await store.add(`chek/${createHash('sha256').update(file.bytes).digest('hex')}`, { id, at: Date.now() }));
    const checking = { ...o, status: 'tekshiruv', receipts: o.receipts + 1 };
    // Chekka ishonish: yangi rasm, birinchi urinish va bir odamga kuniga 3 tagacha. Qolganini egasi ko'radi.
    const trust = how === 'chek' && file && !used && o.status === 'tolov' && under(ip, 'ishonch', 3, 24 * 60);
    await notifyReceipt(store, url.origin, trust ? { ...checking, status: 'ochiq', paid: false } : checking, file, { how, used });
    // Xabar ketguncha bank xabari kelib, tabrik ochilib ulgurgan bo'lishi mumkin
    const fresh = await getOrder(store, id);
    if (fresh.status === 'ochiq') return json(orderView(fresh, how));
    await store.set(`buyurtma/${id}`, checking);
    return json(orderView(trust ? await settle(store, id, 'ochiq', { paid: false }) : checking, how));
  }
  if (is('GET', 'api', 'tabrik', '*')) return json(await openCard(store, id, url, ip));
  if (is('POST', 'api', 'setup')) {
    const secret = process.env.SETUP_SECRET;
    if (!secret || !safeEqual(req.headers.get('x-setup-secret') ?? '', secret)) return new Response(null, { status: 401 });
    return json(await setupBot(store, url.origin, req.headers.get('x-bot-token')?.trim(), req.headers.get('x-admin-code')));
  }
  throw new UserError('Topilmadi', 404);
}

/** `page`: tabrik sahifasining HTML matnini beradi, `ip`: so'rov egasi, `talk`: egasi yozganda suhbatni boshlaydi. */
export async function handle(req, ctx) {
  try {
    return await route(req, ctx);
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status);
    console.error(req.method, new URL(req.url).pathname, e);
    return json({ error: 'Nimadir xato ketdi, qayta urinib koʻring' }, 500);
  }
}
