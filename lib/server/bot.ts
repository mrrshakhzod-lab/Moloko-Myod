import { statusLabel } from '../shared/pricing.ts';
import type { OrderStatus } from '../shared/types.ts';
import { getSettings } from './catalog.ts';
import { db } from './db.ts';
import { UserError } from './errors.ts';
import { adminSetPayment, adminSetStatus } from './orders.ts';
import { saveBotToken } from './secrets.ts';
import { appUrl, esc, forgetUsername, tg, webhookSecret, type TgUser } from './telegram.ts';
import { claimAdmin, touchUser } from './users.ts';

interface Update {
  message?: {
    chat: { id: number; type: string };
    from?: TgUser;
    text?: string;
    contact?: { phone_number: string; user_id?: number };
  };
  callback_query?: { id: string; from: TgUser; data?: string };
}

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

  const claim = m.text?.match(/^\/start admin_([\w-]+)$/);
  if (claim) {
    const ok = await claimAdmin(m.from, claim[1]);
    await tg('sendMessage', {
      chat_id: m.chat.id,
      text: ok
        ? '✅ Siz endi adminsiz. Yangi buyurtmalar shu yerga keladi. Menyu, narxlar va kafe maʼlumotlarini panelda kiriting.'
        : 'Bu havola eskirgan yoki allaqachon ishlatilgan.',
      reply_markup: ok
        ? { inline_keyboard: [[{ text: '⚙️ Admin panel', web_app: { url: `${appUrl()}/?admin=home` } }]] }
        : undefined,
    });
    return;
  }

  const [{ isAdmin }, s] = [await touchUser(m.from), await getSettings()];
  const keyboard = [[{ text: '🍯 Menyuni ochish', web_app: { url: appUrl() } }]];
  if (isAdmin) keyboard.push([{ text: '⚙️ Admin panel', web_app: { url: `${appUrl()}/?admin=home` } }]);
  await tg('sendMessage', {
    chat_id: m.chat.id,
    text: `Assalomu alaykum, ${esc(m.from.first_name ?? '')}! 🐝\n\n<b>${esc(s.name)}</b> shirinliklariga buyurtma berish uchun menyuni oching.`,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: keyboard },
  });
}

async function onCallback(q: NonNullable<Update['callback_query']>): Promise<void> {
  let answer = '';
  try {
    const { isAdmin } = await touchUser(q.from);
    if (!isAdmin) throw new UserError('Bu tugma faqat adminlar uchun');
    const [kind, id, a, b] = (q.data ?? '').split(':');
    if (kind === 'pay' && (a === 'paid' || a === 'rejected')) {
      await adminSetPayment(Number(id), a);
      answer = a === 'paid' ? 'Toʻlov tasdiqlandi' : 'Chek rad etildi, mijozga xabar berildi';
    } else if (kind === 'st') {
      const to = b as OrderStatus;
      const o = await adminSetStatus(Number(id), a as OrderStatus, to, to === 'cancelled' ? 'Kafe qabul qila olmadi' : '');
      answer = to === 'cancelled' ? 'Buyurtma rad etildi' : `№${o.id}: ${statusLabel(to, o.type)}`;
    }
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    answer = e.message;
  }
  await tg('answerCallbackQuery', { callback_query_id: q.id, text: answer });
}

/** Botni shu ilovaga bog'laydi. Qayta-qayta chaqirsa ham zarari yo'q. */
export async function setupBot(newToken?: string): Promise<{ bot: string; url: string }> {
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
  const me = await tg<{ username: string }>('getMe');
  await tg('setWebhook', {
    url: `${url}/api/bot`,
    secret_token: await webhookSecret(),
    allowed_updates: ['message', 'callback_query'],
  });
  await Promise.all([
    tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url } } }),
    tg('setMyCommands', { commands: [{ command: 'start', description: 'Menyuni ochish' }] }),
    tg('setMyShortDescription', { short_description: `${s.name}: shirinliklarga buyurtma va yetkazib berish` }),
    tg('setMyDescription', {
      description: `${s.name} — ${s.about}.\n\nMenyuni koʻring, buyurtma bering va holatini kuzating. Boshlash uchun «Start» tugmasini bosing.`,
    }),
  ]);
  return { bot: me.username, url };
}
