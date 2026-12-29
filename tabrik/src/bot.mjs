// Egasining boti: chek keladi, bitta tugma bilan tasdiqlanadi; karta va narxlar ham shu yerda.
import { randomBytes, scryptSync } from 'node:crypto';
import { EXTRAS, PRICES, money } from '../public/catalog.js';
import { UserError, getConfig, getOrder, sales, settle } from './orders.mjs';
import { esc, hmac, loadToken, safeEqual, saveToken, tg } from './telegram.mjs';

const hashCode = (code, salt) => scryptSync(code.toUpperCase().replace(/[\s-]/g, ''), salt, 32).toString('hex');
const NAMES = { asos: 'Asosiy tabriknoma', hammasi: 'Hammasi birga', ...Object.fromEntries(EXTRAS.map((x) => [x.id, x.name])) };
const MENU = { keyboard: [['💳 Karta', '💰 Narxlar'], ['📊 Savdo', '🔗 Havola'], ['❓ Qoʻllanma', '⏸ Toʻxtatish / davom']], resize_keyboard: true, is_persistent: true };
const GUIDE = `<b>Bir kunlik ishingiz, 4 qadam</b>

<b>1.</b> 🔗 <b>Havola</b>ni bosing va saytni tanishlarga, guruhlarga tarqating.
<b>2.</b> Mijoz tabrik yasab, kartangizga pul oʻtkazadi. Chek shu yerga keladi.
<b>3.</b> Bank ilovangizni oching. Xabardagi summa (masalan 35 013 soʻm) <b>aynan oʻzi</b> tushganmi?
<b>4.</b> Tushgan boʻlsa: ✅ <b>Pul tushdi, ochilsin</b>. Tushmagan boʻlsa: ❌ <b>Pul tushmadi</b>. Qolganini sayt oʻzi qiladi.

<b>Tugmalar</b>
💳 Karta: pul tushadigan kartani almashtirish
💰 Narxlar: narxni oʻzgartirish
📊 Savdo: bugun va jami nechta sotilgani
⏸ Toʻxtatish: uxlaganda yoki band boʻlganda buyurtmani yopib turish`;
const groups = (n) => n.replace(/(\d{4})(?=\d)/g, '$1 ');

export const webhookSecret = (token) => hmac(token, 'webhook').toString('hex');
export const previewKey = (id) => hmac(process.env.SETUP_SECRET ?? '', `koʻrish:${id}`).toString('base64url').slice(0, 22);

export async function setupBot(store, origin, newToken, code) {
  if (newToken) {
    if (!/^\d+:[\w-]{20,}$/.test(newToken)) throw new UserError('Bu bot tokeniga oʻxshamaydi');
    await tg(newToken, 'getMe').catch(() => {
      throw new UserError('Telegram bu tokenni qabul qilmadi');
    });
    await saveToken(store, newToken);
  }
  if (code) {
    if (code.replace(/[\s-]/g, '').length < 8) throw new UserError('Kod kamida 8 ta belgi boʻlsin');
    const salt = randomBytes(16).toString('hex');
    await store.set('config', { ...(await getConfig(store)), code: { salt, hash: hashCode(code, salt) } });
  }
  const token = await loadToken(store);
  if (!token) throw new UserError('Bot tokeni kiritilmagan');
  const me = await tg(token, 'getMe');
  const rasm = await dress(token, me.id, origin);
  await tg(token, 'setWebhook', { url: `${origin}/api/bot`, secret_token: webhookSecret(token), allowed_updates: ['message', 'callback_query'] });
  const c = await getConfig(store);
  return { bot: me.username, admins: c.admins.length, karta: Boolean(c.card), kod: Boolean(c.code), rasm };
}

