import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Wallet } from 'lucide-react';
import {
  EmptyState,
  SectionHeader,
  SegmentedControl,
  StatTile,
  Surface,
  btnPrimary,
  btnSecondary,
  inputCls
} from '../components/ui/Primitives';
import { exportCsvSafe, fmt } from '../utils/api';

export default function EntriesPage({ data, activeBranch, globalSearch, submitForm, offline }) {
  const [kindFilter, setKindFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');

  const query = (localSearch || globalSearch || '').trim().toLowerCase();

  const entries = useMemo(
    () => (activeBranch ? data.entries.filter((e) => e.branch === activeBranch) : data.entries),
    [data.entries, activeBranch]
  );

  const filtered = useMemo(
    () =>
      entries.filter((e) => {
        if (kindFilter !== 'all' && e.kind !== kindFilter) return false;
        if (query) {
          const hay = `${e.category} ${e.method || ''} ${e.note || ''} ${e.receipt || ''}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      }),
    [entries, kindFilter, query]
  );

  const income = entries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0);
  const expense = entries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0);
  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';

  const handleExport = () => {
    exportCsvSafe(
      'kirim_chiqim_hisobot.csv',
      ['Sana', 'Filial', 'Turi', 'Kategoriya', 'Usul', 'Summa', 'Izoh', 'Kvitansiya'],
      filtered.map((e) => [
        e.createdAt,
        branchName(e.branch),
        e.kind === 'income' ? 'Kirim' : 'Chiqim',
        e.category,
        e.method || '',
        e.amount,
        e.note || '',
        e.receipt || ''
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile label="Jami kirim" value={fmt(income)} tone="success" />
        <StatTile label="Jami chiqim" value={fmt(expense)} tone="danger" />
        <StatTile label="Sof pul oqimi" value={fmt(income - expense)} />
      </div>

      <Surface className="p-6">
        <SectionHeader
          title="Qo‘lda kirim / chiqim kiritish"
          subtitle="O‘quvchi kontrakt to‘lovlari uchun «To‘lovlar» bo‘limidan foydalaning"
        />
        <form
          onSubmit={(e) => submitForm(e, 'entries')}
          className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
        >
          <select name="branch" defaultValue={activeBranch} required className={inputCls}>
            <option value="">Filial</option>
            {data.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          <select name="kind" className={inputCls}>
            <option value="income">Kirim</option>
            <option value="expense">Chiqim</option>
          </select>
          <input name="category" placeholder="Kategoriya (Ijara, Kommunal...)" required className={inputCls} />
          <input name="amount" type="number" min="1" placeholder="Summa (so‘m)" required className={inputCls} />
          <select name="method" className={inputCls}>
            <option>Naqd</option>
            <option>Bank</option>
            <option>Karta</option>
          </select>
          <div className="flex gap-2">
            <input name="note" placeholder="Izoh" className={inputCls} />
            <button type="submit" disabled={offline || !data.branches.length} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              <span>Saqlash</span>
            </button>
          </div>
        </form>
      </Surface>

      <Surface className="p-6">
        <SectionHeader
          title="Moliyaviy operatsiyalar jurnali"
          subtitle={`${filtered.length} ta yozuv`}
          action={
            <button type="button" onClick={handleExport} disabled={!filtered.length} className={btnSecondary}>
              <Download className="w-4 h-4" />
              <span>CSV eksport</span>
            </button>
          }
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Kategoriya, izoh, kvitansiya..."
              className={`${inputCls} pl-9 h-9`}
            />
          </div>
          <SegmentedControl
            value={kindFilter}
            onChange={setKindFilter}
            options={[
              { value: 'all', label: 'Barchasi' },
              { value: 'income', label: 'Kirim' },
              { value: 'expense', label: 'Chiqim' }
            ]}
          />
        </div>

        {filtered.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 text-left">Sana</th>
                  <th className="py-2.5 px-4 text-left">Filial</th>
                  <th className="py-2.5 px-4 text-left">Turi / Kategoriya</th>
                  <th className="py-2.5 px-4 text-left">Usul</th>
                  <th className="py-2.5 px-4 text-left">Izoh / Kvitansiya</th>
                  <th className="py-2.5 pl-4 text-right">Summa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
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
                      <span>{e.category}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {e.method || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {e.note || (e.receipt ? `Kvitansiya: ${e.receipt}` : '—')}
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
          <EmptyState icon={Wallet} title="Yozuvlar topilmadi" description="Filtrni o‘zgartiring yoki yangi operatsiya kiriting." />
        )}
      </Surface>
    </div>
  );
}
