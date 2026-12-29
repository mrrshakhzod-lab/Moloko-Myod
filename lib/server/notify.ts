import { brand } from '@brand/brand';
import { itemName } from '../shared/cart.ts';
import { km, money, prettyPhone } from '../shared/format.ts';
import { actionLabel, nextStatus, statusLabel } from '../shared/pricing.ts';
import type { Order, Role } from '../shared/types.ts';
import { db } from './db.ts';
import { appUrl, esc, tg } from './telegram.ts';

type Button = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };

const PAYMENT = {
  unpaid: 'toʻlanmagan',
  receipt: 'chek yuborildi, tekshiring',
  paid: 'toʻlangan ✅',
  rejected: 'chek rad etilgan',
};

function cafeText(o: Order): string {
  const lines = [
    `<b>${o.status === 'new' ? '🔔 Yangi buyurtma' : 'Buyurtma'} №${o.id}</b>`,
    `Holati: <b>${statusLabel(o.status, o.type)}</b>${o.cancelReason ? ` (${esc(o.cancelReason)})` : ''}`,
    '',
    ...o.items.map((i) => `• ${esc(itemName(i))}${i.unit ? ` (${esc(i.unit)})` : ''} × ${i.qty} = ${money(i.price * i.qty)}`),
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
    ...(o.courierName ? [`Kuryer: ${esc(o.courierName)}`] : []),
    `👤 ${esc(o.customerName)}${o.username ? ` (@${esc(o.username)})` : ''}`,
    `📞 ${prettyPhone(o.phone).replace(/\u00a0/g, '')}`,
  );
  if (o.comment) lines.push(`💬 ${esc(o.comment)}`);
  return lines.join('\n');
}

function cafeKeyboard(o: Order): { inline_keyboard: Button[][] } {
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

/** Kuryer xabari: boshqa kuryer olgan yoki yopilgan buyurtmada mijoz manzili va telefoni ko'rinib turmaydi. */
function courierMessage(o: Order, courierId: number): { text: string; reply_markup: { inline_keyboard: Button[][] } } {
  const n = `<b>№${o.id}</b>`;
  const plain = (text: string) => ({ text, reply_markup: { inline_keyboard: [] } });
  if (o.status === 'cancelled') return plain(`❌ ${n} bekor qilindi, yetkazish kerak emas.`);
  if (o.courierId && o.courierId !== courierId) return plain(`🛵 ${n} buyurtmani boshqa kuryer oldi.`);
  if (o.status === 'done')
    return plain(`✅ ${n} yetkazildi.${o.paymentMethod === 'cash' ? ` Naqd: ${money(o.total)}.` : ''}`);
  const cash = o.changeFrom
    ? `💵 Mijozdan oling: <b>${money(o.total)}</b>\nQaytim tayyorlang: ${money(o.changeFrom - o.total)} (${money(o.changeFrom)}dan)`
    : `💵 Mijozdan oling: <b>${money(o.total)}</b>`;
  const lines = [
    `🛵 <b>Yetkazish №${o.id}</b>`,
    o.status === 'preparing' ? 'Kafeda tayyorlanmoqda. Olgach, pastdagi tugmani bosing.' : 'Yoʻlda',
    '',
    `📍 ${esc(o.address)}${o.details ? `, ${esc(o.details)}` : ''} (≈ ${km(o.distanceKm ?? 0)})`,
    `👤 ${esc(o.customerName)}`,
    `📞 ${prettyPhone(o.phone).replace(/\u00a0/g, '')}`,
    '',
    ...o.items.map((i) => `• ${esc(itemName(i))} × ${i.qty}`),
    '',
    o.paymentMethod === 'cash'
      ? cash
      : o.paymentStatus === 'paid'
        ? '💳 Karta orqali toʻlangan, pul olmang'
        : '⚠️ Karta toʻlovi hali tasdiqlanmagan, kafedan soʻrang',
  ];
  if (o.comment) lines.push(`💬 ${esc(o.comment)}`);
  return {
    text: lines.join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: o.status === 'preparing' ? '▶️ Oldim, yoʻlga chiqdim' : '✅ Yetkazildi', callback_data: `cr:${o.id}:${o.status}` }],
        [
          { text: '📍 Yoʻl koʻrsatish', url: `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}` },
          { text: 'Ilovada ochish', web_app: { url: `${appUrl()}/?admin=home` } },
        ],
      ],
    },
  };
}

