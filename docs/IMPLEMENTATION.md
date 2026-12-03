# P0 amalga oshirish va talablar kuzatuvi

2026-12-03. Holat: **ishlab chiqish / demo**, production uchun qabul qilinmagan.

## Arxitektura qarori ADR-001

Mavjud React/Vite va Express/Mongoose JavaScript loyihasi saqlandi. Birinchi bosqichda monorepo/TypeScript ko'chirishi o'rniga ishlaydigan API, real replica-set testlari va frontendga ustuvorlik berildi. `docs/ETIROF-ERP` talablari o'chirilmagan. Ushbu qaror ularning production qabul mezonlarini bekor qilmaydi.

2026-12-03 yangilanish: foydalanuvchi talabi bilan dependency boshqaruvi npm workspacesga o'tkazildi. `@etirof/api` va `@etirof/web` alohida paketlar, ildizdagi `node_modules` va `package-lock.json` umumiy. Bu o'zgarish framework yoki biznes qoidalarini o'zgartirmaydi. Rootdagi ExcelJS/Mongoose/dotenv dev dependencies root skript va testlari uchun aniq e'lon qilingan; backend ularni o'z paketida runtime dependency sifatida saqlaydi.

- `server/app.js`: HTTP, autentifikatsiya, RBAC, tasdiqlash va hisobot endpointlari.
- `server/core.js`: filial scope, transaction, idempotency, audit, ledger, reconcile.
- `server/models.js`: indekslar model kompilyatsiyasidan oldin yaratiladi.
- `server/billing.js`, `finance.js`, `refunds.js`: hisob, tarif snapshot, pul va maosh.
- `server/imports.js`: XLSX serverda parsing, ustun mapping, preview va atomik commit.
- `server/index.js`: replica-set tekshiruvi, bootstrap, boshqariladigan oylik hisob worker'i.
- `client/src/main.jsx`: haqiqiy API bilan o'zbekcha ish jarayonlari.

Pul butun so'mda, `Number.MAX_SAFE_INTEGER` chegarasida saqlanadi. Ko'paytirish, bo'lish va jamlash `BigInt` bilan, half-up yaxlitlash bilan amalga oshadi. MongoDBdagi Number saqlash va JSON number kontraktini hujjatdagi Long/Decimal128 hamda string kontraktiga ko'chirish **production oldidan ochiq ish**; eski bazaga migratsiyasiz ulash mumkin emas. Bu cheklov yashirilmaydi va moliyaviy talab bekor qilinganini bildirmaydi.

## Ichki ishlar → talablar → testlar

