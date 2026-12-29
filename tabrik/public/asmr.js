// Hamma tovush shu yerda, telefonning o'zida yasaladi: fayl yuklanmaydi, begona musiqa ishlatilmaydi.
let ctx, out, room, noise, brown;

/** Brauzer tovushni faqat bosilgandan keyin yoqadi, shuning uchun birinchi chertishda chaqiriladi. */
export function wake() {
  if (!ctx) {
    ctx = new (window.AudioContext ?? window.webkitAudioContext)();
    out = ctx.createDynamicsCompressor();
    out.threshold.value = -14;
    out.connect(ctx.destination);
    // Kichik xona aks-sadosi: tovush quloqqa yaqin va yumshoq eshitiladi
    room = ctx.createConvolver();
    const len = ctx.sampleRate * 1.8;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
    }
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    room.connect(wet).connect(out);
    noise = makeNoise(false);
    brown = makeNoise(true);
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}

function makeNoise(soft) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = soft ? (last + 0.02 * w) / 1.02 : w;
    d[i] = soft ? last * 3.5 : w;
  }
  return b;
}

const awake = () => ctx?.state === 'running';
const rand = (a, b) => a + Math.random() * (b - a);

function node(pan = 0) {
  const g = ctx.createGain();
  const p = ctx.createStereoPanner?.();
  if (p) {
    p.pan.value = pan;
    g.connect(p);
    p.connect(out);
    p.connect(room);
  } else {
    g.connect(out);
    g.connect(room);
  }
  return g;
}

/** Shovqindan bir parcha: chastotasi, davomiyligi va balandligiga qarab muz, qog'oz yoki gugurt bo'lib eshitiladi. */
function grain({ at = 0, dur = 0.05, freq = 3000, q = 1, vol = 0.1, pan = 0, type = 'bandpass', to, attack = 0.004, src = noise }) {
  if (!awake()) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  s.buffer = src;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = node(pan);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g);
  s.start(t, Math.random() * 2.5);
  s.stop(t + dur + 0.05);
}

function tone({ at = 0, freq, dur = 1, vol = 0.1, pan = 0, type = 'sine', to, attack = 0.003 }) {
  if (!awake()) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = node(pan);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Oynani chertish: tuk-tuk. */
export function knock() {
  for (const [i, at] of [0, 0.19].entries()) {
    tone({ at, freq: 320 + i * 25, to: 190, dur: 0.12, vol: 0.32 });
    tone({ at, freq: 2350, dur: 0.07, vol: 0.05 });
    tone({ at, freq: 3720, dur: 0.05, vol: 0.025 });
    grain({ at, dur: 0.03, freq: 1800, q: 0.8, vol: 0.22 });
  }
}

/** Shisha qo'ng'iroq. Har shamda bir pog'ona ko'tariladi, oxirida akkord bo'lib qoladi. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
export function chime(step = 0, vol = 0.09, at = 0) {
  const f = SCALE[step % SCALE.length] * (step >= SCALE.length ? 2 : 1);
  tone({ at, freq: f, dur: 2.4, vol });
  tone({ at, freq: f * 2.76, dur: 1.1, vol: vol * 0.28, pan: 0.3 });
  tone({ at, freq: f * 5.4, dur: 0.5, vol: vol * 0.1, pan: -0.3 });
}
export const shimmer = () => [0, 2, 3, 5, 7].forEach((s, i) => chime(s, 0.06, i * 0.09));

/** Qirovni artish: barmoq tezligi tovushning balandligi va o'tkirligini boshqaradi. */
let rub;
export function scrape(speed, pan) {
  if (!awake()) return;
  if (!rub) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = 0;
    const p = ctx.createStereoPanner?.() ?? ctx.createGain();
    s.connect(f).connect(g).connect(p);
    p.connect(out);
    p.connect(room);
    s.start();
    rub = { f, g, p };
  }
  const v = Math.min(1, speed / 1.6);
  const t = ctx.currentTime;
  rub.g.gain.cancelScheduledValues(t);
  rub.g.gain.setTargetAtTime(0.02 + v * 0.13, t, 0.03);
  rub.g.gain.setTargetAtTime(0, t + 0.07, 0.06);
  rub.f.frequency.setTargetAtTime(1900 + v * 3600, t, 0.05);
  rub.p.pan?.setTargetAtTime(pan * 0.7, t, 0.05);
  // muz donalarining qirsillashi
  if (Math.random() < 0.25 + v * 0.5) grain({ dur: rand(0.008, 0.03), freq: rand(3500, 9000), q: 4, vol: rand(0.05, 0.22), pan: pan * 0.8, attack: 0.001 });
}

