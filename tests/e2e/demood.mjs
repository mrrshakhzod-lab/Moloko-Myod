// DE MOOD: turini tanlab buyurtma berish, oshxonaga borishi, panelda tur qo'shish.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { calls, client, phone, wait } from './helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.SHOTS ?? '.local/shots';
const id = () => 5_000_000_000 + Math.floor(Math.random() * 1e8);
const buyer = { id: id(), first_name: 'Madina', username: 'madina' };
const owner = { id: id(), first_name: 'Egasi' };
const browser = await chromium.launch();
const shot = (page, name, opt) => page.screenshot({ path: `${OUT}/demood-${name}.png`, ...opt });
const noOverflow = async (page, where) => {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('.page:not([hidden])')].flatMap((p) => [p.scrollWidth, p.clientWidth])]);
  for (let i = 0; i < w.length; i += 2) assert.ok(w[i] <= w[i + 1], `${where}: yonga chiqib ketgan ${w}`);
};

const O = client(owner);
const setup = (headers) => fetch('http://localhost:3000/api/setup', { method: 'POST', headers: { 'x-setup-secret': 'local-secret', ...headers } }).then((r) => r.json());
const first = await setup({ 'x-bot-token': '100:LOCAL_TEST_TOKEN_000000', 'x-admin-code': 'egasi-kodi-2027' });
assert.deepEqual([first.name, first.photo], ['DE MOOD Vobkent', 'qoʻyildi']);
assert.equal((await setup()).photo, 'avvaldan bor', 'egasi qoʻygan rasm almashib qolmasin');
const photos = (await calls()).filter((c) => c.method === 'setMyProfilePhoto');
assert.equal(photos.length, 1);
assert.ok(photos[0].body.multipart > 100_000, 'rasm fayli bilan ketsin');
assert.equal((await O('POST', '/login', { code: 'egasi-kodi-2027' })).status, 200);
const { products, categories, settings } = (await client(buyer)('GET', '/bootstrap')).body;
// Sinov kechasi ham o'tsin: kecha-kunduz ochiq
assert.equal((await O('PUT', '/admin/settings', { ...settings, openTime: '00:00', closeTime: '00:00' })).status, 200);
assert.equal(products.length, 59);
assert.equal(categories.length, 9);
for (const p of products) {
  const r = await fetch(`http://localhost:3000${p.image}`);
  assert.equal(r.headers.get('content-type'), 'image/webp', p.name);
}

const { page, errors } = await phone(browser, buyer);
await page.waitForSelector('.card');
await page.getByRole('heading', { name: 'DE MOOD Vobkent' }).waitFor();
await page.waitForTimeout(700);
await shot(page, '01-menyu');
await noOverflow(page, 'menyu');
// Ro'yxatda yengil, taom sahifasida katta va tiniq rasm (telefon ekrani 1100-1300 nuqta)
const width = (selector) => page.locator(selector).first().evaluate((img) => img.decode().then(() => img.naturalWidth));
assert.equal(await width('.card-photo img'), 560);
await page.locator('.card-link').first().click();
assert.ok((await width('.hero-photo > img')) >= 1200, 'katta rasm tiniq boʻlsin');
await page.waitForTimeout(500);
await shot(page, '01b-taom');
await page.getByRole('button', { name: 'Orqaga' }).click();
await page.getByRole('button', { name: 'Muzqaymoq' }).click();
await page.waitForTimeout(1200);
await shot(page, '02-muzqaymoq');
await page.getByRole('button', { name: 'Fakel: turini tanlash' }).click();
await page.getByText('Shokoladli', { exact: true }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Savatga qoʻshish/ }).click();
await page.getByRole('button', { name: 'Koʻpaytirish' }).last().click();
await page.getByText('Miks', { exact: true }).click();
await page.getByRole('button', { name: /Savatga qoʻshish/ }).click();
await shot(page, '03-tur-tanlash');
await page.getByRole('button', { name: /Savatga oʻtish/ }).click();
await page.waitForTimeout(400);
assert.deepEqual(await page.locator('.cart-info .muted').allInnerTexts(), ['Shokoladli', 'Miks']);
await page.reload();
await page.waitForSelector('.card');
await page.getByRole('button', { name: 'Pepperoni: savatga qoʻshish' }).first().click();
await page.locator('.cart-bar').click();
await page.waitForTimeout(500);
assert.equal(await page.locator('.page:not([hidden]) .cart-list li').count(), 3, 'sahifa yangilansa ham savat turlari bilan qoladi');
await shot(page, '04-savat');
await page.getByRole('button', { name: /Rasmiylashtirish/ }).click();
await page.getByText('Olib ketish', { exact: true }).click();
await page.getByLabel('Telefon').fill('+998 90 765 43 21');
await page.getByRole('button', { name: /Buyurtma berish/ }).click();
await page.waitForSelector('.placed');
await page.waitForTimeout(400);
await shot(page, '05-buyurtma');
const [order] = (await client(buyer)('GET', '/orders')).body;
assert.equal(order.total, 80000 + 3 * 8000);
await wait(300);
const kitchen = (await calls()).filter((c) => c.method === 'sendMessage' && c.body.chat_id === owner.id).at(-1).body.text;
assert.match(kitchen, /• Fakel \(Shokoladli\) × 2/);
assert.match(kitchen, /• Fakel \(Miks\) × 1/);

