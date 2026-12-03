# OPEN_DECISIONS — E’tirof ERP v1.0

## 2026-12-03 tasdiqlangan ish tartibi

Foydalanuvchi qarori: «adminlar bosh adminga so‘rov jo‘natadi, bosh admin tasdiqlasa keyin».
Tarif, chegirma, maosh formulasi, refund va reversal so‘rovlari Bosh admin tasdiqlagandan keyin kuchga kiradi. Tasdiqlash vakolati boshqa rolga berilmaydi. Rasmiy stavkalar, soliq, real tarif summalari va qolgan D01–D14 masalalar hali tasdiqlanmagan.

## Tasdiqlash talab qilinadigan masalalar
| ID | Masala | Tavsiya / bloklovchi shart |
|---|---|---|
| D01 | Filial nomlari, kodlari, logo, sig‘im | Sozlamadan; import oldidan haqiqiy qiymatlar |
| D02 | Kontrakt/ovqat/transport tariflari va muddat | Individual > sinf > filial; real tariflar va kalendar tasdiqlansin |
| D03 | Qabul/ketish, davomat, ta’til | O‘quv kuniga mutanosib; kontrakt davomatdan kamaymasin, ovqat/transport tasdiqli; moliya ishga tushishidan oldin tasdiq |
| D04 | Chegirma kombinatsiyasi | Ketma-ket, 100% limit, superadmin; shartnoma bilan moslik |
| D05 | Qarz/avans/transfer/refund | Eski qarz birinchi, avans umumiy, eski filial qarzi qoladi; qaytarish siyosati va tasdiq limitlari |
| D06 | O‘qituvchi maoshi | Amaldagi rasmiy hujjatlar, stavka, norma, ustama, soliq, ta’til/kasallik; buxgalter tasdig‘i majburiy |
| D07 | Vakolat va tasdiq limitlari | Maker-checker, direktor limitlari, superadmin final; haqiqiy mas’ullar |
| D08 | Profilga kirish | Bir martalik admin token yoki verified OTP; guvohnoma yolg‘iz yetarli emas; ota-ona roziligi |
| D09 | Hosting va ma’lumotlar | O‘zbekiston lokalizatsiya talablari, retention, backup RPO/RTO, yuridik tekshiruv |
| D10 | Click/Payme/Uzum/fiskal/SMS | Merchant shartnoma, API hujjat, sandbox, credential; integratsiya bloklangan |
| D11 | Hisobot va boshlang‘ich qoldiq | Buxgalter chart of accounts, revenue recognition, eski qarz/avans/kassa reconciliation |
| D12 | Ta’lim qoidalari | Choraklar, baho shkalasi, reyting, davomat tasdiqlovchisi |
| D13 | Dizayn va kabinetlar | Haqiqiy logo/rang, ota-ona/o‘quvchi/o‘qituvchi vakolatlari, GPS roziligi |
| D14 | Pilot va yuklama | Pilot filial, test hardware, mas’ullar va cutover sanasi |

D01–D14 ochiq; tavsiyalar dasturlash uchun configurable default, maktabning tasdiqlangan amaliyoti emas. Rasmiy maosh, soliq, fiskal va huquqiy qoidalar bu paketda tashqi manbalardan tekshirilmagan. Ikkinchi so‘rovnoma javoblari kelmagan; hech biri foydalanuvchi tasdiqlagan deb hisoblanmasin.
