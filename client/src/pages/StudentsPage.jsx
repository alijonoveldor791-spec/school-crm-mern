import React, { useMemo, useState } from 'react';
import { Download, Plus, Receipt, Search, Users } from 'lucide-react';
import {
  Drawer,
  EmptyState,
  Modal,
  SectionHeader,
  SegmentedControl,
  Surface,
  btnPrimary,
  btnSecondary,
  inputCls
} from '../components/ui/Primitives';
import { exportCsvSafe, fmt } from '../utils/api';

export default function StudentsPage({ data, activeBranch, globalSearch, submitForm, offline, onPayStudent }) {
  const [residence, setResidence] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');

  const query = (localSearch || globalSearch || '').trim().toLowerCase();

  const branchStudents = useMemo(
    () => (activeBranch ? data.students.filter((s) => s.branch === activeBranch) : data.students),
    [data.students, activeBranch]
  );

  const grades = useMemo(() => [...new Set(branchStudents.map((s) => s.grade).filter(Boolean))], [branchStudents]);

  const filtered = useMemo(
    () =>
      branchStudents.filter((s) => {
        if (residence !== 'all' && (s.residence || 'commuter') !== residence) return false;
        if (gradeFilter && s.grade !== gradeFilter) return false;
        if (query) {
          const hay = `${s.name} ${s.grade} ${s.certificate || ''}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      }),
    [branchStudents, residence, gradeFilter, query]
  );

  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';
  const studentDebt = (id) =>
    data.bills.filter((b) => b.student === id).reduce((a, b) => a + Math.max(0, b.amount - b.paid), 0);

  const handleCreate = async (e) => {
    await submitForm(e, 'students');
    setShowAdd(false);
  };

  const handleExport = () => {
    exportCsvSafe(
      'oquvchilar.csv',
      ['F.I.Sh.', 'Filial', 'Sinf', 'Turar joyi', 'Oylik tarif', 'Guvohnoma', 'Qarzdorlik'],
      filtered.map((s) => [
        s.name,
        branchName(s.branch),
        s.grade,
        s.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi',
        s.tariff,
        s.certificate || '',
        studentDebt(s._id)
      ])
    );
  };

  const activeCharges = selectedStudent ? data.charges.filter((c) => c.student === selectedStudent._id) : [];
  const activeBills = selectedStudent ? data.bills.filter((b) => b.student === selectedStudent._id) : [];

  return (
    <div className="space-y-6">
      <Surface className="p-6">
        <SectionHeader
          title="O‘quvchilar reyestri"
          subtitle={`${filtered.length} ta o‘quvchi ko‘rsatilmoqda`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={handleExport} disabled={!filtered.length} className={btnSecondary}>
                <Download className="w-4 h-4" />
                <span>CSV eksport</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                disabled={offline || !data.branches.length}
                className={btnPrimary}
              >
                <Plus className="w-4 h-4" />
                <span>Yangi o‘quvchi</span>
              </button>
            </div>
          }
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Ism, sinf yoki guvohnoma..."
                className={`${inputCls} pl-9 h-9`}
              />
            </div>
            <select
              aria-label="Sinf filtri"
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className={`${inputCls} w-40 h-9`}
            >
              <option value="">Barcha sinflar</option>
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <SegmentedControl
            value={residence}
            onChange={setResidence}
            options={[
              { value: 'all', label: 'Barchasi' },
              { value: 'commuter', label: 'Qatnovchi' },
              { value: 'boarding', label: 'Yotoqxona' }
            ]}
          />
        </div>

        {filtered.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 text-left">F.I.Sh.</th>
                  <th className="py-2.5 px-4 text-left">Filial</th>
                  <th className="py-2.5 px-4 text-left">Sinf</th>
                  <th className="py-2.5 px-4 text-left">Holat</th>
                  <th className="py-2.5 px-4 text-left">Guvohnoma</th>
                  <th className="py-2.5 px-4 text-right">Asosiy tarif</th>
                  <th className="py-2.5 pl-4 text-right">Qarzdorlik</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filtered.map((s) => {
                  const debt = studentDebt(s._id);
                  return (
                    <tr
                      key={s._id}
                      onClick={() => {
                        setSelectedStudent(s);
                        setProfileTab('overview');
                      }}
                      className="cursor-pointer hover:bg-slate-50/90 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pr-4 font-medium text-navy dark:text-gold whitespace-nowrap">{s.name}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {branchName(s.branch)}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200 whitespace-nowrap">{s.grade}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {s.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {s.certificate || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {fmt(s.tariff)}
                      </td>
                      <td
                        className={`py-3 pl-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          debt > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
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
            icon={Users}
            title="O‘quvchilar topilmadi"
            description="Filial yaratib, yangi o‘quvchi qo‘shing yoki Excel import orqali yuklang."
            action={
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                disabled={offline || !data.branches.length}
                className={btnPrimary}
              >
                <Plus className="w-4 h-4" />
                <span>O‘quvchi qo‘shish</span>
              </button>
            }
          />
        )}
      </Surface>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Yangi o‘quvchi qo‘shish">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Filial</label>
              <select name="branch" defaultValue={activeBranch} required className={inputCls}>
                <option value="">Tanlang</option>
                {data.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Sinf / Guruh</label>
              <input name="grade" placeholder="Masalan, 5-A" required className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">F.I.Sh.</label>
            <input name="name" placeholder="Karimov Jasur Alisher o‘g‘li" required className={inputCls} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Oylik kontrakt (so‘m)
              </label>
              <input name="tariff" type="number" min="0" placeholder="2500000" required className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Turar joyi</label>
              <select name="residence" className={inputCls}>
                <option value="commuter">Qatnovchi</option>
                <option value="boarding">Yotoqxona</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Tug‘ilgan sana</label>
              <input name="birth" type="date" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Guvohnoma raqami
              </label>
              <input name="certificate" placeholder="I-TN 1234567" className={inputCls} />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button type="button" onClick={() => setShowAdd(false)} className={btnSecondary}>
              Bekor qilish
            </button>
            <button type="submit" disabled={offline} className={btnPrimary}>
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={selectedStudent?.name || ''}
        subtitle={
          selectedStudent
            ? `${branchName(selectedStudent.branch)} · ${selectedStudent.grade} · ${
                selectedStudent.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi'
              }`
            : ''
        }
      >
        {selectedStudent && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                value={profileTab}
                onChange={setProfileTab}
                options={[
                  { value: 'overview', label: 'Umumiy' },
                  { value: 'charges', label: `Qo‘shimcha (${activeCharges.length})` },
                  { value: 'bills', label: `Hisoblar (${activeBills.length})` }
                ]}
              />
              <button
                type="button"
                onClick={() => {
                  const st = selectedStudent;
                  setSelectedStudent(null);
                  onPayStudent(st);
                }}
                className={btnPrimary}
              >
                <Receipt className="w-4 h-4" />
                <span>To‘lov olish</span>
              </button>
            </div>

            {profileTab === 'overview' && (
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Filial</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">{branchName(selectedStudent.branch)}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Sinf / Guruh</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">{selectedStudent.grade}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Turar joy shakli</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedStudent.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Asosiy oylik tarif</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {fmt(selectedStudent.tariff)}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Tug‘ilgan sana</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedStudent.birth || 'Kiritilmagan'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Guvohnoma</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedStudent.certificate || 'Keyin kiritiladi'}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Jami qarzdorlik</dt>
                  <dd className="font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                    {fmt(studentDebt(selectedStudent._id))}
                  </dd>
                </div>
              </dl>
            )}

            {profileTab === 'charges' &&
              (activeCharges.length ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {activeCharges.map((c) => (
                    <div key={c._id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{c.category}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {c.recurring ? 'Har oy' : 'Bir martalik'} · {c.start}
                          {c.end ? ` → ${c.end}` : ''}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{fmt(c.amount)}</p>
                        {c.discount > 0 && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">Chegirma: {fmt(c.discount)}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="Qo‘shimcha to‘lovlar biriktirilmagan"
                  description="Yotoqxona, ovqat yoki transport to‘lovlarini To‘lovlar bo‘limidan biriktirishingiz mumkin."
                />
              ))}

            {profileTab === 'bills' &&
              (activeBills.length ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {activeBills.map((b) => {
                    const rem = Math.max(0, b.amount - b.paid);
                    return (
                      <div key={b._id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {b.month} · {b.category}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            Hisob: {fmt(b.amount)} / To‘langan: {fmt(b.paid)}
                          </p>
                        </div>
                        <p
                          className={`font-mono tabular-nums font-semibold ${
                            rem > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {rem > 0 ? `Qarz: ${fmt(rem)}` : 'To‘langan'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title="Hisob-fakturalar hali yaratilmagan"
                  description="To‘lovlar bo‘limidan oylik hisob yarating."
                />
              ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
