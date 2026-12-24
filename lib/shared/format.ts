const NBSP = '\u00a0';

export function groupDigits(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

export function money(n: number): string {
  return `${groupDigits(n)}${NBSP}soʻm`;
}

/** O'zbek raqamini +998XXXXXXXXX ko'rinishiga keltiradi, noto'g'ri bo'lsa null. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  const local = d.length === 12 && d.startsWith('998') ? d.slice(3) : d.length === 9 ? d : null;
  return local ? `+998${local}` : null;
}

export function prettyPhone(raw: string): string {
  const m = raw.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`.replace(/ /g, NBSP) : raw;
}

export function prettyCard(raw: string): string {
  return raw.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, `$1${NBSP}`);
}

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

/** "24-dek, 18:05" — doim Toshkent vaqtida. */
export function dateTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return `${dayMonth(d.toISOString())}, ${clock(iso)}`;
}

export function clock(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** Sana allaqachon mahalliy (YYYY-MM-DD...) bo'lsa. */
export function dayMonth(ymd: string): string {
  const [, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return `${d}-${MONTHS[m - 1]}`;
}

export function km(n: number): string {
  return `${String(n).replace('.', ',')}${NBSP}km`;
}

export function cafeName(s: { name: string; branch: string }): string {
  return s.branch ? `${s.name} ${s.branch}` : s.name;
}

/** Yetkazish chegarasi. Brendning filiallari ko'p, shuning uchun qaysi filialdan ekani aytiladi. */
export function deliveryLimit(s: { branch: string; maxKm: number }): string {
  return `${s.branch ? `${s.branch} filialidan faqat` : 'Faqat'} ${km(s.maxKm)} gacha yetkazamiz`;
}
