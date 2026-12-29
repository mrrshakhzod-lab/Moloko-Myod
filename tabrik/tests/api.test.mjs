import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { start } from '../scripts/local.mjs';
import { PRICES, total } from '../public/catalog.js';
import { pieces } from '../public/gaplar.js';
import { parseCard, webhookSecret } from '../src/bot.mjs';

const TOKEN = '123456:SINOV_sinov_SINOV_sinov_1234567';
const CODE = 'QOR-2027-TUN';
const CARD_NO = '8600 1234 5678 9012';
let S, ip = 0;
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const WAV = new TextEncoder().encode(`RIFF1234WAVE${'x'.repeat(200)}`);

const req = async (path, options = {}) => {
  const r = await fetch(S.base + path, { ...options, headers: { 'x-ip': `ip${ip}`, ...options.headers } });
  const text = await r.text();
  return { status: r.status, headers: r.headers, text, data: r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null };
};
const post = (path, body, headers) => req(path, { method: 'POST', body: body instanceof Uint8Array ? body : JSON.stringify(body), headers });
const CARD = { theme: 'tun', to: 'Dilnoza', from: 'Aziz', heading: 'Yangi yilingiz muborak!', text: 'Baxtli boʻling. Sogʻ boʻling!' };
const order = (more) => post('/api/buyurtma', { ...CARD, ...more });
const tg = (update, secret = webhookSecret(TOKEN)) => post('/api/bot', update, { 'x-telegram-bot-api-secret-token': secret });
const write = (from, text) => tg({ message: { from: { id: from }, chat: { id: from, type: 'private' }, text } });
const press = (from, data, photo = true) => tg({ callback_query: { id: 'q', from: { id: from }, data, message: { message_id: 7, ...(photo ? { photo: [] } : {}) } } });
const last = (method = 'sendMessage') => S.calls.filter((c) => c.method === method).at(-1)?.body;
const receipt = (id) => post(`/api/buyurtma/${id}/chek`, JPEG, { 'content-type': 'image/jpeg' });

before(async () => { S = await start(3191); });
after(() => S.stop());

test('narx: qoʻshimchalar qoʻshiladi, hammasi birga arzonroq', () => {
  assert.equal(total([], PRICES), 20000);
  assert.equal(total(['ovoz', 'musiqa'], PRICES), 35000);
  assert.equal(total(['ovoz', 'rasmlar', 'sovga', 'musiqa', 'savol', 'vaqt'], PRICES), 45000);
  assert.equal(total(['ovoz', 'rasmlar', 'sovga'], PRICES), 45000);
});

test('tilak gaplarga boʻlinadi, iqtibos ichida uzilmaydi', () => {
  assert.deepEqual(pieces('Onajon, «yetib oldingmi?» deysiz. Rahmat!\nSizni sogʻindim'), ['Onajon, «yetib oldingmi?» deysiz.', 'Rahmat!', 'Sizni sogʻindim']);
  assert.deepEqual(pieces('U dedi: «Boʻldi!» Keyin kuldi... Hazil.'), ['U dedi: «Boʻldi!»', 'Keyin kuldi...', 'Hazil.']);
  assert.equal(pieces('Bir. Ikki. Uch. Toʻrt. Besh. Olti. Yetti. Sakkiz.').length, 6);
  assert.deepEqual(pieces('nuqtasiz tilak'), ['nuqtasiz tilak']);
});

test('karta: xato raqam qabul qilinmaydi', () => {
  assert.deepEqual(parseCard(`${CARD_NO} Aliyev  Vali`), { number: '8600123456789012', owner: 'ALIYEV VALI', valid: true });
  assert.equal(parseCard('8600 1234 5678 9017 ALIYEV VALI').valid, false);
  assert.equal(parseCard('8600 1234 5678'), null);
  assert.equal(parseCard('8600123456789012').owner, '');
});

