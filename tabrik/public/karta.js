import { pretty, plain } from './catalog.js';
import * as snd from './asmr.js';
import { pieces } from './gaplar.js';
import { COAT, drawFrost, particles, scene } from './art.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
const NS = 'http://www.w3.org/2000/svg';
function svg(box, inner) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = inner;
  return s;
}

/** Faqat shu sahifani suradi: scrollIntoView namunani o'rab turgan bosh sahifani ham sakratib yuborardi. */
function glide(e, at) {
  const r = e.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top - at * (innerHeight - r.height), behavior: 'smooth' });
}

let fx;
function dress(theme) {
  document.body.className = `t-${theme} shut`;
  $('scene').innerHTML = scene(theme);
  fx?.stop();
  fx = particles($('fx'), theme);
}

/* ---------- 1. Deraza ---------- */

const glass = $('glass');
/** Katta yozuv: eng uzun so'z ham bitta qatorga sig'adigan o'lchamda. */
function fit(text, max) {
  const longest = Math.max(...text.split(/\s+/).map((w) => [...w].length));
  return `${Math.max(17, Math.min(max, innerWidth * 0.135, (innerWidth - 56) / (longest * 0.71)))}px`;
}
function title(text, max = 52) {
  const h = el('h1', { textContent: pretty(text) });
  h.style.fontSize = fit(text, max);
  return h;
}
/** Oyna ustidagi yozuvni almashtiradi. */
function say(...nodes) {
  glass.replaceChildren(...nodes);
}
/** Oyna hali ko'rsatilmagan bo'lsa o'lchami 0 bo'ladi, o'shanda chizilgan qirov bo'sh qolardi. */
const sized = () => (innerWidth && innerHeight ? null : new Promise((r) => addEventListener('resize', r, { once: true })));
/** Oddiy xotirada chiziladi: kuchsiz telefonda videoxotira tugasa, brauzer grafikadagi canvasni o'chirib yuboradi. */
const ink = () => $('frost').getContext('2d', { willReadFrequently: true });
function frosted() {
  const { width: w, height: h } = $('frost');
  if (!w || !h) return false;
  const px = ink().getImageData(0, 0, w, h).data;
  for (let i = 3; i < px.length; i += 4 * 97) if (px[i] > 100) return true;
  return false;
}
function frost(theme) {
  const c = $('frost');
  const d = Math.min(1.75, devicePixelRatio || 1);
  c.width = Math.round(innerWidth * d);
  c.height = Math.round(innerHeight * d);
  drawFrost(ink(), c.width, c.height, theme);
}
function knockOnGlass() {
  snd.wake();
  snd.knock();
  snd.ambience(0);
  snd.buzz([12, 170, 12]);
  $('window').classList.remove('tap');
  void $('window').offsetWidth;
  $('window').classList.add('tap');
}

/** Chertilguncha kutadi: brauzer tovushni aynan shu bosishdan keyin yoqadi. */
function waitKnock({ to, from }) {
  return new Promise((done) => {
    const b = el('button', { type: 'button', className: 'big', textContent: 'Derazani cherting' });
    say(title(to), el('p', { textContent: `${from} sizga tabrik qoldirdi. U shu deraza ortida.` }), b, el('p', { className: 'small', textContent: 'Tovushni yoqing. Quloqchin bilan yana yoqimli.' }));
    b.onclick = () => {
      b.disabled = true;
      knockOnGlass();
      setTimeout(done, 650);
    };
  });
}