export const drip = (pan = 0) => tone({ freq: rand(900, 1500), to: rand(1800, 2600), dur: 0.09, vol: 0.05, pan });

/** Gugurt chaqnashi, keyin alanga nafasi. */
export function strike(pan = 0) {
  grain({ dur: 0.16, freq: 2600, to: 5200, q: 0.7, vol: 0.2, pan, attack: 0.02 });
  grain({ at: 0.13, dur: 0.75, freq: 5200, to: 900, q: 0.5, vol: 0.3, pan, attack: 0.05 });
  grain({ at: 0.2, dur: 1.1, freq: 260, q: 0.6, vol: 0.3, pan, attack: 0.18, src: brown });
}

/** Qalam qog'ozda yurgandek mayin tirnash. */
export function pencil(seconds) {
  for (let t = 0; t < seconds; t += rand(0.07, 0.15)) grain({ at: t, dur: rand(0.05, 0.12), freq: rand(2600, 4800), q: 1.6, vol: rand(0.012, 0.034), pan: -0.4 + (0.8 * t) / seconds, attack: 0.02 });
}

/** Lenta: tortilgan sari ingichkalashib boradi. */
export function ribbon(k) {
  grain({ dur: 0.09, freq: 1500 + k * 3800, q: 1.4, vol: 0.1 + k * 0.06, attack: 0.015, pan: k - 0.5 });
}
export function paper() {
  for (let i = 0; i < 26; i++) grain({ at: rand(0, 0.7), dur: rand(0.01, 0.06), freq: rand(1500, 7000), q: rand(0.8, 3), vol: rand(0.03, 0.17), pan: rand(-0.7, 0.7), attack: 0.002 });
}
export function pop() {
  tone({ freq: 180, to: 620, dur: 0.12, vol: 0.3 });
  grain({ dur: 0.09, freq: 1400, q: 0.6, vol: 0.25 });
}
export function firework(pan = 0) {
  grain({ dur: 0.9, freq: 170, q: 0.5, vol: 0.5, pan, src: brown, attack: 0.008 });
  for (let i = 0; i < 14; i++) grain({ at: rand(0.12, 0.9), dur: 0.02, freq: rand(4000, 9000), q: 3, vol: rand(0.02, 0.07), pan: pan + rand(-0.2, 0.2), attack: 0.001 });
}

/** Orqa fon: shamol yoki o'choq chirsillashi. `warm` 0 dan 1 gacha: shamlar yongan sari shamol tinadi. */
let air;
export function ambience(warm) {
  if (!awake()) return;
  if (!air) {
    const s = ctx.createBufferSource();
    s.buffer = brown;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 480;
    const g = ctx.createGain();
    g.gain.value = 0;
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.11;
    depth.gain.value = 220;
    lfo.connect(depth).connect(f.frequency);
    lfo.start();
    s.connect(f).connect(g).connect(out);
    s.start();
    air = { g, warm: 0 };
    const crackle = () => {
      if (air.warm > 0 && !document.hidden) grain({ dur: rand(0.004, 0.02), freq: rand(1200, 5200), q: 2.5, vol: rand(0.02, 0.11) * air.warm, pan: rand(-0.6, 0.6), attack: 0.001 });
      setTimeout(crackle, rand(60, 520) / (0.3 + air.warm));
    };
    crackle();
  }
  air.warm = warm;
  air.g.gain.setTargetAtTime(0.14 * (1 - warm * 0.75), ctx.currentTime, 1.2);
}

export const buzz = (ms) => navigator.vibrate?.(ms);

/* ---------- Musiqa qutichasi ---------- */

