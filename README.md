# E’tirof ERP — moliya starter
React/Vite + Express + MongoDB. Yangi bo‘sh bazada sinash uchun. Eski MVP bazasiga migratsiyasiz ulamang (Bill indeks va paid maydoni o‘zgargan).

## Lokal ishga tushirish (Node 22, Docker)
1. `docker compose up -d`
2. `docker compose exec mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'` (bir marta; PRIMARY bo‘lishini kuting).
3. `cd server`, `npm install`, `.env.example` dan `.env` nusxa oling (`Copy-Item .env.example .env` PowerShell). JWT_SECRET uchun `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`; ADMIN_PASSWORD kamida 12 belgi. `npm start`.
4. Ikkinchi terminal: `cd client`, `npm install`, `npm run dev`. http://localhost:5173; login admin, parol .env dagi.
5. Filial yarating, guruhlarni, keyin o‘quvchilar va o‘qituvchilarni Excel import qiling. Shablonlar interfeysda. Birinchi varaq, 1000 qatorgacha; guvohnoma matn formatida. O‘quvchi tariff — asosiy kontrakt; residence commuter yoki boarding. Yotoqxona va boshqa to‘lovni alohida biriktiring. Oy hisobini yarating. Bir o‘quvchining bir nechta hisobini belgilang, summalarni tekshirib saqlang.
6. O‘qituvchi base, hours, norm, bonus, deduction: bir xil davrdagi yuklama va me’yor; formula round(base*hours/norm)+bonus-deduction, minimum 0. Rasmiy davlat formulasi emas. Oy hisobini yarating, maosh to‘lang.

## Cheklovlar
Starter: qo‘lda oy yaratish, bir martalik/oylik qo‘shimcha to‘lov, summali chegirma, qisman va birlashtirilgan to‘lov, kirim/chiqim, CSV, oddiy maosh, Excel import. Yotoqxona holati avtomatik tarif biriktirmaydi. Import mavjud yozuvni yangilamaydi; ism bo‘yicha moslikni operator tekshirishi kerak. Asosiy tarif tahriri, to‘liq profil, avans, qaytarish, kassa hisoblari, ikki tomonlama buxgalteriya, avtomatik jadval, individual rollar, to‘liq audit, to‘lov provayderlari, fiskal chek va rasmiy maosh qoidalari hali yo‘q. Click/Payme faqat qo‘lda usul belgisi. Lokal MongoDB autentifikatsiyasiz; internetga ochmang. Haqiqiy shaxsiy/moliyaviy ma’lumotlarni ishlatmang. Backend sintaksisi va 3 unit test tekshirildi; npm install, frontend build va DB integratsiya sinovi bajarilmadi.

`docs/ETIROF-ERP/` avvalgi barcha 20 hujjat; yangi ustuvorlik uchun `AGENTS.md`.
