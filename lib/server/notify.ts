import { km, money, prettyPhone } from '../shared/format.ts';
import { actionLabel, nextStatus, statusLabel } from '../shared/pricing.ts';
import type { Order } from '../shared/types.ts';
import { db } from './db.ts';
import { appUrl, esc, tg } from './telegram.ts';

type Button = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };

const PAYMENT = {
  unpaid: 'toʻlanmagan',
  receipt: 'chek yuborildi, tekshiring',
  paid: 'toʻlangan ✅',
  rejected: 'chek rad etilgan',
};

export function adminText(o: Order): string {
  const lines = [
    `<b>${o.status === 'new' ? '🔔 Yangi buyurtma' : 'Buyurtma'} №${o.id}</b>`,
    `Holati: <b>${statusLabel(o.status, o.type)}</b>${o.cancelReason ? ` (${esc(o.cancelReason)})` : ''}`,
    '',
    ...o.items.map((i) => `• ${esc(i.name)}${i.unit ? ` (${esc(i.unit)})` : ''} × ${i.qty} = ${money(i.price * i.qty)}`),
    '',
  ];
  if (o.discount) lines.push(`Chegirma (${esc(o.promoCode ?? '')}): −${money(o.discount)}`);
  if (o.type === 'delivery') lines.push(`Yetkazish: ${money(o.deliveryFee)}`);
  lines.push(`<b>Jami: ${money(o.total)}</b>`);
  lines.push(
    o.paymentMethod === 'card'
      ? `💳 Karta: ${PAYMENT[o.paymentStatus]}`
      : `💵 Naqd${o.changeFrom ? `, ${money(o.changeFrom)}dan qaytim` : ''}`,
    '',
    o.type === 'delivery'
      ? `🛵 ${esc(o.address)}${o.details ? `, ${esc(o.details)}` : ''} (≈ ${km(o.distanceKm ?? 0)})`
      : '🏪 Oʻzi olib ketadi',
    `👤 ${esc(o.customerName)}${o.username ? ` (@${esc(o.username)})` : ''}`,
    `📞 ${prettyPhone(o.phone).replace(/\u00a0/g, '')}`,
  );
  if (o.comment) lines.push(`💬 ${esc(o.comment)}`);
  return lines.join('\n');
}

export function adminKeyboard(o: Order): { inline_keyboard: Button[][] } {
  const rows: Button[][] = [];
  const next = nextStatus(o.status, o.type);
  if (o.paymentMethod === 'card' && o.paymentStatus === 'receipt' && o.status !== 'cancelled') {
    rows.push([
      { text: '✅ Toʻlov tushdi', callback_data: `pay:${o.id}:paid` },
      { text: '❌ Chek notoʻgʻri', callback_data: `pay:${o.id}:rejected` },
    ]);
  }
  if (next) {
    rows.push([{ text: `▶️ ${actionLabel(next, o.type)}`, callback_data: `st:${o.id}:${o.status}:${next}` }]);
    const row: Button[] = [];
    if (o.lat !== null && o.lng !== null)
      row.push({ text: '📍 Xarita', url: `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}` });
    if (o.status === 'new') row.push({ text: 'Rad etish', callback_data: `st:${o.id}:new:cancelled` });
    if (row.length) rows.push(row);
  }
  rows.push([{ text: 'Panelda ochish', web_app: { url: `${appUrl()}/?admin=${o.id}` } }]);
  return { inline_keyboard: rows };
}

async function adminIds(): Promise<number[]> {
  const { rows } = await (await db()).query('SELECT id FROM users WHERE is_admin');
  return rows.map((r) => r.id);
}

/** Bitta qabul qiluvchidagi xato (masalan, bot bloklangan) qolganlarga xalal bermaydi. */
async function each<T>(items: T[], fn: (item: T) => Promise<unknown>): Promise<void> {
  const results = await Promise.allSettled(items.map(fn));
  for (const r of results) if (r.status === 'rejected') console.error('telegram:', String(r.reason));
}

export async function notifyAdminsNewOrder(o: Order): Promise<void> {
  await each(await adminIds(), async (chat) => {
    const m = await tg<{ message_id: number }>('sendMessage', {
      chat_id: chat,
      text: adminText(o),
      parse_mode: 'HTML',
      reply_markup: adminKeyboard(o),
    });
    await (await db()).query(
      `INSERT INTO admin_messages VALUES ($1, $2, $3)
       ON CONFLICT (order_id, chat_id) DO UPDATE SET message_id = excluded.message_id`,
      [o.id, chat, m.message_id],
    );
  });
}

