import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, FileSpreadsheet, Receipt, Users } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  Card,
  EmptyState,
  SectionHeader,
  SegmentedControl,
  btnPrimary,
  btnSecondary
} from '../components/ui/Primitives';
import { fmt, fmtCompact } from '../utils/api';

const DONUT_COLORS = ['#142D49', '#C6A15B', '#2563EB', '#059669', '#D97706', '#64748B'];

function SparklineCard({ label, value, change, positive, sparkData, color, meta }) {
  return (
    <Card className="p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</p>
        <span
          className={`inline-flex items-center gap-0.5 text-xs font-mono tabular-nums font-medium ${
            positive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
          }`}
        >
          {positive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          {change}
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white truncate">
        {value}
      </p>
      <div className="mt-3 h-10">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparkData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.75} fill={color} fillOpacity={0.14} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {meta && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 truncate">{meta}</p>}
    </Card>
  );
}

export default function DashboardPage({ data, activeBranch, onNavigate }) {
  const [period, setPeriod] = useState('30d');

  const byBranch = (arr) => (activeBranch ? arr.filter((x) => x.branch === activeBranch) : arr);
  const students = byBranch(data.students);
  const bills = byBranch(data.bills);
  const entries = byBranch(data.entries);

  const income = entries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0);
  const expense = entries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0);
  const expected = bills.reduce((a, b) => a + b.amount, 0);
  const debt = bills.reduce((a, b) => a + Math.max(0, b.amount - b.paid), 0);
  const collectionRate = expected > 0 ? Math.round(((expected - debt) / expected) * 100) : 100;

  const areaData = useMemo(() => {
    const days = period === '7d' ? 7 : period === '30d' ? 14 : 12;
    const now = new Date();
    const buckets = [];
    for (let i = days - 1; i >= 0; i--) {
      if (period === '1y') {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const bucketEntries = entries.filter((e) => String(e.createdAt || '').startsWith(key));
        buckets.push({
          label: key,
          kirim: bucketEntries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0),
          chiqim: bucketEntries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0)
        });
      } else {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const bucketEntries = entries.filter((e) => String(e.createdAt || '').startsWith(key));
        buckets.push({
          label: key.slice(5),
          kirim: bucketEntries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0),
          chiqim: bucketEntries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0)
        });
      }
    }
    return buckets;
  }, [entries, period]);

  const categoryDistribution = useMemo(() => {
    const map = {};
    entries.forEach((e) => {
      const cat = e.category || 'Boshqa';
      map[cat] = (map[cat] || 0) + e.amount;
    });
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [entries]);

  const topStudents = useMemo(() => {
    return [...students].sort((a, b) => Number(b.tariff || 0) - Number(a.tariff || 0)).slice(0, 5);
  }, [students]);

  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';
  const recentEntries = entries.slice(0, 6);

  const buildSpark = (arr, fallback) =>
    arr.length >= 2 ? arr : [{ v: Math.round(fallback * 0.6) }, { v: Math.round(fallback * 0.85) }, { v: fallback }];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {activeBranch ? branchName(activeBranch) : 'Barcha filiallar'} · Moliyaviy va o‘quvchilar ko‘rsatkichlari
        </p>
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
        <SparklineCard
          label="Haqiqiy kirim"
          value={fmt(income)}
          change={`${collectionRate}%`}
          positive
          color="#16A34A"
          sparkData={buildSpark(
            areaData.map((d) => ({ v: d.kirim })),
            income || 100
          )}
          meta={`Kutilgan: ${fmt(expected)}`}
        />
        <SparklineCard
          label="Umumiy chiqim"
          value={fmt(expense)}
          change={income > 0 ? `${Math.round((expense / income) * 100)}%` : '0%'}
          positive={expense <= income}
          color="#C6A15B"
          sparkData={buildSpark(
            areaData.map((d) => ({ v: d.chiqim })),
            expense || 50
          )}
          meta={`Sof balans: ${fmt(income - expense)}`}
        />
        <SparklineCard
          label="Umumiy qarzdorlik"
          value={fmt(debt)}
          change={`${bills.filter((b) => b.amount > b.paid).length} ta`}
          positive={debt === 0}
          color="#DC2626"
          sparkData={buildSpark(
            bills.slice(0, 6).map((b) => ({ v: Math.max(0, b.amount - b.paid) })),
            debt || 20
          )}
          meta="Ochiq hisoblar qoldig‘i"
        />
        <SparklineCard
          label="Faol o‘quvchilar"
          value={String(students.length)}
          change={`${data.groups.length} guruh`}
          positive
          color="#142D49"
          sparkData={buildSpark(
            students.slice(0, 6).map((s, i) => ({ v: i + 1 })),
            students.length || 1
          )}
          meta={`${students.filter((s) => s.residence === 'boarding').length} yotoqxona · ${
            students.filter((s) => s.residence !== 'boarding').length
          } qatnovchi`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-6">
          <SectionHeader
            title="Daromad va xarajat dinamikasi"
            subtitle="Tanlangan davr bo‘yicha kirim-chiqim grafigi"
            action={
              <SegmentedControl
                value={period}
                onChange={setPeriod}
                options={[
                  { value: '7d', label: '7 kun' },
                  { value: '30d', label: '30 kun' },
                  { value: '1y', label: '1 yil' }
                ]}
              />
            }
          />
          <div className="mt-5 h-72">
            {entries.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={areaData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tickFormatter={fmtCompact}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                  />
                  <Tooltip
                    formatter={(val) => fmt(val)}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="kirim" name="Kirim" stroke="#142D49" fill="#142D49" fillOpacity={0.14} />
                  <Area type="monotone" dataKey="chiqim" name="Chiqim" stroke="#C6A15B" fill="#C6A15B" fillOpacity={0.18} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={Users}
                title="Hozircha grafik ma’lumotlari yo‘q"
                description="To‘lov qabul qiling yoki kirim-chiqim yozuvi kiriting."
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-4 p-6 flex flex-col">
          <SectionHeader title="Kategoriyalar taqsimoti" subtitle="Operatsiyalar ulushi" />
          <div className="mt-4 flex-1 flex flex-col justify-center">
            {categoryDistribution.length ? (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryDistribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={2}
                      >
                        {categoryDistribution.map((_, idx) => (
                          <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => fmt(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 space-y-1.5 text-xs">
                  {categoryDistribution.map((c, idx) => (
                    <div key={c.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-300">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                        {fmt(c.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState title="Kategoriyalar bo‘sh" description="Operatsiyalar kiritilgach taqsimot shakllanadi." />
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-6">
          <SectionHeader
            title="So‘nggi tranzaksiyalar"
            subtitle="Oxirgi kirim va chiqim amallari"
            action={
              <button
                type="button"
                onClick={() => onNavigate('Kirim-chiqim')}
                className="text-xs font-medium text-navy dark:text-gold hover:underline inline-flex items-center gap-1"
              >
                <span>Barchasi</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          {recentEntries.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 text-left">Sana</th>
                    <th className="py-2.5 px-3 text-left">Filial</th>
                    <th className="py-2.5 px-3 text-left">Kategoriya</th>
                    <th className="py-2.5 px-3 text-left">Usul</th>
                    <th className="py-2.5 pl-3 text-right">Summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentEntries.map((e) => (
                    <tr key={e._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-xs text-slate-500">
                        {String(e.createdAt || '').slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{branchName(e.branch)}</td>
                      <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100">
                        {e.kind === 'income' ? 'Kirim' : 'Chiqim'} · {e.category}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{e.method || '—'}</td>
                      <td
                        className={`py-2.5 pl-3 text-right font-mono tabular-nums font-medium ${
                          e.kind === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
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
            <EmptyState title="Tranzaksiyalar hali yo‘q" description="To‘lovlar va xarajatlar shu yerda ko‘rinadi." />
          )}
        </Card>

        <Card className="lg:col-span-4 p-6">
          <SectionHeader
            title="Top o‘quvchilar (tarif)"
            subtitle="Eng yuqori oylik shartnoma"
            action={
              <button
                type="button"
                onClick={() => onNavigate('O‘quvchilar')}
                className="text-xs font-medium text-navy dark:text-gold hover:underline inline-flex items-center gap-1"
              >
                <span>Ro‘yxat</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          {topStudents.length ? (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {topStudents.map((s) => (
                <div key={s._id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{s.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {s.grade} · {branchName(s.branch)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-navy dark:text-gold shrink-0">
                    {fmt(s.tariff)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="O‘quvchilar yo‘q" description="O‘quvchilar qo‘shilgach top ro‘yxat chiqadi." />
          )}
        </Card>
      </div>
    </div>
  );
}
