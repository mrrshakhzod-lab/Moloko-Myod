import type { OrderStatus, OrderType, Settings } from './types.ts';

const EARTH_KM = 6371;
/** Ko'cha yo'li to'g'ri chiziqdan o'rtacha shuncha uzun bo'ladi. */
export const ROAD_FACTOR = 1.3;

export function roadKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  const straight = 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(straight * ROAD_FACTOR * 10) / 10;
}

export type FeeSettings = Pick<Settings, 'baseKm' | 'baseFee' | 'perKmFee' | 'maxKm'>;

/** Boshlang'ich masofadan keyingi har bir boshlangan km uchun qo'shimcha to'lov. */
export function deliveryFee(km: number, s: FeeSettings): number {
  const extra = Math.max(0, km - s.baseKm);
  return s.baseFee + Math.ceil(Math.round(extra * 10) / 10) * s.perKmFee;
}

export function inDeliveryZone(km: number, s: FeeSettings): boolean {
  return km <= s.maxKm;
}

export function promoDiscount(
  promo: { kind: 'percent' | 'fixed'; value: number },
  subtotal: number,
): number {
  const raw = promo.kind === 'percent' ? Math.floor((subtotal * promo.value) / 100) : promo.value;
  return Math.max(0, Math.min(raw, subtotal));
}

const minutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** Toshkent vaqti (UTC+5, yozgi vaqt yo'q). */
export function tashkentMinutes(now: Date): number {
  return (now.getUTCHours() * 60 + now.getUTCMinutes() + 300) % 1440;
}

export function isOpenAt(s: Pick<Settings, 'openTime' | 'closeTime' | 'accepting'>, now: Date): boolean {
  if (!s.accepting) return false;
  const open = minutes(s.openTime);
  const close = minutes(s.closeTime);
  if (open === close) return true; // kecha-kunduz
  const t = tashkentMinutes(now);
  return open < close ? t >= open && t < close : t >= open || t < close;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'Tasdiq kutilmoqda',
  accepted: 'Qabul qilindi',
  preparing: 'Tayyorlanmoqda',
  on_way: 'Yoʻlda',
  ready: 'Olib ketishga tayyor',
  done: 'Yakunlandi',
  cancelled: 'Bekor qilindi',
};

export function statusFlow(type: OrderType): OrderStatus[] {
  return type === 'delivery'
    ? ['new', 'accepted', 'preparing', 'on_way', 'done']
    : ['new', 'accepted', 'preparing', 'ready', 'done'];
}

export function nextStatus(status: OrderStatus, type: OrderType): OrderStatus | null {
  const flow = statusFlow(type);
  const i = flow.indexOf(status);
  return i >= 0 && i < flow.length - 1 ? flow[i + 1] : null;
}

/** Admin tugmasidagi yozuv: keyingi bosqichga o'tkazish. */
export function actionLabel(next: OrderStatus, type: OrderType): string {
  switch (next) {
    case 'accepted':
      return 'Qabul qilish';
    case 'preparing':
      return 'Tayyorlashni boshlash';
    case 'on_way':
      return 'Kuryerga berildi';
    case 'ready':
      return 'Tayyor boʻldi';
    case 'done':
      return type === 'delivery' ? 'Yetkazildi' : 'Topshirildi';
    default:
      return STATUS_LABEL[next];
  }
}

export function doneLabel(type: OrderType): string {
  return type === 'delivery' ? 'Yetkazildi' : 'Topshirildi';
}

export function statusLabel(status: OrderStatus, type: OrderType): string {
  return status === 'done' ? doneLabel(type) : STATUS_LABEL[status];
}
