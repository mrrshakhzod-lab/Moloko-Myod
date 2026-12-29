// Brauzer sinovi: mijoz telefonda tabrik yasaydi, to'laydi, egasi tasdiqlaydi, qabul qiluvchi ochadi.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { start } from '../scripts/local.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = new URL('../../.local/tabrik/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const TOKEN = '123456:SINOV_sinov_SINOV_sinov_1234567';
const S = await start(3193);
const json = { 'content-type': 'application/json' };
await S.store.set('config', { card: { number: '8600123456789012', owner: 'ALIYEV VALI' }, admins: [1] });
await fetch(`${S.base}/api/setup`, { method: 'POST', headers: { 'x-setup-secret': process.env.SETUP_SECRET, 'x-bot-token': TOKEN } });
/** Sinovlar parallel yuradi: pochta band bo'lsa, tugma bosilgani keyingi olishda bajariladi. */
const approve = async (id) => {
  S.drop({ callback_query: { id: 'q', from: { id: 1 }, data: `ochiq:${id}`, message: { message_id: 5, photo: [] } } });
  while ((await S.store.get(`buyurtma/${id}`)).status !== 'ochiq') {
    await S.send();
    await new Promise((r) => setTimeout(r, 30));
  }
};
const make = async (card) => {
  const r = await fetch(`${S.base}/api/buyurtma`, { method: 'POST', headers: { ...json, 'x-ip': Math.random() }, body: JSON.stringify({ theme: 'tun', to: 'Dilnoza', from: 'Aziz', heading: 'Yangi yilingiz muborak!', text: 'Baxtli boʻling.', ...card }) });
  return (await r.json()).id;
};
const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

