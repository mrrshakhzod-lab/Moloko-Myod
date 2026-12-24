import type pg from 'pg';
import type { Settings } from '../shared/types.ts';

/** Namuna qiymatlar: hammasi admin panelda o'zgartiriladi. */
export const DEFAULT_SETTINGS: Settings = {
  name: 'Moloko Myod',
  branch: 'Vobkent',
  about: 'Premium shirinliklar kafesi',
  phone: '+998000000000',
  address: 'Vobkent, Namuna koʻchasi, 1-uy',
  landmark: 'Markaziy bogʻ yonida',
  lat: 40.0198,
  lng: 64.5228,
  openTime: '09:00',
  closeTime: '22:00',
  accepting: true,
  deliveryEnabled: true,
  pickupEnabled: true,
  baseKm: 3,
  baseFee: 10000,
  perKmFee: 2000,
  maxKm: 15,
  minOrder: 0,
  prepMinutes: 40,
  cardNumber: '',
  cardOwner: '',
  configured: false,
};

type Sample = [name: string, description: string, price: number, oldPrice: number | null, unit: string, image: string, popular?: boolean];

const MENU: Record<string, Sample[]> = {
  Tortlar: [
    ['Asalli tort', 'Yupqa asalli qatlamlar va yengil smetanali krem. Kafemizning asosiy taomi.', 180000, null, '1 kg', 'medovik', true],
    ['Napoleon', 'Qarsildoq qatlama xamir va vanilli qaymoq krem.', 165000, 190000, '1 kg', 'napoleon', true],
    ['Qulupnayli tort', 'Yumshoq biskvit, qaymoq va yangi qulupnay.', 220000, null, '1 kg', 'strawberry'],
  ],
  Pirojniylar: [
    ['Tiramisu', 'Qahvaga botirilgan biskvit, maskarpone krem va kakao.', 32000, null, '150 g', 'tiramisu', true],
    ['Chizkeyk', 'Mayin pishloqli krem va malinali qayla.', 35000, null, '160 g', 'cheesecake'],
    ['Ekler', 'Shokoladli glazur ostida vanilli krem.', 18000, 22000, '90 g', 'eclair'],
    ['Makaron', 'Bodom unidan toʻrt xil taʼmli toʻplam.', 48000, null, '4 dona', 'macaron', true],
  ],
  Pishiriqlar: [
    ['Kruassan', 'Sariyogʻli, har kuni ertalab pishiriladi.', 16000, null, '80 g', 'croissant'],
    ['Shokoladli donat', 'Yumshoq xamir, sutli shokolad va sepma.', 15000, null, '75 g', 'donut'],
    ['Vanilli keks', 'Vanilli krem va gilos bilan.', 17000, null, '90 g', 'cupcake'],
  ],
  Ichimliklar: [
    ['Asalli sut', 'Iliq sut, tabiiy asal va dolchin.', 20000, null, '300 ml', 'milk'],
    ['Qulupnayli kokteyl', 'Muzqaymoq, sut va qulupnay.', 28000, null, '400 ml', 'shake'],
  ],
};

export async function seed(c: pg.PoolClient): Promise<void> {
  await c.query('INSERT INTO settings (id, data) VALUES (1, $1)', [DEFAULT_SETTINGS]);
  let sort = 0;
  for (const [category, items] of Object.entries(MENU)) {
    const { rows } = await c.query(
      'INSERT INTO categories (name, sort, is_sample) VALUES ($1, $2, true) RETURNING id',
      [category, sort++],
    );
    for (const [i, [name, description, price, oldPrice, unit, image, popular]] of items.entries()) {
      await c.query(
        `INSERT INTO products (category_id, name, description, price, old_price, unit, image, popular, sort, is_sample)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true)`,
        [rows[0].id, name, description, price, oldPrice, unit, `/samples/${image}.svg`, popular ?? false, i],
      );
    }
  }
  await c.query(
    `INSERT INTO promos (code, kind, value, min_total, is_sample) VALUES ('ASAL10', 'percent', 10, 50000, true)`,
  );
  await c.query(
    `INSERT INTO banners (title, text, image, promo_code, sort, is_sample) VALUES
     ('Birinchi buyurtmaga −10%', '50 000 soʻmdan yuqori buyurtmalar uchun', '/samples/medovik.svg', 'ASAL10', 0, true),
     ('Napoleon arzonlashdi', '190 000 oʻrniga 165 000 soʻm', '/samples/napoleon.svg', NULL, 1, true)`,
  );
}
