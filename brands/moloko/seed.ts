import type { Seed } from '../types.ts';

/** Namuna qiymatlar: hammasi admin panelda o'zgartiriladi. */
export const seedData: Seed = {
  settings: {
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
  },
  sampleMenu: true,
  menu: {
    Tortlar: [
      { name: 'Asalli tort', description: 'Yupqa asalli qatlamlar va yengil smetanali krem. Kafemizning asosiy taomi.', price: 180000, unit: '1 kg', image: '/samples/medovik.svg', popular: true },
      { name: 'Napoleon', description: 'Qarsildoq qatlama xamir va vanilli qaymoq krem.', price: 165000, oldPrice: 190000, unit: '1 kg', image: '/samples/napoleon.svg', popular: true },
      { name: 'Qulupnayli tort', description: 'Yumshoq biskvit, qaymoq va yangi qulupnay.', price: 220000, unit: '1 kg', image: '/samples/strawberry.svg' },
    ],
    Pirojniylar: [
      { name: 'Tiramisu', description: 'Qahvaga botirilgan biskvit, maskarpone krem va kakao.', price: 32000, unit: '150 g', image: '/samples/tiramisu.svg', popular: true },
      { name: 'Chizkeyk', description: 'Mayin pishloqli krem va malinali qayla.', price: 35000, unit: '160 g', image: '/samples/cheesecake.svg' },
      { name: 'Ekler', description: 'Shokoladli glazur ostida vanilli krem.', price: 18000, oldPrice: 22000, unit: '90 g', image: '/samples/eclair.svg' },
      { name: 'Makaron', description: 'Bodom unidan toʻrt xil taʼmli toʻplam.', price: 48000, unit: '4 dona', image: '/samples/macaron.svg', popular: true },
    ],
    Pishiriqlar: [
      { name: 'Kruassan', description: 'Sariyogʻli, har kuni ertalab pishiriladi.', price: 16000, unit: '80 g', image: '/samples/croissant.svg' },
      { name: 'Shokoladli donat', description: 'Yumshoq xamir, sutli shokolad va sepma.', price: 15000, unit: '75 g', image: '/samples/donut.svg' },
      { name: 'Vanilli keks', description: 'Vanilli krem va gilos bilan.', price: 17000, unit: '90 g', image: '/samples/cupcake.svg' },
    ],
    Ichimliklar: [
      { name: 'Asalli sut', description: 'Iliq sut, tabiiy asal va dolchin.', price: 20000, unit: '300 ml', image: '/samples/milk.svg' },
      { name: 'Qulupnayli kokteyl', description: 'Muzqaymoq, sut va qulupnay.', price: 28000, unit: '400 ml', image: '/samples/shake.svg' },
    ],
  },
  promo: { code: 'ASAL10', percent: 10, minTotal: 50000 },
  banners: [
    { title: 'Birinchi buyurtmaga −10%', text: '50 000 soʻmdan yuqori buyurtmalar uchun', image: '/samples/medovik.svg', withPromo: true },
    { title: 'Napoleon arzonlashdi', text: '190 000 oʻrniga 165 000 soʻm', image: '/samples/napoleon.svg' },
  ],
};
