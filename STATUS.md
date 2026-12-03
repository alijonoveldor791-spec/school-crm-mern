# Loyiha holati

2026-12-03 — mavjud starter loyihani GitHub reposiga yuklash.

- README, AGENTS.md va docs/ETIROF-ERP ichidagi 20 hujjat o'qildi.
- GitHub main tarixi saqlandi; lokal loyiha shu tarix ustiga qo'shildi.
- Server va client uchun npm install bajarildi; package-lock.json fayllari yaratildi.
- Client npm run build: muvaffaqiyatli; katta bundle haqida ogohlantirish bor.
- node --test server/finance.test.js: 3/3 test o'tdi.
- node --check server/index.js: muvaffaqiyatli.
- npm install audit: server 0, client 2 moderate zaiflik haqida xabar berdi.
- Replica-set API integratsiya, E2E va backup restore testlari bajarilmadi.
- P0 hali yakunlanmagan; productionga chiqarilmadi. OPEN_DECISIONS ochiq.
- .env, node_modules va dist Git orqali yuklanmaydi; .env.example saqlanadi.

## P0 ishlab chiqish — davom etmoqda (2026-12-03)

- Barcha mavjud kodlar va 20 ta texnik hujjat o'rganildi; P1 talablar saqlanadi.
- Dastlabki build va 3 unit test o'tdi; Docker MongoDB replica set ishga tushirildi.
- API modullarga ajratilmoqda: scope/RBAC, import preview/commit, ledger va idempotent to'lovlar.
- Yangi model indekslari model kompilyatsiyasidan oldin e'lon qilinadi.
- P0 hali qabul qilinmagan; API integratsiya va E2E natijalari keyin qayd etiladi.

## Amalda qo'shilgan imkoniyatlar

- [x] Express API modullari, aniq filial scope, default-deny ko'p rol/membership, individual grant/deny, bloklangan filial tekshiruvi.
- [x] HttpOnly sessiya, login rate limit, origin tekshiruvi; foydalanuvchi bloklash/vakolat o'zgarishida serverdan qayta tekshirish.
- [x] Guruh/o'quvchi/xodim XLSX mapping, server preview, dublikat aniqlash va atomik commit; keyin guvohnoma biriktirish.
- [x] O'quvchi profilini versiya bilan tahrirlash, hujjat vakolati, o'quvchi ID bilan XLSX eksport.
- [x] Qatnovchi/yotoqxona tariflari, individual override, paketdagi yotoqxonani ikki marta hisoblamaslik, bir martalik/oylik xizmat, summa/foiz chegirma va snapshot.
- [x] Idempotent oy hisobi; filial bo'yicha yoqiladigan avtomatik joriy oy worker'i.
- [x] Bitta kvitansiya/kirim, bir nechta allocation/tender, qisman to'lov, avansdan yopish, refund va reversal.
- [x] Kassa/bank, ochilish qoldig'i, ichki transfer, manfiy qoldiq taqiqi; balanced journal va qarz/avans/payroll/kassa reconcile.
- [x] Xarajat maker-checker, posting va davr yopish; moliyaviy komandalar transaction/idempotency bilan.
- [x] Sozlanadigan versiyali demo maosh formulalari, xodim parametrlari, snapshot; bir martalik maosh chiqimi.
- [x] Foydalanuvchi qarori yozildi: admin so'rovi Bosh admin tasdiqlagandan keyin kuchga kiradi. Moliyaviy parametrli import bilan chetlab o'tish ham bloklandi.
- [x] O'zbekcha yangilangan UI, Light/Dark, mobil menyu, haqiqiy API formalar, kvitansiya va sana/filial/konsolidatsiya hisobotlari, XLSX/PDF.
- [x] Shifrlangan backup va bo'sh alohida bazaga restore; haqiqiy mongodump/mongorestore testi.
- [x] Lokal setup, replica-set init va idempotent sun'iy demo seed skriptlari.
- [x] R01–R20 → ichki ishlar → testlar kuzatuvi `docs/IMPLEMENTATION.md`da. Keyingi modullar boshlanmadi.

### Tekshirish dalillari

- Dastlabki integratsiya va brauzer testlarida topilgan xatolar tuzatildi: import mapping validatsiyasi, profil null tarifini olib tashlash, select label accessibility, UZS guruhlash, E2E ajratilgan port/baza, async loader selektori.
- 12 ta unit/integratsiya testi va 2 ta Playwright E2E avvalgi tekshiruvda o'tdi; integer edge-case testi qo'shilgach yakuniy natija quyida qayd etiladi.
- Client/server `npm audit`: UUID override'dan keyin 0 zaiflik. Root: 0 zaiflik.
- `npm run build` o'tdi; ExcelJS lazy chunk kattaligi bo'yicha ogohlantirish qolgan.
- Yakuniy syntax, format, test va ishga tushirish tekshiruvlari davom etmoqda.

### P0 qabuliga qolgan ishlar

