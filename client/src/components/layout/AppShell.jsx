import React, { useState } from 'react';
import {
  Bell,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Receipt,
  Search,
  Settings,
  Sun,
  Users,
  Wallet,
  WifiOff,
  X
} from 'lucide-react';
import { useFeedback } from '../../context/FeedbackContext';

export const NAV_ITEMS = [
  { id: 'Dashboard', label: 'Bosh sahifa', icon: LayoutDashboard },
  { id: 'Filiallar', label: 'Filiallar', icon: Building2 },
  { id: 'O‘quvchilar', label: 'O‘quvchilar', icon: Users },
  { id: 'Guruhlar', label: 'Guruhlar', icon: Layers },
  { id: 'Excel import', label: 'Excel import', icon: FileSpreadsheet },
  { id: 'To‘lovlar', label: 'To‘lovlar', icon: Receipt },
  { id: 'Kirim-chiqim', label: 'Kirim-chiqim', icon: Wallet },
  { id: 'O‘qituvchilar', label: 'O‘qituvchilar', icon: GraduationCap },
  { id: 'Faoliyat tarixi', label: 'Faoliyat tarixi', icon: History },
  { id: 'Sozlamalar', label: 'Sozlamalar', icon: Settings }
];

export default function AppShell({
  me,
  page,
  onNavigate,
  branches,
  activeBranch,
  onBranchChange,
  searchQuery,
  onSearchChange,
  dark,
  onToggleDark,
  offline,
  onLogout,
  children
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const { actionLog, confirmAction } = useFeedback();

  const selectPage = (id) => {
    onNavigate(id);
    setMobileOpen(false);
    setNotifOpen(false);
    setAvatarOpen(false);
  };

  const requestLogout = () => {
    setAvatarOpen(false);
    confirmAction({
      title: 'Tizimdan chiqish',
      description: 'Haqiqatan ham tizimdan chiqmoqchimisiz? Saqlanmagan forma ma’lumotlari yo‘qolishi mumkin.',
      summary: [
        { label: 'Foydalanuvchi', value: me.login },
        { label: 'Rol', value: me.role === 'super' ? 'Super Admin' : 'Filial admini' }
      ],
      confirmLabel: 'Chiqish',
      danger: true,
      logAction: 'Tizimdan chiqish',
      successTitle: 'Sessiya yakunlandi',
      successMessage: 'Tizimdan muvaffaqiyatli chiqdingiz.',
      onConfirm: onLogout
    });
  };

  const currentNav = NAV_ITEMS.find((n) => n.id === page);
  const initials = (me.login || 'A').slice(0, 2).toUpperCase();

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#142D49] text-slate-200 select-none">
      <div
        className={`flex items-center h-16 px-4 border-b border-white/10 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#C6A15B] text-[#0B192B] font-bold text-sm flex items-center justify-center shrink-0">
            E
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white tracking-tight truncate">E’tirof ERP</p>
              <p className="text-[11px] text-[#E6C98F] truncate">
                {me.role === 'super' ? 'Markaziy boshqaruv' : 'Filial kabineti'}
              </p>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Menyuni yopish"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Menyuni kengaytirish' : 'Menyuni yig‘ish'}
            className="hidden md:flex p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto no-scrollbar px-3 py-4 space-y-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = page === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectPage(id)}
              title={collapsed && !isMobile ? label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A15B] ${
                collapsed && !isMobile ? 'justify-center' : ''
              } ${
                active
                  ? 'bg-white/15 text-white border border-white/15'
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C6A15B]' : 'text-slate-400'}`} />
              {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10">
        {(!collapsed || isMobile) && (
          <div className="px-3 py-2 mb-2 text-xs text-slate-300 truncate">
            <span className="text-white font-medium">{me.login}</span>
            <span aria-hidden="true"> · </span>
            <span>{me.role === 'super' ? 'Super Admin' : 'Filial admini'}</span>
          </div>
        )}
        <button
          type="button"
          onClick={requestLogout}
          title="Chiqish"
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap ${
            collapsed && !isMobile ? 'justify-center' : ''
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Tizimdan chiqish</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1524] text-slate-900 dark:text-slate-100">
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent(true)}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {offline && (
          <div className="bg-amber-600 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>Internet aloqasi uzilgan. Moliyaviy yozish va to‘lov amallari vaqtincha bloklandi.</span>
          </div>
        )}

        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#101E33]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Menyuni ochish"
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">E’tirof ERP</span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                {currentNav?.label || page}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="relative hidden lg:block w-52">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Global qidiruv..."
                className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1524] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-navy/20 dark:focus:ring-gold/30"
              />
            </div>

            {me.role === 'super' && (
              <select
                aria-label="Filial filtri"
                value={activeBranch}
                onChange={(e) => onBranchChange(e.target.value)}
                className="h-9 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1524] text-slate-700 dark:text-slate-200 max-w-[140px] focus:outline-none focus:ring-2 focus:ring-navy/20 dark:focus:ring-gold/30"
              >
                <option value="">Barcha filiallar</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setAvatarOpen(false);
                }}
                aria-label="Bildirishnomalar"
                className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {actionLog.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C6A15B] text-[#0B192B] text-[10px] font-bold flex items-center justify-center font-mono">
                    {Math.min(99, actionLog.length)}
                  </span>
                )}
              </button>
              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 z-30 w-80 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101E33] shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">So‘nggi faoliyat</span>
                      <button
                        type="button"
                        onClick={() => selectPage('Faoliyat tarixi')}
                        className="text-xs font-medium text-navy dark:text-gold hover:underline"
                      >
                        Barchasi
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {actionLog.length ? (
                        actionLog.slice(0, 5).map((item) => (
                          <div key={item.id} className="px-4 py-2.5 text-xs">
                            <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.action}</p>
                            {item.target && (
                              <p className="text-slate-500 dark:text-slate-400 truncate mt-0.5">{item.target}</p>
                            )}
                            <p className="text-[11px] font-mono text-slate-400 mt-1">
                              {item.user} · {new Date(item.time).toLocaleTimeString('uz-UZ')}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="px-4 py-6 text-center text-xs text-slate-500">Hozircha tasdiqlangan amallar yo‘q</p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={dark ? 'Yorug‘ rejim' : 'Tungi rejim'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {dark ? <Sun className="w-4 h-4 text-[#C6A15B]" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAvatarOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="h-9 pl-1.5 pr-2.5 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="w-6 h-6 rounded-md bg-[#142D49] text-[#C6A15B] text-[11px] font-bold flex items-center justify-center">
                  {initials}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[96px] truncate">
                  {me.login}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {avatarOpen && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setAvatarOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 z-30 w-48 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101E33] shadow-xl py-1.5 text-xs">
                    <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">{me.login}</p>
                      <p className="text-slate-500 dark:text-slate-400">
                        {me.role === 'super' ? 'Super Admin' : 'Filial admini'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectPage('Faoliyat tarixi')}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Faoliyat tarixi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectPage('Sozlamalar')}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Sozlamalar</span>
                    </button>
                    <button
                      type="button"
                      onClick={requestLogout}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 border-t border-slate-100 dark:border-slate-800 mt-1 pt-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Tizimdan chiqish</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">{children}</main>
      </div>
    </div>
  );
}