function askQuestion(question, check) {
  return new Promise((done) => {
    const input = el('input', { name: 'javob', autocomplete: 'off', maxLength: 40, required: true });
    input.setAttribute('aria-label', 'Javobingiz');
    const note = el('p', { className: 'bad' });
    note.setAttribute('role', 'alert');
    const b = el('button', { className: 'big', textContent: 'Javob berish' });
    const form = el('form', {}, input, note, b);
    say(el('p', { textContent: 'Ichkaridan savol keldi:' }), title(question, 36), form);
    form.onsubmit = async (e) => {
      e.preventDefault();
      b.disabled = true;
      note.textContent = '';
      const res = await check(input.value).catch((err) => ({ error: err.message }));
      b.disabled = false;
      if (res.ok) return done(res.data);
      snd.knock();
      note.textContent = res.error ?? 'Toʻgʻri kelmadi, yana oʻylab koʻring.';
    };
  });
}

/** Barmoq bilan artish. Yarmidan ko'pi ochilsa, qolgani o'zi eriydi. */
function wipe(theme) {
  return new Promise((done) => {
    const c = $('frost');
    const g = ink();
    let k = 1, width = 0;
    const COLS = 12, ROWS = 20;
    const cells = new Set();
    const drips = [];
    /** Artiladigan narsa borligiga ishonch: yo'qolgan yoki telefon burilgan bo'lsa, qaytadan chiziladi. */
    const ready = () => {
      if (over || document.hidden || !innerWidth) return;
      if (innerWidth !== width || !frosted()) {
        if (width || !frosted()) frost(theme);
        cells.clear();
        drips.length = 0;
      }
      width = innerWidth;
      k = c.width / width;
      g.globalCompositeOperation = 'destination-out';
    };
    let last = null, over = false, raf = 0;
    const hand = svg('0 0 74 74', '<path d="M30 40V16a6 6 0 0 1 12 0v18l14 4c5 1 8 5 7 10l-3 14c-1 5-5 8-10 8H38c-4 0-7-2-9-5L17 47c-3-5 3-10 7-6z" fill="#fff" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>');
    hand.setAttribute('class', 'finger');
    say(el('p', { textContent: `Endi ${COAT[theme].word} barmogʻingiz bilan arting` }), hand);
    $('skip').hidden = false;
    $('window').classList.add('wiping');
    ready();
    addEventListener('resize', ready);
    document.addEventListener('visibilitychange', ready);
    const dab = (x, y, r) => {
      const s = g.createRadialGradient(x, y, r * 0.35, x, y, r);
      s.addColorStop(0, 'rgba(0,0,0,.95)');
      s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, y, r, 0, 6.3);
      g.fill();
    };
    const flow = () => {
      raf = requestAnimationFrame(flow);
      for (const d of drips) {
        d.y += d.v;
        d.v = Math.max(0.3, d.v + (Math.random() - 0.45) * 0.5);
        d.left -= d.v;
        dab(d.x + Math.sin(d.y / 26) * 2 * k, d.y, d.r);
      }
      for (let i = drips.length; i--; ) if (drips[i].left < 0 || drips[i].y > c.height) drips.splice(i, 1);
    };
    raf = requestAnimationFrame(flow);
    const move = (e) => {
      if (!last || over) return;
      for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
        const dx = p.clientX - last.x, dy = p.clientY - last.y;
        const dist = Math.hypot(dx, dy);
        const steps = Math.max(1, Math.ceil(dist / 9));
        for (let i = 1; i <= steps; i++) {
          const x = last.x + (dx * i) / steps, y = last.y + (dy * i) / steps;
          dab(x * k, y * k, (30 + Math.random() * 9) * k);
          cells.add(((x / innerWidth) * COLS | 0) + COLS * ((y / innerHeight) * ROWS | 0));
        }
        const now = performance.now();
        snd.scrape(dist / Math.max(4, now - last.t), (p.clientX / innerWidth) * 2 - 1);
        if (dist > 5 && Math.random() < 0.07 && drips.length < 9) {
          drips.push({ x: p.clientX * k, y: p.clientY * k, v: 1.2 * k, r: (3 + Math.random() * 4) * k, left: (90 + Math.random() * 230) * k });
          snd.drip((p.clientX / innerWidth) * 2 - 1);
        }
        if (dist > 8 && Math.random() < 0.3) snd.buzz(4);
        last = { x: p.clientX, y: p.clientY, t: now };
      }
      if (cells.size > COLS * ROWS * 0.42) finish();
    };
    const down = (e) => {
      glass.classList.add('away');
      last = { x: e.clientX, y: e.clientY, t: performance.now() };
      c.setPointerCapture?.(e.pointerId);
      dab(e.clientX * k, e.clientY * k, 34 * k);
      snd.wake();
    };
    const up = () => (last = null);
    function finish() {
      if (over) return;
      over = true;
      cancelAnimationFrame(raf);
      removeEventListener('resize', ready);
      document.removeEventListener('visibilitychange', ready);
      c.removeEventListener('pointerdown', down);
      c.removeEventListener('pointermove', move);
      $('skip').hidden = true;
      glass.classList.add('away');
      snd.shimmer();
      snd.buzz(20);
      $('window').classList.add('gone');
      setTimeout(() => {
        $('window').hidden = true;
        done();
      }, 1200);
    }
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    $('skip').onclick = finish;
  });
}