const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => 12 * (Number(s.at(-1)) + 1) + N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
/** "E5:1 G5:2" : nota va zarbasi, "-" bo'lsa jimlik. Har taktning akkordi alohida qatorda. */
const TUNES = {
  jingle: {
    bpm: 168, bar: 4,
    notes: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4 -:4',
    chords: 'C C C C F C D G C C C C F C G C C',
  },
  archa: {
    bpm: 116, bar: 4, pickup: 1,
    notes: 'G4:1 E5:1 E5:1 D5:1 E5:1 C5:1 G4:1 G4:1 G4:1 E5:1 E5:1 F5:1 D5:1 G5:3 G4:1 A4:1 A4:1 F5:1 F5:1 E5:1 D5:1 C5:1 G4:1 E5:1 E5:1 D5:1 E5:1 C5:3 -:4',
    chords: 'C C G C F C G C C',
  },
  mayin: {
    bpm: 72, bar: 4,
    notes: 'E5:1.5 G5:.5 C6:2 B5:1.5 G5:.5 D5:2 C5:1.5 E5:.5 A5:2 G5:1 F5:1 E5:2 F5:1.5 A5:.5 C6:2 E5:1.5 G5:.5 C6:2 D5:1 E5:1 F5:1 A5:1 G5:4 E5:1.5 G5:.5 C6:2 B5:1.5 D6:.5 G5:2 A5:1.5 C6:.5 E5:2 F5:1 E5:1 D5:1 G5:1 C5:4',
    chords: 'C G A F F C D G C G A F C',
    minor: 'AD',
  },
  birthday: {
    bpm: 132, bar: 3, pickup: 1,
    notes: 'G4:.75 G4:.25 A4:1 G4:1 C5:1 B4:2 G4:.75 G4:.25 A4:1 G4:1 D5:1 C5:2 G4:.75 G4:.25 G5:1 E5:1 C5:1 B4:1 A4:1 F5:.75 F5:.25 E5:1 C5:1 D5:1 C5:2 -:3',
    chords: 'C G G C C F C C C',
  },
};

let playing;
export function stopTune() {
  if (!playing) return;
  clearTimeout(playing.timer);
  playing.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
  playing = null;
}
export const duck = (low) => playing?.g.gain.setTargetAtTime(low ? 0.12 : 0.6, ctx.currentTime, 0.3);

export function playTune(id) {
  stopTune();
  const tune = TUNES[id];
  if (!tune || !ctx) return;
  const g = ctx.createGain();
  g.gain.value = 0.6;
  g.connect(out);
  g.connect(room);
  const me = (playing = { g, timer: 0 });
  const beat = 60 / tune.bpm;
  const pluck = (note, t, len, vol, pan) => {
    const f = 440 * 2 ** ((note - 69) / 12);
    for (const [mul, v, d] of [[1, 1, 1], [2.01, 0.22, 0.6], [4.8, 0.1, 0.22]]) {
      const o = ctx.createOscillator();
      const a = ctx.createGain();
      o.frequency.value = f * mul;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(vol * v, t + 0.004);
      a.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, len) * 1.7 * d);
      const p = ctx.createStereoPanner?.() ?? ctx.createGain();
      if (p.pan) p.pan.value = pan;
      o.connect(a).connect(p).connect(g);
      o.start(t);
      o.stop(t + Math.max(0.5, len) * 1.8);
    }
  };
  const round = (start) => {
    let t = start;
    for (const item of tune.notes.split(' ')) {
      const [name, len] = item.split(':');
      const d = Number(len) * beat;
      if (name !== '-') pluck(midi(name), t, d, 0.16, 0.12);
      t += d;
    }
    let b = start + (tune.pickup ?? 0) * beat;
    for (const c of tune.chords.split(' ')) {
      const root = 48 + N[c];
      const third = tune.minor?.includes(c) || (c === 'D' && id !== 'mayin') ? 3 : 4;
      [root, root + 7, root + 12 + third].forEach((n, i) => pluck(n, b + i * beat, beat * 1.6, 0.06, -0.25 + i * 0.15));
      b += tune.bar * beat;
    }
    me.timer = setTimeout(() => playing === me && round(Math.max(t, ctx.currentTime + 0.05)), (t - ctx.currentTime - 0.4) * 1000);
  };
  round(ctx.currentTime + 0.15);
}