/** Bot nomi, tavsifi va rasmi. Egasi rasm qo'ygan bo'lsa tegilmaydi; bittasi xato bersa ham bot ishlayveradi. */
async function dress(token, botId, origin) {
  const texts = await Promise.allSettled([
    tg(token, 'setMyName', { name: 'Tabriknoma' }),
    tg(token, 'setMyDescription', { description: 'Tabriknoma egasi uchun bot: cheklar, savdo, karta va narxlar.\n\nBoshlash uchun pastdagi tugmani bosing va kirish kodingizni yozing.' }),
    tg(token, 'setMyShortDescription', { short_description: 'Tabriknoma egasi uchun boshqaruv boti' }),
    tg(token, 'setMyCommands', { commands: [{ command: 'start', description: 'Boshlash va qoʻllanma' }] }),
  ]);
  for (const t of texts) if (t.status === 'rejected') console.error('bot tavsifi:', String(t.reason));
  try {
    if ((await tg(token, 'getUserProfilePhotos', { user_id: botId, limit: 1 })).total_count > 0) return 'avvaldan bor';
    const file = await fetch(`${origin}/og/bot.jpg`, { signal: AbortSignal.timeout(8000) });
    if (!file.ok) return 'rasm topilmadi';
    const form = new FormData();
    form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://rasm' }));
    form.set('rasm', new Blob([await file.arrayBuffer()], { type: 'image/jpeg' }), 'bot.jpg');
    await tg(token, 'setMyProfilePhoto', form);
    return 'qoʻyildi';
  } catch (e) {
    console.error('bot rasmi:', String(e));
    return String(e);
  }
}

const verdictButtons = (o, origin) => ({
  inline_keyboard: [
    ...(o.status === 'ochiq'
      ? [[{ text: '↩️ Xato bosdim, yopib qoʻy', callback_data: `rad:${o.id}` }]]
      : [[{ text: '✅ Pul tushdi, ochilsin', callback_data: `ochiq:${o.id}` }], ...(o.status === 'rad' ? [] : [[{ text: '❌ Pul tushmadi', callback_data: `rad:${o.id}` }]])]),
    [{ text: '👁 Tabrikni koʻrish', url: `${origin}/t/${o.id}?k=${previewKey(o.id)}` }],
  ],
});

function orderText(o) {
  const head = { tekshiruv: '💌 <b>Yangi buyurtma</b>', ochiq: '✅ <b>Tasdiqlandi, tabrik ochildi</b>', rad: '❌ <b>Pul tushmagan deb belgilandi</b>' }[o.status];
  return [
    head,
    '',
    `Summa: <b>${money(o.amount)}</b>`,
    `Kimdan: ${esc(o.card.from)}`,
    `Kimga: ${esc(o.card.to)}`,
    `Ichida: ${['Asosiy', ...o.extras.map((x) => NAMES[x])].join(', ')}`,
    ...(o.status === 'tekshiruv' ? ['', '<b>Nima qilasiz?</b>', '1. Bank ilovangizni oching.', `2. <b>Aynan ${money(o.amount)}</b> tushganini koʻring. Chekning oʻziga ishonmang, uni yasash oson.`, '3. Pastdagi tugmani bosing.'] : []),
  ].join('\n');
}

/** Chek kelganda hamma adminga xabar. Bittasiga ham yetmasa, mijoz «yuborildi» degan yolg'on javob olmasin. */
export async function notifyReceipt(store, origin, o, file) {
  const token = await loadToken(store);
  const { admins } = await getConfig(store);
  if (!token || !admins.length) throw new UserError('Hozir chekni qabul qilib boʻlmadi, birozdan keyin urinib koʻring', 503);
  const caption = orderText(o);
  const sent = await Promise.allSettled(admins.map((chat) => {
    if (!file) return tg(token, 'sendMessage', { chat_id: chat, text: `${caption}\n\n<i>Mijoz chek yubormadi.</i>`, parse_mode: 'HTML', reply_markup: verdictButtons(o, origin) });
    const form = new FormData();
    form.set('chat_id', String(chat));
    form.set('caption', caption);
    form.set('parse_mode', 'HTML');
    form.set('reply_markup', JSON.stringify(verdictButtons(o, origin)));
    form.set('photo', new Blob([file.bytes], { type: file.type }), 'chek.jpg');
    return tg(token, 'sendPhoto', form);
  }));
  for (const s of sent) if (s.status === 'rejected') console.error('xabar:', String(s.reason));
  if (sent.every((s) => s.status === 'rejected')) throw new UserError('Hozir chekni yuborib boʻlmadi, birozdan keyin urinib koʻring', 503);
}

