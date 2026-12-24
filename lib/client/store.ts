import { create } from 'zustand';
import type { Bootstrap, Product } from '../shared/types';
import { api, message } from './api';
import { haptic } from './tg';

export type Tab = 'menu' | 'favorites' | 'orders' | 'cafe' | 'admin';
export type Page =
  | { name: 'product'; id: number }
  | { name: 'cart' }
  | { name: 'checkout' }
  | { name: 'order'; id: number; justPlaced?: boolean }
  | { name: 'admin-login' }
  | { name: 'admin-order'; id: number }
  | { name: 'admin-product'; id: number | null }
  | { name: 'admin-categories' }
  | { name: 'admin-promos' }
  | { name: 'admin-banners' }
  | { name: 'admin-reviews' }
  | { name: 'admin-settings' }
  | { name: 'admin-team' };

export interface PromoTerms {
  code: string;
  kind: 'percent' | 'fixed';
  value: number;
  minTotal: number;
}

interface Store {
  data: Bootstrap | null;
  loadError: string;
  tab: Tab;
  stack: Page[];
  cart: Record<number, number>;
  promo: PromoTerms | null;
  toast: { text: string; tone: 'ok' | 'error'; key: number } | null;
  load(): Promise<void>;
  setTab(t: Tab): void;
  open(p: Page): void;
  back(): void;
  replace(p: Page[]): void;
  setQty(id: number, qty: number): void;
  setCart(c: Record<number, number>): void;
  setPromo(p: PromoTerms | null): void;
  toggleFavorite(id: number): void;
  notify(text: string, tone?: 'ok' | 'error'): void;
  fail(e: unknown): void;
}

const CART_KEY = 'mm-cart';
function readCart(): Record<number, number> {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(raw).filter(([, q]) => Number.isInteger(q) && (q as number) > 0)) as Record<number, number>;
  } catch {
    return {};
  }
}
function saveCart(cart: Record<number, number>) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // Xotira yopiq bo'lsa savat shu seansda baribir ishlaydi.
  }
}

export const useShop = create<Store>((set, get) => ({
  data: null,
  loadError: '',
  tab: 'menu',
  stack: [],
  cart: {},
  promo: null,
  toast: null,

  async load() {
    try {
      const data = await api.get<Bootstrap>('/bootstrap');
      const known = new Set(data.products.map((p) => p.id));
      const source = get().data ? get().cart : readCart();
      const cart = Object.fromEntries(Object.entries(source).filter(([id]) => known.has(Number(id))));
      saveCart(cart);
      // Admin ishdan chiqarib yuborgan bo'lsa, bo'sh ish oynasida qolib ketmasin.
      const kicked = get().tab === 'admin' && !data.me?.role;
      set({ data, cart, loadError: '', ...(kicked && { tab: 'menu' as const, stack: [] }) });
    } catch (e) {
      if (get().data) get().fail(e);
      else set({ loadError: message(e) });
    }
  },
  setTab(tab) {
    haptic.select();
    set({ tab, stack: [] });
  },
  open: (p) => set((s) => ({ stack: [...s.stack, p] })),
  back: () => set((s) => ({ stack: s.stack.slice(0, -1) })),
  replace: (stack) => set({ stack }),
  setQty(id, qty) {
    haptic.tap();
    const cart = { ...get().cart };
    if (qty > 0) cart[id] = Math.min(qty, 99);
    else delete cart[id];
    saveCart(cart);
    set({ cart });
  },
  setCart(cart) {
    saveCart(cart);
    set({ cart });
  },
  setPromo: (promo) => set({ promo }),
  toggleFavorite(id) {
    const { data } = get();
    if (!data?.me) return get().notify('Sevimlilar Telegram ichida ishlaydi', 'error');
    haptic.tap();
    const before = data.me.favorites;
    const on = !before.includes(id);
    const apply = (favorites: number[]) => {
      const d = get().data;
      if (d?.me) set({ data: { ...d, me: { ...d.me, favorites } } });
    };
    apply(on ? [...before, id] : before.filter((x) => x !== id));
    (on ? api.put(`/favorites/${id}`) : api.del(`/favorites/${id}`)).catch((e) => {
      apply(before);
      get().fail(e);
    });
  },
  notify(text, tone = 'ok') {
    const key = Date.now();
    set({ toast: { text, tone, key } });
    setTimeout(() => get().toast?.key === key && set({ toast: null }), 3200);
  },
  fail(e) {
    haptic.error();
    get().notify(message(e), 'error');
  },
}));

export interface CartLine {
  product: Product;
  qty: number;
}

export function cartLines(data: Bootstrap, cart: Record<number, number>): CartLine[] {
  return data.products.filter((p) => cart[p.id]).map((product) => ({ product, qty: cart[product.id] }));
}

/** Tugab qolgan mahsulotlar summaga kirmaydi. */
export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + (l.product.available ? l.product.price * l.qty : 0), 0);
}