// Panel: pitsaga o'lcham qo'shish
const admin = await phone(browser, owner, { path: '/?admin=home' });
await admin.page.waitForSelector('.tabs');
await admin.page.waitForTimeout(700);
await shot(admin.page, '06-panel');
await admin.page.getByRole('radio', { name: 'Menyu' }).or(admin.page.getByRole('tab', { name: 'Menyu' })).first().click();
await admin.page.getByRole('button', { name: /^Margarita/ }).click();
const form = admin.page.locator('.page:not([hidden])');
await form.getByRole('button', { name: 'Tur qoʻshish' }).click();
await form.getByRole('textbox', { name: '1-tur' }).fill('30 sm');
await form.getByRole('button', { name: 'Tur qoʻshish' }).click();
await form.getByRole('textbox', { name: '2-tur' }).fill('40 sm');
await form.getByLabel('Narxi').nth(1).fill('75000');
await admin.page.waitForTimeout(300);
await form.getByRole('textbox', { name: '2-tur' }).scrollIntoViewIfNeeded();
await shot(admin.page, '07-tur-qoshish');
await noOverflow(admin.page, 'tahrirlash');
await form.getByRole('button', { name: 'Saqlash' }).click();
await admin.page.waitForTimeout(600);
const m = (await client(buyer)('GET', '/bootstrap')).body.products.find((p) => p.name === 'Margarita');
assert.deepEqual([m.price, m.options], [50000, [{ name: '30 sm', price: 50000 }, { name: '40 sm', price: 75000 }]]);
await page.reload();
await page.waitForSelector('.card');
await page.getByRole('searchbox').fill('margarita');
await page.waitForTimeout(400);
assert.match(await page.locator('.card .price').first().innerText(), /50.000.soʻmdan/);
await page.getByRole('button', { name: 'Margarita', exact: true }).click();
await page.getByText('40 sm', { exact: true }).click();
await page.waitForTimeout(400);
await shot(page, '08-olcham');

// Xodim va kuryer kodlari shu yerda yaratiladi, boshqa restoran nomi chiqib qolmasin
await admin.page.goto('http://localhost:3000/?admin=home');
await admin.page.waitForSelector('.tabs');
await admin.page.getByRole('radio', { name: 'Yana' }).or(admin.page.getByRole('tab', { name: 'Yana' })).first().click();
await admin.page.getByRole('button', { name: /^Xodimlar/ }).click();
for (const [button, start] of [[/^Admin kodini/, 'ADMIN-'], [/^Xodim kodini/, 'XODIM-'], [/^Kuryer kodini/, 'KURYER-']]) {
  await admin.page.getByRole('button', { name: button }).click();
  assert.ok((await admin.page.getByLabel('Yangi kod').inputValue()).startsWith(start));
  await admin.page.keyboard.press('Escape');
  await admin.page.waitForTimeout(400);
}
assert.doesNotMatch(await admin.page.locator('body').innerText(), /moloko|myod/i);

const dark = await phone(browser, { id: id(), first_name: 'Tun' }, { scheme: 'dark' });
await dark.page.waitForSelector('.card');
await dark.page.waitForTimeout(700);
await shot(dark.page, '09-tungi');
await shot(dark.page, '10-toliq', { fullPage: true });
assert.deepEqual([...errors, ...admin.errors, ...dark.errors], []);
await browser.close();
console.log('demood: hammasi oʻtdi');
