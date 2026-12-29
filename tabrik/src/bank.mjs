// Bank xabarini o'qish. Karta xabarlari Telegramga keladi (@HUMOcardbot, @CardXabarBot), egasi shu chatni botga ulaydi.
export const BANK_BOTS = { humocardbot: 'HUMOcardbot', cardxabarbot: 'CardXabarBot' };

/** Karta raqamiga qarab qaysi bot xabar berishini aytadi. */
export function bankBots(number = '') {
  if (/^9860/.test(number)) return ['HUMOcardbot'];
  if (/^(8600|5614|6262)/.test(number)) return ['CardXabarBot'];
  return Object.values(BANK_BOTS);
}

const NUMBER = /\d(?:[\d\s.,'’]*\d)?/gu;
/** "35 013.00", "35.013,00", "35,013" hammasi 35013. Tiyini bor summa bizniki emas. */
function toSum(raw) {
  const s = raw.replace(/[\s'’]/gu, '');
  const cents = /[.,](\d{1,2})$/.exec(s);
  if (cents && Number(cents[1])) return null;
  const n = Number((cents ? s.slice(0, cents.index) : s).replace(/[.,]/g, ''));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

const IN = /➕|пополнени|зачислени|perevod na kartu|перевод на карту|popolneni|zachisleni|kirim|tushum|toʻldirish|to'ldirish/iu;
const OUT = /➖|списани|оплата|spisani|oplata|chiqim|xarid/iu;
const BALANCE = /💰|💵|qoldiq|balans|баланс|остаток|доступно|dostupno|ostatok/iu;

/** Kirim summasini qaytaradi. Chiqim, qoldiq yoki tushunarsiz xabar bo'lsa null: shubhali pulga tabrik ochilmaydi. */
export function parseIncome(text) {
  const lines = String(text ?? '').split('\n');
  const plus = lines.find((l) => l.includes('➕'));
  if (plus) return (plus.match(NUMBER) ?? []).map(toSum).find(Boolean) ?? null;
  if (OUT.test(text) || !IN.test(text)) return null;
  for (const l of lines) {
    // Qoldiq shu qatorning o'zida turgan bo'lsa ham o'qilmaydi
    const m = /(\d(?:[\d\s.,'’]*\d)?)\s*(?:uzs|сум|so['ʻ‘]?m|sum)/iu.exec(l.split(BALANCE)[0]);
    const n = m && toSum(m[1]);
    if (n) return n;
  }
  return null;
}
