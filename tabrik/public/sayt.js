import { EXTRAS, HEADINGS, LIMITS, PRICES, THEMES, TUNES, money, total, usedExtras, plain } from './catalog.js';
import { scene } from './art.js';
import { pieces } from './gaplar.js';
import { playTune, stopTune, wake } from './asmr.js';
import { record, toWav } from './ovoz.js';

const $ = (id) => document.getElementById(id);
function el(tag, props = {}, ...kids) {
  const { aria, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  for (const [k, v] of Object.entries(aria ?? {})) e.setAttribute(k === 'role' ? k : `aria-${k}`, v);
  e.append(...kids.filter((k) => k != null));
  return e;
}
const saved = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* joy yo'q yoki taqiqlangan: qoralama saqlanmaydi, xolos */ } };

async function api(path, options) {
  let r;
  try {
    r = await fetch(`/api${path}`, options);
  } catch {
    throw new Error('Internet uzildi. Tekshirib, qayta bosing.');
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Nimadir xato ketdi, qayta urinib koʻring');
  return data;
}

let prices = PRICES;

/* ---------- Bosh sahifa ---------- */

const SAMPLE = {
  demo: true,
  theme: 'tun', to: 'Dilnoza', from: 'Aziz', heading: 'Yangi yil bilan!', music: 'mayin', photos: [], voice: null,
  text: 'Telefonimda eng koʻp ochilgan chat seniki. Kulib yuborsang, gapim esimdan chiqadi. Yangi yilda birinchi xabarim ham senga!',
  gift: 'Kechki ovqat mendan. Soat yettida tayyor tur!',
};

function feed(frame, card) {
  const give = (e) => {
    if (e.source !== frame.contentWindow || e.data !== 'tayyor') return;
    removeEventListener('message', give);
    frame.contentWindow.postMessage({ card }, location.origin);
  };
  addEventListener('message', give);
}

function drawPrices() {
  $('from-price').textContent = `${money(prices.asos)}dan. Toʻlashdan oldin oʻzingiz koʻrasiz.`;
  $('price-list').replaceChildren(
    el('li', {}, el('span', {}, 'Asosiy tabrik', el('small', { textContent: 'Deraza, shamlar, 6 xil bezak, 1 ta rasm' })), el('b', { textContent: money(prices.asos) })),
    ...EXTRAS.map((x) => el('li', {}, el('span', {}, x.name, el('small', { textContent: x.text })), el('b', { textContent: `+${money(prices[x.id])}` }))),
    el('li', { className: 'all' }, el('span', {}, 'Hammasi birga', el('small', { textContent: `Alohida qoʻshsangiz ${money(EXTRAS.reduce((n, x) => n + prices[x.id], prices.asos))}` })), el('b', { textContent: money(total(EXTRAS.map((x) => x.id), prices)) })),
  );
  $('extras-tip').textContent = `Shart emas. Hammasini qoʻshsangiz ham ${money(prices.hammasi)}dan oshmaydi.`;
  $('photo-tip').textContent = `1 ta rasm narxga kiradi. 2 tadan 6 tagacha qoʻysangiz +${money(prices.rasmlar)}. Rasmsiz ham boʻladi.`;
}

const STATUS = { tolov: 'Toʻlov kutilmoqda', tekshiruv: 'Tekshirilyapti', rad: 'Toʻlov topilmadi', ochiq: 'Tayyor' };
function drawMine() {
  const list = saved('tabriklar', []);
  $('mine').hidden = !list.length;
  $('mine-list').replaceChildren(...list.map((o) => el('li', {}, el('a', { href: `#tolov/${o.id}` }, o.to, el('span', { textContent: STATUS[o.status] ?? '' })))));
}
function remember(o) {
  save('tabriklar', [{ id: o.id, to: o.to, status: o.status }, ...saved('tabriklar', []).filter((x) => x.id !== o.id)].slice(0, 12));
}

/* ---------- Yasash ---------- */

/** Tayyor tilaklar: jonli gap, hazil va bitta aniq tafsilot. Umumiy balandparvoz tilaklar faqat «Kattalarga»da. */
const TEMPLATES = {
  Doʻstimga: { heading: HEADINGS[2], text: 'Yana bir yil oʻtdi, biz esa hali ham oʻshamiz. Bahonalaringdan bitta kitob chiqadi. Lekin qiyin paytda telefonni birinchi boʻlib sen koʻtargansan. Yangi yilda pulimiz koʻp, uyqumiz toʻliq boʻlsin. Qarzingni kechirdim... Hazil, kechirmadim!' },
  Sevganimga: { heading: HEADINGS[1], text: 'Telefonimda eng koʻp ochilgan chat seniki. Kulib yuborsang, nima demoqchi boʻlganim esimdan chiqadi. Bu yil koʻp narsa oʻzgardi, sen haqingdagi fikrim oʻzgarmadi. Yangi yilda birinchi xabarim ham senga boʻladi. Hozir jilmayib turibsan, toʻgʻrimi?' },
  Onamga: { heading: HEADINGS[0], text: 'Onajon, «yetib oldingmi?» degan qoʻngʻirogʻingizni hech narsaga almashmayman. Baʼzan shoshib goʻshakni tez qoʻyaman, keyin oʻzim xafa boʻlaman. Qayerda ovqatlansam ham, sizniki boshqacha. Yangi yilda koʻproq qoʻngʻiroq qilaman, soʻz beraman. Sizni juda yaxshi koʻraman.' },
  Dadamga: { heading: HEADINGS[0], text: 'Dada, «puling bormi?» degan savolingiz aslida «seni yaxshi koʻraman» degani ekan. Buni kech tushundim. Men ham sizni yaxshi koʻraman. Yangi yilda bu savolni endi men sizga beray!' },
  Hamkasbga: { heading: HEADINGS[1], text: 'Hisobot, majlis, yana hisobot. Shularning hammasiga birga chidadik! Yangi yilda majlislar qisqa, oyliklar uzun boʻlsin. Choy navbati esa baribir sizniki.' },
  Ustozimga: { heading: HEADINGS[0], text: 'Ustoz, «bu menga kerak boʻlmaydi» deb oʻylagan darslarimning hammasi kerak boʻldi. Oʻshanda sabr qilganingiz uchun rahmat. Menga oʻxshagan shogird bilan oson boʻlmagandir! Yangi yilda hamma uy vazifasini vaqtida topshirsin.' },
  Kattalarga: { heading: HEADINGS[0], text: 'Yangi yilingiz muborak boʻlsin! Uyingizga tinchlik, dasturxoningizga baraka tilaymiz. Salomatligingiz mustahkam boʻlsin. Bizni duodan qoldirmang.' },
  'Tugʻilgan kun': { heading: HEADINGS[3], theme: 'bayram', music: 'birthday', text: 'Bugun hamma xabar ham, hamma tort ham senga! Yoshingni soʻramaymiz, tort qayerda deb soʻraymiz. Bu yil orzu qilganing oʻzi eshigingni taqillatib kelsin. Shamlarni yoqding, endi koʻzingni yumib tilak qil. Qildingmi? Unda bayram boshlandi!' },
};
const isTemplate = (text) => Object.values(TEMPLATES).some((t) => t.text === text);
const nextNewYear = () => `${new Date().getFullYear() + 1}-01-01T00:00`;

const draft = { to: '', from: '', text: '', heading: HEADINGS[0], theme: 'tun', music: 'jingle', gift: '', question: '', answer: '', opensAt: nextNewYear(), on: {}, ...saved('qoralama', {}) };
if (Date.parse(draft.opensAt) < Date.now()) draft.opensAt = nextNewYear();
const photos = []; // { blob, url }
let voice = null; // { blob, url }
draft.on.ovoz = false; // ovoz faylini brauzer eslab qolmaydi
const keep = () => save('qoralama', draft);

/** Ko'rish va hisob uchun bir xil shakl. */
function card() {
  const on = draft.on;
  return {
    theme: draft.theme, to: draft.to.trim(), from: draft.from.trim(), heading: draft.heading.trim(), text: draft.text.trim(),
    music: on.musiqa ? draft.music : null,
    gift: on.sovga ? draft.gift.trim() : '',
    question: on.savol ? draft.question.trim() : '',
    answer: on.savol ? draft.answer.trim() : '',
    opensAt: on.vaqt && draft.opensAt ? new Date(draft.opensAt).toISOString() : null,
    photos: photos.map((p) => p.url),
    voice: on.ovoz && voice ? voice.url : null,
  };
}
/** Yoqilgan, lekin hali to'ldirilmagan qo'shimcha ham narxda ko'rinsin. */
function chosen() {
  return EXTRAS.map((x) => x.id).filter((id) => (id === 'rasmlar' ? photos.length > 1 : draft.on[id]));
}

const form = $('make');
const steps = [...form.querySelectorAll('[data-step]')];
let step = 0;

function check(i) {
  const c = card();
  if (i === 0) return !c.to ? ['Kimga ekanini yozing', 'to'] : !c.from ? ['Oʻz ismingizni yozing', 'from'] : null;
  if (i === 1) return !c.text ? ['Tilagingizni yozing yoki tayyorini tanlang', 'text'] : !c.heading ? ['Oxirgi yozuvni toʻldiring', 'heading'] : null;
  if (i === 4) {
    const on = draft.on;
    if (on.ovoz && !voice) return ['Ovozingizni yozing yoki «Ovozli tabrik»ni oʻchiring'];
    if (on.sovga && !c.gift) return ['Quti ichidagi xabarni yozing', 'gift'];
    if (on.savol && !c.question) return ['Savolni yozing', 'question'];
    if (on.savol && !plain(c.answer)) return ['Savolning javobini yozing', 'answer'];
    if (on.vaqt && !(Date.parse(draft.opensAt) > Date.now())) return ['Ochilish vaqti kelajakda boʻlsin', 'opensAt'];
  }
  return null;
}
function complain(problem) {
  $('error').textContent = problem?.[0] ?? '';
  if (problem?.[1]) form.elements[problem[1]]?.focus();
}
/** Birinchi to'ldirilmagan qadam; hammasi joyida bo'lsa null. */
const gap = (upTo) => steps.slice(0, upTo).findIndex((_, i) => check(i));

function go(n) {
  stopTune();
  step = Math.max(0, Math.min(steps.length - 1, n));
  steps.forEach((s, i) => (s.hidden = i !== step));
  $('bar').style.width = `${((step + 1) / steps.length) * 100}%`;
  $('count').textContent = `${step + 1} / ${steps.length}`;
  $('next').textContent = step === steps.length - 1 ? 'Toʻlovga oʻtish' : 'Davom';
  $('see').hidden = step === 0 || step === steps.length - 1;
  complain(null);
  if (step === steps.length - 1) drawBill();
  scrollTo(0, 0);
  steps[step].querySelector('h2').focus({ preventScroll: true });
}
function drawTotal() {
  $('total').textContent = money(total(chosen(), prices));
}
function drawBill() {
  const list = chosen();
  const sum = list.reduce((n, id) => n + prices[id], prices.asos);
  const all = total(list, prices);
  $('bill').replaceChildren(
    el('li', {}, `${draft.to.trim()} uchun tabrik`, el('b', { textContent: money(prices.asos) })),
    ...list.map((id) => el('li', {}, EXTRAS.find((x) => x.id === id).name, el('b', { textContent: `+${money(prices[id])}` }))),
    all < sum ? el('li', {}, '«Hammasi birga» chegirmasi', el('b', { textContent: `−${money(sum - all)}` })) : null,
  );
}

function chips(box, items, isOn, pick) {
  const paint = () => [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', isOn(items[i])));
  box.replaceChildren(...items.map((x) => el('button', { type: 'button', textContent: x.name ?? x, onclick: () => (pick(x), paint()) })));
  paint();
  return paint;
}

function countCandles() {
  const n = draft.text.trim() ? pieces(draft.text).length : 0;
  $('candle-count').innerHTML = '<svg viewBox="0 0 14 32" aria-hidden="true"><path d="M7 1c3 5 4 6 4 9a4 4 0 0 1-8 0c0-3 2-4 4-9z" fill="#ff9d3c"/><path d="M3 16h8v16H3z" fill="#e2cda6"/></svg>'.repeat(n);
  $('candle-count').append(el('span', { textContent: n ? `${n} ta sham chiqadi` : '' }));
}

let paintHeading, paintTemplates;
for (const name of ['to', 'from', 'text', 'heading']) {
  const input = form.elements[name];
  input.value = draft[name];
  input.oninput = () => {
    draft[name] = input.value;
    keep();
    complain(null);
    if (name === 'text') { countCandles(); paintTemplates(); }
    if (name === 'heading') paintHeading();
  };
}
const setField = (name, v) => { form.elements[name].value = v; form.elements[name].oninput(); };
paintTemplates = chips($('templates'), Object.keys(TEMPLATES), (k) => draft.text === TEMPLATES[k].text, (k) => {
  if (draft.text.trim() && !isTemplate(draft.text) && !confirm('Yozganingiz oʻrniga tayyor tilak qoʻyilsinmi?')) return;
  const { text, heading, ...style } = TEMPLATES[k];
  Object.assign(draft, style);
  setField('text', text);
  setField('heading', heading);
  drawThemes();
  drawExtras();
});
paintHeading = chips($('heading-chips'), HEADINGS, (h) => draft.heading === h, (h) => setField('heading', h));
countCandles();

function drawThemes() {
  $('themes').replaceChildren(...THEMES.map((t) => {
    const art = el('i');
    art.innerHTML = scene(t.id);
    return el('label', {}, el('input', { type: 'radio', name: 'theme', value: t.id, checked: t.id === draft.theme, onchange: () => { draft.theme = t.id; keep(); } }), art, t.name);
  }));
}
drawThemes();

async function shrink(file, side = 1200, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('Bu fayl rasm emas yoki ochilmadi. Boshqasini tanlang.'); });
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const c = el('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) });
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    if (!blob) throw new Error('Rasmni tayyorlab boʻlmadi');
    return blob.size > 650_000 && quality > 0.5 ? shrink(file, side * 0.85, quality - 0.12) : blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function drawPhotos() {
  const add = el('label', {}, el('b', { textContent: '+' }), photos.length ? 'Yana rasm' : 'Rasm tanlash', el('input', { type: 'file', accept: 'image/*', multiple: true, onchange: async (e) => {
    const files = [...e.target.files];
    complain(null);
    for (const f of files.slice(0, LIMITS.photos - photos.length)) {
      try {
        const blob = await shrink(f);
        photos.push({ blob, url: URL.createObjectURL(blob) });
      } catch (err) {
        complain([err.message]);
      }
    }
    drawPhotos();
  } }));
  $('photos').replaceChildren(...photos.map((p, i) => el('div', {}, el('img', { src: p.url, alt: `${i + 1}-rasm` }), el('button', { type: 'button', textContent: '×', aria: { label: `${i + 1}-rasmni olib tashlash` }, onclick: () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); drawPhotos(); } }))), photos.length < LIMITS.photos ? add : '');
  $('photo-note').textContent = photos.length > 1 ? `Rasmlar albomi qoʻshildi: +${money(prices.rasmlar)}` : photos.length ? 'Bu rasm narxga kiradi' : '';
  drawTotal();
}

const field = (label, name, props = {}, tag = 'input') => {
  const input = el(tag, { name, value: draft[name], autocomplete: 'off', ...props, oninput: (e) => { draft[name] = e.target.value; keep(); complain(null); } });
  return el('label', {}, label, input);
};
function voiceBox() {
  const box = el('div', { className: 'rec' });
  const put = async (work) => {
    try {
      const blob = await work;
      if (voice) URL.revokeObjectURL(voice.url);
      voice = { blob, url: URL.createObjectURL(blob) };
      complain(null);
    } catch (e) {
      complain([e.message]);
    }
    idle();
  };
  const idle = () => box.replaceChildren(
    ...(voice ? [el('audio', { controls: true, src: voice.url })] : []),
    el('button', { type: 'button', className: voice ? '' : 'main', textContent: voice ? 'Qaytadan yozish' : 'Yozishni boshlash', onclick: async () => {
      try {
        const stop = el('button', { type: 'button', className: 'main', textContent: 'Toʻxtatish, 0 soniya' });
        const r = await record((s) => (stop.textContent = `Toʻxtatish, ${s} soniya`));
        stop.onclick = r.stop;
        complain(null);
        box.replaceChildren(stop, el('p', { textContent: 'Gapiring. 30 soniyada oʻzi toʻxtaydi.' }));
        await put(r.done);
      } catch (e) {
        complain([e.message]);
      }
    } }),
    el('label', { textContent: 'Fayldan tanlash' }, el('input', { type: 'file', accept: 'audio/*', onchange: (e) => e.target.files[0] && put(toWav(e.target.files[0])) })),
    voice ? '' : el('p', { textContent: 'Tinch xonada, telefonni ogʻzingizga yaqin tutib gapiring.' }),
  );
  idle();
  return box;
}
const MORE = {
  ovoz: () => voiceBox(),
  sovga: () => field('Quti ichida nima yozilsin?', 'gift', { rows: 3, maxLength: LIMITS.gift, placeholder: 'Kechki ovqat mendan. Soat yettida tayyor turing!' }, 'textarea'),
  musiqa: () => {
    const box = el('div', { className: 'chips' });
    chips(box, TUNES, (t) => t.id === draft.music, (t) => { draft.music = t.id; keep(); wake(); playTune(t.id); });
    return box;
  },
  savol: () => el('div', {}, field('Savol', 'question', { maxLength: LIMITS.question, placeholder: 'Birinchi marta qayerda koʻrishganmiz?' }), field('Javobi', 'answer', { maxLength: LIMITS.answer, placeholder: 'Universitetda' })),
  vaqt: () => field('Qachon ochilsin?', 'opensAt', { type: 'datetime-local' }),
};
function drawExtras() {
  $('extras').replaceChildren(...EXTRAS.filter((x) => x.id !== 'rasmlar').map((x) => {
    const on = Boolean(draft.on[x.id]);
    const box = el('div', { className: `extra${on ? ' on' : ''}` });
    const more = el('div', { className: 'more', hidden: !on }, MORE[x.id]());
    const sw = el('input', { type: 'checkbox', className: 'switch', checked: on, onchange: () => {
      draft.on[x.id] = sw.checked;
      box.classList.toggle('on', sw.checked);
      more.hidden = !sw.checked;
      if (x.id === 'musiqa' && !sw.checked) stopTune();
      keep();
      complain(null);
      drawTotal();
    } });
    box.append(el('label', {}, x.name, el('small', { textContent: x.text }), el('span', { className: 'cost', textContent: `+${money(prices[x.id])}` }), sw), more);
    return box;
  }));
}

function preview() {
  stopTune();
  const c = card();
  const f = el('iframe', { title: 'Tabrik', allow: 'autoplay' });
  feed(f, { ...c, to: c.to || 'Dilnoza', from: c.from || 'Aziz', heading: c.heading || HEADINGS[0], text: c.text || TEMPLATES.Doʻstimga.text });
  f.src = '/karta.html';
  $('viewer').showModal(); // avval oyna ochiladi: yashirin iframe'ning o'lchami 0 bo'ladi
  $('viewer-box').replaceChildren(f);
}
$('see').onclick = $('see-big').onclick = preview;
$('viewer-close').onclick = () => $('viewer').close();
$('viewer').onclose = () => $('viewer-box').replaceChildren();

$('back').onclick = () => history.back();
form.onsubmit = async (e) => {
  e.preventDefault();
  if (step < steps.length - 1) {
    const problem = check(step);
    if (problem) return complain(problem);
    location.hash = `yasash/${step + 2}`;
    return;
  }
  const next = $('next');
  next.disabled = true;
  complain(null);
  try {
    const files = [...photos.map((p) => ['rasm', p]), ...(draft.on.ovoz && voice ? [['ovoz', voice]] : [])];
    let n = 0;
    for (const [kind, f] of files) {
      next.textContent = `Yuklanmoqda ${++n}/${files.length}`;
      f.id ??= (await api(`/fayl/${kind}`, { method: 'POST', body: f.blob })).id;
    }
    const o = await api('/buyurtma', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...card(), photos: photos.map((p) => p.id), voice: draft.on.ovoz && voice ? voice.id : null }) });
    remember(o);
    location.hash = `tolov/${o.id}`;
  } catch (err) {
    complain([err.message]);
  } finally {
    next.disabled = false;
    next.textContent = 'Toʻlovga oʻtish';
  }
};

