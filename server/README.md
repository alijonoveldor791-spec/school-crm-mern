# Backend — E’tirof ERP API

Bu papka alohida `@etirof/api` workspace paketi: Express + Mongoose backend. Frontend kodi bu yerda yo'q; React/Vite ishga tushmaganida ham API va Swagger ishlaydi. Dependencies `server/package.json`da, o'rnatish esa repo ildizidagi umumiy `node_modules` va `package-lock.json` bilan boshqariladi.

```powershell
npm ci
npm run dev:api
```

Buyruqlar repo ildizidan bajariladi. `server/` ichida alohida `npm ci/install` kerak emas. Shu papkadan `npm run dev` bajarish mumkin; u umumiy paketlardan foydalanadi. `.env.example` sozlamalar namunasi; haqiqiy `.env` Gitga kiritilmaydi. MongoDB replica set kerak. Repo ildizida `npm run setup` va `npm run db:init` lokal muhitni tayyorlaydi.

- API: http://localhost:4000/api/v1
- Swagger UI: http://localhost:4000/api/docs/
- OpenAPI JSON: http://localhost:4000/api/openapi.json
- Health: http://localhost:4000/api/v1/health

Swagger'da `Kirish va sessiya` → `POST /login` → `Try it out` orqali `.env`dagi hisob bilan kiring. HttpOnly cookie avtomatik saqlanadi; `GET /me` bilan tekshiring. `GET /branches`dan filial ID oling va so'rovlardagi `branch`ga kiriting. Namunalardagi `000...` IDlar o'rniga haqiqiy ID ishlating. Pul operatsiyasida `Idempotency-Key` kerak. Swagger haqiqiy APIga murojaat qiladi va yozish so'rovlari bazani o'zgartiradi.

Frontend boshqa portda bo'lsa `APP_URL` uning aniq originiga mos bo'lsin (`http://localhost:5173`). CORS faqat shu frontendga ruxsat beradi. Swagger backendning o'z originidan ishlaydi. Frontend va backendda `localhost`dan bir xil foydalaning: `localhost` va `127.0.0.1`ni brauzerda aralashtirish Strict cookie ishlashiga xalaqit beradi.

`app.js` HTTP endpointlarini, `models.js` modellarni, qolgan server modullari biznes qoidalarini saqlaydi. `api-docs.js` Swagger'ni ulaydi; `openapi.json` backendning o'z papkasida. `npm run openapi` repo ildizidan kontraktni yangilaydi. Postman shu OpenAPI URL/faylni import qila oladi.