test('sozlanmaguncha buyurtma ham, sozlash ham yopiq', async () => {
  assert.equal((await req('/api/narxlar')).data.open, false);
  assert.equal((await order()).status, 503);
  assert.equal((await post('/api/setup', {}, { 'x-setup-secret': 'xato' })).status, 401);
  assert.equal((await post('/api/bot', {})).status, 401);
  const bad = await post('/api/setup', {}, { 'x-setup-secret': process.env.SETUP_SECRET, 'x-bot-token': '123456:YAROQSIZ_yaroqsiz_yaroqsiz' });
  assert.equal(bad.status, 400);
  const ok = await post('/api/setup', {}, { 'x-setup-secret': process.env.SETUP_SECRET, 'x-bot-token': TOKEN, 'x-admin-code': CODE });
  assert.deepEqual(ok.data, { bot: 'sinov_bot', admins: 0, karta: false, kod: true, rasm: 'qoʻyildi' });
  assert.ok(last('setMyProfilePhoto').rasm.size > 5000);
  assert.equal(last('setWebhook').url, `${S.base}/api/bot`);
  assert.ok(!JSON.stringify(await S.store.get('bot') ?? {}).includes(TOKEN), 'token ochiq saqlanmaydi');
  assert.equal((await tg({ message: {} }, 'xato')).status, 401);
});

test('egasi: kod bilan kiradi, kartani kiritadi, har qadamda yoʻl koʻrsatiladi', async () => {
  await write(1, '/start');
  assert.match(last().text, /Kirish kodingizni/);
  await write(1, 'XATO-KOD-1');
  assert.match(last().text, /notoʻgʻri/);
  await write(1, CODE.toLowerCase());
  assert.match(last().text, /💳 Karta/);
  await write(1, '💳 Karta');
  await write(1, '8600 1234 5678 9017 ALIYEV VALI');
  assert.match(last().text, /adashgan/);
  await write(1, CARD_NO);
  assert.match(last().text, /ismini ham/);
  await write(1, `${CARD_NO} Aliyev Vali`);
  assert.match(last().text, /Saqlandi[\s\S]*4 qadam/);
  assert.equal((await req('/api/narxlar')).data.open, true);
  await write(1, '❓ Qoʻllanma');
  assert.match(last().text, /Pul tushdi, ochilsin/);
});

test('begona: 5 xato koddan keyin toʻgʻri kod ham oʻtmaydi', async () => {
  for (let i = 0; i < 5; i++) await write(66, `xato${i}`);
  await write(66, CODE);
  assert.match(last().text, /1 soatdan keyin/);
  await write(66, '📊 Savdo');
  assert.match(last().text, /1 soatdan keyin/);
});

test('toʻliq yoʻl: buyurtma, chek, tasdiq, ochilish', async () => {
  const o = (await order()).data;
  assert.equal(o.status, 'tolov');
  assert.ok(o.amount > 20000 && o.amount < 20100);
  assert.deepEqual(o.payTo, { number: '8600123456789012', owner: 'ALIYEV VALI' });
  assert.deepEqual((await req(`/api/tabrik/${o.id}`)).data, { state: 'yopiq' });

  assert.equal((await receipt(o.id)).data.status, 'tekshiruv');
  const msg = last('sendPhoto');
  assert.match(msg.caption, /Nima qilasiz/);
  assert.ok(msg.photo.size > 0);
  const url = JSON.parse(msg.reply_markup).inline_keyboard.flat().find((b) => b.url).url;
  assert.equal((await req(`/api/tabrik/${o.id}${new URL(url).search}`)).data.state, 'ochiq', 'egasi toʻlovdan oldin koʻra oladi');

  await press(66, `ochiq:${o.id}`);
  assert.deepEqual((await req(`/api/tabrik/${o.id}`)).data, { state: 'yopiq' }, 'begona tasdiqlay olmaydi');
  await press(1, `ochiq:${o.id}`);
  await press(1, `ochiq:${o.id}`);
  const open = (await req(`/api/tabrik/${o.id}`)).data;
  assert.equal(open.state, 'ochiq');
  assert.equal(open.card.text, CARD.text);
  assert.equal((await req(`/api/buyurtma/${o.id}`)).data.payTo, null);
  await write(1, '📊 Savdo');
  assert.match(last().text, /Bugun: <b>1 ta/);

  const page = await req(`/t/${o.id}`);
  assert.match(page.text, /<title>Dilnoza, sizga tabrik bor<\/title>/);
  assert.match(page.text, /og\/tun\.jpg/);

  await press(1, `rad:${o.id}`);
  assert.equal((await req(`/api/tabrik/${o.id}`)).data.state, 'yopiq');
  await write(1, '📊 Savdo');
  assert.match(last().text, /Bugun: <b>0 ta/);
  assert.equal((await receipt(o.id)).data.status, 'tekshiruv', 'rad etilgach qayta yuborsa boʻladi');
});