/* ---------- 2. Shamlar ---------- */

const CANDLE = (h, c) => `<path class="wick" d="M26 ${116 - h - 12}h2v13h-2z" fill="#3a2418"/><g transform="translate(0 ${116 - h - 57})"><g class="flame"><g><path d="M27 8c9 13 13 20 13 27a13 13 0 0 1-26 0c0-7 6-12 13-27z" fill="#ff9d3c"/><path d="M27 22c5 7 7 11 7 15a7 7 0 0 1-14 0c0-4 4-8 7-15z" fill="#fff1c1"/></g></g></g><path d="M13 ${116 - h}q14-7 28 0v${h - 8}q-14 7-28 0z" fill="${c}"/><path d="M13 ${116 - h}q14-7 28 0q-3 6-5 4t-4 9q-2 6-4-2t-5-3-4 7-6-15z" fill="#fff" opacity=".55"/>`;

async function candles(card) {
  const texts = pieces(card.text);
  const wax = { tun: '#e9d9bd', archa: '#d8482f', qizil: '#f0b13c', oltin: '#f2d083', muz: '#5aa3c0', bayram: '#e8596b' }[card.theme];
  const hint = $('candle-hint');
  const all = texts.length;
  hint.textContent = all > 1 ? `${all} ta sham, ${all} ta tilak. Birinchisini yoqing` : 'Shamni bosib yoqing';
  $('for').textContent = pretty(`${card.to} uchun`);
  let lit = 0;
  await new Promise((done) => {
    const list = texts.map((_, i) => {
      const b = el('button', { type: 'button', className: 'candle' }, svg('0 0 54 122', CANDLE(52 + ((i * 37) % 26), wax)));
      b.setAttribute('aria-label', `${i + 1}-sham`);
      b.onclick = async () => {
        if (b.classList.contains('lit')) return;
        const n = lit++;
        const pan = all > 1 ? (i / (all - 1)) * 1.2 - 0.6 : 0;
        b.classList.add('lit');
        b.classList.remove('next');
        snd.wake();
        snd.strike(pan);
        snd.chime(n, 0.08, 0.35);
        snd.buzz(10);
        snd.ambience(lit / all);
        document.body.style.setProperty('--warm', lit / all);
        const text = texts[n];
        const sec = Math.min(3.4, 0.7 + text.length * 0.034);
        const p = el('p', { textContent: pretty(text), className: text.length < 34 ? 'short' : '' });
        p.style.setProperty('--t', `${sec}s`);
        $('lines').append(p);
        snd.pencil(sec);
        glide(p, 0.42);
        const left = all - lit;
        hint.textContent = left ? `Yana ${left} ta sham qoldi` : '';
        list.find((x) => !x.classList.contains('lit'))?.classList.add('next');
        if (!left) {
          await wait(sec * 1000 + 700);
          done();
        }
      };
      return b;
    });
    list[0]?.classList.add('next');
    $('candles').replaceChildren(...list);
  });
}

