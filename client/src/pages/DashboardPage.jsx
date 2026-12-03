import React from 'react';
import { ArrowRight, FileSpreadsheet, Receipt, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EmptyState, SectionHeader, StatTile, Surface, btnPrimary, btnSecondary } from '../components/ui/Primitives';
import { fmt, fmtCompact } from '../utils/api';

export default function DashboardPage({ me, data, activeBranch, onNavigate }) {
  const byBranch = (arr) => (activeBranch ? arr.filter((x) => x.branch === activeBranch) : arr);

  const students = byBranch(data.students);
  const bills = byBranch(data.bills);
  const entries = byBranch(data.entries);

  const income = entries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0);
  const expense = entries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0);
  const expected = bills.reduce((a, b) => a + b.amount, 0);
  const debt = bills.reduce((a, b) => a + Math.max(0, b.amount - b.paid), 0);

  const chartData =
    me.role === 'super' && !activeBranch
      ? data.branches.map((b) => {
          const bEntries = data.entries.filter((e) => e.branch === b._id);
          return {
            name: b.name,
            kirim: bEntries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0),
            chiqim: bEntries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0)
          };
        })
      : Object.entries(
          entries.reduce((acc, e) => {
            const cat = e.category || 'Boshqa';
            acc[cat] = acc[cat] || { name: cat, kirim: 0, chiqim: 0 };
            acc[cat][e.kind === 'income' ? 'kirim' : 'chiqim'] += e.amount;
            return acc;
          }, {})
        )
          .map(([, v]) => v)
          .slice(0, 8);

  const recentEntries = entries.slice(0, 6);
  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';
  const studentName = (id) => data.students.find((s) => s._id === id)?.name || '—';

  const overdueBills = bills
    .filter((b) => b.amount > b.paid)
    .sort((a, b) => b.amount - b.paid - (a.amount - a.paid))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeBranch ? branchName(activeBranch) : 'Barcha filiallar'} · Moliyaviy va o‘quvchilar holati
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => onNavigate('Excel import')} className={btnSecondary}>
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel import</span>
          </button>
          <button type="button" onClick={() => onNavigate('To‘lovlar')} className={btnPrimary}>
            <Receipt className="w-4 h-4" />
            <span>To‘lov qabul qilish</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile label="Haqiqiy kirim" value={fmt(income)} meta={`Kutilgan hisob: ${fmt(expected)}`} tone="success" />
        <StatTile label="Umumiy chiqim" value={fmt(expense)} meta={`Sof qoldiq: ${fmt(income - expense)}`} />
        <StatTile
          label="Umumiy qarzdorlik"
          value={fmt(debt)}
          meta={`${bills.filter((b) => b.amount > b.paid).length} ta ochiq hisob`}
          tone={debt > 0 ? 'danger' : 'default'}
        />
        <StatTile
          label="Faol o‘quvchilar"
          value={String(students.length)}
          meta={`${students.filter((s) => s.residence === 'boarding').length} yotoqxona · ${
            students.filter((s) => s.residence !== 'boarding').length
          } qatnovchi`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-6">
          <SectionHeader
            title={me.role === 'super' && !activeBranch ? 'Filiallar bo‘yicha tushum va chiqim' : 'Kategoriyalar bo‘yicha pul oqimi'}
            subtitle="Kirim (Navy) va chiqim (Gold) ko‘rsatkichlari, UZS"
          />
          <div className="mt-5 h-72">
            {chartData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={fmtCompact}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(val) => fmt(val)}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="kirim" name="Kirim" fill="#142D49" radius={[6, 6, 0, 0]} maxBarSize={44} />
                  <Bar dataKey="chiqim" name="Chiqim" fill="#C6A15B" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={Users}
                title="Grafik uchun ma’lumot hali yo‘q"
                description="Filial qo‘shing va birinchi to‘lov yoki kirim-chiqim yozuvini kiriting."
              />
            )}
          </div>
        </Surface>

        <Surface className="lg:col-span-5 p-6 flex flex-col">
          <SectionHeader
            title="Eng katta qarzdor hisoblar"
            subtitle="To‘lanmagan qoldiq bo‘yicha"
            action={
              <button
                type="button"
                onClick={() => onNavigate('To‘lovlar')}
                className="text-xs font-medium text-navy dark:text-gold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Barchasi</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          <div className="mt-3 flex-1">
            {overdueBills.length ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {overdueBills.map((b) => (
                  <div key={b._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {studentName(b.student)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {b.month} · {b.category}
                      </p>
                    </div>
                    <p className="text-sm font-mono tabular-nums font-semibold text-red-700 dark:text-red-400 shrink-0">
                      {fmt(b.amount - b.paid)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Qarzdorlik mavjud emas"
                description="Oylik hisoblar yaratilganda to‘lanmagan qoldiqlar shu yerda ko‘rinadi."
              />
            )}
          </div>
        </Surface>
      </div>

      <Surface className="p-6">
        <SectionHeader
          title="So‘nggi moliyaviy operatsiyalar"
          subtitle="Oxirgi kirim va chiqim yozuvlari"
          action={
            <button
              type="button"
              onClick={() => onNavigate('Kirim-chiqim')}
              className="text-xs font-medium text-navy dark:text-gold hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>To‘liq jurnal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          }
        />
        {recentEntries.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 text-left">Sana</th>
                  <th className="py-2.5 px-4 text-left">Filial</th>
                  <th className="py-2.5 px-4 text-left">Turi / Kategoriya</th>
                  <th className="py-2.5 px-4 text-left">Usul</th>
                  <th className="py-2.5 pl-4 text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentEntries.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {String(e.createdAt || '').slice(0, 10)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {branchName(e.branch)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <span>{e.kind === 'income' ? 'Kirim' : 'Chiqim'}</span>
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">{e.category}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {e.method || '—'}
                    </td>
                    <td
                      className={`py-2.5 pl-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        e.kind === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {e.kind === 'income' ? '+' : '−'}
                      {fmt(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Hozircha operatsiyalar yo‘q" description="Kirim yoki chiqim qayd etilgach shu yerda aks etadi." />
        )}
      </Surface>
    </div>
  );
}
