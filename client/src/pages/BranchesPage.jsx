import React, { useState } from 'react';
import { Building2, Plus, UserPlus } from 'lucide-react';
import { EmptyState, SectionHeader, Surface, btnPrimary, inputCls } from '../components/ui/Primitives';
import { fmt } from '../utils/api';

export default function BranchesPage({ me, data, submitForm, offline }) {
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e, path) => {
    setBusy(true);
    try {
      await submitForm(e, path);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {me.role === 'super' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Surface className="p-6">
            <SectionHeader title="Yangi filial qo‘shish" subtitle="Maktab filiallari soni cheklanmagan" />
            <form onSubmit={(e) => handleSubmit(e, 'branches')} className="mt-4 flex flex-col sm:flex-row gap-3">
              <input name="name" placeholder="Filial nomi (masalan, Chilonzor)" required className={inputCls} />
              <button type="submit" disabled={busy || offline} className={btnPrimary}>
                <Plus className="w-4 h-4" />
                <span>Filial yaratish</span>
              </button>
            </form>
          </Surface>

          <Surface className="p-6">
            <SectionHeader
              title="Filial adminini biriktirish"
              subtitle="Har bir filial admini faqat o‘z filialini boshqaradi"
            />
            <form onSubmit={(e) => handleSubmit(e, 'users')} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select name="branch" required className={inputCls}>
                <option value="">Filial tanlang</option>
                {data.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input name="login" placeholder="Admin logini" required className={inputCls} />
              <input
                name="password"
                type="password"
                minLength={12}
                placeholder="Parol (12+ belgi)"
                required
                className={inputCls}
              />
              <div className="sm:col-span-3 flex justify-end">
                <button type="submit" disabled={busy || offline || !data.branches.length} className={btnPrimary}>
                  <UserPlus className="w-4 h-4" />
                  <span>Admin biriktirish</span>
                </button>
              </div>
            </form>
          </Surface>
        </div>
      )}

      <Surface className="p-6">
        <SectionHeader
          title="Filiallar ro‘yxati"
          subtitle={`${data.branches.length} ta filial · O‘quvchilar va moliyaviy ko‘rsatkichlar`}
        />
        {data.branches.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 text-left">Filial nomi</th>
                  <th className="py-2.5 px-4 text-right">Guruhlar</th>
                  <th className="py-2.5 px-4 text-right">O‘quvchilar</th>
                  <th className="py-2.5 px-4 text-right">Kirim</th>
                  <th className="py-2.5 px-4 text-right">Chiqim</th>
                  <th className="py-2.5 pl-4 text-right">Qarzdorlik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {data.branches.map((b) => {
                  const stCount = data.students.filter((s) => s.branch === b._id).length;
                  const grCount = data.groups.filter((g) => g.branch === b._id).length;
                  const bEntries = data.entries.filter((e) => e.branch === b._id);
                  const inc = bEntries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0);
                  const exp = bEntries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0);
                  const debt = data.bills
                    .filter((x) => x.branch === b._id)
                    .reduce((a, x) => a + Math.max(0, x.amount - x.paid), 0);
                  return (
                    <tr key={b._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {b.name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {grCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {stCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmt(inc)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmt(exp)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                        {fmt(debt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Building2}
            title="Hozircha filiallar mavjud emas"
            description="Yuqoridagi shakl orqali birinchi filialni yarating."
          />
        )}
      </Surface>
    </div>
  );
}