export async function refreshAdminMessages(o: Order): Promise<void> {
  const { rows } = await (await db()).query('SELECT chat_id, message_id FROM admin_messages WHERE order_id = $1', [o.id]);
  await each(rows, (r) =>
    tg('editMessageText', {
      chat_id: r.chat_id,
      message_id: r.message_id,
      text: adminText(o),
      parse_mode: 'HTML',
      reply_markup: adminKeyboard(o),
    }).catch((e) => {
      if (!/not modified/.test(String(e))) throw e;
    }),
  );
}

export async function notifyAdminsReceipt(o: Order, mime: string, data: Buffer): Promise<void> {
  await each(await adminIds(), (chat) => {
    const form = new FormData();
    form.set('chat_id', String(chat));
    form.set('caption', `💳 №${o.id} buyurtma uchun chek. Summa: ${money(o.total)}`);
    form.set('photo', new Blob([new Uint8Array(data)], { type: mime }), 'chek');
    form.set(
      'reply_markup',
      JSON.stringify({
        inline_keyboard: [
          [
            { text: '✅ Toʻlov tushdi', callback_data: `pay:${o.id}:paid` },
            { text: '❌ Chek notoʻgʻri', callback_data: `pay:${o.id}:rejected` },
          ],
        ],
      }),
    );
    return tg('sendPhoto', form);
  });
}

function customerText(o: Order, about: 'status' | 'payment'): string {
  const n = `<b>№${o.id}</b>`;
  if (about === 'payment') {
    return o.paymentStatus === 'paid'
      ? `✅ ${n} buyurtma uchun toʻlov tasdiqlandi. Rahmat!`
      : `⚠️ ${n} buyurtma chekini tasdiqlay olmadik. Iltimos, chekni qayta yuklang yoki kafega qoʻngʻiroq qiling.`;
  }
  switch (o.status) {
    case 'accepted':
      return `✅ ${n} buyurtmangiz qabul qilindi.`;
    case 'preparing':
      return `👩‍🍳 ${n} buyurtmangiz tayyorlanmoqda.`;
    case 'on_way':
      return `🛵 ${n} buyurtmangiz yoʻlga chiqdi. ${
        o.paymentMethod === 'cash' ? `Tayyorlab turing: ${money(o.total)}.` : 'Telefoningiz yoqilgan boʻlsin.'
      }`;
    case 'ready':
      return `🎁 ${n} buyurtmangiz tayyor, olib ketishingiz mumkin.`;
    case 'done':
      return `🍯 ${n} buyurtma yakunlandi. Yoqimli ishtaha! Shirinliklarni baholasangiz, xursand boʻlamiz.`;
    default:
      return `❌ ${n} buyurtmangiz bekor qilindi.${o.cancelReason ? ` Sababi: ${esc(o.cancelReason)}.` : ''}`;
  }
}

export async function notifyCustomer(o: Order, about: 'status' | 'payment'): Promise<void> {
  await each([o.userId!], (chat) =>
    tg('sendMessage', {
      chat_id: chat,
      text: customerText(o, about),
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: o.status === 'done' && about === 'status' ? '⭐ Baholash' : 'Buyurtmani koʻrish',
              web_app: { url: `${appUrl()}/?order=${o.id}` },
            },
          ],
        ],
      },
    }),
  );
}

/** Kimdir kod bilan kirsa, qolgan adminlar darhol biladi. */
export async function notifyAdminsJoined(user: { id: number; first_name?: string; username?: string }): Promise<void> {
  const others = (await adminIds()).filter((id) => id !== user.id);
  const who = `${esc(user.first_name ?? 'Ismsiz')}${user.username ? ` (@${esc(user.username)})` : ''}`;
  await each(others, (chat) =>
    tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: `🔐 <b>${who}</b> kod bilan boshqaruv paneliga kirdi.\n\nTanimasangiz, panelda «Yana → Adminlar» boʻlimidan chiqarib yuboring va kodni oʻzgartiring.`,
    }),
  );
}
