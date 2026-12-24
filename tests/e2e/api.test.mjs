import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { BASE, TOKEN, bot, calls, client, wait } from './helpers.mjs';

const run = Math.floor(Math.random() * 1e8);
const owner = { id: 5_000_000_000 + run, first_name: 'Egasi', username: 'egasi' };
const staff = { id: 6_000_000_000 + run, first_name: 'Xodim' };
const buyer = { id: 7_000_000_000 + run, first_name: 'Dilnoza <b>', username: 'dilnoza' };
const other = { id: 8_000_000_000 + run, first_name: 'Begona' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const start = (from, text) => bot({ message: { chat: { id: from.id, type: 'private' }, from, text } });
const press = (from, data) => bot({ callback_query: { id: '1', from, data } });
const A = client(owner), B = client(buyer), O = client(other), anon = client();
const settings = {
  name: 'Moloko Myod', about: 'Test', phone: '90 111 22 33', address: 'Test koʻcha 1', landmark: '', lat: 41.311081, lng: 69.240562,
  openTime: '00:00', closeTime: '00:00', accepting: true, deliveryEnabled: true, pickupEnabled: true,
  baseKm: 3, baseFee: 10000, perKmFee: 2000, maxKm: 15, minOrder: 0, prepMinutes: 40, cardNumber: '8600 1234 1234 1234', cardOwner: 'TEST TESTOV',
};
let products;
const order = (over = {}) => ({
  clientKey: randomUUID(), type: 'pickup', items: [{ productId: products[0].id, qty: 1 }], promoCode: null, customerName: 'Dilnoza <b>',
  phone: '+998901234567', comment: '', paymentMethod: 'cash', changeFrom: null, expectedTotal: products[0].price, ...over,
});

const setup = (headers) => fetch(`${BASE}/api/setup`, { method: 'POST', headers });

test('bot tokeni himoyalangan soʻrov bilan kiritiladi', async () => {
  assert.equal((await anon('GET', '/bootstrap')).status, 200, 'tokensiz ham menyu ochiladi');
  const code = { 'x-setup-code': 'local-admin' };
  assert.equal((await setup({ 'x-setup-code': 'xato', 'x-bot-token': TOKEN })).status, 401);
  assert.equal((await setup({ ...code, 'x-bot-token': 'salom' })).status, 400);
  assert.equal((await setup({ ...code, 'x-bot-token': '100:YAROQSIZ_TOKEN_0000000' })).status, 400);
  assert.equal((await B('GET', '/orders')).status, 500, 'yaroqsiz token saqlanmasin');
  const r = await setup({ ...code, 'x-bot-token': TOKEN });
  assert.deepEqual(await r.json(), { bot: 'local_test_bot', url: 'https://local.test' });
  assert.equal((await B('GET', '/orders')).status, 200);
});

test('begona va imzosiz kirish yopiq', async () => {
  assert.equal((await anon('GET', '/orders')).status, 401);
  assert.equal((await B('GET', '/admin/stats')).status, 403);
  assert.equal((await fetch(`${BASE}/api/bot`, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await fetch(`${BASE}/api/setup`, { method: 'POST' })).status, 401);
  const boot = await anon('GET', '/bootstrap');
  assert.equal(boot.status, 200);
  assert.equal(boot.body.me, null);
});

test('admin: bir martalik kod, keyin taklif havolasi', async () => {
  await start(other, '/start admin_notogri');
  assert.equal((await O('GET', '/admin/stats')).status, 403);
  await start(owner, '/start admin_local-admin');
  assert.equal((await A('GET', '/admin/stats')).status, 200, 'baza toza boʻlishi kerak');
  await start(other, '/start admin_local-admin');
  assert.equal((await O('GET', '/admin/stats')).status, 403, 'kod ikkinchi marta ishlamasin');
  const { body } = await A('POST', '/admin/admins/invite');
  const token = body.link.split('start=')[1];
  await start(staff, `/start ${token}`);
  assert.equal((await client(staff)('GET', '/admin/stats')).status, 200);
  await start(other, `/start ${token}`);
  assert.equal((await O('GET', '/admin/stats')).status, 403);
  assert.equal((await A('DELETE', `/admin/admins/${owner.id}`)).status, 400);
});

test('sozlamalar tekshiriladi va saqlanadi', async () => {
  assert.equal((await A('PUT', '/admin/settings', { ...settings, phone: '123' })).status, 400);
  assert.equal((await A('PUT', '/admin/settings', { ...settings, cardOwner: '' })).status, 400);
  const r = await A('PUT', '/admin/settings', settings);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.phone, '+998901112233');
  assert.equal(r.body.cardNumber, '8600123412341234');
  products = (await B('GET', '/bootstrap')).body.products;
});

test('rasm: faqat haqiqiy rasm qabul qilinadi', async () => {
  assert.equal((await A('POST', '/admin/images', '<svg onload=alert(1)>', 'image/png')).status, 400);
  assert.equal((await B('POST', '/admin/images', PNG, 'image/png')).status, 403);
  const up = await A('POST', '/admin/images', PNG, 'image/png');
  assert.equal(up.status, 201);
  const img = await fetch(BASE + up.body.url);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.match(img.headers.get('cache-control'), /immutable/);
  const bad = { categoryId: products[0].categoryId, name: 'X', description: '', price: 1000, oldPrice: null, unit: '', available: true, popular: false };
  assert.equal((await A('POST', '/admin/products', { ...bad, image: 'https://evil.example/x.png' })).status, 400);
  const made = await A('POST', '/admin/products', { ...bad, name: 'Test keks', image: up.body.url });
  assert.equal(made.status, 201);
  assert.equal((await A('DELETE', `/admin/products/${made.body.id}`)).status, 200);
  assert.equal((await A('DELETE', `/admin/categories/${products[0].categoryId}`)).status, 409);
});

test('naqd yetkazish: narx serverda hisoblanadi, takror bosish bitta buyurtma', async () => {
  const p = products[0];
  const far = order({ type: 'delivery', address: 'Uzoq', details: '', lat: 41.6, lng: 69.9 });
  assert.match((await B('POST', '/orders', far)).body.error, /15 km/);
  assert.equal((await B('POST', '/orders', order({ expectedTotal: 1 }))).body.code, 'stale');
  assert.match((await B('POST', '/orders', order({ changeFrom: 1000 }))).body.error, /Qaytim/);
  const input = order({
    type: 'delivery', address: 'Navoiy 5', details: '2-qavat', lat: 41.325, lng: 69.255, items: [{ productId: p.id, qty: 2 }],
    promoCode: 'asal10', expectedTotal: p.price * 2 * 0.9 + 10000, comment: 'Tezroq <i>',
  });
  const [r1, r2] = await Promise.all([B('POST', '/orders', input), B('POST', '/orders', input)]);
  assert.equal(r1.status, 201, JSON.stringify(r1.body));
  assert.equal(r1.body.id, r2.body.id);
  const id = r1.body.id;
  assert.equal((await O('GET', `/orders/${id}`)).status, 404, 'begona koʻra olmasin');
  assert.match((await B('GET', '/promo?code=ASAL10&subtotal=100000')).body.error, /foydalangansiz/);
  await wait(300);
  const sent = (await calls()).filter((c) => c.method === 'sendMessage' && c.body.text.includes(`№${id}`));
  assert.deepEqual(new Set(sent.map((c) => c.body.chat_id)), new Set([owner.id, staff.id]), 'har adminga bittadan xabar');
  assert.equal(sent.length, 2);
  assert.ok(sent[0].body.text.includes('Dilnoza &lt;b&gt;') && sent[0].body.text.includes('Tezroq &lt;i&gt;'));

  await press(other, `st:${id}:new:accepted`);
  assert.equal((await B('GET', `/orders/${id}`)).body.status, 'new', 'begona tugmasi ishlamasin');
  await press(staff, `st:${id}:new:accepted`);
  await press(owner, `st:${id}:new:cancelled`); // kechikkan tugma
  assert.equal((await B('GET', `/orders/${id}`)).body.status, 'accepted');
  assert.equal((await B('POST', `/orders/${id}/cancel`)).status, 409);
  assert.equal((await A('POST', `/admin/orders/${id}/status`, { from: 'accepted', to: 'done' })).status, 400, 'bosqich sakrab oʻtilmasin');
  assert.equal((await B('POST', '/reviews', { productId: p.id, rating: 5, text: '' })).status, 403);
  for (const [from, to] of [['accepted', 'preparing'], ['preparing', 'on_way'], ['on_way', 'done']])
    assert.equal((await A('POST', `/admin/orders/${id}/status`, { from, to })).status, 200);
  const done = (await B('GET', `/orders/${id}`)).body;
  assert.equal(done.paymentStatus, 'paid');
  assert.equal(done.events.length, 5);
  await wait(300);
  const all = await calls();
  assert.equal(all.filter((c) => c.method === 'sendMessage' && c.body.chat_id === buyer.id).length, 4);
  assert.ok(all.some((c) => c.method === 'editMessageText' && c.body.text.includes('Yetkazildi')));
  assert.equal((await B('POST', '/reviews', { productId: p.id, rating: 5, text: 'Zoʻr!' })).status, 200);
  assert.equal((await B('GET', '/bootstrap')).body.products.find((x) => x.id === p.id).rating, 5);
});

test('karta: chek yuklash, rad etish, tasdiqlash', async () => {
  const { body: o } = await B('POST', '/orders', order({ paymentMethod: 'card' }));
  assert.equal((await O('POST', `/orders/${o.id}/receipt`, PNG, 'image/png')).status, 404);
  const up = await B('POST', `/orders/${o.id}/receipt`, PNG, 'image/png');
  assert.equal(up.body.paymentStatus, 'receipt');
  await wait(200);
  assert.equal((await calls()).filter((c) => c.method === 'sendPhoto').length >= 2, true);
  assert.equal((await B('GET', `/admin/orders/${o.id}/receipt`)).status, 403);
  assert.equal((await A('GET', `/admin/orders/${o.id}/receipt`)).status, 200);
  assert.equal((await A('POST', `/admin/orders/${o.id}/payment/rejected`)).body.paymentStatus, 'rejected');
  await B('POST', `/orders/${o.id}/receipt`, PNG, 'image/png');
  await press(owner, `pay:${o.id}:paid`);
  assert.equal((await B('GET', `/orders/${o.id}`)).body.paymentStatus, 'paid');
  assert.equal((await B('POST', `/orders/${o.id}/receipt`, PNG, 'image/png')).status, 409);
});

test('promokod bekor qilinsa qaytadi, kutayotgan buyurtmalar cheklangan', async () => {
  const p = products[0];
  const mk = () => O('POST', '/orders', order({ promoCode: 'ASAL10', expectedTotal: p.price * 0.9 }));
  const first = await mk();
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal((await mk()).status, 400);
  assert.equal((await O('POST', `/orders/${first.body.id}/cancel`)).body.status, 'cancelled');
  assert.equal((await mk()).status, 201);
  await O('POST', '/orders', order());
  await O('POST', '/orders', order());
  assert.equal((await O('POST', '/orders', order())).status, 429);
});

test('yopiq va tugagan mahsulot', async () => {
  await A('PATCH', `/admin/products/${products[1].id}/available`, { available: false });
  const r = await B('POST', '/orders', order({ items: [{ productId: products[1].id, qty: 1 }], expectedTotal: products[1].price }));
  assert.match(r.body.error, /mavjud emas/);
  await A('PATCH', `/admin/products/${products[1].id}/available`, { available: true });
  await A('POST', '/admin/accepting', { accepting: false });
  assert.equal((await B('POST', '/orders', order())).body.code, 'closed');
  await A('POST', '/admin/accepting', { accepting: true });
});

test('statistika va botni sozlash', async () => {
  const { body: s } = await A('GET', '/admin/stats');
  assert.equal(s.days.length, 14);
  assert.ok(s.today.revenue > 0 && s.top.length > 0);
  const r = await fetch(`${BASE}/api/setup`, { method: 'POST', headers: { 'x-setup-code': 'local-admin' } });
  assert.deepEqual(await r.json(), { bot: 'local_test_bot', url: 'https://local.test' });
  assert.ok((await calls()).some((c) => c.method === 'setWebhook' && c.body.url === 'https://local.test/api/bot'));
});
