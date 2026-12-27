# VERTEX.AI

**Intelligence without limits.**

## Mac’da bepul ishlatish

Shu Mac’da **VERTEX.command** faylini oching. Sayt [127.0.0.1:3184](http://127.0.0.1:3184/) manzilida ishlaydi. Ishga tushirish oynasini chat tugaguncha ochiq qoldiring. Qayta ochish uchun ham shu fayldan foydalaning. Birinchi yuklanish yoki modelning dastlabki javobi biroz vaqt olishi mumkin.

- Suhbatda **Qwen 3.5 2B**, “Kod yozish”, sayt va mobil ilova rejimlarida pullik tariflarda **Qwen 3.5 4B** avtomatik tanlanadi. Menyuda tezkor matn uchun **Llama 3.2 1B**, kichik kod vazifalari uchun **Qwen 2.5 Coder 1.5B** ham bor. Bu ikkita model faqat matn bilan ishlaydi. Ularga rasm biriktirilsa, Qwen 3.5 4B ishlatiladi. Internet, bulutli API kaliti, bank kartasi yoki Google hisobi kundalik chat uchun kerak emas.
- Birinchi kirishda **Akkaunt yaratish** tugmasini bosing. Ism, noyob login (3–32 lotin harfi, raqam yoki pastki chiziq) va kamida 8 belgili parolni kiriting. Login va parolni saqlang. Mahalliy versiyada email orqali parol tiklash mavjud emas.
- Chatlar, loyihalar, to‘lovlar va Pro shu Mac serveridagi akkauntga bog‘langan. Boshqa brauzerda ham o‘sha login orqali kiring. Oldingi anonim tarix IndexedDB da qoladi, yangi akkauntlarga berilmaydi.
- Hisobni almashtirish uchun profilni oching va **Chiqish** ni bosing. Bir brauzer profilidagi oynalar umumiy seansdan foydalanadi. Seans 7 kun amal qiladi. Parollar tasodifiy tuz bilan scrypt orqali xeshlanadi. .vertex-private papkasini maxfiy saqlang.
- Suhbat, kod yozish, kichik sayt va Expo loyihalari, matnli PDF, rasm va matn tahlili mavjud. Kichik model ba’zida xato qiladi. Fayl va so‘rov birgalikda Free uchun 13 500, Pro uchun 22 000 belgidan oshmasin. Internet qidiruvi, ovozli kiritish, bulutli sinxronlash, rasm yaratish va avtomatik to‘lovlar mahalliy rejimda o‘chiq.
- Bir Mac serverida bir nechta shaxsiy akkaunt bo‘lishi mumkin. Serverni tashqi tarmoqqa ochmang. Google va Supabase orqali oldin saqlangan chatlar o‘zgarmaydi.

### Mahalliy tariflar

| Tarif | Oyiga | Kunlik xabarlar | Imkoniyatlar |
| --- | --- | --- | --- |
| Free | 0 | 20 | Qwen 3.5 2B va Llama 3.2 1B, sayt yaratish |
| Pro | 80 000 so‘m | 150 | 4 model, Qwen 4B, mobil ilovalar va fayllar |
| Premium | 149 000 so‘m | 500 | Murakkab so‘rovlarni Qwen 4B bilan chuqur tahlil qilish |
| Ultra | 299 000 so‘m | 1 000 | Murakkab so‘rovlar uchun qo‘shimcha dastlabki tekshiruv |

Yillik narxga 20% chegirma qo‘llanadi. Kunlik hisob Toshkent vaqti bilan yarim tunda yangilanadi. Xato bilan tugagan so‘rov uchun limit qaytariladi. VERTEX_OWNER_UID server sozlamasida ko‘rsatilgan yagona akkaunt Ultra imkoniyatlaridan kunlik xabar limitisiz foydalanadi. Bu qiymat ZIP faylga kiritilmaydi. Bitta so‘rov uchun vaqt va hajm chegaralari saqlanadi. Premium va Ultra alohida bulutli modellar emas. Ular Qwen 4B bilan ishlaydi. Qo‘shimcha tekshiruvga vaqt yetmasa, asosiy so‘rov davom etadi.

Admin paneldagi **Tariflar** bo‘limida narxlar va kunlik limitlar o‘zgartiriladi. Bir vaqtda bitta admin seansi mavjud. Kirish uchun akkauntga kirib, bir martalik kodni yozing. Yangi kod avvalgi seansni bekor qiladi.

Mahalliy versiyada “Tariflar” orqali bank o‘tkazmasining tranzaksiya ID si va kvitansiya rasmi yuboriladi. JPG yoki PNG formatida, 3 MB gacha rasm tanlang. PIN, karta raqami, balans va maxfiy ma’lumotlarni berkitib yuboring. To‘lov bir martalik. Mijozning tugmani bosishi pul yechmaydi va obunani faollashtirmaydi. Obuna ariza yuborgan akkauntga biriktiriladi. Bu mahalliy versiya faqat shu Mac’da ishlaydi.

### Admin panel

1. Sayt egasi o‘z Mac hisobida **TASDIQLASH.command** faylini ochadi. Bir martalik 16 belgili kod 5 daqiqa ishlaydi. Besh marta noto‘g‘ri kiritilganda kod bekor bo‘ladi. Yangi kod olish avvalgi kod va faol seansni bekor qiladi.
2. Saytdagi chap menyudan **Admin panel** tugmasini bosing va kodni kiriting. Panel 15 daqiqa ishlaydi. Ishni tugatgach, **Chiqish** tugmasini bosing.
3. **Kutilmoqda** bo‘limida arizani ochib, bank ilovasida arizada ko‘rsatilgan summa tushganini, sana, ID va to‘lovchini tekshiring. Rasm qalbaki bo‘lishi mumkin. Mijoz kiritgan raqam yoki chek haqiqiy tushumni isbotlamaydi.
4. Bankdagi ID ni kiriting va tasdiq belgisini qo‘ying. **Tasdiqlash** bosilgach, tanlangan obuna 1 yoki 12 oy ishlaydi. To‘lov mos kelmasa **Rad etish** tugmasini bosing. Obuna oynasi ochiq bo‘lsa, holat 12 soniyada yangilanadi.
5. Qarordan so‘ng rasm bazadan olib tashlanadi. Ariza holati, ID, sana va qayta ishlatishni aniqlash uchun rasmning raqamli izi saqlanadi. Bir xil tasdiqlangan ID yoki ayni rasmni takroran ishlatib bo‘lmaydi. Tahrirlangan rasm boshqa fayl sifatida ko‘rinishi mumkin.

Admin himoyasi Mac hisobiga bog‘liq. Hisobingiz va ish papkasiga boshqa odamlarga kirish bermang. ZIP nusxasida yaratilgan kod boshqa o‘rnatmadagi panelni ochmaydi.

Karta raqami faqat serverning VERTEX_RECEIVER sozlamasida saqlanadi va o‘tkazma oynasida ko‘rinadi. ZIP arxivda karta, kalitlar va to‘lovlar bazasi yo‘q. Yangi o‘rnatishda .env.local faylida VERTEX_RECEIVER ni belgilang. .vertex-private papkasini himoya qiling. Mac fayllariga kirish huquqiga ega odam tasdiqlash vositasini ishga tushira oladi. Ushbu mahalliy usulni umumiy serverga ochmang.

Bulutli Payme checkout uchun oylik Pro 8 000 000 tiyin. Stripe alohida USD narxi bilan ishlaydi. Merchant kalitlari va haqiqiy hisob talab etiladi. Shaxsiy kartaga avtomatik yechish ulanmagan.

### Kod yozish

“Kod yozish” tugmasini bosing. Dasturlash tili, kerakli funksiya nomi, misol va kutilgan natijani kiriting. Mavjud kodni fayl sifatida biriktirish ham mumkin. Masalan, “Python’da takroriy elementlarni tartibni saqlagan holda olib tashlaydigan unique(items) funksiyasini yoz. Bo‘sh ro‘yxat uchun ham test qo‘sh.”

Mahalliy kod javobi 4 800 tokengacha, sayt va mobil loyiha 6 000 tokengacha. Til nomi bilan belgilangan JavaScript, TypeScript, JSX va TSX bloklarida sintaksis tekshiriladi. Imkon bo‘lsa, mahalliy model xatoni bir marta tuzatishga urinadi. Bu kodning to‘g‘ri yoki xavfsiz ishlashini kafolatlamaydi. Ilova chatdagi kodni serverda ishga tushirmaydi.

Bulutli rejimda kod javobining standart chegarasi Free uchun 4 096, Pro uchun 14 000 va Business uchun 28 000 token. Suhbat tarixidan mos ravishda 24, 36 va 64 tagacha xabar olinadi. Administrator chegaralari, ajratilgan budjet va provayderning o‘z cheklovlari ham amal qiladi. Mahalliy Pro alohida ishlaydi.

### Boshqa Mac’da o‘rnatish

Arxiv manba kodini o‘z ichiga oladi. Ollama va jami taxminan 8,8 GB bo‘lgan to‘rtta model alohida yuklanadi. [Node.js](https://nodejs.org/) 22.14 yoki yangiroq versiyani va [Ollama](https://ollama.com/download/mac) dasturini o‘rnating. ZIP faylni ochib, loyiha ichida `VERTEX.command` faylini ishga tushiring. Birinchi o‘rnatishda internet kerak. Terminal orqali ishga tushirish uchun loyiha papkasida `zsh VERTEX.command` buyrug‘ini bajaring.

### Local development

The launcher binds to loopback, checks for four local models and starts Next.js. For a manual setup, install Ollama, run `ollama serve` if necessary, run `ollama pull qwen3.5:2b` , `ollama pull qwen3.5:4b-q4_K_M`, `ollama pull llama3.2:1b` and `ollama pull qwen2.5-coder:1.5b`, and copy `.env.example` to `.env.local` in a clean checkout. Run `npm ci`, `npm run build`, then `npm start -- --hostname 127.0.0.1 --port 3184`. Model responses are streamed through `/api/local`. The offline browser check uses `npm run test:offline` with the server running on port 3184. Set VERTEX_TEST_LOGIN and VERTEX_TEST_PASSWORD to a local test account. On a separate disposable server, VERTEX_ISOLATED_TEST=1 can create temporary test users. It uses a fresh browser profile and blocks external browser requests.

The remaining sections document optional cloud features. Local mode takes priority. To use a cloud deployment, explicitly set `NEXT_PUBLIC_LOCAL_OLLAMA=0` **before rebuilding**, then configure the corresponding providers. Never expose the local endpoint via a public proxy.

## Optional Gemini configuration

For a separate cloud deployment select Gemini with `NEXT_PUBLIC_GEMINI_ONLY=1`. Use an eligible Google AI Studio account and follow the provider’s requirements. No credentials are included.

## Optional cloud development

Use Node.js 22.14 or newer and npm. The release was built with Node.js 24.21.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). Set `APP_URL` to the exact origin in your browser, including the port. Restart after changing credentials. Use server-side environment variables only. Never put these secrets in browser code, logs or a public repository.

To run the optimized version, stop the development server, run `npm run build`, then `npm start`. The server must support streaming HTTP responses. A static file host cannot run these routes.

## Set up the database and sign-in

1. Create an isolated Supabase project. Run `supabase/migrations/001_vertex.sql`, then `supabase/migrations/002_payme.sql` through the SQL editor, or apply both with the Supabase CLI. The second migration defines the Payme procedure and does not activate payments.
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The server uses the service role for data access. Every application table has row-level security enabled and denies browser roles direct access. User-scoped authorization lives in the route handlers and shared server helpers. Keep the service key private.
3. In Supabase Auth, enable email and password, require email confirmation, and configure production SMTP. Set the Site URL to the application origin. Allow the exact redirect URLs `APP_URL/auth/callback` and `APP_URL/auth/callback?recovery=1`, replacing APP_URL with the actual origin. Keep the confirmation URL in verification and recovery templates. Complete PKCE links in the browser where sign-up or recovery began.
4. Enable Google in Supabase, enter the Google OAuth credentials and register the callback URL shown by Supabase in Google Cloud. Review [Supabase server-side authentication](https://supabase.com/docs/guides/auth/server-side/creating-a-client) and [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google).
5. Register, verify and copy the operator's Auth UUID into `ADMIN_USER_IDS`. Separate multiple IDs with commas. Restart, sign in and open **Settings → Administration**. Admin access is checked on every privileged request. Set `SUPPORT_EMAIL` to the support mailbox linked from Business accounts.

The app uses same-origin POST checks and HTTP-only SameSite cookies. HTTPS origins set Secure cookies. The profile trigger stores a normalized email. Blocking a user denies protected backend access. Revoke existing sessions in Supabase if needed. Do not delete customers who still have live subscriptions without canceling them at the provider first.

## Configure AI

| Variable | Used for |
| --- | --- |
| OPENAI_API_KEY | OpenAI Responses, web search, image generation |
| ANTHROPIC_API_KEY | Claude conversations and builders |
| GOOGLE_GENERATIVE_AI_API_KEY | Gemini conversations and builders |

Set the credentials for enabled providers. In **Administration → Models**, confirm access to the listed model IDs, disable inaccessible models, and check current input/output rates per million tokens. Keep an enabled Free model. Model names, availability and prices change. Review [OpenAI rates](https://developers.openai.com/api/docs/pricing), [Anthropic models](https://platform.claude.com/docs/en/about-claude/models/overview) and [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing). The supplied Gemini 3.8 Flash rates reflect the December 2026 promotional pricing. Recheck rates before launch.

**Settings → Administration → Plans and limits** controls monthly message allowances, monthly user spend estimates, the global monthly budget, requests per minute, reply lengths and code-generation limits. Initial settings are in `lib/shared.ts`. The first save persists them in the database.

| Plan | Monthly | Annual | Messages/month | Estimated monthly AI budget |
| --- | ---: | ---: | ---: | ---: |
| Free | $0 | $0 | 30 | $0.50 |
| Pro | $19 | $228 | 1,000 | $12 |
| Business | $49 | $588 | 4,000 | $33 |

Annual pricing starts at twelve monthly payments without a discount. The global AI cap starts at $100 per UTC calendar month. The first limit reached applies. A PostgreSQL transaction reserves estimated cost before inference. Completed requests replace reservations with token-based estimates. Aborted or interrupted work can retain its reservation. Image and search costs use configurable estimates. Provider-side hard spend limits and alerts remain important, particularly for attachments and hosted tools.

- Chat keeps recent text context, up to 24 messages and 48,000 characters for Free and Pro, or 48 messages and 100,000 characters for Business. History remains in PostgreSQL. Users can search conversation titles, save, rename, move or delete chats.
- Use **+** for files, website generation or mobile generation. PDF, JPEG, PNG, WebP, plain text, Markdown, CSV and JSON are supported. Maximum size is 3 MiB, with a 100,000-byte cap for text. Actual provider support varies. The request is checked for type and size. Input bytes go to the model for that turn. Only the filename is retained with the prompt. Generated images and code versions are stored in the database. Plan database capacity accordingly.
- Web search uses OpenAI's hosted search tool. Image creation uses the configured OpenAI image model. Voice input depends on browser speech recognition, microphone permissions and secure context. A browser may process speech using its own network service.
- Website builds target self-contained HTML, CSS and JavaScript. The editor supports file selection, source changes, version saves, follow-up AI edits, responsive previews and ZIP export. The iframe has an opaque origin, permits scripts and denies external resources and forms via CSP. Do not run unreviewed generated source outside the sandbox. Mobile builds target Expo React Native and require an Expo environment for device preview. No generated package is installed or executed on the server.
- A Business owner can add and remove existing verified users by email from Projects. Members can read shared conversations and create their own within the project. Only the conversation owner can change it. Each member uses their own plan allowance. Sharing depends on the project owner's paid Business access.

## Configure payments

Use different databases, credentials and webhook endpoints for test and live deployments. Never let a test payment grant access in a live database. Keep `BILLING_MODE=test` until staging passes. Customers enter payment details on provider-hosted pages. No card number or CVV is accepted by the application.

### Stripe Billing

1. Configure a Stripe account in a supported jurisdiction. Enable card acceptance, including Visa and Mastercard where available. Enter `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` for the same environment. The code rejects a key or webhook from the wrong mode.
2. Register the HTTPS endpoint `/api/webhook` with the Stripe API version used by the lockfile, `2026-11-18.endive`. Subscribe to `invoice.paid`, `invoice.payment_failed`, `invoice.upcoming`, `customer.subscription.updated`, `customer.subscription.deleted` and `charge.refunded`. For local testing, use the Stripe CLI to forward these events and use its signing secret.
3. Enable the hosted customer portal for payment method updates, invoices and period-end cancellation. Disable uncoordinated price or plan changes there. Configure payment retries, retry duration and the final action in [Stripe Revenue Recovery](https://docs.stripe.com/billing/revenue-recovery/smart-retries). Choose the lead time for upcoming invoice notifications. Enable receipts in Stripe's customer email settings. Review [subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks).
4. Configure email delivery below. Validate email content and timing for your customers. Change to live keys, a live webhook secret and `BILLING_MODE=live` together only after staging verification.

Explicit price and renewal consent is required before hosted checkout. The server recomputes the price from the stored plan. A database lock prevents concurrent checkout creation and allows reuse of the same pending selection. A checkout can remain locked for 35 minutes after abandonment. Prices apply to new checkouts. Existing agreements retain their contracted amount.

Paid access comes from a signed invoice event checked against the customer, subscription, successful payment intent and charge. Redirects do not activate access. The event ledger deduplicates delivery. Success extends access through the paid invoice period. A failed attempt never extends it. Canceling disables renewal and retains access through the paid end date. Each protected request derives the effective tier from that date. A lapsed subscription resolves to Free even though the historical row remains. Refunds adjust reporting. Review refunds and disputes separately for access revocation.

### Payme Business in Uzbekistan

The additional gateway implements hosted **single-period** UZS purchases, without automatic renewal. It is disabled initially. Create a one-time account checkout in Payme Business with a string `order_id` field accepting UUIDs. Set `PAYME_MERCHANT_ID` and the corresponding sandbox or live `PAYME_KEY`. Configure the HTTPS Merchant API endpoint `/api/payme`. In Administration → Payments set a positive UZS per USD rate, then enable Payme. The order locks its amount in tiyin. The authenticated transaction handler checks the amount, records capture and cancellation, and supports statements. Complete the [Payme sandbox scenarios](https://developer.help.paycom.uz/pesochnitsa/) and merchant approval before accepting funds. A separate tokenized recurring agreement would be required to add automatic Payme renewals. The gateway interface is in `lib/billing.ts`.

### Receipts, reminders and reports

Verify a Resend sending domain. Set `RESEND_API_KEY`, `MAIL_FROM` and a random `CRON_SECRET` of at least 32 bytes. Schedule an authenticated GET to `APP_URL/api/cron` every minute with the header `Authorization: Bearer <CRON_SECRET>`. The endpoint sends queued payment confirmations, hosted invoice links, renewal notices and payment failure emails. Mail uses event-based idempotency keys. Monitor the mail table for unsent rows at eight attempts. Email retry attempts are separate from Stripe payment retries.

Admin revenue is grouped by month, currency and payment status. MRR normalizes annual recurring contracts and excludes nonrenewing subscriptions. ARR is 12 times MRR. Net revenue subtracts tracked refunds and available USD Stripe fee data. Estimated profit subtracts modeled AI spend. UZS conversion uses the configured rate. Reconcile with provider statements for actual fees, currency conversion, taxes, disputes and operating expenses.

## Verify before launch

```sh
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

The local suite uses PGlite, an embedded PostgreSQL engine with an isolated auth schema fixture. It covers migrations, access denial, quota reservations, conversation persistence, billing state transitions, Stripe signature validation, Payme capture and reversal, safe file paths, and missing credentials. It never substitutes a model response or posts a successful payment to the app.

With a clean, unconfigured build running in another terminal, run `NO_KEYS=1 npm run test:browser`. The suite uses an isolated Chrome profile on macOS or Playwright's Chromium elsewhere. Install it with `npx playwright install chromium` if necessary. Override `TEST_URL` to use a different origin. The test assumes the supplied model catalog.

For an **isolated staging environment only**, create a verified Free account and set `TEST_EMAIL`, `TEST_PASSWORD`, `VERTEX_STAGING_TEST=yes`, Stripe test keys and a real provider key. Start the staging app with the same configuration. Run `npm run test:live`. This consumes one real inference and checks login, streaming, history, logout, creation and expiry of a test checkout, and a separate Stripe test-clock subscription through renewal and scheduled cancellation. It does not use a real card or submit a browser checkout. The test intentionally refuses live Stripe keys. Disable the opt-in afterward.

Before release, also run these end-to-end checks in the actual staging deployment.

- Register, follow the email, log out, reset the password and sign in with Google. Confirm an unrelated account cannot open another user's chat or admin routes.
- Check every enabled model, text and PDF uploads, image analysis, image generation, search citations, streaming interruption, website preview, ZIP contents and the generated Expo project.
- Complete hosted checkout with the provider's test payment methods. Confirm paid status only after webhook delivery. Replay the same event and verify one ledger entry. Check annual and monthly billing, declined payments, retry policy, renewal notices, emailed receipts, portal updates, cancellation and expiry.
- Validate both Payme sandbox transaction flows if the gateway will be offered. Check the mail worker, support mailbox, configured spending ceilings and admin reporting against the provider dashboards.

## Deployment notes

Deploy as a Node.js Next.js application behind HTTPS. Use a secret manager, restrict direct database access, configure Supabase Auth rate limits and add edge limits for unauthenticated traffic. Allow request bodies large enough for the 4.6 MB encoded upload limit and streaming requests up to five minutes. Disable proxy response buffering for the AI endpoint. Set up database backups, log redaction, alerting on failed webhooks and stale reservations, privacy and retention policies, and provider billing alerts. The generated-code preview does not support external network dependencies. Review production security and the agreements applicable to your payment providers before launch.
# zafarAi