async function login(store, from, text) {
  const c = await getConfig(store);
  const key = `urinish/${from.id}`;
  const tries = ((await store.get(key)) ?? []).filter((t) => Date.now() - t < 3_600_000);
  if (tries.length >= 5) return 'Juda koʻp xato urinish. 1 soatdan keyin yozing.';
  if (!c.code || !safeEqual(hashCode(text, c.code.salt), c.code.hash)) {
    await store.set(key, [...tries, Date.now()]);
    return 'Kod notoʻgʻri.';
  }
  await store.del(key);
  await store.set('config', { ...c, admins: [...new Set([...c.admins, from.id])] });
  return null;
}

/** Raqam 16 xona va Luhn tekshiruvidan o'tsa, xato terilgan karta saqlanib qolmaydi. */
export function parseCard(text) {
  const m = text.match(/^\s*((?:\d[\s-]*){16})([\s\S]*)$/);
  if (!m) return null;
  const number = m[1].replace(/\D/g, '');
  const sum = [...number].reverse().reduce((n, d, i) => n + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : +d), 0);
  const owner = m[2].replace(/\s+/g, ' ').trim().slice(0, 40).toUpperCase();
  return { number, owner, valid: sum % 10 === 0 };
}

const priceButtons = (prices) => ({
  inline_keyboard: Object.keys(PRICES).map((id) => [{ text: `${NAMES[id]}: ${money(prices[id])}`, callback_data: `narx:${id}` }]),
});