async function phone(size = { width: 390, height: 844 }, more = {}) {
  const c = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write', 'microphone'], ...more });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(String(e)));
  p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  return p;
}
const shot = (p, name) => p.screenshot({ path: `${SHOTS}ui-${name}.png` });
/** Hech narsa ekranning o'ng chetidan chiqmasin (bezaklar hisobmas). */
const fits = async (p, what) => {
  const out = await p.evaluate((width) => [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg, .scene, .candle, .window, .frame') && e.getBoundingClientRect().right > width + 0.6).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right - width)}px`), p.viewportSize().width);
  assert.deepEqual(out.slice(0, 5), [], `${what}: yonga chiqib ketgan`);
};
const clean = (p) => assert.deepEqual(p.errors, []);

async function wipe(p) {
  const { width, height } = p.viewportSize();
  await p.getByText('barmogʻingiz bilan arting').waitFor();
  await p.mouse.move(30, 60);
  await p.mouse.down();
  for (let y = 60, i = 0; y < height; y += 40, i++) await p.mouse.move(i % 2 ? 24 : width - 24, y, { steps: 10 });
  await p.mouse.up();
  await p.locator('#window').waitFor({ state: 'hidden' });
}
async function light(p) {
  const n = await p.locator('.candle').count();
  for (let i = 0; i < n; i++) await p.locator('.candle').nth(i).click();
  assert.equal(await p.locator('.lines p').count(), n);
  return n;
}

const cases = {
  async 'mijoz yasaydi, toʻlaydi, tabrik ochiladi'() {
    const p = await phone();
    await p.goto(S.base);
    await p.frameLocator('#demo').getByRole('button', { name: 'Derazani cherting' }).waitFor();
    await p.locator('.hero .cta').click();
    await p.locator('#next').click();
    assert.match(await p.locator('#error').textContent(), /Kimga/);
    await p.getByLabel('Kimga').fill('Dilnoza opa');
    await p.getByLabel('Kimdan').fill('Aziz');
    await p.locator('#next').click();
    await p.getByRole('button', { name: 'Onamga' }).click();
    await p.getByText('5 ta sham chiqadi').waitFor();
    await p.locator('#next').click();
    await p.getByText('Suzani').click();
    await p.locator('#next').click();
    const files = ['tun', 'muz'].map((t) => new URL(`../public/og/${t}.jpg`, import.meta.url).pathname);
    await p.locator('#photos input').setInputFiles(files);
    await p.getByText('Rasmlar albomi qoʻshildi').waitFor();
    assert.match(await p.locator('#total').textContent(), /30\s000/);
    await shot(p, '1-rasm');
    await p.locator('#next').click();
    const extra = (name) => p.locator('.extra', { hasText: name });
    await extra('Ovozli').locator('.switch').click();
    await p.locator('#next').click();
    assert.match(await p.locator('#error').textContent(), /Ovozingizni yozing/);
    await p.getByRole('button', { name: 'Yozishni boshlash' }).click();
    await p.getByText('Toʻxtatish, 2 soniya').click();
    await p.locator('.rec audio').waitFor();
    await extra('Sovgʻa').locator('.switch').click();
    await p.getByLabel('Quti ichida').fill('Kechki ovqat mendan');
    assert.match(await p.locator('#total').textContent(), /45\s000/);
    await p.locator('#next').click();
    await shot(p, '2-hisob');
    await p.locator('#see-big').click();
    const f = p.frameLocator('#viewer-box iframe');
    await f.getByRole('heading', { name: 'Dilnoza opa' }).waitFor();
    await shot(p, '3-korish');
    await p.locator('#viewer-close').click();
    await p.locator('#next').click();
    await p.getByText('3 qadam qoldi').waitFor();
    await fits(p, 'toʻlov');
    await p.screenshot({ path: `${SHOTS}ui-4-tolov.png`, fullPage: true });
    await p.setViewportSize({ width: 340, height: 700 });
    await fits(p, 'toʻlov, kichik telefon');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('.copy').first().click();
    assert.equal(await p.evaluate(() => navigator.clipboard.readText()), '8600123456789012');
    await p.reload();
    await p.getByText('3 qadam qoldi').waitFor();
    await p.locator('.upload input').setInputFiles(files[0]);
    await p.getByText('Tabrik tayyor!').waitFor(); // chekka ishonish yoqilgan: darrov ochiladi
    const id = p.url().split('/').pop();
    assert.ok(S.calls.some((c) => c.method === 'sendPhoto' && c.body.caption.includes('Dilnoza opa')));
    await shot(p, '6-tayyor');
    await p.goto(S.base);
    await p.locator('#mine').getByText('Dilnoza opa').waitFor();

    const q = await phone();
    await q.goto(`${S.base}/t/${id}`);
    assert.equal(await q.title(), 'Dilnoza opa, sizga tabrik bor');
    await q.getByRole('button', { name: 'Derazani cherting' }).click();
    await wipe(q);
    assert.equal(await light(q), 5);
    await q.locator('#after').waitFor();
    const pic = q.locator('.photos figure').first();
    await pic.scrollIntoViewIfNeeded();
    await q.waitForFunction(() => document.querySelector('.photos .clear img')?.naturalWidth > 0);
    await q.waitForTimeout(2900);
    await shot(q, '7-rasmlar');
    await q.locator('.player').scrollIntoViewIfNeeded();
    await q.locator('.player').click();
    await q.waitForFunction(() => document.querySelectorAll('.bars .on').length > 2);
    await shot(q, '8-ovoz');
    const box = q.locator('.box');
    await box.scrollIntoViewIfNeeded();
    const b = await box.boundingBox();
    await q.mouse.move(b.x + 60, b.y + 60);
    await q.mouse.down();
    await q.mouse.move(b.x + 215, b.y + 60, { steps: 12 });
    await q.mouse.up();
    await q.getByText('Kechki ovqat mendan').waitFor();
    await fits(q, 'tabrik');
    clean(p);
    clean(q);
  },

  async 'bosh sahifadagi namuna sahifani sakratmaydi'() {
    const p = await phone();
    await p.goto(S.base);
    await p.locator('.frame').evaluate((e) => scrollTo(0, e.offsetTop - 40));
    const y = await p.evaluate(() => scrollY);
    const f = p.frameLocator('#demo');
    assert.equal(await f.locator('#frost').evaluate((e) => getComputedStyle(e).touchAction), 'auto');
    await f.getByRole('button', { name: 'Derazani cherting' }).click();
    await f.getByRole('button', { name: 'Artmasdan ochish' }).click();
    for (let i = 0; i < 3; i++) await f.locator('.candle').nth(i).click();
    await p.waitForTimeout(1200);
    await shot(p, '15-namuna');
    await f.locator('#after').waitFor();
    // Quti kichik oynada pastda qolib ketmasin: tugma chiqadi, tegilmasa o'zi tushadi
    await f.getByText('Pastda sovgʻa bor').waitFor();
    await shot(p, '18-pastda');
    const inside = () => f.locator('.box').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; });
    for (let i = 0; !(await inside()); i++) { assert.ok(i < 60, 'quti koʻrinmadi'); await p.waitForTimeout(100); }
    await f.locator('#cue').waitFor({ state: 'hidden' });
    await p.waitForTimeout(500);
    await shot(p, '19-quti');
    const b = await f.locator('.box').boundingBox();
    await p.mouse.move(b.x + 80, b.y + 60);
    await p.mouse.down();
    await p.mouse.move(b.x + 230, b.y + 60, { steps: 8 });
    await p.mouse.up();
    await f.locator('.secret').waitFor();
    await p.waitForTimeout(2000);
    assert.ok(await f.locator('.secret').evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight), 'quti ichidagi yozuv koʻrinadi');
    await shot(p, '20-ochilgan');
    assert.equal(await p.evaluate(() => scrollY), y);
    clean(p);
  },

  async 'qirov yoʻqolib qolmaydi: yashirin oyna, uzilish, burilgan telefon'() {
    const p = await phone();
    await p.goto(S.base);
    const card = { theme: 'tun', to: 'Dilnoza', from: 'Aziz', heading: 'Salom', text: 'Bir.', photos: [] };
    // Oyna yashirin turganda ochiladi, keyin ko'rsatiladi
    await p.evaluate((data) => new Promise((ok) => {
      const f = Object.assign(document.createElement('iframe'), { id: 'sinov', src: '/karta.html' });
      f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99;display:none';
      addEventListener('message', (e) => {
        if (e.source !== f.contentWindow || e.data !== 'tayyor') return;
        f.contentWindow.postMessage({ card: data }, location.origin);
        setTimeout(() => ok(f.style.display = ''), 200);
      });
      document.body.append(f);
    }), card);
    const f = p.frameLocator('#sinov');
    const cover = () => f.locator('#frost').evaluate((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) n += d[i] > 100;
      return n / (d.length / 4);
    });
    const knock = f.getByRole('button', { name: 'Derazani cherting' });
    await knock.waitFor();
    assert.equal(await cover(), 1, 'yashirin ochilgan');
    await f.locator('#frost').evaluate((c) => (c.width = c.width)); // brauzer canvasni tozalab yuborgandek
    await knock.click();
    await f.getByText('barmogʻingiz bilan arting').waitFor();
    assert.equal(await cover(), 1, 'artishdan oldin yoʻqolgan');
    await p.mouse.move(60, 100);
    await p.mouse.down();
    await p.mouse.move(330, 300, { steps: 12 });
    await p.mouse.up();
    const wiped = await cover();
    assert.ok(wiped < 0.97 && wiped > 0.5, `artilgan joy: ${wiped}`);
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(300);
    assert.ok(await cover() > 0.97, 'burilgandan keyin');
    clean(p);
  },

  async 'Netlify belgisi tugmalarni yopmaydi'() {
    const p = await phone();
    const badge = (page) => page.evaluate(() => {
      const f = document.createElement('iframe');
      f.id = 'nl-badge-frame';
      f.style.cssText = 'position:fixed;bottom:0;right:0;border:0;width:201px;height:64px;z-index:2147483645;background:#132832';
      document.body.append(f);
    });
    const free = (sel) => p.locator(sel).evaluateAll((all) => all.every((e) => {
      const r = e.getBoundingClientRect();
      return [r.left + 4, r.right - 4].every((x) => document.elementFromPoint(x, r.bottom - 6)?.closest('button') === e);
    }));
    await p.goto(`${S.base}/#yasash`);
    await badge(p);
    assert.ok(await free('#next'), 'Davom tugmasi');
    const id = await make({ text: 'Bir. Ikki. Uch. Toʻrt. Besh. Olti.' });
    await approve(id);
    await p.goto(`${S.base}/t/${id}`);
    await badge(p);
    await p.getByRole('button', { name: 'Derazani cherting' }).click();
    await p.locator('#skip').waitFor();
    assert.ok(await free('#skip'), 'Artmasdan ochish tugmasi');
    await p.locator('#skip').click();
    await p.locator('#window').waitFor({ state: 'hidden' });
    assert.ok(await free('.candle'), 'shamlar');
    await shot(p, '16-belgi');
  },

  async 'savolli qulf'() {
    const id = await make({ question: 'Qayerda koʻrishganmiz?', answer: 'Buxoro', music: 'archa' });
    await approve(id);
    const p = await phone();
    await p.goto(`${S.base}/t/${id}`);
    await p.getByRole('button', { name: 'Derazani cherting' }).click();
    await p.getByLabel('Javobingiz').fill('Samarqand');
    await p.getByRole('button', { name: 'Javob berish' }).click();
    await p.getByText('Toʻgʻri kelmadi').waitFor();
    await shot(p, '9-savol');
    await p.getByLabel('Javobingiz').fill('buxoro');
    await p.getByRole('button', { name: 'Javob berish' }).click();
    await wipe(p);
    await p.locator('#mute').click();
    assert.equal(await p.locator('#mute').getAttribute('aria-pressed'), 'true');
    clean(p);
  },

  async 'vaqtli tabrik oʻzi ochiladi'() {
    const id = await make({ opensAt: new Date(Date.now() + 5000).toISOString() });
    await approve(id);
    const p = await phone();
    await p.goto(`${S.base}/t/${id}`);
    await p.getByText('soniya').waitFor();
    await shot(p, '10-sanoq');
    await p.getByRole('button', { name: 'Derazani cherting' }).waitFor();
    clean(p);
  },

  async 'eng uzun matn kichik telefonda ham sigʻadi'() {
    const gap = 'Yangi yilda dasturxoningizdan baraka, uyingizdan kulgi, yuragingizdan orzu arimasin va har bir kuningiz quvonchli xabar bilan boshlansin.';
    const id = await make({ to: 'Muhammadabdulloxon va Dilnozaxon opa', from: 'Shohruxmirzo Abdurahmonovlar oilasi', heading: 'Tugʻilgan kuningiz va yangi yilingiz bilan!', text: `${gap} ${gap} ${gap} ${gap} ${gap}`.slice(0, 699), theme: 'archa' });
    await approve(id);
    const p = await phone({ width: 320, height: 568 });
    await p.goto(`${S.base}/t/${id}`);
    await p.waitForTimeout(500);
    await shot(p, '11-uzun');
    await p.getByRole('button', { name: 'Derazani cherting' }).click();
    await wipe(p);
    await light(p);
    await p.waitForTimeout(1500);
    await shot(p, '12-uzun');
    await p.locator('#after').waitFor();
    await p.waitForTimeout(1500);
    await shot(p, '13-uzun');
    await fits(p, 'uzun matn');
    await p.goto(`${S.base}/#yasash`);
    await fits(p, 'yasash');
    clean(p);
  },

  async 'toʻlanmagan va notoʻgʻri havola'() {
    const p = await phone();
    await p.goto(`${S.base}/t/${await make({})}`);
    await p.getByText('Hali ochilmagan').waitFor();
    await p.goto(`${S.base}/t/aaaaaaaaaaaaaaaa`);
    await p.getByText('Tabrik ochilmadi').waitFor();
    await shot(p, '14-xato');
  },

  async 'artolmagan va harakatni oʻchirgan odam ham ocha oladi'() {
    const id = await make({ gift: 'Sovgʻa' });
    await approve(id);
    const p = await phone(undefined, { reducedMotion: 'reduce' });
    await p.goto(`${S.base}/t/${id}`);
    await p.getByRole('button', { name: 'Derazani cherting' }).focus();
    await p.keyboard.press('Enter');
    await p.getByRole('button', { name: 'Artmasdan ochish' }).click();
    await p.locator('.candle').first().focus();
    await p.keyboard.press('Enter');
    await p.getByRole('button', { name: 'Sovgʻani ochish' }).focus();
    await p.keyboard.press('Enter');
    await p.locator('.secret').waitFor();
    clean(p);
  },
};

