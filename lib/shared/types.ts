export type OrderType = 'delivery' | 'pickup';
export type PaymentMethod = 'cash' | 'card';
export type PaymentStatus = 'unpaid' | 'receipt' | 'paid' | 'rejected';
export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'on_way'
  | 'ready'
  | 'done'
  | 'cancelled';

/** admin: hammasi; staff: buyurtmalar va mahsulot bor-yo'qligi; courier: faqat yetkazish. */
export const ROLES = ['admin', 'staff', 'courier'] as const;
export type Role = (typeof ROLES)[number];

export interface Team {
  people: { id: number; firstName: string; username: string | null; role: Role }[];
  /** Kodi qo'yilgan rollar */
  codes: Role[];
}

export interface Settings {
  name: string;
  branch: string; // filial nomi, '' = filialsiz
  about: string;
  phone: string;
  address: string;
  landmark: string;
  lat: number;
  lng: number;
  openTime: string; // "09:00"
  closeTime: string; // "22:00"
  accepting: boolean; // admin "do'kon ochiq" tugmasi
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  baseKm: number;
  baseFee: number;
  perKmFee: number;
  maxKm: number;
  minOrder: number; // 0 = cheklov yo'q
  prepMinutes: number;
  cardNumber: string; // '' = karta orqali to'lov o'chiq
  cardOwner: string;
  /** Admin sozlamalarni bir marta saqlagach true bo'ladi */
  configured: boolean;
}

export interface Category {
  id: number;
  name: string;
  sort: number;
  active: boolean;
}

export interface ProductOption {
  name: string;
  price: number;
}

export interface Product {
  id: number;
  categoryId: number | null;
  name: string;
  description: string;
  price: number;
  oldPrice: number | null;
  unit: string;
  /** Mijoz bittasini tanlaydi (taʼmi, oʻlchami). Boʻsh boʻlsa narx bitta: price */
  options: ProductOption[];
  image: string | null;
  available: boolean;
  popular: boolean;
  isSample: boolean;
  rating: number | null;
  reviewCount: number;
}

export interface Banner {
  id: number;
  title: string;
  text: string;
  image: string | null;
  promoCode: string | null;
  active: boolean;
  isSample: boolean;
}

export interface Promo {
  id: number;
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  minTotal: number;
  maxUses: number | null;
  usedCount: number;
  oncePerUser: boolean;
  expiresAt: string | null;
  active: boolean;
}

export interface SavedAddress {
  address: string;
  details: string;
  lat: number;
  lng: number;
}

export interface Me {
  id: number;
  firstName: string;
  phone: string;
  role: Role | null;
  favorites: number[];
  lastAddress: SavedAddress | null;
  activeOrders: number;
}

export interface Bootstrap {
  settings: Settings;
  categories: Category[];
  products: Product[];
  banners: Banner[];
  me: Me | null;
  botUsername: string;
}

export interface OrderItem {
  productId: number | null;
  name: string;
  option: string; // '' = tanlanadigan turi yo'q
  unit: string;
  price: number;
  qty: number;
  image: string | null;
}

export interface Order {
  id: number;
  status: OrderStatus;
  type: OrderType;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  promoCode: string | null;
  deliveryFee: number;
  distanceKm: number | null;
  total: number;
  address: string;
  details: string;
  lat: number | null;
  lng: number | null;
  customerName: string;
  phone: string;
  comment: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  changeFrom: number | null;
  hasReceipt: boolean;
  cancelReason: string;
  createdAt: string;
  events: { status: OrderStatus; at: string }[];
  userId?: number;
  username?: string | null;
  /** Mijozga yuborilmaydi */
  courierId?: number | null;
  courierName?: string | null;
}

export interface CourierDesk {
  orders: Order[];
  /** Bugun shu kuryer yetkazganlari va mijozlardan olgan naqd puli */
  today: { count: number; cash: number };
}

export interface Review {
  id: number;
  productId: number;
  productName?: string;
  author: string;
  rating: number;
  text: string;
  createdAt: string;
  mine?: boolean;
}

export interface Stats {
  today: { revenue: number; orders: number };
  yesterday: { revenue: number; orders: number };
  month: { revenue: number; orders: number; average: number };
  newOrders: number;
  days: { date: string; revenue: number; orders: number }[];
  top: { name: string; qty: number; revenue: number }[];
  customers: number;
  samples: number;
}
