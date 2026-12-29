import { createCipheriv, createDecipheriv, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

export const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
export const safeEqual = (a, b) => timingSafeEqual(hmac('cmp', a), hmac('cmp', b));
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const secretKey = () => {
  if (!process.env.SETUP_SECRET) throw new Error('SETUP_SECRET sozlanmagan');
  return scryptSync(process.env.SETUP_SECRET, 'tabrik-token', 32);
};

/** Bot tokeni ochiq saqlanmaydi: SETUP_SECRET bilan shifrlanadi. */
export async function saveToken(store, token) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = createCipheriv('aes-256-gcm', secretKey(), iv);
  const data = Buffer.concat([c.update(token, 'utf8'), c.final()]);
  await store.set('token', { v: Buffer.concat([iv, c.getAuthTag(), data]).toString('base64') });
}

export async function loadToken(store) {
  const saved = await store.get('token');
  if (!saved) return null;
  const b = Buffer.from(saved.v, 'base64');
  const d = createDecipheriv('aes-256-gcm', secretKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}

export async function tg(token, method, payload = {}, ms = 9000) {
  const form = payload instanceof FormData;
  const res = await fetch(`${process.env.TELEGRAM_API ?? 'https://api.telegram.org'}/bot${token}/${method}`, {
    method: 'POST',
    headers: form ? undefined : { 'content-type': 'application/json' },
    body: form ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(ms),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`${method}: ${json.description}`);
  return json.result;
}
