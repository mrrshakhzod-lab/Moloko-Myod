// Mijoz va admin yo'lini haqiqiy brauzerda bosib chiqadi. API testdan keyin ishga tushiriladi.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { client, phone } from './helpers.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.SHOTS ?? '.local/shots';
const buyer = { id: 9_000_000_000 + Math.floor(Math.random() * 1e8), first_name: 'Madina', username: 'madina' };
const adminUser = { id: 4_000_000_000 + Math.floor(Math.random() * 1e8), first_name: 'Shahzod', username: 'egasi' };
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const noOverflow = async (page, where) => {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, ...[...document.querySelectorAll('.page:not([hidden])')].flatMap((p) => [p.scrollWidth, p.clientWidth])]);
  for (let i = 0; i < w.length; i += 2) assert.ok(w[i] <= w[i + 1], `${where}: yonga chiqib ketgan ${w}`);
};

async function buyerFlow() {
  const { page, errors } = await phone(browser, buyer);
  await page.waitForSelector('.card');
  await page.waitForTimeout(400);
  await page.getByRole('heading', { name: 'Moloko Myod Vobkent' }).waitFor();
  assert.equal(await page.title(), 'Moloko Myod Vobkent');
  await shot(page, '01-menyu');
  await noOverflow(page, 'menyu');
  await page.getByRole('button', { name: 'Pirojniylar' }).click();
  await page.waitForTimeout(900);
  await shot(page, '02-bolim');
  assert.equal(await page.locator('.chips [aria-current="true"]').innerText(), 'Pirojniylar');
  await page.getByRole('button', { name: 'Tiramisu: savatga qoʻshish' }).last().click();
  await page.getByRole('button', { name: 'Koʻpaytirish' }).last().click();
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole('searchbox').fill('asalli');
  await page.getByRole('button', { name: 'Asalli tort', exact: true }).click();
  await page.waitForTimeout(400);
  await shot(page, '03-mahsulot');
  await page.getByRole('button', { name: /Savatga qoʻshish/ }).click();
  await page.getByRole('button', { name: /Savatga oʻtish/ }).click();
  await page.getByPlaceholder('Promokod').fill('asal10');
  await page.getByRole('button', { name: 'Qoʻllash' }).click();
  await page.waitForSelector('.promo-on');
  await page.waitForTimeout(300);
  await shot(page, '04-savat');
  await page.getByRole('button', { name: /Rasmiylashtirish/ }).click();
  await page.getByRole('button', { name: /Buyurtma berish/ }).click();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.field-error').count(), 3, 'joy, manzil, telefon xatosi');
  await shot(page, '05-xatolar');
  await page.getByRole('button', { name: 'Xaritada joyni belgilash' }).click();
  await page.waitForTimeout(1800);
  await shot(page, '06-xarita');
  await page.getByRole('button', { name: 'Shu yerga yetkazish' }).click();
  await page.getByLabel('Manzil', { exact: true }).fill('Amir Temur koʻchasi, 12-uy');
  await page.getByLabel('Telefon').fill('+998 90 765 43 21');
  await page.getByRole('radio', { name: 'Karta' }).click();
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.page:not([hidden])').scrollTo(0, 0));
  await shot(page, '07-rasmiylashtirish');
  await noOverflow(page, 'rasmiylashtirish');
  await page.getByRole('button', { name: /Buyurtma berish/ }).click();
  await page.waitForSelector('.placed');
  await page.waitForTimeout(500);
  await shot(page, '08-karta-tolov');
  await page.locator('.pay-card input[type=file]').setInputFiles({ name: 'chek.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await page.waitForSelector('.pay-note');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('.page:not([hidden])').scrollTo(0, 900));
  await shot(page, '09-buyurtma');
  await noOverflow(page, 'buyurtma');
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await page.getByRole('button', { name: /^Kafe/ }).click();
  await page.waitForTimeout(500);
  await shot(page, '10-kafe');
  return { page, errors };
}

async function adminFlow() {
  const { page, errors } = await phone(browser, adminUser, { path: '/?admin=home' });
  await page.getByLabel('Kirish kodi').fill('XATO-KOD-1');
  await page.getByRole('button', { name: 'Kirish' }).click();
  await page.waitForSelector('text=Yana 4 ta urinish qoldi');
  await noOverflow(page, 'kod oynasi');
  await shot(page, '19-kod');
  await page.getByLabel('Kirish kodi').fill('asal-7k4q-92');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.view .title');
  await page.waitForTimeout(700);
  await shot(page, '20-admin-buyurtma');
  await page.getByRole('radio', { name: 'Menyu' }).click();
  await page.getByRole('button', { name: 'Shirinlik qoʻshish' }).click();
  await page.locator('.image-drop input').setInputFiles({ name: 'tort.png', mimeType: 'image/png', buffer: await page.screenshot() });
  await page.waitForSelector('.image-drop img');
  await page.getByLabel('Nomi', { exact: true }).fill('Pista tort');
  await page.getByLabel('Narxi', { exact: true }).fill('210000');
  await page.getByLabel(/Ogʻirligi/).fill('1 kg');
  await page.getByLabel(/Eski narxi/).fill('240000');
  await page.waitForTimeout(300);
  await shot(page, '21-mahsulot-forma');
  await noOverflow(page, 'mahsulot formasi');
  await page.getByRole('button', { name: 'Saqlash' }).click();
  await page.waitForSelector('text=Pista tort');
  await page.waitForTimeout(400);
  await shot(page, '22-admin-menyu');
  await page.getByRole('radio', { name: 'Savdo' }).click();
  await page.waitForSelector('.chart');
  await page.waitForTimeout(300);
  await shot(page, '23-savdo');
  await page.getByRole('radio', { name: 'Yana' }).click();
  await page.waitForTimeout(200);
  await shot(page, '24-yana');
  await page.getByRole('button', { name: /Promokodlar/ }).click();
  await page.getByRole('button', { name: /Promokod qoʻshish/ }).click();
  await page.waitForTimeout(400);
  await shot(page, '25-promokod');
  await page.getByRole('button', { name: 'Yopish' }).click();
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await page.getByRole('button', { name: /^Xodimlar/ }).click();
  await page.waitForSelector('text=Shahzod (siz)');
  await page.waitForTimeout(400);
  await noOverflow(page, 'adminlar');
  await shot(page, '28-adminlar');
  // Kuryer va xodim kodlari panelda yaratiladi, ular shu kod bilan kiradi.
  const codes = {};
  for (const [key, name, screen] of [['staff', /^Xodim kodini/, null], ['courier', /^Kuryer kodini/, '29-yangi-kod']]) {
    await page.getByRole('button', { name }).click();
    await page.waitForTimeout(400);
    if (screen) await shot(page, screen);
    await page.getByRole('button', { name: 'Saqlash' }).click();
    codes[key] = await page.locator('.big-code').innerText();
    if (screen) await shot(page, '29b-kod-tayyor');
    await page.getByRole('button', { name: 'Yopish' }).click();
  }
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await page.getByRole('button', { name: /Kafe maʼlumotlari/ }).first().click();
  await page.waitForTimeout(500);
  await noOverflow(page, 'sozlamalar');
  await page.evaluate(() => document.querySelector('.page:not([hidden])').scrollTo(0, 760));
  await page.waitForTimeout(200);
  await shot(page, '26-sozlama');
  return { page, errors, codes };
}

const [b, a] = await Promise.all([buyerFlow(), adminFlow()]);
// Admin mijozning yangi buyurtmasini ko'radi va qabul qiladi.
await a.page.getByRole('button', { name: 'Orqaga' }).click();
await a.page.getByRole('radio', { name: 'Buyurtma' }).click();
await a.page.getByRole('button', { name: /Madina/ }).last().click();
await a.page.waitForSelector('.receipt');
await a.page.waitForTimeout(400);
await a.page.evaluate(() => document.querySelector('.page:not([hidden])').scrollTo(0, 0));
await shot(a.page, '27-admin-buyurtma');
await a.page.getByRole('button', { name: 'Pul tushdi' }).click();
await a.page.getByRole('button', { name: 'Qabul qilish' }).click();
await a.page.waitForSelector('text=Tayyorlashni boshlash');
const mine = (await client(buyer)('GET', '/orders')).body[0];
assert.deepEqual([mine.status, mine.paymentStatus], ['accepted', 'paid']);

async function signIn(user, code, title) {
  const w = await phone(browser, user, { path: '/?admin=home' });
  await w.page.getByLabel('Kirish kodi').fill(code);
  await w.page.getByRole('button', { name: 'Kirish' }).click();
  await w.page.getByRole('heading', { name: title }).waitFor();
  return w;
}
// Xodim tayyorlashni boshlaydi, kuryer olib yetkazadi.
const staff = await signIn({ id: 3_500_000_000 + Math.floor(Math.random() * 1e8), first_name: 'Nodira' }, a.codes.staff, 'Xodim');
await staff.page.getByRole('radio', { name: 'Shirinliklar' }).click();
const eclair = staff.page.getByRole('switch', { name: 'Ekler: sotuvda bor' });
await staff.page.waitForTimeout(300);
await staff.page.locator('.toggle', { has: eclair }).click();
await staff.page.waitForSelector('text=Tugagan');
await shot(staff.page, '33-xodim-mahsulot');
await noOverflow(staff.page, 'xodim');
await staff.page.waitForFunction(() => !document.querySelector('.toggle input:disabled'));
await staff.page.locator('.toggle', { has: eclair }).click();
await staff.page.getByRole('radio', { name: 'Buyurtmalar' }).click();
await staff.page.getByRole('button', { name: 'Jarayonda' }).click();
await staff.page.waitForSelector('text=Madina');
await shot(staff.page, '32-xodim');
await staff.page.getByRole('button', { name: /Madina/ }).last().click();
await staff.page.getByRole('button', { name: 'Tayyorlashni boshlash' }).click();
await staff.page.waitForSelector('text=Kuryerga berildi');

// Naqd pulli yana bitta yetkazish: kuryer qancha olish va qaytimni ko'radi.
const cashBuyer = client({ id: 9_300_000_000 + Math.floor(Math.random() * 1e8), first_name: 'Sardor' });
const tort = (await cashBuyer('GET', '/bootstrap')).body.products.find((p) => p.name === 'Napoleon');
const cash = await cashBuyer('POST', '/orders', {
  clientKey: crypto.randomUUID(), type: 'delivery', items: [{ productId: tort.id, qty: 1 }], promoCode: null, customerName: 'Sardor',
  phone: '+998931112233', comment: 'Eshik oldida kutaman', paymentMethod: 'cash', changeFrom: 200000, expectedTotal: tort.price + 10000,
  address: 'Navoiy koʻchasi, 30', details: '2-podyezd, 5-qavat', lat: 41.325, lng: 69.255,
});
assert.equal(cash.status, 201, JSON.stringify(cash.body));
for (const [from, to] of [['new', 'accepted'], ['accepted', 'preparing']])
  await client(adminUser)('POST', `/cafe/orders/${cash.body.id}/status`, { from, to });

const courierUser = { id: 3_700_000_000 + Math.floor(Math.random() * 1e8), first_name: 'Aziz' };
const courier = await signIn(courierUser, a.codes.courier, 'Kuryer');
const card = courier.page.locator('.delivery', { hasText: 'Madina' });
await card.waitFor();
assert.match(await courier.page.locator('.delivery', { hasText: 'Sardor' }).locator('.delivery-pay').innerText(), /175.000[^]*25.000/);
await courier.page.waitForTimeout(3300); // xabarcha yo'qolsin
await shot(courier.page, '34-kuryer');
await noOverflow(courier.page, 'kuryer');
await card.getByRole('button', { name: 'Oldim, yoʻlga chiqdim' }).click();
await card.getByRole('button', { name: 'Yetkazildi' }).waitFor();
await shot(courier.page, '35-kuryer-yolda');
// Ilovani qayta ochsa, kod so'ramaydi va ish oynasidan boshlanadi.
const again = await phone(browser, courierUser, { width: 320, height: 640, scheme: 'dark' });
await again.page.locator('.delivery', { hasText: 'Madina' }).waitFor();
await again.page.waitForTimeout(400);
await noOverflow(again.page, 'kuryer 320px');
await shot(again.page, '36-kuryer-kichik');
await card.getByRole('button', { name: 'Yetkazildi' }).click();
await card.waitFor({ state: 'detached' });
await courier.page.waitForSelector('text=1 ta');
assert.equal((await client(buyer)('GET', '/orders')).body[0].status, 'done');
await courier.page.getByRole('button', { name: 'Oynadan chiqish' }).click();
await courier.page.waitForSelector('.card');
await courier.page.getByRole('button', { name: 'Kuryer', exact: true }).waitFor({ state: 'detached' });

const dark = await phone(browser, buyer, { scheme: 'dark' });
await dark.page.waitForSelector('.card');
await dark.page.waitForTimeout(400);
await shot(dark.page, '30-qorongi');
// Yangi Telegram: o'zimizning «Orqaga» o'rniga Telegram tugmasi ishlaydi.
const modern = await phone(browser, buyer, { version: '9.1' });
await modern.page.getByRole('button', { name: 'Napoleon', exact: true }).first().click();
await modern.page.waitForSelector('.product-body');
assert.equal(await modern.page.locator('.back').count(), 0);
assert.equal(await modern.page.evaluate(() => Telegram.WebApp.BackButton.isVisible), true);
await modern.page.evaluate(() => Telegram.WebView.receiveEvent('back_button_pressed'));
await modern.page.waitForSelector('.product-body', { state: 'detached' });
const small = await phone(browser, buyer, { width: 320, height: 640 });
await small.page.waitForSelector('.card');
await noOverflow(small.page, '320px');
await shot(small.page, '31-kichik');
const web = await phone(browser, null);
await web.page.waitForSelector('.card');
assert.deepEqual([...b.errors, ...a.errors, ...staff.errors, ...courier.errors, ...again.errors, ...dark.errors, ...small.errors, ...modern.errors, ...web.errors], []);
await browser.close();
console.log('UI: hammasi oʻtdi');
