// Egasining boti: chek keladi, bitta tugma bilan tasdiqlanadi; karta va narxlar ham shu yerda.
import { randomBytes, scryptSync } from 'node:crypto';
import { EXTRAS, PRICES, money } from '../public/catalog.js';
import { BANK_BOTS, bankBots, parseIncome } from './bank.mjs';
import { UserError, getConfig, getOrder, payMode, sales, settle, settleByAmount, unpaid } from './orders.mjs';
import { esc, hmac, loadToken, safeEqual, saveToken, tg } from './telegram.mjs';

const hashCode = (code, salt) => scryptSync(code.toUpperCase().replace(/[\s-]/g, ''), salt, 32).toString('hex');
const NAMES = { asos: 'Asosiy tabriknoma', hammasi: 'Hammasi birga', ...Object.fromEntries(EXTRAS.map((x) => [x.id, x.name])) };
const MENU = { keyboard: [['⚡ Avto', '📊 Savdo'], ['💳 Karta', '💰 Narxlar'], ['🔗 Havola', '❓ Qoʻllanma'], ['⏸ Toʻxtatish / davom']], resize_keyboard: true, is_persistent: true };
const GUIDE = `<b>Qarab oʻtirmaslik uchun</b>
⚡ <b>Avto</b> ni bosib, 3 qadamni bajaring. Shunda pul tushishi bilan tabrik oʻzi ochiladi.

<b>Ish qanday ketadi</b>

<b>1.</b> 🔗 <b>Havola</b>ni bosing va saytni tanishlarga, guruhlarga tarqating.
<b>2.</b> Mijoz tabrik yasab, kartangizga pul oʻtkazadi. Chek shu yerga keladi.
<b>3.</b> Avto yoqilgan boʻlsa, bot pulni oʻzi koʻrib, tabrikni ochadi. Yoqilmagan boʻlsa, tabrik chek kelishi bilan ochiladi.
<b>4.</b> Kuniga bir marta 📊 <b>Savdo</b> ni bosing: puli koʻrinmaganlari roʻyxati chiqadi. Bank ilovangiz bilan solishtiring.

<b>Tugmalar</b>
⚡ Avto: toʻlovni bot oʻzi tekshirishi
💳 Karta: pul tushadigan kartani almashtirish
💰 Narxlar: narxni oʻzgartirish
📊 Savdo: bugun va jami nechta sotilgani
⏸ Toʻxtatish: uxlaganda yoki band boʻlganda buyurtmani yopib turish

<i>Birinchi javobim 1 daqiqagacha kechikishi mumkin, keyingilari darrov keladi.</i>`;
const groups = (n) => n.replace(/(\d{4})(?=\d)/g, '$1 ');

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
  // Xabarlarni pochta.mjs olib keladi, webhook turgan bo'lsa Telegram ularni bermaydi
  await tg(token, 'deleteWebhook');
  const { pending_update_count: navbatda } = await tg(token, 'getWebhookInfo');
  const c = await getConfig(store);
  return { bot: me.username, admins: c.admins.length, karta: Boolean(c.card), kod: Boolean(c.code), rasm, avto: Boolean(me.can_connect_to_business), tekshiruv: await payMode(store), navbatda };
}

