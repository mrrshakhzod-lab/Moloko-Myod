import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { BASE, TOKEN, bot, calls, client, wait } from './helpers.mjs';

const run = Math.floor(Math.random() * 1e8);
const owner = { id: 5_000_000_000 + run, first_name: 'Egasi', username: 'egasi' };
const staff = { id: 6_000_000_000 + run, first_name: 'Xodim' };
const buyer = { id: 7_000_000_000 + run, first_name: 'Dilnoza <b>', username: 'dilnoza' };
const worker = { id: 1_000_000_000 + run, first_name: 'Kassir' };
const courier1 = { id: 2_000_000_000 + run, first_name: 'Aziz' };
const courier2 = { id: 3_000_000_000 + run, first_name: 'Bekzod' };
const other = { id: 8_000_000_000 + run, first_name: 'Begona' };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const start = (from, text) => bot({ message: { chat: { id: from.id, type: 'private' }, from, text } });
const press = (from, data) => bot({ callback_query: { id: '1', from, data } });
const A = client(owner), B = client(buyer), O = client(other), anon = client();
const settings = {
  name: 'Moloko Myod', branch: 'Vobkent', about: 'Test', phone: '90 111 22 33', address: 'Test koʻcha 1', landmark: '', lat: 41.311081, lng: 69.240562,
  openTime: '00:00', closeTime: '00:00', accepting: true, deliveryEnabled: true, pickupEnabled: true,
  baseKm: 3, baseFee: 10000, perKmFee: 2000, maxKm: 15, minOrder: 0, prepMinutes: 40, cardNumber: '8600 1234 1234 1234', cardOwner: 'TEST TESTOV',
};
let products;
const order = (over = {}) => ({
  clientKey: randomUUID(), type: 'pickup', items: [{ productId: products[0].id, qty: 1 }], promoCode: null, customerName: 'Dilnoza <b>',
  phone: '+998901234567', comment: '', paymentMethod: 'cash', changeFrom: null, expectedTotal: products[0].price, ...over,
});

const CODE = 'ASAL-7K4Q-92';
const setup = (headers) => fetch(`${BASE}/api/setup`, { method: 'POST', headers });

