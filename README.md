# E’tirof ERP

React + Vite + Tailwind CSS, Express + Mongoose va MongoDB replica set bilan maktab boshqaruvi. Hozir birinchi bosqich ishlab chiqilmoqda; **productionga tayyor emas**. Barcha avvalgi 20 texnik hujjat [docs/ETIROF-ERP](docs/ETIROF-ERP) ichida saqlangan. Natijalar [STATUS.md](STATUS.md), talab/test kuzatuvi va ochiq ishlar [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) ichida.

## Backend va frontend alohida

Loyiha **npm workspaces** orqali boshqariladi. Ildizda bitta `node_modules/` va bitta `package-lock.json` bor; `server/` (`@etirof/api`) va `client/` (`@etirof/web`) alohida `package.json` hamda o'z dependency ro'yxatiga ega. Paketlarni repo ildizidan `npm install` yoki `npm ci` bilan o'rnating. Alohida papkalarda qo'shimcha `npm install` qilish kerak emas.

```text
school-crm-mern/
  package.json          # workspaces va umumiy buyruqlar
  package-lock.json     # yagona lockfile
  node_modules/         # umumiy dependency muhiti
  server/package.json  # @etirof/api
  client/package.json  # @etirof/web
```

Paket qo'shish: `npm install <paket> --workspace @etirof/api` yoki `npm install <paket> --workspace @etirof/web`. Versiya konflikti bo'lgan tranzitiv paketlarning ichki nusxalarini npm umumiy `node_modules` ichida boshqaradi.

- [server/](server/README.md): mustaqil Express/Mongoose API, modellar va Swagger. Ishga tushirish: `npm run dev:api`.
- [client/](client/README.md): mustaqil React/Vite frontend. Ishga tushirish: `npm run dev:web`.
- `client/src/services/api.js`: barcha frontend API so'rovlari va eksport manzillari. `client/.env.example`da `VITE_API_BASE_URL` va proxy sozlamalari.
- **API ko'rish va sinash: http://localhost:4000/api/docs/**. Login endpointida kirib, `Try it out` bilan so'rov yuboring. HttpOnly cookie ishlaydi.
- **Postman/OpenAPI:** http://localhost:4000/api/openapi.json. Kontrakt backenddagi `server/openapi.json`da; `npm run openapi` yangilaydi.

Backend frontend papkasini import qilmaydi yoki uning buildiga bog'lanmaydi. Frontend MongoDBga ulanmaydi; `/api/v1` HTTP API orqali ishlaydi. Alohida portga bevosita ulanish va CORS sozlash yo'riqnomalari ikki papkaning README fayllarida.

## Lokal ishga tushirish

Node.js 22+ va ishlayotgan Docker Desktop kerak. Ishlab chiqishda faqat sun’iy ma’lumotlardan foydalaning.

```powershell
npm run setup
npm run db:init
```

`setup` client/server paketlarini lockfile bo'yicha o'rnatadi, mavjud `.env`ni saqlaydi; yo'q bo'lsa tasodifiy secret va admin paroli bilan yaratadi. Yangi baza: `etirof_dev_v2`. Eski starter bazasini migratsiyasiz ulamang.

Ikki terminalda:

```powershell
npm run dev:api
```

```powershell
npm run dev:web
```

Interfeys: **http://localhost:5173**. Login: `admin`. Parol: `server/.env` ichidagi `ADMIN_PASSWORD`. `.env` Gitga kiritilmaydi. API faqat lokal `127.0.0.1:4000`da tinglaydi; MongoDB porti ham localhost bilan cheklangan. `APP_URL` brauzer originiga mos bo'lsin.

Server ishga tushgach, ixtiyoriy sun’iy ma’lumotlar:

```powershell
npm run seed:demo
```

Filial tanlashdan `Demo · Markaziy filial`ni oching. Filial admini login: `demo.admin`, paroli `.env`dagi `DEMO_PASSWORD`. Seed mavjud ma’lumotni o'chirmaydi va qayta ishlaganda dublikat yaratmaydi. Barcha summalar demo.

## Ish jarayoni

1. Bosh admin filial va rollarni yaratadi. Har bir xodimga filiallar kesimida rollar, individual vakolat va taqiqlar biriktiriladi. Taqiq rol vakolatidan ustun.
   «Filiallar»dagi «O‘chirish» filialni ma’lumotlarini saqlagan holda yashiradi. Yangi yozuv va avtomatik hisob to'xtaydi, filial joriy hisobotlardan chiqariladi. Bosh admin «O‘chirilgan filiallar»dagi «Tiklash» bilan uni eski ID, ma’lumot va vakolatlari bilan qaytaradi. Oldingi bloklash va avtomatik hisob sozlamalari saqlanadi; hech bir o'quvchi yoki moliyaviy yozuv o'chirilmaydi.