/* ---------- 3. Bayram ---------- */

function show(section, run) {
  section.hidden = false;
  new IntersectionObserver((rows, o) => {
    if (!rows.some((r) => r.isIntersecting)) return;
    o.disconnect();
    run?.();
  }, { threshold: 0.35 }).observe(section);
}

function voice(card) {
  const audio = new Audio(card.voice);
  audio.preload = 'auto';
  const icon = (d) => svg('0 0 24 24', `<path d="${d}"/>`);
  const PLAY = 'M6 3l15 9-15 9z', PAUSE = 'M5 3h5v18H5zM14 3h5v18h-5z';
  const btn = el('i', {}, icon(PLAY));
  const bars = el('span', { className: 'bars' }, ...Array.from({ length: 34 }, (_, i) => {
    const b = el('b');
    b.style.height = `${22 + 70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))}%`;
    return b;
  }));
  const player = el('button', { type: 'button', className: 'player' }, btn, bars);
  player.setAttribute('aria-label', 'Ovozli tabrikni eshitish');
  player.onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
  const paint = () => {
    btn.replaceChildren(icon(audio.paused ? PLAY : PAUSE));
    snd.duck(!audio.paused);
  };
  audio.onplay = audio.onpause = paint;
  audio.onended = () => { audio.currentTime = 0; paint(); };
  audio.ontimeupdate = () => [...bars.children].forEach((b, i, a) => b.classList.toggle('on', audio.currentTime > 0 && i / a.length <= audio.currentTime / (audio.duration || 1)));
  $('voice').replaceChildren(el('h2', { textContent: pretty(`${card.from} sizga ovoz qoldirdi`) }), player);
  show($('voice'));
}

function gift(card) {
  const g = $('gift');
  const box = el('button', { type: 'button', className: 'box' }, svg('0 0 250 240', `<path d="M40 108h170v122H40z" fill="#b3202f"/><path d="M40 108h170v16H40z" fill="#000" opacity=".16"/><g class="band"><path d="M112 108h26v122h-26z" fill="#f0c060"/></g><g class="lid"><path d="M28 74h194v38H28z" fill="#cf2f3e"/><g class="band"><path d="M112 74h26v38h-26z" fill="#ffd982"/></g></g><g class="bow"><path d="M125 74C96 34 58 38 66 60c5 14 38 15 59 14zm0 0c29-40 67-36 59-14-5 14-38 15-59 14z" fill="#ffd982" stroke="#d69f3c" stroke-width="3"/><path d="M125 74c16 14 40 16 66 6" fill="none" stroke="#ffd982" stroke-width="9" stroke-linecap="round"/><circle cx="125" cy="72" r="11" fill="#f0c060"/></g>`));
  box.setAttribute('aria-label', 'Sovgʻani ochish');
  const hint = el('p', { className: 'hint', textContent: 'Lentani oʻngga torting' });
  g.replaceChildren(el('h2', { textContent: 'Bu quti ham sizga' }), box, hint);
  let from = null, pull = 0, done = false;
  const set = (v) => {
    if (v > pull + 0.03) { snd.ribbon(v); snd.buzz(3); }
    pull = v;
    box.style.setProperty('--pull', v);
  };
  const open = async () => {
    if (done) return;
    done = true;
    snd.wake();
    for (let v = pull; v < 1; v += 0.08) { set(v); await wait(26); }
    snd.paper();
    snd.buzz([20, 60, 20]);
    await wait(420);
    snd.pop();
    g.classList.add('open');
    hint.remove();
    const note = el('p', { className: 'secret', textContent: pretty(card.gift) });
    g.append(note);
    fireworks(6);
    await wait(700);
    if (note.getBoundingClientRect().bottom > innerHeight - 20) glide(note, 0.8); // ichidagi yozuv ham ekrandan pastda qolmasin
  };
  box.onpointerdown = (e) => { from = e.clientX; box.setPointerCapture?.(e.pointerId); snd.wake(); };
  box.onpointermove = (e) => { if (from !== null && !done) { set(Math.max(0, Math.min(1, (e.clientX - from) / 130))); if (pull >= 1) open(); } };
  box.onpointerup = box.onpointercancel = () => { from = null; if (!done) set(0); };
  // Tortishni bilmagan yoki klaviaturadagi odam uchun: oddiy bosish ham ochadi
  box.onclick = open;
  show(g);
}