async function idsOf(...roles: Role[]): Promise<number[]> {
  const { rows } = await (await db()).query('SELECT id FROM users WHERE role = ANY($1)', [roles]);
  return rows.map((r) => r.id);
}

/** Bitta qabul qiluvchidagi xato (masalan, bot bloklangan) qolganlarga xalal bermaydi. */
async function each<T>(items: T[], fn: (item: T) => Promise<unknown>): Promise<void> {
  const results = await Promise.allSettled(items.map(fn));
  for (const r of results) if (r.status === 'rejected') console.error('telegram:', String(r.reason));
}

type Message = { text: string; reply_markup: { inline_keyboard: Button[][] } };

/** Xabarni yuboradi va raqamini eslab qoladi: holat o'zgarsa shu xabarning o'zi yangilanadi. */
async function sendTracked(orderId: number, chat: number, message: Message): Promise<void> {
  const m = await tg<{ message_id: number }>('sendMessage', { chat_id: chat, parse_mode: 'HTML', ...message });
  await (await db()).query(
    `INSERT INTO admin_messages VALUES ($1, $2, $3)
     ON CONFLICT (order_id, chat_id) DO UPDATE SET message_id = excluded.message_id`,
    [orderId, chat, m.message_id],
  );
}

const cafeMessage = (o: Order): Message => ({ text: cafeText(o), reply_markup: cafeKeyboard(o) });

export async function notifyNewOrder(o: Order): Promise<void> {
  await each(await idsOf('admin', 'staff'), (chat) => sendTracked(o.id, chat, cafeMessage(o)));
}

export async function notifyCouriers(o: Order): Promise<void> {
  await each(await idsOf('courier'), (chat) => sendTracked(o.id, chat, courierMessage(o, chat)));
}

/** Xabar tahrirlansa telefon jiringlamaydi, yo'ldagi kuryerga shuning uchun yangi xabar boradi. */
export async function notifyCourierCancelled(o: Order): Promise<void> {
  if (o.courierId) await each([o.courierId], (chat) => tg('sendMessage', { chat_id: chat, parse_mode: 'HTML', ...courierMessage(o, chat) }));
}

export async function refreshMessages(o: Order): Promise<void> {
  const { rows } = await (await db()).query(
    `SELECT m.chat_id AS chat, m.message_id AS message, u.role
       FROM admin_messages m JOIN users u ON u.id = m.chat_id WHERE m.order_id = $1 AND u.role IS NOT NULL`,
    [o.id],
  );
  await each(rows as { chat: number; message: number; role: Role }[], (r) =>
    tg('editMessageText', {
      chat_id: r.chat,
      message_id: r.message,
      parse_mode: 'HTML',
      ...(r.role === 'courier' ? courierMessage(o, r.chat) : cafeMessage(o)),
    }).catch((e) => {
      if (!/not modified/.test(String(e))) throw e;
    }),
  );
}

export async function notifyReceipt(o: Order, mime: string, data: Buffer): Promise<void> {
  await each(await idsOf('admin', 'staff'), (chat) => {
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
      return `${brand.emoji.done} ${n} buyurtma yakunlandi. Yoqimli ishtaha! ${brand.Item}larni baholasangiz, xursand boʻlamiz.`;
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

const JOINED: Record<Role, string> = {
  admin: 'boshqaruv paneliga kirdi',
  staff: 'kafe xodimi sifatida kirdi',
  courier: 'kuryer sifatida kirdi',
};

/** Kimdir kod bilan kirsa, qolgan adminlar darhol biladi. */
export async function notifyJoined(user: { id: number; first_name?: string; username?: string }, role: Role): Promise<void> {
  const others = (await idsOf('admin')).filter((id) => id !== user.id);
  const who = `${esc(user.first_name ?? 'Ismsiz')}${user.username ? ` (@${esc(user.username)})` : ''}`;
  await each(others, (chat) =>
    tg('sendMessage', {
      chat_id: chat,
      parse_mode: 'HTML',
      text: `🔐 <b>${who}</b> kod bilan ${JOINED[role]}.\n\nTanimasangiz, panelda «Yana → Xodimlar» boʻlimidan chiqarib yuboring va kodni oʻzgartiring.`,
    }),
  );
}