/** Bot nomi, tavsifi va rasmi. Egasi rasm qo'ygan bo'lsa tegilmaydi; bittasi xato bersa ham bot ishlayveradi. */
async function dress(token, botId, origin) {
  const texts = await Promise.allSettled([
    tg(token, 'setMyName', { name: 'Tabriknoma' }),
    tg(token, 'setMyDescription', { description: 'Tabriknoma egasi uchun bot: cheklar, savdo, karta va narxlar.\n\nBoshlash uchun pastdagi tugmani bosing va kirish kodingizni yozing. Birinchi javob 1 daqiqagacha kechikishi mumkin.' }),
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

const verdictButtons = (o, origin) => {
  const yes = [{ text: '✅ Pul tushdi, ochilsin', callback_data: `ochiq:${o.id}` }];
  const seen = [{ text: '✅ Pul tushgan', callback_data: `ochiq:${o.id}` }];
  const no = [{ text: '❌ Pul tushmagan, yopilsin', callback_data: `rad:${o.id}` }];
  const rows = o.status === 'ochiq' ? (o.paid ? [[{ text: '↩️ Xato bosdim, yopib qoʻy', callback_data: `rad:${o.id}` }]] : [no, seen]) : o.status === 'rad' ? [yes] : [yes, no];
  return { inline_keyboard: [...rows, [{ text: '👁 Tabrikni koʻrish', url: `${origin}/t/${o.id}?k=${previewKey(o.id)}` }]] };
};

function orderText(o, { how, used } = {}) {
  const sum = money(o.amount);
  const head = { tekshiruv: '💌 <b>Yangi buyurtma</b>', ochiq: o.paid ? '✅ <b>Tasdiqlandi, tabrik ochildi</b>' : '💌 <b>Yangi buyurtma, tabrik ochildi</b>', rad: '❌ <b>Pul tushmagan deb belgilandi, tabrik yopiq</b>' }[o.status];
  let todo = [];
  if (used) todo = ['⚠️ Bu chek rasmi avval ham yuborilgan, shuning uchun ochmadim. Bank ilovangizdan tekshiring.'];
  else if (o.status === 'ochiq' && !o.paid) todo = [`Shoshilmang: boʻsh vaqtingizda bank ilovangizda <b>aynan ${sum}</b> tushganini koʻring. Tushmagan boʻlsa, pastdagi ❌ ni bosing.`];
  else if (o.status === 'tekshiruv' && how === 'avto') todo = ['⚡ Hech narsa qilmang, pul tushsa oʻzim ochaman. 15 daqiqada ochilmasa, bank ilovangizni koʻrib, tugmani bosing.'];
  else if (o.status === 'tekshiruv') todo = ['<b>Nima qilasiz?</b>', '1. Bank ilovangizni oching.', `2. <b>Aynan ${sum}</b> tushganini koʻring. Chekning oʻziga ishonmang, uni yasash oson.`, '3. Pastdagi tugmani bosing.'];
  return [
    head,
    '',
    `Summa: <b>${sum}</b>`,
    `Kimdan: ${esc(o.card.from)}`,
    `Kimga: ${esc(o.card.to)}`,
    `Ichida: ${['Asosiy', ...o.extras.map((x) => NAMES[x])].join(', ')}`,
    ...(todo.length ? ['', ...todo] : []),
  ].join('\n');
}

/** Chek kelganda hamma adminga xabar. Bittasiga ham yetmasa, mijoz «yuborildi» degan yolg'on javob olmasin. */
export async function notifyReceipt(store, origin, o, file, about) {
  const token = await loadToken(store);
  const { admins } = await getConfig(store);
  if (!token || !admins.length) throw new UserError('Hozir chekni qabul qilib boʻlmadi, birozdan keyin urinib koʻring', 503);
  const caption = orderText(o, about);
  const quiet = about.how === 'avto' && !about.used;
  const sent = await Promise.allSettled(admins.map((chat) => {
    if (!file) return tg(token, 'sendMessage', { chat_id: chat, text: `${caption}\n\n<i>Mijoz chek yubormadi.</i>`, parse_mode: 'HTML', disable_notification: quiet, reply_markup: verdictButtons(o, origin) });
    const form = new FormData();
    form.set('chat_id', String(chat));
    form.set('caption', caption);
    form.set('parse_mode', 'HTML');
    form.set('disable_notification', String(quiet));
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

/* ---------- Avto: bank xabarini o'qib, o'zi tasdiqlash ---------- */

const html = { parse_mode: 'HTML', link_preview_options: { is_disabled: true } };

/** Egasi botni o'z Telegramiga uladi yoki uzdi. Begona odam ulasa e'tibor berilmaydi. */
async function onConnection(store, token, b) {
  const { admins, card } = await getConfig(store);
  if (!admins.includes(b.user.id)) return null;
  const old = await store.get('avto');
  if (!b.is_enabled) {
    if (old?.id === b.id) {
      await store.del('avto');
      await tg(token, 'sendMessage', { chat_id: b.user.id, text: '⚡ Avto uzildi. Yana ulash uchun ⚡ Avto ni bosing.', ...html });
    }
    return null;
  }
  const next = { ...(old?.user === b.user.id ? old : {}), id: b.id, user: b.user.id };
  await store.set('avto', next);
  if (old?.id !== b.id) await tg(token, 'sendMessage', { chat_id: b.user.id, text: connectedText(card), ...html });
  return next;
}
const connectedText = (card) => `⚡ <b>Ulandi! Bitta sinov qoldi.</b>\n\nKartangizga boshqa kartadan 1 000 soʻm oʻtkazing (doʻstingizdan soʻrasangiz ham boʻladi). ${bankBots(card?.number).map((b) => `@${b}`).join(' yoki ')} dan xabar kelishi bilan men shu yerda «oʻqidim» deb yozaman.`;

/** Ulangan chatlardan kelgan xabar. Faqat bank botlariniki o'qiladi, boshqa hech bir chat matni saqlanmaydi va qayd etilmaydi. */
async function onBankMessage(store, token, m) {
  const bank = m.from?.is_bot && BANK_BOTS[m.from.username?.toLowerCase()];
  if (!bank || m.chat.id !== m.from.id) return;
  let auto = await store.get('avto');
  if (auto?.id !== m.business_connection_id) auto = await onConnection(store, token, await tg(token, 'getBusinessConnection', { business_connection_id: m.business_connection_id }));
  if (!auto) return;
  const amount = parseIncome(m.text ?? m.caption);
  if (!amount) return;
  if (!auto.seen) await tg(token, 'sendMessage', { chat_id: auto.user, text: `✅ <b>Bank xabarini oʻqidim: +${money(amount)}</b>\n\nEndi toʻlovlarni oʻzim tekshiraman. Pul tushishi bilan tabrik oʻzi ochiladi, siz qarab oʻtirmaysiz.`, ...html });
  await store.set('avto', { ...auto, seen: Date.now() });
  const o = await settleByAmount(store, amount);
  if (o) await tg(token, 'sendMessage', { chat_id: auto.user, text: `⚡✅ <b>+${money(amount)}</b> tushdi, ${esc(o.card.to)} uchun tabrik oʻzi ochildi. Hech narsa qilish shart emas.`, ...html });
}

/** ⚡ Avto tugmasi: hozir qaysi qadamda turgan bo'lsa, faqat o'shani tushuntiradi. */
async function autoText(store, token, c) {
  const [me, auto, mode] = await Promise.all([tg(token, 'getMe'), store.get('avto'), payMode(store)]);
  const banks = bankBots(c.card?.number).map((b) => `@${b}`).join(' yoki ');
  const trust = mode === 'chek';
  const buttons = { reply_markup: { inline_keyboard: [[{ text: trust ? '🤝 Chekka ishonish: YOQILGAN' : '🤝 Chekka ishonish: OʻCHIQ', callback_data: `ishonch:${trust ? 0 : 1}` }]] } };
  const now = { avto: 'Hozir: pul tushsa, tabrik oʻzi ochiladi.', chek: 'Hozir: chek kelishi bilan tabrik ochiladi, pulni keyin 📊 Savdo da solishtirasiz.', qolda: 'Hozir: har buyurtmani oʻzingiz tasdiqlaysiz.' }[mode];
  let step;
  if (auto?.seen) step = `✅ <b>Avto ishlayapti.</b> Bank xabarlarini oʻzim oʻqiyapman.`;
  else if (auto) step = connectedText(c.card);
  else if (!me.can_connect_to_business) step = `⚡ <b>Avto: 1-qadam (3 tadan)</b>\n\n1. @BotFather ni oching.\n2. <code>/mybots</code> deb yozing va @${me.username} ni bosing.\n3. <b>Bot Settings</b>, keyin <b>Secretary Mode</b> ni bosing (eski nomi Business Mode).\n4. <b>Turn on</b> ni bosing.\n\nShu yerga qaytib, ⚡ <b>Avto</b> ni yana bosing: 2-qadamni koʻrsataman.`;
  else step = `⚡ <b>Avto: 2-qadam (3 tadan)</b>\n\n<b>A.</b> Karta xabarlari Telegramga kelsin: ${banks} ni ochib, telefon raqamingiz bilan roʻyxatdan oʻting. Kelayotgan boʻlsa, oʻtkazib yuboring.\n\n<b>B.</b> Meni ulang:\n1. Telegramni yangilang, <b>Sozlamalar</b> ga kiring.\n2. <b>Chat Automation</b> ni bosing (ruschada «Автоматизация чатов»). Koʻrinmasa: Telegram Business → Chatbots.\n3. Bot nomini yozing: <code>@${me.username}</code>\n4. <b>Faqat tanlangan chatlar</b> ni belgilang va ${banks} ni qoʻshing. Boshqa chatlarni qoʻshmang.\n5. Saqlang. Men 1 daqiqada «Ulandi» deb yozaman.`;
  return [`${step}\n\n${now}`, buttons];
}

/** 📊 Savdo: jami va puli hali ko'rilmagan tabriklar. */
async function salesText(store) {
  const [s, wait] = await Promise.all([sales(store), unpaid(store)]);
  const shown = wait.slice(0, 20);
  const list = wait.length
    ? `\n\n<b>Puli hali koʻrilmagan: ${wait.length} ta</b>\n${shown.map((o) => `• ${money(o.amount)} (${esc(o.to)})`).join('\n')}\n\nBank ilovangizda shu summalarni qidiring. Yoʻgʻini pastdan bosing, tabrigi yopiladi.`
    : '';
  const rows = [...shown.map((o) => [{ text: `❌ ${money(o.amount)} tushmagan`, callback_data: `yop:${o.id}` }]), [{ text: '✅ Qolgan hammasi tushgan', callback_data: `hammasi:${Date.now()}` }]];
  return [`Bugun: <b>${s.today.count} ta</b>, ${money(s.today.total)}\nJami: <b>${s.all.count} ta</b>, ${money(s.all.total)}${list}`, { reply_markup: { inline_keyboard: wait.length ? rows : [] } }];
}

export async function handleUpdate(store, origin, u) {
  const token = await loadToken(store);
  if (u.business_connection) return void (await onConnection(store, token, u.business_connection));
  if (u.business_message) return onBankMessage(store, token, u.business_message);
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
    const redraw = ([text, extra]) => tg(token, 'editMessageText', { chat_id: from.id, message_id: q.message.message_id, text, ...html, ...extra }).catch((e) => console.error('tahrir:', String(e)));
    if (action === 'yop') {
      const o = await settle(store, (await getOrder(store, arg)).id, 'rad');
      answer = `${money(o.amount)}: tabrik yopildi`;
      await redraw(await salesText(store));
    } else if (action === 'hammasi') {
      // Ro'yxat chiqqandan keyin tushgan buyurtmalar tasdiqlanib ketmasin: egasi ularni hali ko'rmagan
      const wait = (await unpaid(store)).filter((o) => o.at <= Number(arg));
      for (const o of wait) await settle(store, o.id, 'ochiq');
      answer = `${wait.length} ta tasdiqlandi`;
      await redraw(await salesText(store));
    } else if (action === 'ochiq' || action === 'rad') {
      const o = await settle(store, (await getOrder(store, arg)).id, action);
      answer = action === 'ochiq' ? 'Tabrik ochildi' : 'Mijozga toʻlov topilmadi deyiladi';
      const edit = { chat_id: from.id, message_id: q.message.message_id, parse_mode: 'HTML', reply_markup: verdictButtons(o, origin) };
      await (q.message.photo
        ? tg(token, 'editMessageCaption', { ...edit, caption: orderText(o) })
        : tg(token, 'editMessageText', { ...edit, text: orderText(o) })
      ).catch((e) => console.error('tahrir:', String(e)));
    } else if (action === 'ishonch') {
      await store.set('config', { ...c, trust: arg === '1' });
      await redraw(await autoText(store, token, c));
      answer = arg === '1' ? 'Chek kelishi bilan tabrik ochiladi' : 'Tabrik faqat pul koʻrilgach ochiladi';
    } else if (action === 'narx' && arg in PRICES) {
      await store.set(`holat/${from.id}`, { wait: 'narx', id: arg });
      await say(`<b>${NAMES[arg]}</b> hozir ${money(c.prices[arg])}.\n\nYangi narxni soʻmda yozing, masalan: <code>${c.prices[arg] + 5000}</code>`);
    }
    // Tugma ancha oldin bosilgan bo'lsa Telegram bu javobni olmaydi, natija xabarning o'zida ham ko'rinadi
    return tg(token, 'answerCallbackQuery', { callback_query_id: q.id, text: answer }).catch((e) => console.error('tugma:', String(e)));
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
  if (text === '⚡ Avto') {
    await done();
    return say(...(await autoText(store, token, c)));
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
    return say(...(await salesText(store)));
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