async function fireworks(n) {
  for (let i = 0; i < n; i++) {
    const x = 0.15 + Math.random() * 0.7;
    fx.burst(x * innerWidth, (0.14 + Math.random() * 0.34) * innerHeight);
    snd.firework(x * 2 - 1);
    snd.buzz(12);
    await wait(260 + Math.random() * 380);
  }
}

/** Pastda hali ko'rilmagan narsa bo'lsa, uni aytib turadi: kichik oynada quti ekrandan pastda qolib ketardi. */
function guide() {
  const cue = $('cue');
  const stops = [...$('photos').children, $('voice'), $('gift')];
  const names = { voice: 'Pastda ovozli tabrik bor', gift: 'Pastda sovgʻa bor' };
  const next = () => {
    const seen = (e) => e.getBoundingClientRect().top + Math.min(e.offsetHeight, innerHeight) / 2 < innerHeight * 0.95;
    return stops.find((e) => e.offsetHeight && !seen(e));
  };
  const go = () => {
    const e = next();
    if (e) glide(e, e.offsetHeight < innerHeight ? 0.5 : 0);
  };
  const paint = () => {
    const e = next();
    cue.hidden = !e;
    if (e) cue.firstElementChild.textContent = names[e.id] ?? 'Pastda rasm bor';
  };
  cue.onclick = go;
  addEventListener('scroll', paint, { passive: true });
  addEventListener('resize', paint);
  // O'zi surmagan odamni birinchi sovg'agacha o'zimiz olib boramiz
  let touched = false;
  for (const t of ['pointerdown', 'wheel', 'keydown']) addEventListener(t, () => (touched = true), { once: true, passive: true });
  setTimeout(() => {
    paint();
    setTimeout(() => touched || go(), 3000);
  }, 2000);
}

function celebrate(card) {
  $('heading').replaceChildren(...pretty(card.heading).split(' ').flatMap((w, i) => {
    const s = el('span', { textContent: w });
    s.style.setProperty('--i', i);
    return [s, ' '];
  }));
  $('heading').style.fontSize = fit(card.heading, 62);
  $('sign').textContent = pretty(card.from);
  $('after').hidden = false;
  glide(document.querySelector('.finale'), 0);
  setTimeout(() => { snd.shimmer(); fireworks(4); }, 600);
  if (card.photos.length) {
    $('photos').replaceChildren(...card.photos.map((src, i) => {
      const f = el('figure', {}, el('img', { src, alt: '' }));
      f.style.setProperty('--r', `${[-2.2, 1.7, -1.2, 2.4, -1.8, 1.1][i]}deg`);
      new IntersectionObserver(([r], o) => {
        if (!r.isIntersecting) return;
        o.disconnect();
        f.classList.add('clear');
        snd.chime(2 + i, 0.05);
      }, { threshold: 0.4 }).observe(f);
      return f;
    }));
    $('photos').hidden = false;
  }
  if (card.voice) voice(card);
  if (card.gift) gift(card);
  guide();
}

function music(card) {
  if (!card.music) return;
  const m = $('mute');
  snd.playTune(card.music);
  m.hidden = false;
  m.onclick = () => {
    const off = m.getAttribute('aria-pressed') !== 'true';
    m.setAttribute('aria-pressed', off);
    off ? snd.stopTune() : snd.playTune(card.music);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) snd.stopTune();
    else if (m.getAttribute('aria-pressed') !== 'true') snd.playTune(card.music);
  });
}

