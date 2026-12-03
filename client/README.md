# Frontend — E’tirof ERP

Bu papka alohida `@etirof/web` workspace paketi: React + Vite + Tailwind frontend. MongoDB va Express kodi bu yerda yo'q. Backend bilan HTTP JSON API orqali bog'lanadi. Dependencies `client/package.json`da; repo ildizidagi yagona `node_modules` va `package-lock.json` umumiy boshqariladi.

```powershell
npm ci
Copy-Item client/.env.example client/.env
npm run dev:web
```

Interfeys: http://localhost:5173

Buyruqlar repo ildizidan bajariladi. `client/`da alohida `npm install/ci` kerak emas. Shu papkadan `npm run dev` yoki `npm run build` ishlatish mumkin.

`src/services/api.js` API manzili, so'rovlar, cookie va javob xatolarini boshqaradi. UI komponentlari shu servisdan foydalanadi; eksport URLlari ham shu servis orqali yaratiladi.

Ikki ulanish varianti:

```dotenv
# Vite proxy orqali (standart)
VITE_API_BASE_URL=/api/v1
API_TARGET=http://127.0.0.1:4000
```

```dotenv
# Backendga to'g'ridan-to'g'ri, alohida port orqali
VITE_API_BASE_URL=http://localhost:4000/api/v1
```

To'g'ridan-to'g'ri ulanishda backend `.env` ichidagi `APP_URL=http://localhost:5173` bo'lsin. API servis `credentials: include` bilan sessiya cookie'sini yuboradi. Bir xil hostname ishlating. `.env` o'zgarganda Vite'ni qayta ishga tushiring; build uchun VITE qiymati build vaqtida olinadi. Frontendga server secretlari, MongoDB URI yoki parollarni joylamang.

Build: `npm run build`. API hujjatlari: http://localhost:4000/api/docs/