P0 **hali to'liq yakunlangan deb belgilanmaydi**. Batafsil ro'yxat `docs/IMPLEMENTATION.md`da: pul uchun Long/Decimal128 + string API migratsiyasi, MFA va PII encryption, profil claim/private file, filiallararo transfer, muddatli/ko'p chegirma siyosatlari, kunlik backup jadvali, to'liq payroll approval, load/accessibility/UAT va OPEN_DECISIONS mas'ullar tasdig'i. Production va ikkinchi bosqich yopiq.

## Davom ettirish: maosh tasdiqlash zanjiri — 2026-12-03

- [x] Qolgan ishlar va mavjud testlar qayta tekshirildi; format tekshiruvidagi E2E fayli tuzatildi.
- [x] Yangi maosh hisoblari `draft` holatda yaratiladi; yaratilish paytida ledger majburiyati yozilmaydi.
- [x] `POST /api/salaries/:id/submit` hisobni Bosh admin tasdiqlash navbatiga yuboradi. Takroriy yuborish mavjud ochiq so'rovni qaytaradi.
- [x] Bosh admin boshqa foydalanuvchi yuborgan so'rovni tasdiqlaydi; so'rovchining joriy vakolati, filial va davr qayta tekshiriladi. Bitta accrual journal atomik yoziladi.
- [x] Rad etilgan so'rov hisobni qoralamaga qaytaradi; qayta so'rov yuborish ishlaydi.
- [x] Faqat `approved/part_paid` maosh to'lanadi; keyingi holat `part_paid/paid`. Qoralama yoki tasdiq kutayotgan maoshni to'lash rad etiladi.
- [x] Tasdiqlanmagan maosh bor oy davrini yopish bloklandi; reconcile qoralamalarni payable sifatida hisoblamaydi.
- [x] UI: maosh holati, tasdiqqa yuborish, faqat tasdiqlangan hisoblar uchun to'lov tanlovi. OpenAPI yangilandi.
- [x] 14/14 unit/integratsiya testi o'tdi, shu jumladan backup/restore, parallel to'lov, payroll rejection/retry/partial payment va yopiq davr testi.
- [x] 3/3 Playwright E2E o'tdi: to'lov, tarif tasdiqlash, maoshni qoralamadan tasdiqlash va to'lashgacha.
- [x] Frontend build va server sintaksis tekshiruvlari o'tdi. ExcelJS lazy chunk hajmi bo'yicha avvalgi ogohlantirish qolgan.
- [x] Yakuniy Prettier format tekshiruvi o'tdi. Lokal API health `ok:true`, frontend HTTP `200`.

**Eski maosh hisoblari:** oldingi versiyada yaratilgan, `state` maydoni bo'lmagan hisoblar avtomatik tasdiqlanmaydi. UI migratsiya kerakligini ko'rsatadi; yangi to'lov rad etiladi. Eski ledger va qoldiqlar o'chirilmadi. Ularni keyingi bosqichda backup va ledger tekshiruvi bilan alohida migratsiya qilish kerak.

P0 hali ochiq. Payrollning tasdiqlash/to'lash zanjiri bajarildi; tabel, ta'til/kasallik, ko'p filialga maosh allocation va rasmiy parametrlar hamon ochiq. Production va ikkinchi bosqich boshlanmadi.

## Backend/frontend ajratilishi va API muhiti — 2026-12-03

- [x] `server/` mustaqil backend va `client/` mustaqil frontend sifatida saqlandi; har birida package.json, lockfile, sozlama namunasi va README mavjud.
- [x] `client/src/services/api.js`: yagona API klienti, `VITE_API_BASE_URL`, cookie uchun `credentials: include`, xatolarni boshqarish. UI va eksport URLlari shu servisdan foydalanadi.
- [x] `client/.env.example`: Vite proxy yoki alohida backend portiga to'g'ridan-to'g'ri ulanish variantlari. Vite `.env`dagi API_TARGETni ham o'qiydi.
- [x] Backendda credentials bilan aniq frontend origini uchun CORS; begona mutation originlari rad etiladi. Swagger backendning o'z originidan login qila oladi.
- [x] `server/api-docs.js` Swagger UI; `server/openapi.json` backend bilan birga joylashgan, tashqi docs papkasiga runtime bog'liqlik olib tashlandi.
- [x] Swagger: http://localhost:4000/api/docs/ — kategoriya, qidiruv, Try it out, JSON namunalar va parametrlar. OpenAPI JSON: http://localhost:4000/api/openapi.json (Postmanga import qilinadi).
- [x] Root buyruqlari: `npm run dev:api`, `npm run dev:web`; alohida ishga tushirish yo'riqnomalari yozildi.
- [x] 15/15 unit/integratsiya testi o'tdi, jumladan CORS preflight, begona origin rad etilishi, backend Swagger assetlari va cookie login.
- [x] E2E konfiguratsiyasi frontendni backendga alohida portdagi to'g'ridan-to'g'ri API orqali ulab tekshiradi. Swagger orqali login va sessiya ishlashi brauzerda tasdiqlandi.
- [x] Yakuniy Playwright natijasi: 4/4 E2E o'tdi (Swagger, to'lov, tarif tasdiqlash, payroll).