async function play(card) {
  await wipe(card.theme);
  document.body.classList.remove('shut');
  $('story').inert = false;
  music(card);
  await candles(card);
  celebrate(card);
}

/* ---------- Qaysi tabrik? ---------- */

async function api(id, extra = {}) {
  const q = new URLSearchParams(extra);
  const key = new URLSearchParams(location.search).get('k');
  if (key) q.set('k', key);
  const r = await fetch(`/api/tabrik/${id}?${q}`);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error);
  return data;
}

function message(head, text) {
  say(title(head, 44), el('p', { textContent: text }), el('a', { href: '/', className: 'big', textContent: 'Tabrik yasash' }));
}

function countdown(s) {
  const drift = Date.parse(s.now) - Date.now();
  const parts = ['kun', 'soat', 'daqiqa', 'soniya'].map((n) => {
    const b = el('b');
    return { b, box: el('div', {}, b, n) };
  });
  say(title(s.to), el('p', { textContent: `${s.from} sizga tabrik qoldirdi. U vaqti kelganda ochiladi:` }), el('div', { className: 'count' }, ...parts.map((p) => p.box)), el('p', { className: 'small', textContent: 'Shu sahifani oʻsha payt qayta oching.' }));
  return new Promise((done) => {
    const tick = () => {
      const left = Math.max(0, Math.floor((Date.parse(s.opensAt) - Date.now() - drift) / 1000));
      [left / 86400, (left / 3600) % 24, (left / 60) % 60, left % 60].forEach((v, i) => (parts[i].b.textContent = String(Math.floor(v)).padStart(2, '0')));
      if (left <= 0) { clearInterval(timer); setTimeout(done, 900); }
    };
    const timer = setInterval(tick, 1000);
    tick();
  });
}

async function openLive(id) {
  await sized();
  let s = await api(id);
  dress(s.theme ?? s.card?.theme ?? 'tun');
  frost(s.theme ?? s.card?.theme ?? 'tun');
  if (s.state === 'yopiq') return message('Hali ochilmagan', 'Bu tabrikning toʻlovi tasdiqlanmagan. Tasdiqlangach, shu havolaning oʻzida ochiladi.');
  while (s.state === 'vaqt') {
    await countdown(s);
    s = await api(id);
  }
  await waitKnock(s.card ?? s);
  if (s.state === 'savol') {
    s = await askQuestion(s.question, async (javob) => {
      const r = await api(id, { javob });
      return r.state === 'ochiq' ? { ok: true, data: r } : {};
    });
  }
  await play(s.card);
}

/** Yasash sahifasidagi ko'rish: mazmun serverga bormaydi, shu telefonning o'zidan keladi. */
async function openPreview(card) {
  await sized();
  dress(card.theme);
  document.body.classList.toggle('demo', Boolean(card.demo));
  frost(card.theme);
  await waitKnock(card);
  if (card.question) await askQuestion(card.question, async (a) => ({ ok: plain(a) === plain(card.answer), error: `Koʻrishda javob: ${card.answer}` }));
  await play(card);
}

const id = location.pathname.match(/^\/t\/([\w-]+)/)?.[1];
if (id) {
  openLive(id).catch((e) => {
    dress('tun');
    frost('tun');
    message('Tabrik ochilmadi', e.message);
  });
} else {
  const receive = (e) => {
    if (e.origin !== location.origin) return;
    if (e.data === 'kimsan') return void e.source.postMessage('tayyor', location.origin);
    if (!e.data?.card) return;
    removeEventListener('message', receive);
    openPreview(e.data.card);
  };
  addEventListener('message', receive);
  parent.postMessage('tayyor', location.origin);
}
