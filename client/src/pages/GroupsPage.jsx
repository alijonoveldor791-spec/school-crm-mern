import React, { useMemo } from 'react';
import { Layers, Plus } from 'lucide-react';
import { EmptyState, SectionHeader, Surface, btnPrimary, inputCls } from '../components/ui/Primitives';
import { fmt } from '../utils/api';

export default function GroupsPage({ data, activeBranch, submitForm, offline }) {
  const groups = useMemo(
    () => (activeBranch ? data.groups.filter((g) => g.branch === activeBranch) : data.groups),
    [data.groups, activeBranch]
  );

  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';

  return (
    <div className="space-y-6">
      <Surface className="p-6">
        <SectionHeader
          title="Yangi guruh / sinf qo‘shish"
          subtitle="O‘quvchilarni import qilishdan avval guruhlarni yarating"
        />
        <form onSubmit={(e) => submitForm(e, 'groups')} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select name="branch" defaultValue={activeBranch} required className={inputCls}>
            <option value="">Filial tanlang</option>
            {data.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          <input name="name" placeholder="Guruh nomi (masalan, 7-A)" required className={inputCls} />
          <button type="submit" disabled={offline || !data.branches.length} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            <span>Guruh qo‘shish</span>
          </button>
        </form>
      </Surface>

      <Surface className="p-6">
        <SectionHeader title="Sinflar va guruhlar" subtitle={`${groups.length} ta guruh`} />
        {groups.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 text-left">Guruh / Sinf</th>
                  <th className="py-2.5 px-4 text-left">Filial</th>
                  <th className="py-2.5 px-4 text-right">O‘quvchilar</th>
                  <th className="py-2.5 pl-4 text-right">Jami oylik kontrakt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {groups.map((g) => {
                  const st = data.students.filter((s) => s.branch === g.branch && s.grade === g.name);
                  const sumTariff = st.reduce((a, s) => a + Number(s.tariff || 0), 0);
                  return (
                    <tr key={g._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {g.name}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {branchName(g.branch)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {st.length}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {fmt(sumTariff)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Layers}
            title="Guruhlar mavjud emas"
            description="Yuqoridagi shakl yoki Excel import orqali guruh yarating."
          />
        )}
      </Surface>
    </div>
  );
}