test('har mijozga boshqa summa', async () => {
  const amounts = await Promise.all(Array.from({ length: 12 }, async () => (await order()).data.amount));
  assert.equal(new Set(amounts).size, 12);
});

test('narxni server hisoblaydi, media tekshiriladi', async () => {
  ip++;
  const photo = async () => (await post('/api/fayl/rasm', JPEG)).data.id;
  const [a, b, v] = [await photo(), await photo(), (await post('/api/fayl/ovoz', WAV)).data.id];
  const one = (await order({ photos: [a], amount: 1 })).data;
  assert.deepEqual(one.extras, []);
  const many = (await order({ photos: [a, b], voice: v, music: 'mayin' })).data;
  assert.deepEqual([...many.extras].sort(), ['musiqa', 'ovoz', 'rasmlar']);
  assert.ok(many.amount > 45000 && many.amount < 45100);
  assert.equal((await order({ photos: [v] })).status, 400, 'ovozni rasm oʻrniga qoʻyib boʻlmaydi');
  assert.equal((await order({ photos: ['../../config00000'] })).status, 400);
  assert.equal((await post('/api/fayl/rasm', new TextEncoder().encode('<script>'))).status, 400);
  assert.equal((await post('/api/fayl/__proto__', JPEG)).status, 400);
  const part = await req(`/api/fayl/${v}`, { headers: { range: 'bytes=0-3' } });
  assert.equal(part.status, 206);
  assert.equal(part.text, 'RIFF');
});

test('qulflar: vaqt va savol serverda, javob sizib chiqmaydi', async () => {
  ip++;
  const make = async (more) => {
    const { id } = (await order(more)).data;
    await receipt(id);
    await press(1, `ochiq:${id}`);
    return id;
  };
  const q = await make({ question: 'Qayerda koʻrishganmiz?', answer: 'Buxoro' });
  const asked = await req(`/api/tabrik/${q}`);
  assert.equal(asked.data.state, 'savol');
  assert.ok(!asked.text.includes('Buxoro') && !asked.text.includes('Baxtli'));
  assert.equal((await req(`/api/tabrik/${q}?javob=Toshkent`)).data.wrong, true);
  const right = await req(`/api/tabrik/${q}?javob=%20buxoro!`);
  assert.equal(right.data.state, 'ochiq');
  assert.ok(!right.text.includes('Buxoro'));
  const t = await make({ opensAt: new Date(Date.now() + 3_600_000).toISOString() });
  const early = await req(`/api/tabrik/${t}`);
  assert.equal(early.data.state, 'vaqt');
  assert.ok(!early.text.includes('Baxtli'));
});

test('xato maʼlumot va begona matn', async () => {
  ip++;
  for (const more of [{ to: '' }, { theme: 'yoq' }, { text: 'a'.repeat(701) }, { question: 'Savol' }, { opensAt: '2020-01-01' }, { to: 5 }, { photos: 'x' }]) assert.equal((await order(more)).status, 400, JSON.stringify(more));
  assert.equal((await req('/api/buyurtma/aaaaaaaaaaaaaaaa')).status, 404);
  assert.equal((await req('/t/aaaaaaaaaaaaaaaa')).status, 404);
  const { id } = (await order({ to: '"><script>alert(1)</script>' })).data;
  await receipt(id);
  assert.ok(!last('sendPhoto').caption.includes('<script>'));
  await press(1, `ochiq:${id}`);
  assert.ok(!(await req(`/t/${id}`)).text.includes('<script>alert'));
});

test('toʻxtatish va narx almashtirish', async () => {
  ip++;
  await write(1, '⏸ Toʻxtatish / davom');
  assert.equal((await order()).status, 503);
  await write(1, '⏸ Toʻxtatish / davom');
  await press(1, 'narx:asos', false);
  await write(1, '25 000 soʻm');
  assert.match(last().text, /25/);
  const { amount } = (await order()).data;
  assert.ok(amount > 25000 && amount < 25100);
});
