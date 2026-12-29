// Telegram Netlify'ga ulana olmaydi (webhook «Connection timed out» beradi), shuning uchun yangi xabarlarni sayt o'zi olib keladi.
import { handleUpdate } from './bot.mjs';
import { getConfig } from './orders.mjs';
import { loadToken, tg } from './telegram.mjs';

const KINDS = ['message', 'callback_query', 'business_connection', 'business_message'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Sabrsizlanib ketma-ket bosilgan /start ga bitta javob yetadi. */
const repeated = (u, next) => u.message?.text === '/start' && next?.message?.text === '/start' && next.message.from.id === u.message.from.id;

/**
 * Yangi xabarlarni olib, bajaradi. `wait`: xabar kelishini necha soniya kutish.
 * Boshqa nusxa ayni paytda olayotgan bo'lsa `null`. `owner`: egasi yozdi (u hali yo'q bo'lsa, har kim).
 */
export async function pull(store, origin, { wait = 0 } = {}) {
  const token = await loadToken(store);
  if (!token) return { count: 0, owner: false };
  const unlock = await store.lock('navbat', wait * 1000 + 40_000);
  if (!unlock) return null;
  try {
    const { next } = (await store.get('qabul')) ?? {};
    const updates = await tg(token, 'getUpdates', { offset: next, timeout: wait, allowed_updates: KINDS }, wait * 1000 + 9000);
    let owner = false;
    for (const [i, u] of updates.entries()) {
      if (!repeated(u, updates[i + 1])) await handleUpdate(store, origin, u).catch((e) => console.error('bot:', e));
      // Har biridan keyin belgilanadi: yarmida uzilib qolsa ham bajarilgani takrorlanmaydi
      await store.set('qabul', { next: u.update_id + 1 });
      const from = (u.callback_query ?? u.message)?.from;
      if (from && !owner) {
        const { admins } = await getConfig(store);
        owner = !admins.length || admins.includes(from.id);
      }
    }
    return { count: updates.length, owner };
  } finally {
    await unlock();
  }
}

/** Egasi yozishayotgan paytda uzluksiz kutib turadi, shunda bot darrov javob beradi. `quiet` ms jim bo'lsa tugaydi. */
export async function talk(store, origin, { quiet = 120_000, max = 780_000, wait = 20 } = {}) {
  const unlock = await store.lock('suhbat', max + 60_000);
  if (!unlock) return;
  try {
    const end = Date.now() + max;
    for (let last = Date.now(); Date.now() < Math.min(end, last + quiet); ) {
      const r = await pull(store, origin, { wait }).catch((e) => void console.error('pochta:', String(e)));
      if (r?.owner) last = Date.now();
      if (!r) await sleep(1500);
    }
  } finally {
    await unlock();
  }
}
