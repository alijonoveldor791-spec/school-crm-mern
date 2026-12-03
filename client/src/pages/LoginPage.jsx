import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { AlertBanner, btnPrimary, inputCls } from '../components/ui/Primitives';

export default function LoginPage({ onSubmit, error, loading, dark, onToggleDark }) {
  const [showPw, setShowPw] = useState(false);

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-[#0B1524] text-slate-900 dark:text-slate-100">
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-5 bg-[#142D49] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#C6A15B] text-[#0B192B] font-bold text-lg flex items-center justify-center">
            E
          </div>
          <span className="text-lg font-semibold tracking-tight">E’tirof ERP</span>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="w-12 h-0.5 bg-[#C6A15B]" />
          <h2 className="text-3xl font-semibold leading-snug tracking-tight text-white">
            Filiallar, moliya va o‘quvchilarning yagona boshqaruv tizimi
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            E’tirof xalqaro maktabi uchun shaffof hisob-kitob, ko‘p hisobli kvitansiya, tarif nazorati va o‘qituvchilar ish haqi platformasi.
          </p>
          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 text-xs text-slate-300">
            <div>
              <p className="font-semibold text-white">Filial izolyatsiyasi</p>
              <p className="mt-1 text-slate-400">Har bir filial o‘z moliyasi va o‘quvchilarini alohida yuritadi.</p>
            </div>
            <div>
              <p className="font-semibold text-white">Atomik to‘lovlar</p>
              <p className="mt-1 text-slate-400">Bir nechta hisob uchun bitta kvitansiya va aniq qoldiq.</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">O‘zbekiston, UZS · Asia/Tashkent</p>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-8 h-8 rounded-lg bg-[#142D49] text-[#C6A15B] font-bold text-sm flex items-center justify-center">
              E
            </div>
            <span className="font-semibold text-slate-900 dark:text-white">E’tirof ERP</span>
          </div>
          <div className="ml-auto">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={dark ? 'Yorug‘ rejim' : 'Tungi rejim'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101E33] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {dark ? <Sun className="w-4 h-4 text-[#C6A15B]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="bg-white dark:bg-[#101E33] border border-slate-200 dark:border-slate-800 rounded-2xl p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-slate-900 dark:text-white tracking-tight">Tizimga kirish</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Davom etish uchun shaxsiy login va parolingizni kiriting.
              </p>
            </div>

            {error && (
              <div className="mb-5">
                <AlertBanner type="error" message={error} />
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Login
                </label>
                <input
                  id="login-input"
                  name="login"
                  type="text"
                  autoComplete="username"
                  placeholder="Masalan, admin"
                  required
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="password-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Parol
                </label>
                <div className="relative">
                  <input
                    id="password-input"
                    name="password"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    required
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className={`${btnPrimary} w-full mt-2`}>
                <Lock className="w-4 h-4" />
                <span>{loading ? 'Tekshirilmoqda...' : 'Kirish'}</span>
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 dark:text-slate-500">
          E’tirof xalqaro maktabi · Ichki boshqaruv tizimi
        </p>
      </div>
    </div>
  );
}
