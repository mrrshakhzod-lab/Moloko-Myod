import { z } from 'zod';
import { cartKey } from '../shared/cart.ts';
import { normalizePhone } from '../shared/format.ts';
import { ROLES } from '../shared/types.ts';

// O'z matnimiz yozilmagan joyda inglizcha standart xato chiqmasin.
z.config({ customError: () => 'Maʼlumotlarni tekshirib, qayta kiriting' });

const text = (max: number) => z.string().trim().max(max, `Matn juda uzun (eng koʻpi ${max} belgi)`);
const required = (max: number, message: string) => text(max).min(1, message);
const sum = z.number().int().min(0).max(1_000_000_000);
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Vaqtni 09:00 koʻrinishida yozing');
/** Faqat o'zimizdagi rasmlar: tashqi havola qabul qilinmaydi. */
const image = z
  .string()
  .regex(/^(\/api\/img\/[0-9a-f-]{36}|\/samples\/[a-z0-9-]+\.(svg|webp))$/)
  .nullable();
const phone = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) {
    ctx.addIssue({ code: 'custom', message: 'Telefon raqamini toʻliq kiriting' });
    return z.NEVER;
  }
  return p;
});

const orderBase = z.object({
  clientKey: z.uuid(),
  items: z
    .array(z.object({ productId: z.number().int().positive(), option: text(30).default(''), qty: z.number().int().min(1).max(99) }))
    .min(1, 'Savat boʻsh')
    .max(50)
    .refine((a) => new Set(a.map((i) => cartKey(i.productId, i.option))).size === a.length),
  promoCode: text(30).nullable(),
  customerName: required(60, 'Ismingizni yozing'),
  phone,
  comment: text(300),
  paymentMethod: z.enum(['cash', 'card']),
  changeFrom: sum.nullable(),
  expectedTotal: sum,
});

export const orderSchema = z.discriminatedUnion('type', [
  orderBase.extend({
    type: z.literal('delivery'),
    address: required(200, 'Manzilni yozing'),
    details: text(200),
    lat,
    lng,
  }),
  orderBase.extend({ type: z.literal('pickup') }),
]);
export type OrderInput = z.infer<typeof orderSchema>;

export const reviewSchema = z.object({
  productId: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  text: text(500),
});

const status = z.enum(['new', 'accepted', 'preparing', 'on_way', 'ready', 'done', 'cancelled']);
export const statusSchema = z.object({ from: status, to: status, reason: text(200).default('') });

export const categorySchema = z.object({ name: required(40, 'Boʻlim nomini yozing'), active: z.boolean() });

export const productSchema = z
  .object({
    categoryId: z.number({ error: 'Boʻlimni tanlang' }).int(),
    name: required(80, 'Mahsulot nomini yozing'),
    description: text(600),
    price: sum.min(1, 'Narxini yozing'),
    oldPrice: sum.nullable(),
    unit: text(20),
    image,
    available: z.boolean(),
    popular: z.boolean(),
    options: z
      .array(z.object({ name: required(30, 'Har bir turga nom yozing'), price: sum.min(1, 'Har bir turga narx yozing') }))
      .max(12, 'Eng koʻpi 12 ta tur')
      .refine((o) => new Set(o.map((x) => x.name.toLowerCase())).size === o.length, 'Turlarning nomi bir xil boʻlmasin')
      .default([]),
  })
  // Turlari bor mahsulotning asosiy narxi eng arzon turiniki, umumiy chegirma esa boʻlmaydi.
  .transform((p) => (p.options.length ? { ...p, price: Math.min(...p.options.map((o) => o.price)), oldPrice: null } : p))
  .refine((p) => p.oldPrice === null || p.oldPrice > p.price, 'Eski narx yangi narxdan katta boʻlishi kerak');

export const bannerSchema = z.object({
  title: required(60, 'Sarlavhani yozing'),
  text: text(120),
  image,
  promoCode: text(30).transform((v) => v.toUpperCase()).nullable(),
  active: z.boolean(),
});

export const promoSchema = z
  .object({
    code: required(30, 'Kodni yozing').regex(/^[A-Za-z0-9_-]+$/, 'Kodda faqat lotin harflari va raqam boʻlsin').transform((v) => v.toUpperCase()),
    kind: z.enum(['percent', 'fixed']),
    value: sum.min(1, 'Chegirma miqdorini yozing'),
    minTotal: sum,
    maxUses: z.number().int().min(1).nullable(),
    oncePerUser: z.boolean(),
    expiresAt: z.iso.datetime().nullable(),
    active: z.boolean(),
  })
  .refine((p) => p.kind === 'fixed' || p.value <= 100, 'Chegirma 100% dan oshmaydi');

export const settingsSchema = z
  .object({
    name: required(40, 'Kafe nomini yozing'),
    branch: text(20),
    about: text(120),
    phone,
    address: required(200, 'Kafe manzilini yozing'),
    landmark: text(200),
    lat,
    lng,
    openTime: time,
    closeTime: time,
    accepting: z.boolean(),
    deliveryEnabled: z.boolean(),
    pickupEnabled: z.boolean(),
    baseKm: z.number().min(0).max(100),
    baseFee: sum,
    perKmFee: sum,
    maxKm: z.number().min(0.5, 'Eng uzoq masofani yozing').max(300),
    minOrder: sum,
    prepMinutes: z.number().int().min(0).max(2880),
    cardNumber: z
      .string()
      .transform((v) => v.replace(/\D/g, ''))
      .refine((v) => v === '' || v.length === 16, 'Karta raqami 16 xonali boʻlishi kerak'),
    cardOwner: text(60),
  })
  .refine((s) => s.deliveryEnabled || s.pickupEnabled, 'Yetkazish yoki olib ketishdan kamida bittasi yoqilgan boʻlsin')
  .refine((s) => !s.cardNumber || s.cardOwner, 'Karta egasining ismini yozing');

export const codeSchema = z.object({ code: required(100, 'Kodni kiriting') });
export const newCodeSchema = codeSchema.extend({ role: z.enum(ROLES), removeOthers: z.boolean() });
