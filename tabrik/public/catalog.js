// Narxlar, bezaklar va qo'shimchalar. Sayt ham, server ham shu faylni o'qiydi; yakuniy summani doim server hisoblaydi.

export const LIMITS = { to: 40, from: 40, heading: 60, text: 700, question: 120, answer: 40, gift: 240, photos: 6, voiceSec: 30 };

/** Boshlang'ich narxlar, so'mda. Egasi botda «Narxlar» orqali almashtirsa, o'shanisi ishlaydi. */
export const PRICES = {
  asos: 20000,
  rasmlar: 10000,
  ovoz: 10000,
  sovga: 10000,
  musiqa: 5000,
  savol: 5000,
  vaqt: 5000,
  hammasi: 45000,
};

export const EXTRAS = [
  { id: 'ovoz', name: 'Ovozli tabrik', text: 'Oʻz ovozingizda 30 soniyagacha' },
  { id: 'rasmlar', name: 'Rasmlar albomi', text: '1 ta oʻrniga 6 tagacha rasm' },
  { id: 'sovga', name: 'Sovgʻa qutisi', text: 'Lentasini tortsa ochiladi, ichida sirli xabar va salyut' },
  { id: 'musiqa', name: 'Musiqa', text: 'Tabrik ochilganda kuy chaladi' },
  { id: 'savol', name: 'Savolli qulf', text: 'Faqat javobini bilgan odam ochadi' },
  { id: 'vaqt', name: 'Vaqtli ochilish', text: 'Siz aytgan daqiqada ochiladi, ungacha sanoq koʻrinadi' },
];

export const THEMES = [
  { id: 'tun', name: 'Qorli tun' },
  { id: 'archa', name: 'Archa' },
  { id: 'qizil', name: 'Suzani' },
  { id: 'oltin', name: 'Salyut' },
  { id: 'muz', name: 'Ayoz' },
  { id: 'bayram', name: 'Sharlar' },
];

export const TUNES = [
  { id: 'jingle', name: 'Jingle Bells' },
  { id: 'archa', name: 'Archa qoʻshigʻi' },
  { id: 'mayin', name: 'Mayin kuy' },
  { id: 'birthday', name: 'Tugʻilgan kun' },
];

export const HEADINGS = ['Yangi yilingiz muborak!', 'Yangi yil bilan!', 'Bu yil bizniki!', 'Tugʻilgan kuning bilan!', 'Tugʻilgan kuningiz muborak!'];

export const money = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')}\u00a0soʻm`;

/** Tabrikda qaysi pullik qo'shimchalar ishlatilgan. */
export function usedExtras(card) {
  return EXTRAS.filter(({ id }) => {
    if (id === 'ovoz') return Boolean(card.voice);
    if (id === 'rasmlar') return (card.photos?.length ?? 0) > 1;
    if (id === 'sovga') return Boolean(card.gift);
    if (id === 'musiqa') return Boolean(card.music);
    if (id === 'savol') return Boolean(card.question);
    return Boolean(card.opensAt);
  }).map((x) => x.id);
}

/** Alohida qo'shganda «hammasi birga» narxidan oshib ketsa, arzoni olinadi. */
export function total(extras, prices = PRICES) {
  const sum = extras.reduce((n, id) => n + prices[id], prices.asos);
  return Math.min(sum, Math.max(prices.hammasi, prices.asos));
}

/** Javobni solishtirish: katta-kichik harf, tinish belgisi va oʻ/o' farqi hisobga olinmaydi. */
export const plain = (s) => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

/** Sarlavha va qo'lyozma shriftlarida ʻ belgisi yo'q, ko'rinishi bir xil ‘ bilan almashtiriladi. */
export const pretty = (s) => s.replace(/[ʻ`']/g, '‘').replace(/ʼ/g, '’');
