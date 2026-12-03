# PROJECT — E’tirof ERP v1.0

## Maqsad
E’tirof xalqaro maktabi: 3 filial, 1000+ o‘quvchi, filiallar soni cheklanmagan. Bitta tashkilot, markaziy boshqaruv, filiallar o‘zaro moliyaviy ma’lumot ko‘rmaydi. O‘zbek lotin interfeysi, UZS, Asia/Tashkent, o‘quv yili sozlanadi.
## Arxitektura
React + TypeScript + Vite, Tailwind/shadcn, TanStack Query/Table, React Hook Form/Zod, Recharts; Node.js/Express TypeScript, Mongoose, MongoDB replica set, Redis/BullMQ, S3-compatible private storage, Socket.IO, ExcelJS, Docxtemplater, Puppeteer, Telegraf. Monorepo apps/web, apps/api, apps/worker, packages/contracts, packages/ui, infra, tests. REST /api/v1. Modular monolith; moliya, identity, education, HR, CRM, logistics alohida domain. PWA faqat statik shell offline; shaxsiy/moliya ma’lumotlari cache qilinmaydi. Docker/Nginx. Versiyalar lockfile bilan mahkamlanadi.
## Qabul mezoni
Har bir talab REQUIREMENTS identifikatori bilan issue va testga bog‘lanadi; serverda ruxsat tekshiriladi; barcha tugmalar real API bilan ishlaydi; demo va production ajratiladi. Ishga tushirish faqat TESTING va OPEN_DECISIONS shartlari bajarilgach.