2. Guruhlar → o'quvchilar → xodimlarni Excel orqali yuklang. XLSX 3 MB / 1000 qatorgacha; server mapping va previewni tekshiradi. Xato/dublikat bo'lsa commit rad etiladi. Import transaction ichida to'liq yoziladi yoki rollback bo'ladi.
3. O'quvchilarni ID bilan Excelga eksport qiling. `studentId, certificate` orqali guvohnomalarni keyin biriktiring. Yetakchi nollar uchun matn formatidan foydalaning. Guvohnoma raqami login sifatida ishlatilmaydi.
4. Qatnovchi va yotoqxona tarif shablonlarini yarating; o'quvchi profilida individual override, chegirma va imtiyozni sozlang. Individual → sinf → filial ustuvorligi. Paketda yotoqxona bo'lsa shu kategoriya ikkinchi marta hisoblanmaydi. Hisoblar tarif snapshotini saqlaydi.
5. Kassa/bank hisobi oching. Oy hisoblarini yarating yoki filialda avtomatik hisobni yoqing. Worker ishga tushishda va har daqiqada joriy Toshkent oyini tekshiradi; takroriy ishga tushirish dublikat hisob yaratmaydi.
6. O'quvchining bir nechta hisobini tanlang, summalarni kiriting, bir yoki bir nechta to'lov usulini belgilang. Bitta kvitansiya va bitta kirim, bir nechta allocation yaratiladi. Ortiqcha pul avans; avansdan yopish yangi kirim emas. Refund/reversal alohida tarix va ledger yozuviga ega.
7. Xodim uchun demo formula yarating: qat’iy/soatlik/kunlik/tarif bazasi va summali yoki basis-point ustama/ushlanma. `100 basis point = 1%`. Formula versiyasi va parametrlar maosh snapshotida saqlanadi. Maoshni hisoblash qoralama yaratadi; «Tasdiqqa yuborish» orqali yuboring. Bosh admin «Tasdiqlashlar»da tasdiqlagandan keyin majburiyat ledgerga yoziladi va maoshni to'lash mumkin. Tasdiqlanmagan davlat stavkalari va soliqlar kiritilmagan.
8. Admin tarif/chegirma/maosh parametrlari, moliyaviy parametrli import va qaytarish uchun so'rov yuboradi. **Bosh admin tasdiqlagandan keyin kuchga kiradi.** Xarajatni yaratuvchi o'z xarajatini tasdiqlay olmaydi.
9. Kassa va ledgerni solishtiring; qabul qilingan hisoblar, avans va maosh majburiyati ham reconcile qilinadi. Kunlik sanoq tafovuti qoldiqni o'z-o'zidan o'zgartirmaydi. Yopiq davrga yangi moliyaviy posting rad etiladi.
10. Hisobotlarda sana va filialni tanlang; Bosh admin barcha filiallarni ko'rishi mumkin. Joriy qarz/avans/qoldiq tarixiy cutoff hisoboti emas. XLSX/PDF eksport va kvitansiya chop etish ishlaydi. Ichki kvitansiya fiskal chek emas.

## Testlar

```powershell
npm run check
npm test
npm run test:e2e
npm run build
npm run format:check
```

API testlari haqiqiy replica setda alohida `etirof_test_*` bazasini yaratadi va tugagach faqat o'sha test bazasini o'chiradi. E2E har safar yangi `etirof_e2e_<timestamp>` bazasi, sun’iy test hisobi, API `4100`, Vite `5174` bilan ishlaydi; tugagach aynan o'sha test bazasi tozalanadi. Lokal Bosh admin login/paroli testlarda ishlatilmaydi va dev bazasiga yozilmaydi. Windowsda o'rnatilgan Chrome ishlatiladi; boshqa tizimlarda avval `npx playwright install chromium` bajaring. Testlar faqat sun’iy ma’lumotlar bilan ishlaydi.

`npm audit` client/server/root uchun alohida bajariladi. ExcelJSning `uuid` tranzitiv bog'liqligi tuzatilgan `11.1.1`ga override qilingan; XLSX oqimi real testlar bilan tekshiriladi. ExcelJS alohida lazy chunkda, import ochilmaguncha yuklanmaydi; uning katta hajmi haqida Vite ogohlantirishi qolgan.

## Backup va restore

```powershell
npm run backup
node scripts/backup.mjs restore etirof_dev_v2 etirof_restore_20261203 backups/FILE.enc
```

`BACKUP_KEY` `.env`da 32 baytli hex kalit. Arxiv AES-256-GCM bilan shifrlanadi, `backups/` Gitdan chiqarilgan. Kalitni backupdan alohida saqlang. Restore faqat bo'sh `etirof_restore_*` bazaga ruxsat; amaldagi bazani ustidan yozmaydi. Testda mongodump → shifrlash → mongorestore va ledger qoldig'i tekshiriladi. Kunlik avtomatik jadval hali sozlanmagan.

## Qabul holati

P0 to'liq yopilmagan. MFA/PII encryption, pul saqlash kontrakti migratsiyasi, to'liq payroll approval, filiallararo transfer, barcha siyosat/chegirma muddatlari, profile claim, load/accessibility/UAT kabi ochiq ishlar [kuzatuv hujjatida](docs/IMPLEMENTATION.md) aniq yozilgan. `NODE_ENV=production` bilan ishga tushirish ataylab bloklangan. Elektron jurnal, jadval, qabul CRM, oshxona, transport va ombor modullariga o'tilmagan.