test('bot tokeni himoyalangan soʻrov bilan kiritiladi', async () => {
  assert.equal((await anon('GET', '/bootstrap')).status, 200, 'tokensiz ham menyu ochiladi');
  const code = { 'x-setup-secret': 'local-secret' };
  assert.equal((await setup({ 'x-setup-secret': 'xato', 'x-bot-token': TOKEN })).status, 401);
  assert.equal((await setup({ ...code, 'x-bot-token': 'salom' })).status, 400);
  assert.equal((await setup({ ...code, 'x-bot-token': '100:YAROQSIZ_TOKEN_0000000' })).status, 400);
  assert.equal((await B('GET', '/orders')).status, 500, 'yaroqsiz token saqlanmasin');
  assert.equal((await setup({ ...code, 'x-bot-token': TOKEN, 'x-admin-code': '12345678' })).status, 400);
  const r = await setup({ ...code, 'x-bot-token': TOKEN, 'x-admin-code': CODE });
  assert.deepEqual(await r.json(), { bot: 'local_test_bot', url: 'https://local.test', name: 'Moloko Myod Vobkent', photo: 'brendda rasm yoʻq', admins: 0 });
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

test('admin faqat kod bilan kiradi', async () => {
  const login = (who, code) => who('POST', '/login', { code });
  // Botni birinchi ochgan yoki eski havolani bosgan odam admin bo'lib qolmaydi.
  await start(owner, '/start');
  await start(owner, '/start admin_local-secret');
  await start(owner, '/admin');
  assert.equal((await A('GET', '/admin/stats')).status, 403);
  assert.equal((await login(anon, CODE)).status, 401);
  assert.equal((await login(A, 'local-secret')).status, 403, 'server kaliti admin kodi emas');
  assert.equal((await login(A, ' asal 7k4q-92 ')).status, 200, 'katta-kichik harf va boʻshliq farq qilmasin');
  assert.equal((await A('GET', '/admin/stats')).status, 200);

  const S = client(staff);
  assert.equal((await login(S, CODE)).status, 200);
  await wait(300);
  const told = (await calls()).filter((c) => c.method === 'sendMessage' && /kod bilan/.test(c.body.text));
  assert.deepEqual(told.map((c) => c.body.chat_id), [owner.id], 'yangi admin haqida qolganlar biladi');
});

test('kodni taxmin qilib boʻlmaydi', async () => {
  const tries = await Promise.all(Array.from({ length: 12 }, (_, i) => O('POST', '/login', { code: `TAXMIN-${i}` })));
  assert.ok(tries.filter((r) => r.status === 403).length <= 5, 'soatiga 5 tadan koʻp urinish oʻtmasin');
  assert.ok(tries.every((r) => r.status === 403 || r.status === 429));
  assert.equal((await O('POST', '/login', { code: CODE })).status, 429, 'chegaradan keyin toʻgʻri kod ham kutadi');
  assert.equal((await O('GET', '/admin/stats')).status, 403);
});

test('kodni almashtirish va botni yangi egasiga topshirish', async () => {
  const S = client(staff);
  assert.equal((await O('PUT', '/admin/code', { role: 'admin', code: 'BEGONA-KOD-1', removeOthers: true })).status, 403);
  for (const weak of ['1234', '12345678', 'aaaaaaaaaa']) assert.equal((await A('PUT', '/admin/code', { role: 'admin', code: weak, removeOthers: false })).status, 400, weak);
  assert.equal((await A('PUT', '/admin/code', { role: 'admin', code: 'YANGI-5T8W-31', removeOthers: true })).status, 200);
  assert.equal((await A('GET', '/admin/stats')).status, 200);
  assert.equal((await S('GET', '/admin/stats')).status, 403, 'eski adminlar chiqarilsin');
  assert.equal((await S('POST', '/login', { code: CODE })).status, 403, 'eski kod ishlamasin');
  assert.equal((await S('POST', '/login', { code: 'yangi5t8w31' })).status, 200);
  assert.equal((await S('POST', '/logout')).status, 200, 'oʻzi chiqib keta oladi');
  assert.equal((await S('GET', '/admin/stats')).status, 403);
  assert.equal((await S('POST', '/login', { code: 'YANGI-5T8W-31' })).status, 200);
  assert.equal((await A('PUT', '/admin/code', { role: 'admin', code: CODE, removeOthers: false })).status, 200);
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

test('filial nomi: bot nomi, tavsifi va salomlashuvda, panelda almashadi', async () => {
  const names = async () => (await calls()).filter((c) => c.method === 'setMyName').map((c) => c.body.name);
  assert.deepEqual(await names(), ['Moloko Myod Vobkent'], 'nom oʻzgarmasa, Telegram bezovta qilinmasin');
  await start(other, '/start');
  assert.match((await calls()).filter((c) => c.method === 'sendMessage').at(-1).body.text, /<b>Moloko Myod Vobkent<\/b>/);
  assert.equal((await A('PUT', '/admin/settings', { ...settings, branch: 'Gʻijduvon' })).body.branch, 'Gʻijduvon');
  await wait(200);
  assert.equal((await A('PUT', '/admin/settings', { ...settings, branch: '' })).status, 200);
  await wait(200);
  assert.equal((await A('PUT', '/admin/settings', settings)).status, 200);
  await wait(200);
  assert.deepEqual(await names(), ['Moloko Myod Vobkent', 'Moloko Myod Gʻijduvon', 'Moloko Myod', 'Moloko Myod Vobkent']);
  assert.match((await calls()).filter((c) => c.method === 'setMyDescription').at(-1).body.description, /^Moloko Myod Vobkent — /);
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
  assert.match((await B('POST', '/orders', far)).body.error, /^Vobkent filialidan faqat 15.km gacha/);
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
  assert.equal((await A('POST', `/cafe/orders/${id}/status`, { from: 'accepted', to: 'done' })).status, 400, 'bosqich sakrab oʻtilmasin');
  assert.equal((await B('POST', '/reviews', { productId: p.id, rating: 5, text: '' })).status, 403);
  for (const [from, to] of [['accepted', 'preparing'], ['preparing', 'on_way'], ['on_way', 'done']])
    assert.equal((await A('POST', `/cafe/orders/${id}/status`, { from, to })).status, 200);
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
  assert.equal((await B('GET', `/cafe/orders/${o.id}/receipt`)).status, 403);
  assert.equal((await A('GET', `/cafe/orders/${o.id}/receipt`)).status, 200);
  assert.equal((await A('POST', `/cafe/orders/${o.id}/payment/rejected`)).body.paymentStatus, 'rejected');
  await B('POST', `/orders/${o.id}/receipt`, PNG, 'image/png');
  await press(owner, `pay:${o.id}:paid`);
  assert.equal((await B('GET', `/orders/${o.id}`)).body.paymentStatus, 'paid');
  assert.equal((await B('POST', `/orders/${o.id}/receipt`, PNG, 'image/png')).status, 409);
});

test('eski cheklar oʻchadi, yangisi va yopilmagani qoladi', { skip: !process.env.PGDATABASE && 'bazaga kirish yoʻq' }, async () => {
  const sql = new pg.Client();
  await sql.connect();
  const made = [];
  for (const [status, days] of [['done', 91], ['done', 89], ['accepted', 91]]) {
    const { body: o } = await O('POST', '/orders', order({ paymentMethod: 'card' }));
    await O('POST', `/orders/${o.id}/receipt`, PNG, 'image/png');
    await sql.query(`UPDATE orders SET status = $2, created_at = now() - make_interval(days => $3) WHERE id = $1`, [o.id, status, days]);
    made.push(o.id);
  }
  const { body: last } = await O('POST', '/orders', order({ paymentMethod: 'card' }));
  await O('POST', `/orders/${last.id}/receipt`, PNG, 'image/png');
  const { rows } = await sql.query('SELECT id, receipt_image IS NOT NULL AS bor FROM orders WHERE id = ANY($1) ORDER BY id', [[...made, last.id]]);
  assert.deepEqual(rows.map((r) => r.bor), [false, true, true, true]);
  assert.equal((await A('GET', `/cafe/orders/${made[0]}`)).body.hasReceipt, false);
  await sql.query('DELETE FROM orders WHERE id = ANY($1)', [[...made, last.id]]);
  await sql.end();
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
  await A('PATCH', `/cafe/products/${products[1].id}/available`, { available: false });
  const r = await B('POST', '/orders', order({ items: [{ productId: products[1].id, qty: 1 }], expectedTotal: products[1].price }));
  assert.match(r.body.error, /mavjud emas/);
  await A('PATCH', `/cafe/products/${products[1].id}/available`, { available: true });
  await A('POST', '/admin/accepting', { accepting: false });
  assert.equal((await B('POST', '/orders', order())).body.code, 'closed');
  await A('POST', '/admin/accepting', { accepting: true });
});

test('xodim: buyurtmalar ochiq, savdo va sozlamalar yopiq', async () => {
  const W = client(worker);
  assert.equal((await A('PUT', '/admin/code', { role: 'staff', code: CODE, removeOthers: false })).status, 400, 'bir kod ikki rolga berilmasin');
  assert.equal((await A('PUT', '/admin/code', { role: 'staff', code: 'XODIM-3K8R-77', removeOthers: false })).status, 200);
  assert.deepEqual((await W('POST', '/login', { code: 'xodim 3k8r 77' })).body, { role: 'staff' });
  assert.equal((await W('GET', '/bootstrap')).body.me.role, 'staff');
  assert.equal((await W('GET', '/cafe/orders?group=new')).status, 200);
  assert.equal((await W('PATCH', `/cafe/products/${products[2].id}/available`, { available: true })).status, 200);
  const closed = [
    ['GET', '/admin/stats'], ['GET', '/admin/team'], ['GET', '/admin/catalog'], ['GET', '/admin/reviews'], ['GET', '/courier/orders'],
    ['PUT', '/admin/settings', settings], ['PUT', '/admin/code', { role: 'admin', code: 'OZIM-ADMIN-99', removeOthers: true }],
    ['PUT', `/admin/products/${products[0].id}`, { ...products[0], price: 1 }], ['DELETE', `/admin/products/${products[0].id}`],
    ['DELETE', `/admin/team/${owner.id}`], ['DELETE', '/admin/samples'], ['POST', '/admin/accepting', { accepting: false }],
  ];
  for (const [method, path, data] of closed) assert.equal((await W(method, path, data)).status, 403, `${method} ${path}`);
});

test('kuryer: buyurtmani oladi, yetkazadi, boshqasinikini koʻrmaydi', async () => {
  const [K1, K2, W] = [client(courier1), client(courier2), client(worker)];
  assert.equal((await A('PUT', '/admin/code', { role: 'courier', code: 'KURYER-5M2X-48', removeOthers: false })).status, 200);
  for (const k of [K1, K2]) assert.equal((await k('POST', '/login', { code: 'KURYER-5M2X-48' })).status, 200);
  for (const path of ['/cafe/orders?group=new', '/admin/stats', '/admin/team']) assert.equal((await K1('GET', path)).status, 403, path);

  const p = products[0];
  const total = p.price + 10000;
  const make = async () => (await B('POST', '/orders', order({ type: 'delivery', address: 'Bogʻ 7', details: '', lat: 41.325, lng: 69.255, changeFrom: 500000, expectedTotal: total }))).body.id;
  const move = (id, from, to, reason) => W('POST', `/cafe/orders/${id}/status`, { from, to, reason });
  const id = await make();
  const pickup = (await B('POST', '/orders', order())).body.id;
  for (const n of [id, pickup]) assert.equal((await move(n, 'new', 'accepted')).status, 200);
  assert.deepEqual((await K1('GET', '/courier/orders')).body.orders, [], 'tayyorlanmagani hali koʻrinmasin');
  assert.equal((await K1('POST', `/courier/orders/${id}/new`)).status, 400);
  for (const n of [id, pickup]) await move(n, 'accepted', 'preparing');
  assert.deepEqual((await K1('GET', '/courier/orders')).body.orders.map((o) => o.id), [id], 'olib ketish buyurtmasi kuryerga koʻrinmasin');
  assert.equal((await K1('POST', `/courier/orders/${pickup}/preparing`)).status, 404);

  const both = await Promise.all([K1, K2].map((k) => k('POST', `/courier/orders/${id}/preparing`)));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409], 'ikkovi bossa, bittasi oladi');
  const [mine, other, winner, loser] = both[0].status === 200 ? [K1, K2, courier1, courier2] : [K2, K1, courier2, courier1];
  assert.deepEqual((await other('GET', '/courier/orders')).body.orders, []);
  assert.equal((await other('POST', `/courier/orders/${id}/on_way`)).status, 409);
  assert.equal((await A('GET', `/cafe/orders/${id}`)).body.courierName, winner.first_name);
  const seen = (await B('GET', `/orders/${id}`)).body;
  assert.equal(seen.status, 'on_way');
  assert.ok(!('courierName' in seen) && !('courierId' in seen));
  await wait(300);
  const log = await calls();
  const sent = log.filter((c) => c.method === 'sendMessage' && c.body.text.includes(`Yetkazish №${id}`));
  assert.deepEqual(new Set(sent.map((c) => c.body.chat_id)), new Set([courier1.id, courier2.id]));
  assert.match(sent[0].body.text, /Bogʻ 7/);
  const edited = log.filter((c) => c.method === 'editMessageText' && c.body.chat_id === loser.id).at(-1).body;
  assert.ok(/boshqa kuryer/.test(edited.text) && !/Bogʻ 7|998/.test(edited.text), 'manzil va telefon olib tashlansin');

  await press(winner, `st:${id}:on_way:cancelled`);
  assert.equal((await B('GET', `/orders/${id}`)).body.status, 'on_way', 'kuryer bekor qila olmasin');
  await press(winner, `cr:${id}:on_way`);
  assert.equal((await B('GET', `/orders/${id}`)).body.paymentStatus, 'paid');
  assert.deepEqual((await mine('GET', '/courier/orders')).body, { orders: [], today: { count: 1, cash: total } });

  // Yo'ldagi buyurtma bekor bo'lsa, kuryerga jiringlaydigan yangi xabar boradi.
  const lost = await make();
  await move(lost, 'new', 'accepted');
  await move(lost, 'accepted', 'preparing');
  await mine('POST', `/courier/orders/${lost}/preparing`);
  assert.equal((await move(lost, 'on_way', 'cancelled', 'Mijoz rad etdi')).status, 200);
  await wait(300);
  assert.ok((await calls()).some((c) => c.method === 'sendMessage' && c.body.chat_id === winner.id && c.body.text.includes(`№${lost}</b> bekor`)));
  assert.deepEqual((await mine('GET', '/courier/orders')).body.orders, []);

  assert.equal((await A('DELETE', `/admin/team/${winner.id}`)).status, 200);
  assert.equal((await mine('GET', '/courier/orders')).status, 403);
  const team = (await A('GET', '/admin/team')).body;
  assert.deepEqual([...team.codes].sort(), ['admin', 'courier', 'staff']);
  assert.ok(!team.people.some((x) => x.id === winner.id) && !JSON.stringify(team).includes('5M2X'));
});

test('statistika va botni sozlash', async () => {
  const { body: s } = await A('GET', '/admin/stats');
  assert.equal(s.days.length, 14);
  assert.ok(s.today.revenue > 0 && s.top.length > 0);
  const r = await fetch(`${BASE}/api/setup`, { method: 'POST', headers: { 'x-setup-secret': 'local-secret' } });
  assert.deepEqual(await r.json(), { bot: 'local_test_bot', url: 'https://local.test', name: 'Moloko Myod Vobkent', photo: 'brendda rasm yoʻq', admins: 2 });
  assert.ok((await calls()).some((c) => c.method === 'setWebhook' && c.body.url === 'https://local.test/api/bot'));
});

test('turlari bor mahsulot: narxni tanlangan tur belgilaydi', async () => {
  const [cat] = (await A('GET', '/admin/catalog')).body.categories;
  const ice = {
    categoryId: cat.id, name: 'Muzqaymoq', description: '', price: 1, oldPrice: 99000, unit: '', image: null, available: true, popular: false,
    options: [{ name: 'Katta', price: 20000 }, { name: 'Kichik', price: 12000 }],
  };
  assert.match((await A('POST', '/admin/products', { ...ice, options: [ice.options[0], { name: 'katta', price: 5 }] })).body.error, /bir xil/);
  assert.match((await A('POST', '/admin/products', { ...ice, options: [{ name: ' ', price: 5 }] })).body.error, /nom yozing/);
  const { id } = (await A('POST', '/admin/products', ice)).body;
  const eater = client({ id: 7_700_000_001, first_name: 'Lola' });
  const p2 = (await eater('GET', '/bootstrap')).body.products.find((x) => x.id === id);
  assert.deepEqual([p2.price, p2.oldPrice, p2.options], [12000, null, ice.options], 'asosiy narx eng arzon turiniki');

  const buy = (items, expectedTotal) => eater('POST', '/orders', order({ items, expectedTotal }));
  assert.equal((await buy([{ productId: id, qty: 1 }], 12000)).body.code, 'stale', 'turi tanlanmagan');
  assert.match((await buy([{ productId: id, option: 'Ulkan', qty: 1 }], 12000)).body.error, /Muzqaymoq \(Ulkan\)/);
  assert.equal((await buy([{ productId: products[0].id, option: 'Katta', qty: 1 }], products[0].price)).body.code, 'stale', 'turi yoʻq mahsulot');
  assert.equal((await buy([{ productId: id, option: 'Katta', qty: 1 }, { productId: id, option: 'Katta', qty: 1 }], 40000)).status, 400);
  assert.equal((await buy([{ productId: id, option: 'Katta', qty: 1 }], 12000)).body.code, 'stale', 'arzon tur narxini yuborib boʻlmaydi');
  const ok = await buy([{ productId: id, option: 'Katta', qty: 1 }, { productId: id, option: 'Kichik', qty: 2 }], 44000);
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.body.items.map((i) => [i.name, i.option, i.price, i.qty]), [['Muzqaymoq', 'Katta', 20000, 1], ['Muzqaymoq', 'Kichik', 12000, 2]]);
  await wait(300);
  assert.match((await calls()).filter((c) => c.method === 'sendMessage').at(-1).body.text, /• Muzqaymoq \(Kichik\) × 2/);
  await eater('POST', `/orders/${ok.body.id}/cancel`);
  await A('DELETE', `/admin/products/${id}`);
});
