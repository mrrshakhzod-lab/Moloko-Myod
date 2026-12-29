# Restoranlar uchun Telegram mini app (Moloko Myod, DE MOOD)

Kafe va restoranlar uchun buyurtma va yetkazib berish ilovasi. Egasi dasturchi emas: u bilan oddiy oʻzbek tilida, texnik atamalarsiz gaplashing, biror narsa kerak boʻlsa qadamma-qadam qoʻllanma bering. Ilovadagi barcha matnlar oʻzbekcha (lotin, `ʻ` va `ʼ` belgilari bilan).

## Restoranlar (brendlar)

Bitta dastur, har restoranning o'z papkasi bor: `brands/<nom>/`. Qaysi biri yig'ilishini `BRAND` o'zgaruvchisi hal qiladi, yozilmasa `moloko`.

- `brand.ts` (so'zlar, emoji, misollar), `seed.ts` (boshlang'ich menyu va sozlamalar), `Logo.tsx` (`Logo`, `Mark`), `theme.css` (ranglar, shrift, peshlavha), `public/` (rasmlar, `icon.svg`, `bot.jpg`; yig'ishda ildizdagi `public/` ga ko'chadi, faqat o'sha ildizdagisi gitda yo'q). `bot.jpg` bo'lsa, `/api/setup` uni rasmi yo'q botga o'zi qo'yadi.
- `public/samples/*.webp` ga katta rasm qo'ying (taomlar 1200×1200, ichimliklar 900×900): taom sahifasida shu ochiladi. Ro'yxatlar uchun 560 nuqtali `kichik/` nusxasini `scripts/brand.mjs` yig'ishda o'zi tayyorlaydi (`lib/client/photo.ts`).
- Kodda `@brand/...` deb ulanadi (`next.config.ts`). Umumiy kodga restoran nomi yoki «shirinlik» kabi so'z yozmang: `brand.item`.
- Yangi restoran: papkani nusxalab o'zgartiring, `tests/e2e/<nom>.mjs` yozing, alohida Vercel loyihasi va baza oching, loyihaga `BRAND=<nom>` qo'ying.
- Umumiy kod o'zgarsa, hamma brend sinovdan o'tsin: `npm run e2e` va `BRAND=demood npm run e2e`.

**DE MOOD** (`demood`): pitsa, vafli, muzqaymoq, ichimliklar. Buxoro shahri va Vobkentda filiali bor. Hali sotilmagan, egasiga ko'rsatish uchun namuna: menyu va narxlar Instagramidan, telefon, manzil, ish vaqti, yetkazish narxi va aksiyalar namuna. Kelishuvgacha faqat egasiga ko'rsatiladi.
- Vercel loyihasi `de-mood`, manzil https://de-mood.vercel.app, bazasi `de-mood-db`. Telegram bot **@de_mood_bot**, ulangan. Tokenni almashtirish Moloko Myoddagidek: `request_credential` (host `de-mood.vercel.app`, header `X-Bot-Token`), keyin `/api/setup`.
- Joylash (`.vercel` Moloko Myodga ulangan, shuning uchun loyiha o'zgaruvchi bilan ko'rsatiladi):
  `VERCEL_ORG_ID=team_lW05d0vkum8peqVCi7pQXHvO VERCEL_PROJECT_ID=prj_Mc0oOeu2z85UZGNKI7oBc4auCeCr npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"`

**Moloko Myod** (`moloko`): shu hujjatning qolgan qismi asosan u haqida.

Brendning filiallari ko'p, bu bot faqat **Vobkent** filiali uchun. Filial nomi panelda («Kafe maʼlumotlari → Filial», `settings.branch`), logotip ostida, bot nomi va tavsifida chiqadi. Boshqa filialga alohida bot, alohida Vercel loyihasi va baza kerak: `brands/<nom>/seed.ts` dagi `branch`, manzil va joylashuvni almashtiring.

## Deploy

