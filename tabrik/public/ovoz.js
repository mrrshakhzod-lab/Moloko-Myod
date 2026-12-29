// Ovoz yozish. Natija hamma telefonda (iPhone ham) o'ynaydigan oddiy WAV: 16 kHz, mono.
import { LIMITS } from './catalog.js';

const RATE = 16_000;

export async function toWav(blob) {
  const ac = new (window.AudioContext ?? window.webkitAudioContext)();
  let src;
  try {
    src = await ac.decodeAudioData(await blob.arrayBuffer());
  } catch {
    throw new Error('Bu faylda ovoz topilmadi. Boshqasini tanlang.');
  } finally {
    ac.close();
  }
  const len = Math.floor(Math.min(src.duration, LIMITS.voiceSec) * RATE);
  if (len < RATE / 2) throw new Error('Ovoz juda qisqa. Yana bir marta yozing.');
  const off = new OfflineAudioContext(1, len, RATE);
  const s = off.createBufferSource();
  s.buffer = src;
  s.connect(off.destination);
  s.start();
  const data = (await off.startRendering()).getChannelData(0);
  let peak = 0;
  for (const x of data) peak = Math.max(peak, Math.abs(x));
  const gain = peak > 0.02 ? Math.min(4, 0.9 / peak) : 1; // past yozilgan ovoz ham eshitilsin
  const v = new DataView(new ArrayBuffer(44 + len * 2));
  const text = (at, t) => [...t].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + len * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, len * 2, true);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i] * gain)) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}

/** Yozishni boshlaydi. `stop()` chaqirilganda yoki 30 soniyada `done` tayyor ovozni beradi. */
export async function record(onSecond) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Bu brauzerda ovoz yozib boʻlmaydi. Telefoningizda yozib, «Fayldan tanlash»ni bosing.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
    throw new Error('Mikrofonga ruxsat berilmadi. Ruxsat bering yoki tayyor ovozni «Fayldan tanlash» bilan qoʻying.');
  });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  let sec = 0;
  const timer = setInterval(() => (onSecond(++sec), sec >= LIMITS.voiceSec && stop()), 1000);
  const stop = () => rec.state !== 'inactive' && rec.stop();
  const done = new Promise((ok) => (rec.onstop = ok)).then(() => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    return toWav(new Blob(chunks, { type: rec.mimeType }));
  });
  rec.start();
  return { stop, done };
}