/** Umumiy sozlamani o'zgartiradi, shuning uchun qolganlaridan keyin yuradi. */
const last = {
  async 'avto: pul tushsa, kutib turgan sahifada tabrik oʻzi ochiladi'() {
    await S.store.set('avto', { id: 'ulanish', user: 1, seen: 1 });
    const id = await make({ to: 'Jasur' });
    const { amount } = await (await fetch(`${S.base}/api/buyurtma/${id}`)).json();
    const p = await phone();
    await p.goto(`${S.base}/#tolov/${id}`);
    await p.getByText('Shu sahifada kutib turing').waitFor();
    await fits(p, 'avto toʻlov');
    await shot(p, '17-avto');
    const chek = await phone();
    await chek.goto(`${S.base}/#tolov/${id}`);
    await chek.locator('.upload input').setInputFiles(new URL('../public/og/muz.jpg', import.meta.url).pathname);
    await chek.getByText('Toʻlov tekshirilyapti').waitFor();
    await shot(chek, '5-kutish');
    // Xabarni hech kim olib kelmaydi: kutib turgan sahifaning o'zi so'rab oladi
    S.drop({ business_message: { message_id: 1, business_connection_id: 'ulanish', chat: { id: 5 }, from: { id: 5, is_bot: true, username: 'CardXabarBot' }, text: `Perevod na kartu\n➕ ${amount}.00 UZS\n💵 90 000.00 UZS` } });
    await Promise.all([p, chek].map((x) => x.getByText('Tabrik tayyor!').waitFor()));
    clean(p);
  },
};

const only = process.argv[2];
let bad = 0;
const runAll = (list) => Promise.all(Object.entries(list).filter(([n]) => !only || n.includes(only)).map(async ([name, run]) => {
  try {
    await run();
    console.log('✓', name);
  } catch (e) {
    bad++;
    console.log('✗', name, '\n ', String(e.stack ?? e).split('\n').slice(0, 9).join('\n  '));
  }
}));
await runAll(cases);
await runAll(last);
await browser.close();
S.stop();
console.log(bad ? `UI: ${bad} ta xato` : 'UI: hammasi oʻtdi');
process.exit(bad ? 1 : 0);