- Vercel loyihasi nomi: **`moloko-myod`**, manzil: https://moloko-myod.vercel.app
- Telegram bot: **@moloko_myod_bot**, Vercel akkaunti: `shaxzod7`
- Hamma o'zgarish sinovdan o'tgach production'ga chiqariladi:

```bash
npx vercel link --yes --project moloko-myod --token "$VERCEL_TOKEN"   # yangi konteynerda bir marta
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```

- Haqiqiy Vercel tokeni bulut muhitining "Network secrets" bo'limida, `api.vercel.com` uchun saqlanadi va so'rovga proksi o'zi qo'shadi. `VERCEL_TOKEN` o'zgaruvchisi bo'lmasa, istalgan 24 ta harfli so'z yozilsa bo'ladi. Tokenlarni chatda so'ramang.
- Production o'zgaruvchilari: `SETUP_SECRET` (maxfiy, qo'lda qo'shilgan) va `DATABASE_URL` (Neon bazasi `moloko-myod-db`, bepul tarif, Frankfurt, Vercel o'zi qo'shgan). O'zgaruvchi almashsa, qayta deploy qilish shart.
- Bot tokeni o'zgaruvchida emas, bazadagi `secrets` jadvalida `SETUP_SECRET` bilan shifrlangan. Kiritish yoki almashtirish: egasidan `request_credential` orqali so'raladi (host `moloko-myod.vercel.app`, header `X-Bot-Token`, prefikssiz), keyin:
  `curl -X POST https://moloko-myod.vercel.app/api/setup -H "x-setup-secret: <SETUP_SECRET>"`. Bu buyruq tokenni saqlaydi, webhook, menyu tugmasi va bot tavsifini o'rnatadi. Domen almashsa ham shuni qayta bajaring.
- `SETUP_SECRET` ni Vercel qayta ko'rsatmaydi. Yo'qolgan bo'lsa: `vercel env rm` va `vercel env add SETUP_SECRET production` bilan yangisini qo'ying, deploy qiling va bot tokenini qayta kiriting (eskisi ochilmaydi).

## Netlify (sotilgandan keyingi bepul joy)

Vercel'ning bepul tarifi savdoga ruxsat bermaydi, Netlify'niki beradi (oyiga 300 kredit, karta kerak emas, limit tugasa sayt keyingi oygacha to'xtaydi). Sotilganda kafe egasining o'z Netlify va Neon hisobiga o'tkaziladi. Sayt va baza sinovdan o'tgan, **lekin bot emas**: Telegram Netlify'ga ulana olmadi (Tabriknoma bo'limiga qarang), kafe ilovasi esa webhook bilan ishlaydi. Ko'chirishdan oldin buni tekshiring, kerak bo'lsa `tabrik/src/pochta.mjs` dagi usulni qo'llang.

