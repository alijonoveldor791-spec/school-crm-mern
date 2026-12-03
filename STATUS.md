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