## Bosh admin hisobi — 2026-12-03

- [x] Foydalanuvchi talabi bilan lokal Bosh admin logini EldorAlijonov qilindi; parol bcrypt hash bilan yangilandi. Parol Gitdagi hujjatlarga yozilmadi.
- [x] Eski sessiyalar bekor qilindi; yangi hisob bilan login endpointi HTTP 200 qaytardi.
- [x] Lokal .env yangilandi; bootstrap va demo seed ADMIN_LOGIN sozlamasini o'qiydi.

## Scroll va filialni tiklanadigan o'chirish — 2026-12-03

- [x] Scroll chiziqlari CSS orqali yashirildi; wheel, touch va klaviatura bilan aylantirish saqlangan, overflow bloklanmagan.
- [x] Filiallarda deletedAt/deletedBy; faqat Bosh admin DELETE /api/v1/branches/:id va POST /api/v1/branches/:id/restore orqali o'chiradi/tiklaydi.
- [x] O'chirish transaction va audit bilan; takroriy o'chirish/tiklash dublikat audit yaratmaydi. Filial IDsi, xodim/o'quvchi, kassa va ledger yozuvlari saqlanadi.
- [x] O'chirilgan filiallar odatiy ro'yxat, filial tanlash va konsolidatsiya hisobotlaridan yashirilgan; API o'qish/yozish va avtomatik billing bloklangan. Tiklash avvalgi blocked/billingEnabled qiymatlarini o'zgartirmaydi.
- [x] UI: tasdiqlash oynali «O‘chirish», Bosh admin uchun «O‘chirilgan filiallar» jadvali va «Tiklash». Filial tanlovi yangilanadi.
- [x] OpenAPI va README yangilandi. Filial ma'lumotlarini butkul o'chiradigan endpoint qo'shilmadi.
- [x] 16/16 unit/integratsiya testi o'tdi: vakolat, yashirish, yozish taqiqi, ma'lumot saqlanishi, tiklash va audit tekshirildi.
- [x] 5 brauzer ssenariysi o'tdi; yangi test o'chirishni bekor qilish/tasdiqlash, guruh bilan tiklash va scrollbar yashirin bo'lsa ham aylantirishni tekshirdi.
- [x] E2E endi lokal admin paroliga bog'liq emas: yangi alohida test baza va sun'iy hisob, faqat shu test bazasini tozalash.
- [x] Frontend build va backend syntax tekshiruvlari o'tdi; ExcelJS katta lazy chunk ogohlantirishi qolgan.

## Parolni ko‘rsatish va berkitish — 2026-12-03

- [x] Umumiy Field komponentiga ko‘z belgili tugma qo‘shildi: login va foydalanuvchi yaratish parol maydonlarida ishlaydi. Dastlab parol yashirin; almashtirish qiymatni saqlaydi va formani yubormaydi.
- [x] Tugma klaviatura bilan boshqariladi, o‘zbekcha accessible nom va holatga ega. Light/Dark ranglari mavjud mavzudan olinadi.
- [x] Frontend build muvaffaqiyatli; brauzerda parolni ochish, qayta berkitish va qiymat saqlanishi tekshirildi.

## Umumiy node_modules, alohida workspace paketlar — 2026-12-03

- [x] Root npm workspaces: `server` = `@etirof/api`, `client` = `@etirof/web`. Har bir paketning nomi, versiyasi, private belgisi, scripts va dependencies ro'yxati alohida.
- [x] Ildizda yagona `package-lock.json` va umumiy `node_modules`. Ichki eski node_modules va lockfilelar vaqtinchalik zaxira papkaga ko'chirildi.
- [x] Root `.npmrc`: hoisted install strategy. ExcelJS UUID override rootda; test va yordamchi skriptlar uchun root dev dependencies aniq e'lon qilindi.
- [x] Skript/testlar `server/node_modules/...` o'rniga oddiy paket nomidan import qiladi. Vite cache ham umumiy root node_modules ichiga chiqarildi.
- [x] Root `npm run dev:api`, `dev:web`, `build` workspace buyruqlariga o'tkazildi. `npm run setup` yagona root lockfile bilan `npm ci` bajaradi.
- [x] Root, client va server README yangilandi: o'rnatish ildizdan, paket qo'shish `--workspace` orqali.
- [x] Toza `npm ci` muvaffaqiyatli; 0 audit zaifligi. Build va 16/16 unit/integratsiya testi o'tdi.
- [x] Format tekshiruvi o'tdi. Backend va frontend workspace buyruqlari bilan qayta ishga tushirildi.
- [x] Yangi umumiy dependency muhiti bilan 5/5 E2E o'tdi. Frontend va Swagger HTTP 200, API health ok:true. Client/server ichida node_modules yo'q; yagona root lockfile tekshirildi.
- [x] Build, syntax va format tekshiruvlari o'tdi; lokal Swagger HTTP 200 va API health ok:true. ExcelJS chunk ogohlantirishi avvalgidek qolgan.