| Ish | Talab | Amaldagi imkoniyat / dalil | Qolgan qabul ishlari |
|---|---|---|---|
| P0-01 | R01 | Filial yaratish, bloklash, avtomatik hisob; T01 | Filiallararo o'quvchi/pul transferi, logo boshqaruvi |
| P0-02 | R02 | Ko'p filialli membership, ko'p rol, grant/deny; T01 | Vakolatlar bo'yicha to'liq UAT |
| P0-03 | R03 | Server vakolati, xarajat maker-checker, Bosh admin so'rovlari | Barcha tahrirlar bo'yicha audit diff qamrovi |
| P0-04 | R04 | O'quvchi profili, hujjat importi, versiyali tahrir, XLSX ID eksport; T02 | Foto/private file, JSHSHIR shifrlash, xavfsiz mustaqil profil claim |
| P0-05 | R05 | Guruh/sinf XLSX mapping, preview, rollback; T02 | O'quv yili, sig'im tasdiqi, promotion tarixi |
| P1-06 | R06 | Talab saqlangan, keyingi bosqich | Qabul CRM; hozir boshlanmaydi |
| P1-07 | R07 | Talab saqlangan, keyingi bosqich | Versiyalangan shartnoma/PDF/DOCX |
| P0-08 | R08 | Istalgan kategoriya, bir martalik/oylik xizmat | Xizmatni to'xtatish va tarixiy amendment UI |
| P0-09 | R09 | Oy hisobi, snapshot, qisman to'lov, avans, refund/reversal; T04–T05 | Mutanosib kunlar, ta'til/pauza va qarz adjustment qoidalari |
| P0-10 | R10 | Summa/basis-point chegirma, 100% grant; Bosh admin tasdig'i | Chegirma siyosati, muddat va kombinatsiyalar uchun to'liq model |
| P0-11 | R11 | Bir kvitansiya, bir nechta allocation/tender, idempotency; T05, E2E | QR/fiskal/provayderlar tasdiq va shartnoma bilan |
| P0-12 | R12 | Boshqa kirim, xarajat so'rovi/tasdiqi/posting, ledger; T06 | Rejali xarajat, payable va tasdiq limitlari |
| P0-13 | R13 | Kassa/bank, ochilish qoldig'i, ichki transfer, sanoq, reconcile, davr yopish; T06 | Filiallararo clearing, sanoq tafovutini tasdiqli adjustment, reopen |
| P0-14 | R14 | Xodim importi, versiyali demo formula/snapshot, qoralama → Bosh admin tasdig'i → qisman/to'liq to'lov; T07 va payroll E2E | Tabel/ta'til, ko'p filial allocation, eski hisob migratsiyasi, rasmiy parametrlar |
| P0-15 | R15 | Hisob qoldig'i va joriy qarzdorlik | Aging, to'lov va'dasi va tasdiqli write-off |
| P0-16 | R16 | Sana/filial, konsolidatsiya, kirim/chiqim, accrual natija, XLSX/PDF | Barcha hisobotlarning yagona query snapshot, cutoff, katta eksport/load test |
| P1-17 | R17 | Talab saqlangan, keyingi bosqich | Jurnal, jadval, ombor, oshxona, transport modullari |
| P1-18 | R18 | Talab saqlangan, keyingi bosqich | Telegram/SMS/email, real provayderlar |
| P0-19 | R19 | HttpOnly cookie, login limit, origin tekshiruvi, sessiya revokatsiyasi, audit, shifrlangan backup/restore; T11 | MFA, PII encryption/key rotation, kunlik backup jadvali va tiklash mashqlari |
| P0-20 | R20 | O'zbekcha premium UI, light/dark, 390px E2E | To'liq accessibility/UAT, global qidiruv, ustun sozlamalari, PWA |

Ichki ish IDlari lokal tracker hisoblanadi; GitHub issue yaratilgani da'vo qilinmaydi. Yuqoridagi ochiq ishlar sababli **P0 to'liq yakunlangan emas**. Keyingi modullar ochilmaydi.

## Tasdiqlash siyosati

Foydalanuvchi tasdiqlagan tartib: admin → so'rov → Bosh admin → kuchga kirish. Tariflar, qo'shimcha xizmatlar, individual tarif/chegirma, maosh formulalari va xodim parametrlari, moliyaviy parametrli importlar, refund/reversal shu tartibda. Import guruh yoki moliyaviy parametrsiz o'quvchi ro'yxati bo'lsa operator vakolati bilan commit qiladi. So'rovchi faol ekanligi va vakolati tasdiqlashda qayta tekshiriladi. Profil versiyasi o'zgargan bo'lsa eski so'rov bajarilmaydi.

Rasmiy ish haqi/soliq qiymatlari mavjud emas. Demo formula natijasi maktabning tasdiqlangan hisob-kitobi hisoblanmaydi.

## Maoshning tasdiqlash va posting qoidasi

Hisoblash `draft` yaratadi. Operator `salaries.create` vakolati bilan hisobni `/salaries/:id/submit` orqali yuboradi; Bosh admin umumiy tasdiqlash navbatidan tasdiqlaydi. Tasdiqlashda `payroll-expense / payroll-payable` journal yoziladi, undan keyin to'lov mumkin. So'rovni yuborgan Bosh admin o'z so'rovini tasdiqlay olmaydi. Rad etish qoralamaga qaytaradi. Tasdiqlanmagan hisoblar davr yopilishini bloklaydi. Qisman/to'liq to'lovda idempotency va pul yetarliligi tekshiruvlari saqlangan.

Oldingi versiyadagi `state` maydoni yo'q hisoblar avtomatik ko'chirilmaydi yoki qaytadan accrual qilinmaydi. Yangi to'lov uchun alohida backup/reconcile asosidagi migratsiya kerak; tarixiy ledger o'zgarmaydi.
