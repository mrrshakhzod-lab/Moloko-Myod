import type { Settings } from '../lib/shared/types.ts';

/** Har restoranning o'z nomi, so'zlari va namunalari. Brauzerga ham tushadi, shuning uchun menyu alohida: seed.ts. */
export interface Brand {
  /** Mahsulot umumiy nomi. «-ni», «-lar», «-lari» qo'shimchasi to'g'ridan-to'g'ri ulanadigan so'z bo'lsin. */
  item: string;
  /** Bosh harf bilan */
  Item: string;
  emoji: { hello: string; menu: string; done: string; staff: string };
  /** Telefon oynasining tepasi */
  themeColor: { light: string; dark: string };
  /** Paneldagi bo'sh maydonlarda ko'rinadigan misollar */
  example: {
    branch: string;
    category: string;
    categories: string;
    product: string;
    price: string;
    unit: string;
    option: string;
    soldOut: string;
    banner: string;
  };
}

export interface SeedProduct {
  name: string;
  description?: string;
  /** Bitta narx yoki tanlanadigan turlar (taʼmi, oʻlchami) */
  price: number | { name: string; price: number }[];
  oldPrice?: number;
  unit?: string;
  image: string;
  popular?: boolean;
}

export interface Seed {
  settings: Settings;
  menu: Record<string, SeedProduct[]>;
  /** true: oʻylab topilgan menyu, panel «namunalarni oʻchiring» deb eslatadi */
  sampleMenu: boolean;
  promo: { code: string; percent: number; minTotal: number };
  banners: { title: string; text: string; image: string; withPromo?: boolean }[];
}
