import { brand } from '@brand/brand';
import { cafeName } from '../shared/format.ts';
import { statusLabel } from '../shared/pricing.ts';
import type { OrderStatus, Role, Settings } from '../shared/types.ts';
import { getSettings } from './catalog.ts';
import { db } from './db.ts';
import { UserError } from './errors.ts';
import { cafeSetPayment, cafeSetStatus, courierStep } from './orders.ts';
import { saveBotToken } from './secrets.ts';
import { appUrl, esc, forgetUsername, tg, webhookSecret, type TgUser } from './telegram.ts';
import { touchUser } from './users.ts';

interface Update {
  message?: {
    chat: { id: number; type: string };
    from?: TgUser;
    text?: string;
    contact?: { phone_number: string; user_id?: number };
  };
  callback_query?: { id: string; from: TgUser; data?: string };
}

const DESK: Record<Role, string> = { admin: '⚙️ Admin panel', staff: `${brand.emoji.staff} Xodim oynasi`, courier: '🛵 Kuryer oynasi' };

export async function handleUpdate(u: Update): Promise<void> {
  if (u.callback_query) return onCallback(u.callback_query);
  const m = u.message;
  if (!m?.from || m.chat.type !== 'private') return;

  if (m.contact) {
    if (m.contact.user_id === m.from.id) {
      await touchUser(m.from);
      const phone = `+${m.contact.phone_number.replace(/\D/g, '')}`;
      await (await db()).query('UPDATE users SET phone = $2 WHERE id = $1', [m.from.id, phone]);
    }
    return;
  }

  if (/^\/(admin|xodim|kuryer)$/.test(m.text?.trim() ?? '')) {
    const { role } = await touchUser(m.from);
    await tg('sendMessage', {
      chat_id: m.chat.id,
      text: role ? 'Ish oynangiz:' : '🔐 Bu boʻlim kafe xodimlari uchun. Tugmani bosib, sizga berilgan kodni kiriting.',
      reply_markup: {
        inline_keyboard: [[{ text: role ? DESK[role] : '🔐 Kodni kiritish', web_app: { url: `${appUrl()}/?admin=home` } }]],
      },
    });
    return;
  }

  const [{ role }, s] = [await touchUser(m.from), await getSettings()];
  const keyboard = [[{ text: `${brand.emoji.menu} Menyuni ochish`, web_app: { url: appUrl() } }]];
  if (role) keyboard.push([{ text: DESK[role], web_app: { url: `${appUrl()}/?admin=home` } }]);
  await tg('sendMessage', {
    chat_id: m.chat.id,
    text: `Assalomu alaykum, ${esc(m.from.first_name ?? '')}! ${brand.emoji.hello}\n\n<b>${esc(cafeName(s))}</b> ${brand.item}lariga buyurtma berish uchun menyuni oching.`,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: keyboard },
  });
}

async function onCallback(q: NonNullable<Update['callback_query']>): Promise<void> {
  let answer = '';
  try {
    const { role } = await touchUser(q.from);
    const [kind, id, a, b] = (q.data ?? '').split(':');
    const cafe = role === 'admin' || role === 'staff';
    if (kind === 'cr' ? role !== 'courier' : !cafe) throw new UserError('Bu tugma siz uchun emas');
    if (kind === 'cr') {
      const o = await courierStep(Number(id), a, q.from.id);
      answer = `№${o.id}: ${statusLabel(o.status, o.type)}`;
    } else if (kind === 'pay' && (a === 'paid' || a === 'rejected')) {
      await cafeSetPayment(Number(id), a);
      answer = a === 'paid' ? 'Toʻlov tasdiqlandi' : 'Chek rad etildi, mijozga xabar berildi';
    } else if (kind === 'st') {
      const to = b as OrderStatus;
      const o = await cafeSetStatus(Number(id), a as OrderStatus, to, to === 'cancelled' ? 'Kafe qabul qila olmadi' : '');
      answer = to === 'cancelled' ? 'Buyurtma rad etildi' : `№${o.id}: ${statusLabel(to, o.type)}`;
    }
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    answer = e.message;
  }
  await tg('answerCallbackQuery', { callback_query_id: q.id, text: answer });
}

/** Botni shu ilovaga bog'laydi. Qayta-qayta chaqirsa ham zarari yo'q. */
export async function setupBot(origin: string, newToken?: string): Promise<{ bot: string; url: string; name: string; photo: string }> {
  if (newToken !== undefined) {
    if (!/^\d+:[\w-]{20,}$/.test(newToken)) throw new UserError('Bu bot tokeniga oʻxshamaydi');
    await tg('getMe', {}, newToken).catch(() => {
      throw new UserError('Telegram bu tokenni qabul qilmadi');
    });
    await saveBotToken(newToken);
    forgetUsername();
  }
  const url = appUrl();
  const s = await getSettings();
  const me = await tg<{ id: number; username: string }>('getMe');
  await tg('setWebhook', {
    url: `${url}/api/bot`,
    secret_token: await webhookSecret(),
    allowed_updates: ['message', 'callback_query'],
  });
  const [name, photo] = await Promise.all([
    syncProfile(s),
    setPhoto(me.id, origin),
    tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url } } }),
    tg('setMyCommands', { commands: [{ command: 'start', description: 'Menyuni ochish' }] }),
  ]);
  return { bot: me.username, url, name, photo };
}

/** Botning rasmi yo'q bo'lsa, brendning `public/bot.jpg` rasmini qo'yadi. Egasi qo'ygan rasmga tegmaydi. */
async function setPhoto(botId: number, origin: string): Promise<string> {
  try {
    const now = await tg<{ total_count: number }>('getUserProfilePhotos', { user_id: botId, limit: 1 });
    if (now.total_count > 0) return 'avvaldan bor';
    const file = await fetch(`${origin}/bot.jpg`, { signal: AbortSignal.timeout(10_000) });
    if (!file.ok) return 'brendda rasm yoʻq';
    const form = new FormData();
    form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://rasm' }));
    form.set('rasm', new Blob([await file.arrayBuffer()], { type: 'image/jpeg' }), 'bot.jpg');
    await tg('setMyProfilePhoto', form);
    return 'qoʻyildi';
  } catch (e) {
    // Rasm qo'yilmasa ham bot ishlayveradi.
    console.error('bot rasmi:', String(e));
    return String(e);
  }
}

/** Bot nomi va tavsifini kafe ma'lumotiga moslaydi, Telegramda turgan nomni qaytaradi. */
export async function syncProfile(s: Settings): Promise<string> {
  const wanted = cafeName(s);
  const [{ name }] = await Promise.all([
    tg<{ name: string }>('getMyName'),
    tg('setMyShortDescription', { short_description: `${wanted}: ${brand.item}larga buyurtma va yetkazib berish` }),
    tg('setMyDescription', {
      description: `${wanted} — ${s.about}.\n\nMenyuni koʻring, buyurtma bering va holatini kuzating. Boshlash uchun «Start» tugmasini bosing.`,
    }),
  ]);
  if (name === wanted) return name;
  // Telegram nomni kuniga bir necha martagina almashtirtiradi: rad etsa, qolgan sozlamalar baribir o'tsin.
  return tg('setMyName', { name: wanted }).then(
    () => wanted,
    (e) => {
      console.error('bot nomi:', String(e));
      return name;
    },
  );
}
