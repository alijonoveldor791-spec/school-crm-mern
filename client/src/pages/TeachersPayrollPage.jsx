import React, { useMemo, useState } from 'react';
import { Calculator, GraduationCap, Plus, Wallet } from 'lucide-react';
import {
  EmptyState,
  SectionHeader,
  SegmentedControl,
  Surface,
  btnPrimary,
  inputCls
} from '../components/ui/Primitives';
import { calcTeacherSalary, currentMonth, fmt } from '../utils/api';

export default function TeachersPayrollPage({ data, activeBranch, submitForm, offline }) {
  const [tab, setTab] = useState('teachers');
  const [formPreview, setFormPreview] = useState({ base: 4000000, hours: 18, norm: 18, bonus: 0, deduction: 0 });

  const teachers = useMemo(
    () => (activeBranch ? data.teachers.filter((t) => t.branch === activeBranch) : data.teachers),
    [data.teachers, activeBranch]
  );

  const salaries = useMemo(
    () => (activeBranch ? data.salaries.filter((s) => s.branch === activeBranch) : data.salaries),
    [data.salaries, activeBranch]
  );

  const unpaidSalaries = salaries.filter((s) => s.paid < s.amount);
  const teacherName = (id) => data.teachers.find((t) => t._id === id)?.name || '—';

  return (
    <div className="space-y-6">
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: 'teachers', label: `O‘qituvchilar (${teachers.length})` },
          { value: 'payroll', label: `Oylik maosh (${salaries.length})` }
        ]}
      />

      {tab === 'teachers' && (
        <div className="space-y-6">
          <Surface className="p-6">
            <SectionHeader
              title="O‘qituvchi va tarif qo‘shish"
              subtitle={`Formula: round(stavka × soat / me’yor) + ustama − ushlanma · Taxminiy oylik: ${fmt(
                calcTeacherSalary(formPreview)
              )}`}
            />
            <form
              onSubmit={(e) => submitForm(e, 'teachers')}
              className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <select name="branch" defaultValue={activeBranch} required className={inputCls}>
                <option value="">Filial tanlang</option>
                {data.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <input name="name" placeholder="F.I.Sh." required className={inputCls} />
              <input
                name="base"
                type="number"
                min="0"
                defaultValue={4000000}
                onChange={(e) => setFormPreview((p) => ({ ...p, base: e.target.value }))}
                placeholder="Bazaviy stavka"
                required
                className={inputCls}
              />
              <input
                name="hours"
                type="number"
                min="0"
                defaultValue={18}
                onChange={(e) => setFormPreview((p) => ({ ...p, hours: e.target.value }))}
                placeholder="Dars soati"
                required
                className={inputCls}
              />
              <input
                name="norm"
                type="number"
                min="1"
                defaultValue={18}
                onChange={(e) => setFormPreview((p) => ({ ...p, norm: e.target.value }))}
                placeholder="Me’yor soat"
                required
                className={inputCls}
              />
              <input
                name="bonus"
                type="number"
                min="0"
                defaultValue={0}
                onChange={(e) => setFormPreview((p) => ({ ...p, bonus: e.target.value }))}
                placeholder="Ustama (so‘m)"
                required
                className={inputCls}
              />
              <input
                name="deduction"
                type="number"
                min="0"
                defaultValue={0}
                onChange={(e) => setFormPreview((p) => ({ ...p, deduction: e.target.value }))}
                placeholder="Ushlanma (so‘m)"
                required
                className={inputCls}
              />
              <button type="submit" disabled={offline || !data.branches.length} className={btnPrimary}>
                <Plus className="w-4 h-4" />
                <span>O‘qituvchi qo‘shish</span>
              </button>
            </form>
          </Surface>

          <Surface className="p-6">
            <SectionHeader title="O‘qituvchilar tarifikatsiyasi" subtitle={`${teachers.length} nafar o‘qituvchi`} />
            {teachers.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 text-left">F.I.Sh.</th>
                      <th className="py-2.5 px-4 text-right">Bazaviy stavka</th>
                      <th className="py-2.5 px-4 text-right">Soat / Me’yor</th>
                      <th className="py-2.5 px-4 text-right">Ustama</th>
                      <th className="py-2.5 px-4 text-right">Ushlanma</th>
                      <th className="py-2.5 pl-4 text-right">Hisobiy oylik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {teachers.map((t) => (
                      <tr key={t._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {t.name}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmt(t.base)}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {t.hours} / {t.norm}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmt(t.bonus)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                          {fmt(t.deduction)}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono tabular-nums font-semibold">
                          {fmt(calcTeacherSalary(t))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon={GraduationCap}
                title="O‘qituvchilar kiritilmagan"
                description="Yuqoridagi shakl yoki Excel import orqali o‘qituvchilarni qo‘shing."
              />
            )}
          </Surface>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface className="p-6">
              <SectionHeader title="Oylik maosh hisoblash" subtitle="Tanlangan oy bo‘yicha vedomost yaratish" />
              <form onSubmit={(e) => submitForm(e, 'salaries')} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select name="branch" defaultValue={activeBranch} required className={inputCls}>
                  <option value="">Filial tanlang</option>
                  {data.branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input name="month" type="month" defaultValue={currentMonth()} required className={inputCls} />
                <button type="submit" disabled={offline || !data.branches.length} className={btnPrimary}>
                  <Calculator className="w-4 h-4" />
                  <span>Hisoblash</span>
                </button>
              </form>
            </Surface>

            <Surface className="p-6">
              <SectionHeader title="Maosh to‘lash" subtitle="Har bir to‘lov faqat bir marta chiqimga yoziladi" />
              <form
                onSubmit={(e) => submitForm(e, 'salary-pay')}
                className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <select name="branch" defaultValue={activeBranch} required className={inputCls}>
                  <option value="">Filial tanlang</option>
                  {data.branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <select name="id" required className={inputCls}>
                  <option value="">O‘qituvchi / Oy tanlang</option>
                  {unpaidSalaries.map((x) => (
                    <option key={x._id} value={x._id}>
                      {teacherName(x.teacher)} · {x.month} · {fmt(x.amount - x.paid)}
                    </option>
                  ))}
                </select>
                <input name="amount" type="number" min="1" placeholder="Summa (so‘m)" required className={inputCls} />
                <div className="flex gap-2">
                  <select name="method" className={inputCls}>
                    <option>Naqd</option>
                    <option>Bank</option>
                    <option>Karta</option>
                  </select>
                  <button type="submit" disabled={offline || !unpaidSalaries.length} className={btnPrimary}>
                    <Wallet className="w-4 h-4" />
                    <span>To‘lash</span>
                  </button>
                </div>
              </form>
            </Surface>
          </div>

          <Surface className="p-6">
            <SectionHeader title="Maosh vedomosti" subtitle={`${salaries.length} ta yozuv`} />
            {salaries.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 text-left">O‘qituvchi</th>
                      <th className="py-2.5 px-4 text-left">Oy</th>
                      <th className="py-2.5 px-4 text-right">Hisoblangan</th>
                      <th className="py-2.5 px-4 text-right">To‘langan</th>
                      <th className="py-2.5 pl-4 text-right">Qoldiq</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {salaries.map((s) => {
                      const rem = Math.max(0, s.amount - s.paid);
                      return (
                        <tr key={s._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {teacherName(s.teacher)}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                            {s.month}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmt(s.amount)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {fmt(s.paid)}
                          </td>
                          <td
                            className={`py-2.5 pl-4 text-right font-mono tabular-nums font-semibold ${
                              rem > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-400'
                            }`}
                          >
                            {fmt(rem)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="Maosh hisoblari hali yaratilmagan" description="Yuqoridan oy tanlab maosh hisoblang." />
            )}
          </Surface>
        </div>
      )}
    </div>
  );
}