export async function handleUpdate(store, origin, u) {
  const token = await loadToken(store);
  const q = u.callback_query;
  const from = q?.from ?? u.message?.from;
  if (!from || (u.message && u.message.chat.type !== 'private')) return;
  const say = (text, extra = {}) => tg(token, 'sendMessage', { chat_id: from.id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });
  const c = await getConfig(store);
  const admin = c.admins.includes(from.id);

  if (q) {
    if (!admin) return tg(token, 'answerCallbackQuery', { callback_query_id: q.id });
    const [action, arg] = (q.data ?? '').split(':');
    let answer = '';
    if (action === 'ochiq' || action === 'rad') {
      const o = await settle(store, (await getOrder(store, arg)).id, action);
      answer = action === 'ochiq' ? 'Tabrik ochildi' : 'Mijozga toʻlov topilmadi deyiladi';
      const edit = { chat_id: from.id, message_id: q.message.message_id, parse_mode: 'HTML', reply_markup: verdictButtons(o, origin) };
      await (q.message.photo
        ? tg(token, 'editMessageCaption', { ...edit, caption: orderText(o) })
        : tg(token, 'editMessageText', { ...edit, text: orderText(o) })
      ).catch((e) => console.error('tahrir:', String(e)));
    } else if (action === 'narx' && arg in PRICES) {
      await store.set(`holat/${from.id}`, { wait: 'narx', id: arg });
      await say(`<b>${NAMES[arg]}</b> hozir ${money(c.prices[arg])}.\n\nYangi narxni soʻmda yozing, masalan: <code>${c.prices[arg] + 5000}</code>`);
    }
    return tg(token, 'answerCallbackQuery', { callback_query_id: q.id, text: answer });
  }

  const text = (u.message.text ?? '').trim();
  if (!admin) {
    if (!text || text.startsWith('/')) return say('Assalomu alaykum! Bu bot Tabriknoma egasi uchun.\n\nKirish kodingizni shu yerga yozing.');
    const fail = await login(store, from, text);
    if (fail) return say(fail);
    return say(
      c.card ? `Xush kelibsiz! Karta kiritilgan, buyurtma olishingiz mumkin.\n\n${GUIDE}` : 'Xush kelibsiz! 1 qadam qoldi: pul tushadigan kartangizni kiriting.\n\nPastdagi <b>💳 Karta</b> tugmasini bosing.',
      { reply_markup: MENU },
    );
  }

  const state = await store.get(`holat/${from.id}`);
  const done = () => store.del(`holat/${from.id}`);
  if (text === '/start') {
    await done();
    return say(c.card ? GUIDE : 'Boshlash uchun pastdagi <b>💳 Karta</b> tugmasini bosib, kartangizni kiriting.', { reply_markup: MENU });
  }
  if (text === '❓ Qoʻllanma') {
    await done();
    return say(GUIDE, { reply_markup: MENU });
  }
  if (text === '💳 Karta') {
    await store.set(`holat/${from.id}`, { wait: 'karta' });
    const now = c.card ? `Hozirgi karta: <code>${groups(c.card.number)}</code> ${esc(c.card.owner)}\n\n` : '';
    return say(`${now}Karta raqami va egasining ismini bitta xabarda yozing, masalan:\n<code>8600 1234 5678 9012 ALIYEV VALI</code>\n\nFaqat raqam va ism. SMS kod va muddatini hech kimga yozmang.`);
  }
  if (text === '💰 Narxlar') {
    await done();
    return say('Qaysi narxni almashtirasiz?', { reply_markup: priceButtons(c.prices) });
  }
  if (text === '📊 Savdo') {
    await done();
    const s = await sales(store);
    return say(`Bugun: <b>${s.today.count} ta</b>, ${money(s.today.total)}\nJami: <b>${s.all.count} ta</b>, ${money(s.all.total)}`);
  }
  if (text === '🔗 Havola') {
    await done();
    return say(`Tarqatadigan havolangiz:\n${origin}\n\nBosib turib nusxalang yoki shu xabarni doʻstlaringizga yuboring.`);
  }
  if (text.startsWith('⏸')) {
    await done();
    await store.set('config', { ...c, paused: !c.paused });
    return say(c.paused ? '▶️ Buyurtma olish davom etadi.' : '⏸ Yangi buyurtma olinmaydi. Davom ettirish uchun shu tugmani yana bosing.');
  }
  if (state?.wait === 'karta') {
    const card = parseCard(text);
    if (!card) return say('Karta raqami 16 ta raqam boʻlishi kerak. Qaytadan yozing.');
    if (!card.valid) return say('Bu raqamda xato bor, bitta raqami adashgan. Kartaga qarab qaytadan yozing.');
    if (!card.owner) return say('Raqamdan keyin karta egasining ismini ham yozing. Mijoz pulni kimga oʻtkazayotganini koʻrishi kerak.');
    await store.set('config', { ...c, card: { number: card.number, owner: card.owner } });
    await done();
    return say(`✅ Saqlandi: <code>${groups(card.number)}</code> ${esc(card.owner)}\n\nRaqamni kartangiz bilan yana bir solishtiring: mijozlar shunga toʻlaydi.${c.card ? '' : `\n\n${GUIDE}`}`, { reply_markup: MENU });
  }
  if (state?.wait === 'narx') {
    const n = Number(text.replace(/[\s.,]|soʻm|so'm/g, ''));
    if (!Number.isInteger(n) || n < 1000 || n > 5_000_000) return say('1 000 dan 5 000 000 gacha butun son yozing.');
    await store.set('config', { ...c, prices: { ...c.prices, [state.id]: n } });
    await done();
    return say(`Saqlandi: ${NAMES[state.id]} ${money(n)}`);
  }
  return say('Pastdagi tugmalardan birini tanlang.', { reply_markup: MENU });
}
