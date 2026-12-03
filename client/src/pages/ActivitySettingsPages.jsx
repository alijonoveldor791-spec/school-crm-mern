import React, { useMemo, useState } from 'react';
import { History, Moon, Search, Sun, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  EmptyState,
  SectionHeader,
  SegmentedControl,
  inputCls
} from '../components/ui/Primitives';
import { useFeedback } from '../context/FeedbackContext';

export function ActivityLogPage() {
  const { actionLog, clearActionLog, confirmAction } = useFeedback();
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');

  const filtered = useMemo(
    () =>
      actionLog.filter((item) => {
        if (filterType !== 'all' && item.type !== filterType) return false;
        if (search.trim()) {
          const hay = `${item.action} ${item.target} ${item.user}`.toLowerCase();
          if (!hay.includes(search.trim().toLowerCase())) return false;
        }
        return true;
      }),
    [actionLog, filterType, search]
  );

  const handleClear = () => {
    confirmAction({
      title: 'Faoliyat tarixini tozalash',
      description: 'Haqiqatan ham barcha mahalliy faoliyat yozuvlarini o‘chirmoqchimisiz?',
      summary: [{ label: 'Yozuvlar soni', value: `${actionLog.length} ta` }],
      danger: true,
      confirmLabel: 'O‘chirish',
      onConfirm: async () => {
        clearActionLog();
      }
    });
  };

  return (
    <Card className="p-6 space-y-5">
      <SectionHeader
        title="Faoliyat tarixi"
        subtitle="Tasdiqlangan barcha amallar jurnali (brauzerda saqlanadi)"
        action={
          actionLog.length > 0 && (
            <Button variant="danger" type="button" onClick={handleClear}>
              <Trash2 className="w-4 h-4" />
              <span>Tarixni tozalash</span>
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Amal yoki foydalanuvchi..."
            className={`${inputCls} pl-9 h-9`}
          />
        </div>
        <SegmentedControl
          value={filterType}
          onChange={setFilterType}
          options={[
            { value: 'all', label: 'Barchasi' },
            { value: 'success', label: 'Tasdiqlangan' },
            { value: 'danger', label: 'O‘chirish / Kritik' }
          ]}
        />
      </div>

      {filtered.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 text-left">Vaqt</th>
                <th className="py-2.5 px-4 text-left">Foydalanuvchi</th>
                <th className="py-2.5 px-4 text-left">Amal</th>
                <th className="py-2.5 pl-4 text-left">Tafsilotlar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                  <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                    {new Date(item.time).toLocaleString('uz-UZ')}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {item.user}
                  </td>
                  <td
                    className={`py-2.5 px-4 font-medium whitespace-nowrap ${
                      item.type === 'danger' ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {item.action}
                  </td>
                  <td className="py-2.5 pl-4 text-xs text-slate-600 dark:text-slate-300">{item.target || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={History}
          title="Faoliyat tarixi bo‘sh"
          description="Har bir tasdiqlangan amal avtomatik ravishda shu jurnalga yoziladi."
        />
      )}
    </Card>
  );
}

export function SettingsPage({ me, dark, onToggleDark }) {
  const { confirmAction } = useFeedback();

  const handleThemeConfirm = () => {
    confirmAction({
      title: 'Ko‘rinish rejimini o‘zgartirish',
      description: `Tizim mavzusini ${dark ? 'Yorug‘ (Light)' : 'Tungi (Dark)'} rejimga o‘tkazmoqchimisiz?`,
      summary: [
        { label: 'Joriy rejim', value: dark ? 'Tungi rejim' : 'Yorug‘ rejim' },
        { label: 'Yangi rejim', value: dark ? 'Yorug‘ rejim' : 'Tungi rejim' }
      ],
      confirmLabel: 'Tasdiqlash',
      onConfirm: async () => {
        onToggleDark();
      }
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="p-6 space-y-4">
        <SectionHeader title="Interfeys mavzusi" subtitle="Yorug‘ va tungi rejim boshqaruvi" />
        <div className="flex items-center justify-between gap-4 pt-2">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {dark ? 'Tungi rejim faol' : 'Yorug‘ rejim faol'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Barcha sahifalar, jadvallar va grafiklar tanlangan rejimga moslashadi.
            </p>
          </div>
          <Button variant="secondary" type="button" onClick={handleThemeConfirm}>
            {dark ? <Sun className="w-4 h-4 text-[#C6A15B]" /> : <Moon className="w-4 h-4" />}
            <span>{dark ? 'Yorug‘ rejimga o‘tish' : 'Tungi rejimga o‘tish'}</span>
          </Button>
        </div>
      </Card>

      <Card className="p-6 space-y-4">
        <SectionHeader title="Profil va tizim ma’lumotlari" subtitle="Joriy sessiya ko‘rsatkichlari" />
        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="py-2.5 flex justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Foydalanuvchi</dt>
            <dd className="font-medium text-slate-900 dark:text-white">{me.login}</dd>
          </div>
          <div className="py-2.5 flex justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Vakolat darajasi</dt>
            <dd className="font-medium text-slate-900 dark:text-white">
              {me.role === 'super' ? 'Super Admin (Barcha filiallar)' : 'Filial admini'}
            </dd>
          </div>
          <div className="py-2.5 flex justify-between">
            <dt className="text-slate-500 dark:text-slate-400">Asosiy brend ranglari</dt>
            <dd className="font-mono text-xs text-slate-700 dark:text-slate-300">#142D49 · #C6A15B</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