/* ---------- To'lov ---------- */

const linkOf = (id) => `${location.origin}/t/${id}`;
async function copy(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = 'Olindi';
  } catch {
    label.textContent = 'Oʻzingiz belgilang';
  }
  setTimeout(() => (label.textContent = 'Nusxa'), 2500);
}
function copyRow(shown, value, kind = '') {
  const label = el('span', { textContent: 'Nusxa' });
  return el('button', { type: 'button', className: `copy ${kind}`, onclick: () => copy(value, label) }, el('b', { textContent: shown }), label);
}

let poll, drawn, since;
function drawPay(o) {
  const top = el('div', { className: 'top' }, el('button', { type: 'button', className: 'icon', aria: { label: 'Bosh sahifa' }, onclick: () => (location.hash = ''), innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>' }), `${o.to} uchun tabrik`);
  if (o.status === 'ochiq') {
    const url = linkOf(o.id);
    const text = `${o.to}, bu sizga. Tovushni yoqib oching`;
    $('pay').replaceChildren(top, el('h2', { textContent: 'Tabrik tayyor!', tabIndex: -1 }), el('div', { className: 'status' },
      el('p', { textContent: `Endi havolani ${o.to}ga yuboring. Istagancha marta ochsa boʻladi.` }), copyRow(url.replace(/^https?:\/\//, ''), url, 'link'),
      el('a', { className: 'cta', href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener', textContent: 'Telegramda yuborish' }),
      el('a', { className: 'cta second', href: url, target: '_blank', rel: 'noopener', textContent: 'Oʻzim ochib koʻraman' })), el('a', { className: 'plain', href: '#yasash', textContent: 'Yana birini yasash' }));
    return;
  }
  if (o.status === 'tekshiruv') {
    $('pay').replaceChildren(top, el('h2', { textContent: 'Toʻlov tekshirilyapti', tabIndex: -1 }), el('div', { className: 'status', innerHTML: '<svg class="wait" viewBox="0 0 44 70" aria-hidden="true"><path class="f" d="M22 2c9 13 12 19 12 25a12 12 0 0 1-24 0c0-6 5-12 12-25z" fill="#ff9d3c"/><path d="M12 42h20v28H12z" fill="#e2cda6"/></svg>' },
      el('p', { textContent: o.how === 'avto' ? `Chekingiz yetib bordi. ${money(o.amount)} tushishi bilan havola shu yerda oʻzi chiqadi, odatda 1–2 daqiqa.` : `Chekingiz yetib bordi. ${money(o.amount)} tushganini koʻrishimiz bilan havola shu yerda chiqadi.` }),
      el('p', { className: 'tip', textContent: 'Sahifani yopsangiz ham boʻladi: shu telefonda saytga qayta kirsangiz, tabrik «Mening tabriklarim»da turadi.' })));
    return;
  }
  const note = el('p', { className: 'error', aria: { role: 'alert' } });
  const send = async (file, button) => {
    note.textContent = '';
    button.classList.add('off');
    try {
      const body = file && (await shrink(file, 1400, 0.8));
      drawOrder(await api(`/buyurtma/${o.id}/chek`, { method: 'POST', body: body || undefined, headers: body ? { 'content-type': 'image/jpeg' } : {} }));
      scrollTo(0, 0);
    } catch (e) {
      note.textContent = e.message;
    } finally {
      button.classList.remove('off');
    }
  };
  const upload = el('label', { className: 'upload' }, 'Chekni tanlash', el('input', { type: 'file', accept: 'image/*', onchange: (e) => e.target.files[0] && send(e.target.files[0], upload) }));
  const none = el('button', { type: 'button', className: 'plain', textContent: 'Chek yoʻq, lekin toʻladim', onclick: () => send(null, none) });
  $('pay').replaceChildren(top, el('h2', { textContent: '3 qadam qoldi', tabIndex: -1 }),
    o.status === 'rad' ? el('div', { className: 'status bad' }, el('b', { textContent: 'Toʻlov topilmadi. ' }), `Kartaga ${money(o.amount)} tushmagan. Bank ilovasida tekshirib, chekni qayta yuboring.`) : '',
    el('ol', { className: 'do' },
      el('li', {}, el('h3', { textContent: 'Karta raqamidan nusxa oling' }), copyRow(o.payTo.number.replace(/(\d{4})(?=\d)/g, '$1 '), o.payTo.number), el('p', { textContent: `Karta egasi: ${o.payTo.owner}` })),
      el('li', {}, el('h3', { textContent: 'Aynan shu summani oʻtkazing' }), copyRow(money(o.amount), String(o.amount)), el('p', { textContent: 'Payme, Click yoki bank ilovangizdan. Yaxlitlamang: oxirgi raqamlar toʻlovingizni tanish uchun kerak.' })),
      el('li', {}, ...(o.how === 'avto' && o.status === 'tolov'
        ? [el('h3', { textContent: 'Shu sahifada kutib turing' }), el('p', { textContent: 'Pul tushishi bilan tabrik oʻzi ochiladi, odatda 1–2 daqiqa. 5 daqiqada ochilmasa, chek rasmini yuboring.' })]
        : [el('h3', { textContent: 'Chek rasmini shu yerga yuboring' }), el('p', { textContent: o.how === 'chek' && o.status === 'tolov' ? 'Toʻlagach chiqqan sahifani skrinshot qiling. Yuborishingiz bilan tabrik ochiladi. Pul tushmagani koʻrinsa, yopib qoʻyiladi.' : 'Toʻlagach chiqqan sahifani skrinshot qilib oling.' })]), upload, none, note)));
}
function drawOrder(o) {
  remember(o);
  // Holat o'zgarmasa qayta chizilmaydi: mijoz chek tanlayotgan bo'lsa, tugma qo'lidan ketmasin
  const face = `${o.id} ${o.status} ${o.how}`;
  if (drawn !== face) drawPay(o);
  if (drawn !== face) since = Date.now();
  drawn = face;
  clearTimeout(poll);
  if (o.status !== 'ochiq') poll = setTimeout(() => refresh(o.id), document.hidden || Date.now() - since > 600_000 ? 30_000 : 5000);
}
async function refresh(id, first) {
  try {
    const o = await api(`/buyurtma/${id}`);
    if (location.hash === `#tolov/${id}`) drawOrder(o);
  } catch (e) {
    if (first) $('pay').replaceChildren(el('h2', { textContent: 'Ochilmadi' }), el('p', { textContent: e.message }), el('a', { className: 'cta', href: '#', textContent: 'Bosh sahifa' }));
    else poll = setTimeout(() => refresh(id), 8000);
  }
}
document.addEventListener('visibilitychange', () => {
  const id = location.hash.match(/^#tolov\/([\w-]+)$/)?.[1];
  if (!document.hidden && id && poll) { clearTimeout(poll); refresh(id); }
});

/* ---------- Sahifalar ---------- */

function route() {
  const [name, arg] = location.hash.slice(1).split('/');
  clearTimeout(poll);
  poll = drawn = null;
  stopTune();
  $('home').hidden = name === 'yasash' || name === 'tolov';
  form.hidden = name !== 'yasash';
  $('pay').hidden = name !== 'tolov';
  if (name === 'yasash') {
    const want = Number(arg ?? 1) - 1;
    const missing = gap(want);
    if (missing >= 0) return void history.replaceState(null, '', `#yasash/${missing + 1}`), go(missing);
    go(want);
  } else if (name === 'tolov') {
    $('pay').replaceChildren(el('p', { className: 'tip', textContent: 'Yuklanmoqda…' }));
    scrollTo(0, 0);
    refresh(arg, true);
  } else {
    drawMine();
    scrollTo(0, 0);
  }
}
drawPrices();
drawPhotos();
drawExtras();
addEventListener('hashchange', route);
feed($('demo'), SAMPLE);
// Namuna bizdan oldin yuklanib bo'lgan bo'lsa, «tayyor» signali o'tib ketgan: qayta so'raymiz
$('demo').contentWindow.postMessage('kimsan', location.origin);
route();
api('/narxlar').then((r) => {
  prices = r.prices;
  $('closed').hidden = r.open;
  drawPrices();
  drawPhotos();
  drawExtras();
  if (step === steps.length - 1) drawBill();
}).catch(() => {});
