import { hmac } from '../src/telegram.mjs';

export const talkKey = () => hmac(process.env.SETUP_SECRET ?? '', 'suhbat').toString('hex');
export const startTalk = (origin) =>
  fetch(`${origin}/.netlify/functions/suhbat-background`, { method: 'POST', headers: { 'x-kalit': talkKey() }, signal: AbortSignal.timeout(5000) }).catch((e) => console.error('suhbat:', String(e)));
