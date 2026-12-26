# Moloko Myod — Telegram mini app

Shirinliklar kafesi uchun buyurtma va yetkazib berish ilovasi. Egasi dasturchi emas: u bilan oddiy o'zbek tilida, texnik atamalarsiz gaplashing, biror narsa kerak bo'lsa qadamma-qadam qo'llanma bering. Ilovadagi barcha matnlar o'zbekcha (lotin, `ʻ` va `ʼ` belgilari bilan).

Brendning filiallari ko'p, bu bot faqat **Vobkent** filiali uchun. Filial nomi panelda («Kafe maʼlumotlari → Filial», `settings.branch`), logotip ostida, bot nomi va tavsifida chiqadi. Boshqa filialga alohida bot, alohida Vercel loyihasi va baza kerak: `lib/server/seed.ts` dagi `branch`, manzil va joylashuvni almashtiring.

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

Vercel'ning bepul tarifi savdoga ruxsat bermaydi, Netlify'niki beradi (oyiga 300 kredit, karta kerak emas, limit tugasa sayt keyingi oygacha to'xtaydi). Sotilganda kafe egasining o'z Netlify va Neon hisobiga o'tkaziladi. To'liq sinovdan o'tgan.

- Joylash: `scripts/netlify.sh <sayt-id>` sinov manziliga (kredit yemaydi), `--prod` bilan asosiy manzilga (15 kredit). Token `api.netlify.com` uchun Network secret'da.
- Sinov sayti: `moloko-myod-sinov`, bazasi `moloko-sinov-db` (Vercel'dagi Neon, faqat development uchun `SINOV_` nomlari bilan). Akkauntdagi boshqa Netlify saytlariga tegilmaydi.
- Yangi sayt hamma uchun yopiq ochiladi: egasidan ruxsat olib, `PATCH /api/v1/sites/<id>` ga `{"sso_login": false}` yuboring.
- Bepul tarifda server faqat Ogayoda, shuning uchun Neon bazasi ham `us-east-2` da bo'lishi kerak.
- O'zgaruvchilar: `DATABASE_URL`, `SETUP_SECRET`. Keyin bot tokeni va `/api/setup` yangi manzilda chaqiriladi, shunda bot o'sha yerga ulanadi. Undan oldin eski manzil ishlab turadi.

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
```

Brauzer sinovi `playwright` global o'rnatilgan bulut muhitida ishlaydi. Deploy'dan oldin uchalasi ham o'tishi kerak.

## Tuzilishi

- Next.js (App Router). `app/api/[[...route]]` hamma so'rovni `lib/server/api.ts` dagi Hono ilovasiga beradi.
- `lib/shared`: server va brauzerda bir xil ishlaydigan narx, masofa, holat, format qoidalari. Yakuniy summani doim server hisoblaydi.
- `lib/server/schema.ts`: jadvallar birinchi so'rovda o'zi yaratiladi. Bazani o'zgartirish kerak bo'lsa `VERSION` ni oshirib, `if (current < N)` bloki qo'shing, eski `DDL` ni o'zgartirmang.
- Rasmlar bazada (`images`), ochiqlari `/api/img/:id` orqali abadiy keshlanadi, to'lov cheklari `private` va faqat adminga beriladi.
- Kirish: har so'rovda `Authorization: tma <initData>`, imzo `lib/server/telegram.ts` da tekshiriladi.
- Masofa to'g'ri chiziq × 1,3 (`ROAD_FACTOR`). Xarita OpenStreetMap, kalit kerak emas.
- Dizayn ranglari `app/globals.css` boshida, kafe peshlavhasidan olingan. Logotip `components/Logo.tsx`.
