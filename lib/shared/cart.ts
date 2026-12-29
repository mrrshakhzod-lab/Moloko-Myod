import type { Product, ProductOption } from './types.ts';

/** Savatdagi qator: bitta mahsulotning har bir turi alohida. */
export function cartKey(productId: number, option: string): string {
  return option ? `${productId}:${option}` : String(productId);
}

export interface Variant {
  option: string;
  price: number;
}

/** Sotib olsa bo'ladigan turlari. Turi yo'q mahsulotda bitta, nomsiz. */
export function variants(p: { price: number; options: ProductOption[] }): Variant[] {
  return p.options.length ? p.options.map((o) => ({ option: o.name, price: o.price })) : [{ option: '', price: p.price }];
}

/** Turlarining narxi har xil: «50 000 soʻmdan» deb yoziladi. */
export function priceVaries(p: Pick<Product, 'options'>): boolean {
  return p.options.some((o) => o.price !== p.options[0].price);
}

export function itemName(i: { name: string; option: string }): string {
  return i.option ? `${i.name} (${i.option})` : i.name;
}
