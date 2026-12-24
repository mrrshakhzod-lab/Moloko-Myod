# Moloko Myod — Telegram mini app

Shirinliklar kafesi uchun buyurtma va yetkazib berish ilovasi. Egasi dasturchi emas: u bilan oddiy o'zbek tilida, texnik atamalarsiz gaplashing, biror narsa kerak bo'lsa qadamma-qadam qo'llanma bering. Ilovadagi barcha matnlar o'zbekcha (lotin, `ʻ` va `ʼ` belgilari bilan).

## Deploy

- Vercel loyihasi nomi: **`moloko-myod`**, manzil: https://moloko-myod.vercel.app
- Telegram bot: **@moloko_myod_bot**, Vercel akkaunti: `shaxzod7`
- Hamma o'zgarish sinovdan o'tgach production'ga chiqariladi:

```bash
npx vercel link --yes --project moloko-myod --token "$VERCEL_TOKEN"   # yangi konteynerda bir marta
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```

- Haqiqiy Vercel tokeni bulut muhitining "Network secrets" bo'limida, `api.vercel.com` uchun saqlanadi va so'rovga proksi o'zi qo'shadi. `VERCEL_TOKEN` o'zgaruvchisi bo'lmasa, istalgan 24 ta harfli so'z yozilsa bo'ladi. Tokenlarni chatda so'ramang.
- Production o'zgaruvchilari: `ADMIN_CODE` (maxfiy, qo'lda qo'shilgan) va `DATABASE_URL` (Neon bazasi `moloko-myod-db`, bepul tarif, Frankfurt, Vercel o'zi qo'shgan). O'zgaruvchi almashsa, qayta deploy qilish shart.
- Bot tokeni o'zgaruvchida emas, bazadagi `secrets` jadvalida `ADMIN_CODE` bilan shifrlangan. Kiritish yoki almashtirish: egasidan `request_credential` orqali so'raladi (host `moloko-myod.vercel.app`, header `X-Bot-Token`, prefikssiz), keyin:
  `curl -X POST https://moloko-myod.vercel.app/api/setup -H "x-setup-code: <ADMIN_CODE>"`. Bu buyruq tokenni saqlaydi, webhook, menyu tugmasi va bot tavsifini o'rnatadi. Domen almashsa ham shuni qayta bajaring.
- `ADMIN_CODE` ni Vercel qayta ko'rsatmaydi. Yo'qolgan bo'lsa: `vercel env rm` va `vercel env add ADMIN_CODE production` bilan yangisini qo'ying, deploy qiling va bot tokenini qayta kiriting (eskisi ochilmaydi).
- Birinchi admin: `https://t.me/<bot>?start=admin_<ADMIN_CODE>`. Admin paydo bo'lgach bu kod adminlik bermaydi, qolganlar paneldagi taklif havolasi bilan qo'shiladi.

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
