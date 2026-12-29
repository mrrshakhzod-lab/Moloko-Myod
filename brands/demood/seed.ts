import type { Seed, SeedProduct } from '../types.ts';

const img = (name: string) => `/samples/${name}.webp`;
const p = (name: string, price: SeedProduct['price'], image: string, description = '', popular = false): SeedProduct => ({
  name, price, image: img(image), description, popular,
});
/** Muzqaymoqning uch taʼmi, narxi bir xil */
const tastes = (price: number) => ['Sutli', 'Shokoladli', 'Miks'].map((name) => ({ name, price }));

/**
 * Menyu va narxlar DE MOOD Instagramidagi menyudan (2026-yil dekabr).
 * Grandiozo va De Mood tarkibi ataylab boʻsh: menyuda sabzavotli pitsaniki bilan bir xil yozilgan, rasmda esa kolbasa bor.
 * Telefon, manzil, ish vaqti, yetkazish narxi, promokod va aksiyalar namuna.
 */
export const seedData: Seed = {
  settings: {
    name: 'DE MOOD',
    branch: 'Vobkent',
    about: 'Pitsa, vafli, muzqaymoq va ichimliklar',
    phone: '+998000000000',
    address: 'Vobkent, Namuna koʻchasi, 1-uy',
    landmark: 'Markaziy bogʻ yonida',
    lat: 40.0198,
    lng: 64.5228,
    openTime: '09:00',
    closeTime: '23:00',
    accepting: true,
    deliveryEnabled: true,
    pickupEnabled: true,
    baseKm: 3,
    baseFee: 10000,
    perKmFee: 2000,
    maxKm: 15,
    minOrder: 0,
    prepMinutes: 30,
    cardNumber: '',
    cardOwner: '',
    configured: false,
  },
  sampleMenu: false,
  menu: {
    Pitsalar: [
      p('De Mood', 85000, 'de-mood', '', true),
      p('Pepperoni', 80000, 'pepperoni', 'Pepperoni kolbasa va motsarella pishlogʻi', true),
      p('Grandiozo', 105000, 'grandiozo'),
      p('Kampanya', 90000, 'kampanya'),
      p('Prego', 85000, 'prego'),
      p('Toʻrt pishloqli', 75000, 'quattro', 'Toʻrt xil pishloq'),
      p('Sabzavotli', 70000, 'sabzavotli', 'Kabachki, shampinyon, pomidor, qalampir, rukkola, qizil piyoz, motsarella, zaytun, parmezan, brokkoli'),
      p('Margarita', 50000, 'margarita', 'Motsarella pishlogʻi va pomidor'),
      p('Alfredo', 50000, 'alfredo', 'Qaymoqli sous va motsarella pishlogʻi'),
    ],
    Vaflilar: [
      p('Babl vafli', 65000, 'babl', 'Qogʻoz konusda: qulupnay, malina va shokolad', true),
      p('Gonkong vaflisi, mevali miks', 65000, 'gonkong-miks', 'Banan, qulupnay, kivi va shokolad', true),
      p('Gonkong vaflisi, qulupnayli', 55000, 'gonkong-qulupnay', 'Qulupnay va shokolad'),
      p('Gonkong vaflisi, bananli', 52000, 'gonkong-banan', 'Banan va shokolad'),
      p('Gonkong vaflisi, shokoladli', 45000, 'gonkong-shokolad'),
      p('Belgiya vaflisi, mevali miks', 65000, 'belgiya-miks', 'Banan, qulupnay, kivi va shokolad'),
      p('Belgiya vaflisi, qulupnayli', 55000, 'belgiya-qulupnay', 'Qulupnay va shokolad'),
      p('Belgiya vaflisi, bananli', 52000, 'belgiya-banan', 'Banan va shokolad'),
      p('Belgiya vaflisi, shokoladli', 45000, 'belgiya-shokolad'),
    ],
    Desertlar: [
      p('Fondyu', 80000, 'fondyu', 'Vafli boʻlaklari, qulupnay, kivi, banan va iliq shokolad', true),
      p('Ingliz pankeyklari', 80000, 'pankeyk', 'Shokolad, qulupnay va malina bilan', true),
    ],
    Muzqaymoq: [
      p('Fakel', tastes(8000), 'fakel'),
      p('Maks vafli', tastes(10000), 'maks-vafli'),
      p('Bir martalik stakanda', tastes(13000), 'bir-martalik'),
      p('Stakancha', tastes(18000), 'stakancha'),
      p('Mevali', tastes(25000), 'mevali-muz'),
      p('Qirollik', tastes(30000), 'qirollik'),
    ],
    Milksheyklar: [
      p('Vanilli milksheyk', 25000, 'sheyk-vanil'),
      p('Shokoladli milksheyk', 28000, 'sheyk-shokolad'),
      p('Bananli milksheyk', 28000, 'sheyk-banan'),
      p('Malinali milksheyk', 30000, 'sheyk-malina'),
      p('Qulupnayli milksheyk', 30000, 'sheyk-qulupnay'),
    ],
    Smuzilar: [
      p('Malinali smuzi', 30000, 'smuzi-malina'),
      p('Bananli smuzi', 30000, 'smuzi-banan'),
      p('Shaftolili smuzi', 30000, 'smuzi-shaftoli'),
      p('Rezavor mevali smuzi', 30000, 'smuzi-rezavor'),
    ],
    Kokteyllar: [
      p('Moxito', 25000, 'moxito'),
      p('Moxito, apelsinli', 28000, 'moxito-apelsin', 'Limon, yalpiz va Sprite'),
      p('Moxito, qulupnayli', 30000, 'moxito-qulupnay', 'Qulupnay, sirop va Sprite'),
      p('Moxito Okean', 28000, 'moxito-okean'),
      p('Tropik', 28000, 'tropik', 'Apelsin, ananas, yalpiz, sharbat va sirop'),
      p('Tropik shafaq', 28000, 'tropik-shafaq', 'Apelsin, kivi, sharbat va sirop'),
      p('Yashil timsoh', 28000, 'timsoh', 'Sharbat, sirop, yalpiz va limon'),
      p('Pina kolada', 28000, 'pina-kolada', 'Sut, sirop va sharbat'),
      p('Gavayi', 28000, 'gavayi', 'Sharbat, olma, sirop va sut'),
      p('Yoz', 28000, 'yoz', 'Limon, kivi, apelsin, choy va sirop'),
    ],
    Limonadlar: [
      p('Klassik limonad', 25000, 'limonad-klassik', 'Limon, apelsin va gazli suv'),
      p('Malinali limonad', 30000, 'limonad-malina', 'Malina, yalpiz, sharbat, sirop va gazli suv'),
      p('Rezavor mevali limonad', 30000, 'limonad-rezavor', 'Malina, qulupnay, sharbat va gazli suv'),
      p('Apelsinli limonad', 28000, 'limonad-apelsin', 'Apelsin, limon, sharbat va gazli suv'),
      p('Mevali limonad', 28000, 'limonad-meva', 'Olma, apelsin, limon va gazli suv'),
      p('Tarxun', 28000, 'tarxun', 'Limon, olma, sharbat, sirop va gazli suv'),
    ],
    Choylar: [
      p('Masala choy', 30000, 'masala', 'Choy, sut, asal, dolchin va badyan'),
      p('Qizil meva choyi', 35000, 'qizil-meva', 'Malina, yalpiz, sharbat va choy'),
      p('Marokash yalpizli choyi', 35000, 'marokash', 'Yalpiz, dolchin, chabrets va choy'),
      p('Zanjabilli choy', 35000, 'zanjabil', 'Zanjabil, limon, qalampirmunchoq va badyan'),
      p('Olma-anor choyi', 30000, 'olma-anor', 'Limon, olma, sharbat, sirop va choy'),
      p('Yovvoyi qoragʻat choyi', 30000, 'qoragat', 'Qoragʻat, yalpiz, sharbat, sirop va choy'),
      p('Yashil sitrus choyi', 30000, 'yashil-sitrus', 'Limon, yalpiz, sharbat va choy'),
      p('Limonli choy', 20000, 'limonli-choy', 'Yalpiz, limon va shakar'),
    ],
  },
  promo: { code: 'DEMOOD10', percent: 10, minTotal: 50000 },
  banners: [
    { title: 'Birinchi buyurtmaga −10%', text: '50 000 soʻmdan yuqori buyurtmalar uchun', image: img('pepperoni'), withPromo: true },
    { title: 'Vafli va desertlar', text: 'Meva, shokolad va issiq vafli', image: img('gonkong-miks') },
  ],
};