- Joylash: `scripts/netlify.sh <sayt-id>` sinov manziliga (kredit yemaydi), `--prod` bilan asosiy manzilga (15 kredit). Token `api.netlify.com` uchun Network secret'da.
- Sinov sayti: `moloko-myod-sinov`, bazasi `moloko-sinov-db` (Vercel'dagi Neon, faqat development uchun `SINOV_` nomlari bilan). Akkauntdagi boshqa Netlify saytlariga tegilmaydi.
- Yangi sayt hamma uchun yopiq ochiladi: egasidan ruxsat olib, `PATCH /api/v1/sites/<id>` ga `{"sso_login": false}` yuboring.
- Bepul tarifda server faqat Ogayoda, shuning uchun Neon bazasi ham `us-east-2` da bo'lishi kerak.
- O'zgaruvchilar: `DATABASE_URL`, `SETUP_SECRET`. Keyin bot tokeni va `/api/setup` yangi manzilda chaqiriladi, shunda bot o'sha yerga ulanadi. Undan oldin eski manzil ishlab turadi.

## Tabriknoma (`tabrik/`)

Kafelardan mustaqil kichik sayt: odam yaqiniga havola qilib yuboriladigan jonli tabrik yasaydi va pul toʻlaydi. Egasi oʻzi tarqatadi. Gʻoyasi: qirov bosgan derazani chertish, barmoq bilan artish, shamlarni yoqish (har gap bitta sham), oxirida salyut, rasm, ovoz, sovgʻa qutisi. ASMR tovushlari `public/asmr.js` da kod bilan yasaladi, begona musiqa ishlatilmaydi.

- Yigʻishsiz oddiy HTML/JS (`public/`) va bitta Netlify funksiyasi (`src/`), ombor Netlify Blobs, baza kerak emas.
- Mijoz faqat **saytdan** foydalanadi, bot faqat egasiga (chek, tasdiq, karta, narxlar, savdo). Telegram qoidasi boʻyicha botda raqamli narsani karta orqali sotib boʻlmaydi (faqat Stars), shuning uchun botga xarid yoki sayt havolasini mijozlar uchun qoʻshmang.
- Toʻlov: har buyurtmaga alohida summa (narx + 1..99 soʻm). Egasi bank ilovasida aynan shu summani koʻrib, botda «Pul tushdi, ochilsin»ni bosadi. Tasdiqlanmaguncha server tabrik matnini hech kimga bermaydi.
- Egasi buyurtmalarni qarab oʻtirolmaydi, shuning uchun uch xil rejim bor (`payMode`): `avto` (karta xabarlari @HUMOcardbot yoki @CardXabarBot dan keladi, egasi shu chatni Telegram «Chat Automation» orqali botga ulaydi, summa mos kelsa tabrik oʻzi ochiladi), `chek` (standart: chek kelishi bilan ochiladi, egasi keyin «📊 Savdo»da solishtiradi), `qolda`. Botda «⚡ Avto» tugmasi qadamlarni tushuntiradi.
- **Webhook ishlatilmaydi**: Telegram Netlify manzillariga ulana olmaydi («Connection timed out», 2026-yil 29-dekabrda 3 ta IP da tekshirilgan). Xabarlarni sayt oʻzi olib keladi (`src/pochta.mjs`, getUpdates): har daqiqada `netlify/functions/pochta.mjs`, mijoz toʻlovni kutayotganda uning soʻrovi bilan, egasi yozishayotganda `suhbat-background.mjs` (2 daqiqa jim boʻlsa tugaydi, 1 GB-soat = 10 kredit). Shuning uchun birinchi javob 1 daqiqagacha kechikadi.
- Bank xabari `src/bank.mjs` da oʻqiladi. Faqat shu ikki botning xabari oʻqiladi, boshqa chatlar matni saqlanmasin va qayd etilmasin. Buning uchun @BotFather da botning Secretary Mode si (eski nomi Business Mode) yoqilgan boʻlishi kerak.
- Narxlar `public/catalog.js` da, egasi botda oʻzgartirsa omborga yoziladi va oʻshanisi ishlaydi.
- Sinov: `cd tabrik && npm install`, keyin `npm test` (server), `npm run ui` (brauzer, rasmlar `.local/tabrik`), `npm run local` (http://localhost:3100). Bezak oʻzgarsa `node scripts/og.mjs`.
- Bot: **@tabriknoma_uz242_bot**, ulangan. Nomi, tavsifi va rasmini (`og/bot.jpg`) `/api/setup` oʻzi qoʻyadi.
- Sayt: https://tabriknoma-uz.netlify.app, id `26958503-61b4-4954-b224-0d2f4ca094c6`. Netlify bepul tarifda oʻng pastga «Powered by Netlify» belgisini qoʻyadi, bu tarif sharti: uni yashirmang, tugmalar undan tepada turadi.
- Tilaklar uslubi: jonli, hazil aralash, aniq tafsilotli. «Uyingizdan kulgi arimasin» kabi balandparvoz gaplar faqat «Kattalarga» tilagida.
- Joylash: `tabrik/scripts/deploy.sh <sayt-id> --prod` (15 kredit). Oʻzgaruvchi: `SETUP_SECRET`. Bot tokeni `request_credential` (host sayt manzili, header `X-Bot-Token`), keyin `POST /api/setup`, `x-setup-secret` va birinchi marta yoki kod unutilganda `x-admin-code` bilan.

## Rollar va kirish kodlari

- Bot sotiladi, shuning uchun hech kim o'z-o'zidan admin bo'lmaydi: har rolga **alohida kod** (`lib/server/roles.ts`).
  - `admin`: hammasi. `staff` (kafe xodimi): buyurtmalar, to'lovni tasdiqlash, shirinlik bor-yo'qligi. `courier`: faqat o'zi olgan va hali hech kim olmagan yetkazishlar.
- Kirish: botga `/admin`, `/xodim` yoki `/kuryer` yozish (uchalasi bir xil), tugmani bosish, kodni kiritish. Rolni kod belgilaydi.
- Kodlarning faqat scrypt izi `secrets` jadvalida turadi (`admin_code`, `staff_code`, `courier_code`). Bitta odamga soatiga 5 ta, hammaga 60 ta urinish.
- Kodlar panelda yaratiladi va almashtiriladi: «Yana → Xodimlar». U yerda odamlarni chiqarish ham bor (botni mijozga topshirganda).
- Admin kodi unutilgan bo'lsa: yuqoridagi `/api/setup` buyrug'iga `-H "x-admin-code: <yangi kod>"` qo'shing.
- API ruxsatlari yo'l bo'yicha: `/api/admin/*` faqat admin, `/api/cafe/*` admin va xodim, `/api/courier/*` faqat kuryer. Yangi admin amalini `/admin` ga qo'shing, shunda boshqalarga o'zi yopiq bo'ladi.
- Yetkazish: kafe «Tayyorlashni boshlash»ni bossa, hamma kuryerga xabar boradi. Birinchi «Oldim, yoʻlga chiqdim» bosgan kuryerga yoziladi (`orders.courier_id`), qolganlardan manzil va telefon yashiriladi.

## Lokal ishga tushirish va sinov

```bash
npm run local      # vaqtinchalik Postgres + soxta Telegram bilan, http://localhost:3000
npm run typecheck
npm test           # narx, vaqt, format, Telegram imzosi
npm run e2e        # build + API va brauzer sinovi, rasmlar .local/shots ga tushadi
BRAND=demood npm run local   # boshqa restoran, bazasi ham alohida
```

Brauzer sinovi `playwright` global o'rnatilgan bulut muhitida ishlaydi. Deploy'dan oldin uchalasi ham o'tishi kerak.

## Tuzilishi

- Next.js (App Router). `app/api/[[...route]]` hamma so'rovni `lib/server/api.ts` dagi Hono ilovasiga beradi.
- `lib/shared`: server va brauzerda bir xil ishlaydigan narx, masofa, holat, format qoidalari. Yakuniy summani doim server hisoblaydi.
- `lib/server/schema.ts`: jadvallar birinchi so'rovda o'zi yaratiladi. Bazani o'zgartirish kerak bo'lsa `VERSION` ni oshirib, `if (current < N)` bloki qo'shing, eski `DDL` ni o'zgartirmang.
- Rasmlar bazada (`images`), ochiqlari `/api/img/:id` orqali abadiy keshlanadi, to'lov cheklari `private` va faqat adminga beriladi.
- Kirish: har so'rovda `Authorization: tma <initData>`, imzo `lib/server/telegram.ts` da tekshiriladi.
- Masofa to'g'ri chiziq × 1,3 (`ROAD_FACTOR`). Xarita OpenStreetMap, kalit kerak emas.
- Mahsulotning tanlanadigan turlari (ta'mi, o'lchami) `products.options` da, savat kaliti va narxi `lib/shared/cart.ts` da. Turlari bo'lsa, asosiy narx eng arzon turiniki.
- Dizayn: umumiy uslub `app/globals.css`, ranglar va logotip `brands/<nom>/`.
