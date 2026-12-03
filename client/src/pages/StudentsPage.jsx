import React, { useMemo, useState } from 'react';
import { Download, Plus, Receipt, Search, Users } from 'lucide-react';
import { Modal, useFeedback } from '../context/FeedbackContext';
import {
  Badge,
  Button,
  Card,
  DataTable,
  Drawer,
  EmptyState,
  Input,
  SectionHeader,
  SegmentedControl,
  Select,
  inputCls
} from '../components/ui/Primitives';
import { api, exportCsvSafe, fmt } from '../utils/api';

const EMPTY_FORM = {
  branch: '',
  name: '',
  grade: '',
  tariff: '2500000',
  residence: 'commuter',
  birth: '',
  certificate: ''
};

export default function StudentsPage({ data, activeBranch, globalSearch, onRefresh, offline, onPayStudent }) {
  const { confirmAction } = useFeedback();
  const [residence, setResidence] = useState('all');
  const [gradeFilter, setGradeFilter] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');

  const query = (localSearch || globalSearch || '').trim().toLowerCase();

  const branchStudents = useMemo(
    () => (activeBranch ? data.students.filter((s) => s.branch === activeBranch) : data.students),
    [data.students, activeBranch]
  );

  const grades = useMemo(() => [...new Set(branchStudents.map((s) => s.grade).filter(Boolean))], [branchStudents]);

  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';
  const studentDebt = (id) =>
    data.bills.filter((b) => b.student === id).reduce((a, b) => a + Math.max(0, b.amount - b.paid), 0);

  const filtered = useMemo(
    () =>
      branchStudents
        .filter((s) => {
          if (residence !== 'all' && (s.residence || 'commuter') !== residence) return false;
          if (gradeFilter && s.grade !== gradeFilter) return false;
          if (query) {
            const hay = `${s.name} ${s.grade} ${s.certificate || ''}`.toLowerCase();
            if (!hay.includes(query)) return false;
          }
          return true;
        })
        .map((s) => ({ ...s, debt: studentDebt(s._id), branchLabel: branchName(s.branch) })),
    [branchStudents, residence, gradeFilter, query, data.bills, data.branches]
  );

  const openAdd = () => {
    setEditingStudent(null);
    setForm({ ...EMPTY_FORM, branch: activeBranch || data.branches[0]?._id || '' });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (st) => {
    setEditingStudent(st);
    setForm({
      branch: st.branch,
      name: st.name,
      grade: st.grade,
      tariff: String(st.tariff ?? 0),
      residence: st.residence || 'commuter',
      birth: st.birth || '',
      certificate: st.certificate || ''
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.branch) errs.branch = 'Filialni tanlang';
    if (!form.name.trim()) errs.name = 'F.I.Sh. majburiy';
    if (!form.grade.trim()) errs.grade = 'Sinfni kiriting';
    const tariffNum = Number(form.tariff);
    if (!Number.isSafeInteger(tariffNum) || tariffNum < 0) errs.tariff = 'Tarif butun musbat son bo‘lsin';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    const isEdit = Boolean(editingStudent);
    const payload = {
      branch: form.branch,
      name: form.name.trim(),
      grade: form.grade.trim(),
      tariff: tariffNum,
      residence: form.residence,
      birth: form.birth,
      certificate: form.certificate.trim()
    };
    setFormOpen(false);
    confirmAction({
      title: isEdit ? 'O‘quvchi ma’lumotlarini yangilash' : 'Yangi o‘quvchi qo‘shish',
      description: isEdit
        ? 'Kiritilgan o‘zgarishlarni saqlashni tasdiqlaysizmi?'
        : 'Yangi o‘quvchini bazaga kiritishni tasdiqlaysizmi?',
      summary: [
        { label: 'F.I.Sh.', value: payload.name },
        { label: 'Filial', value: branchName(payload.branch) },
        { label: 'Sinf', value: payload.grade },
        { label: 'Oylik tarif', value: fmt(payload.tariff) },
        { label: 'Turar joyi', value: payload.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi' }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: isEdit ? 'O‘quvchi tahrirlandi' : 'Yangi o‘quvchi qo‘shildi',
      onConfirm: async () => {
        if (isEdit) await api(`students/${editingStudent._id}`, payload, 'PATCH');
        else await api('students', payload);
        await onRefresh();
      }
    });
  };

  const handleDelete = (st) => {
    confirmAction({
      title: 'O‘quvchini o‘chirish',
      description: `Haqiqatan ham ${st.name} yozuvini tizimdan o‘chirmoqchimisiz?`,
      summary: [
        { label: 'O‘quvchi', value: st.name },
        { label: 'Sinf', value: st.grade },
        { label: 'Filial', value: branchName(st.branch) }
      ],
      danger: true,
      confirmLabel: 'O‘chirish',
      logAction: 'O‘quvchi o‘chirildi',
      onConfirm: async () => {
        await api(`students/${st._id}`, {}, 'DELETE');
        if (selectedStudent?._id === st._id) setSelectedStudent(null);
        await onRefresh();
      }
    });
  };

  const handleExport = () => {
    confirmAction({
      title: 'O‘quvchilar ro‘yxatini eksport qilish',
      description: 'Tanlangan filtr asosida CSV fayl yuklab olinsinmi?',
      summary: [{ label: 'Qatorlar soni', value: `${filtered.length} ta o‘quvchi` }],
      confirmLabel: 'Yuklab olish',
      logAction: 'O‘quvchilar CSV eksport qilindi',
      onConfirm: async () => {
        exportCsvSafe(
          'oquvchilar.csv',
          ['F.I.Sh.', 'Filial', 'Sinf', 'Turar joyi', 'Oylik tarif', 'Guvohnoma', 'Qarzdorlik'],
          filtered.map((s) => [
            s.name,
            s.branchLabel,
            s.grade,
            s.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi',
            s.tariff,
            s.certificate || '',
            s.debt
          ])
        );
      }
    });
  };

  const columns = [
    {
      key: 'name',
      label: 'F.I.Sh.',
      sortable: true,
      render: (s) => (
        <button
          type="button"
          onClick={() => {
            setSelectedStudent(s);
            setProfileTab('overview');
          }}
          className="font-medium text-navy dark:text-gold hover:underline text-left"
        >
          {s.name}
        </button>
      )
    },
    { key: 'branchLabel', label: 'Filial', sortable: true },
    { key: 'grade', label: 'Sinf', sortable: true },
    {
      key: 'residence',
      label: 'Holat',
      sortable: true,
      render: (s) => (
        <Badge tone={s.residence === 'boarding' ? 'warning' : 'neutral'}>
          {s.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi'}
        </Badge>
      )
    },
    {
      key: 'certificate',
      label: 'Guvohnoma',
      cellClass: 'font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400',
      render: (s) => s.certificate || '—'
    },
    {
      key: 'tariff',
      label: 'Oylik tarif',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums',
      render: (s) => fmt(s.tariff)
    },
    {
      key: 'debt',
      label: 'Qarzdorlik',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums font-medium',
      render: (s) => (
        <span className={s.debt > 0 ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}>
          {fmt(s.debt)}
        </span>
      )
    }
  ];

  const activeCharges = selectedStudent ? data.charges.filter((c) => c.student === selectedStudent._id) : [];
  const activeBills = selectedStudent ? data.bills.filter((b) => b.student === selectedStudent._id) : [];

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-5">
        <SectionHeader
          title="O‘quvchilar reyestri"
          subtitle={`${filtered.length} ta o‘quvchi · Har bir o‘zgarish tasdiqlash oynasi orqali bajariladi`}
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="secondary" type="button" onClick={handleExport} disabled={!filtered.length}>
                <Download className="w-4 h-4" />
                <span>CSV eksport</span>
              </Button>
              <Button type="button" onClick={openAdd} disabled={offline || !data.branches.length}>
                <Plus className="w-4 h-4" />
                <span>Yangi o‘quvchi</span>
              </Button>
            </div>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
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

        <DataTable
          columns={columns}
          rows={filtered}
          onView={(s) => {
            setSelectedStudent(s);
            setProfileTab('overview');
          }}
          onEdit={openEdit}
          onDelete={handleDelete}
          emptyState={
            <EmptyState
              icon={Users}
              title="O‘quvchilar topilmadi"
              description="Filial yaratib, yangi o‘quvchi qo‘shing yoki Excel import orqali yuklang."
              action={
                <Button type="button" onClick={openAdd} disabled={offline || !data.branches.length}>
                  <Plus className="w-4 h-4" />
                  <span>O‘quvchi qo‘shish</span>
                </Button>
              }
            />
          }
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingStudent ? 'O‘quvchini tahrirlash' : 'Yangi o‘quvchi qo‘shish'}
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="st-branch"
              label="Filial"
              disabled={Boolean(editingStudent)}
              value={form.branch}
              onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}
              error={errors.branch}
            >
              <option value="">Tanlang</option>
              {data.branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Input
              id="st-grade"
              label="Sinf / Guruh"
              placeholder="Masalan, 5-A"
              value={form.grade}
              onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
              error={errors.grade}
            />
          </div>

          <Input
            id="st-name"
            label="F.I.Sh."
            placeholder="Karimov Jasur Alisher o‘g‘li"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            error={errors.name}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="st-tariff"
              label="Oylik kontrakt (so‘m)"
              type="number"
              min="0"
              value={form.tariff}
              onChange={(e) => setForm((f) => ({ ...f, tariff: e.target.value }))}
              error={errors.tariff}
            />
            <Select
              id="st-res"
              label="Turar joyi"
              value={form.residence}
              onChange={(e) => setForm((f) => ({ ...f, residence: e.target.value }))}
            >
              <option value="commuter">Qatnovchi</option>
              <option value="boarding">Yotoqxona</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="st-birth"
              label="Tug‘ilgan sana"
              type="date"
              value={form.birth}
              onChange={(e) => setForm((f) => ({ ...f, birth: e.target.value }))}
            />
            <Input
              id="st-cert"
              label="Guvohnoma raqami"
              placeholder="I-TN 1234567"
              value={form.certificate}
              onChange={(e) => setForm((f) => ({ ...f, certificate: e.target.value }))}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={offline}>
              Saqlash
            </Button>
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
              <Button
                type="button"
                onClick={() => {
                  const st = selectedStudent;
                  setSelectedStudent(null);
                  onPayStudent(st);
                }}
              >
                <Receipt className="w-4 h-4" />
                <span>To‘lov olish</span>
              </Button>
            </div>

            {profileTab === 'overview' && (
              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Filial</dt>
                  <dd className="font-medium">{branchName(selectedStudent.branch)}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Sinf / Guruh</dt>
                  <dd className="font-medium">{selectedStudent.grade}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Turar joy shakli</dt>
                  <dd className="font-medium">{selectedStudent.residence === 'boarding' ? 'Yotoqxona' : 'Qatnovchi'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Asosiy tarif</dt>
                  <dd className="font-mono tabular-nums font-semibold">{fmt(selectedStudent.tariff)}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Tug‘ilgan sana</dt>
                  <dd className="font-mono tabular-nums">{selectedStudent.birth || 'Kiritilmagan'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Guvohnoma</dt>
                  <dd className="font-mono tabular-nums">{selectedStudent.certificate || 'Keyin kiritiladi'}</dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500">Jami qarzdorlik</dt>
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
                        <p className="font-medium">{c.category}</p>
                        <p className="text-xs text-slate-500">
                          {c.recurring ? 'Har oy' : 'Bir martalik'} · {c.start}
                          {c.end ? ` → ${c.end}` : ''}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-medium">{fmt(c.amount)}</p>
                        {c.discount > 0 && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">Chegirma: {fmt(c.discount)}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Qo‘shimcha to‘lovlar yo‘q" description="To‘lovlar bo‘limidan qo‘shishingiz mumkin." />
              ))}

            {profileTab === 'bills' &&
              (activeBills.length ? (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {activeBills.map((b) => {
                    const rem = Math.max(0, b.amount - b.paid);
                    return (
                      <div key={b._id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium">
                            {b.month} · {b.category}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-500">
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
                <EmptyState title="Hisob-fakturalar yo‘q" description="To‘lovlar bo‘limidan oylik hisob yarating." />
              ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
