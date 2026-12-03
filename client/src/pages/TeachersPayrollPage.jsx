import React, { useMemo, useState } from 'react';
import { Calculator, GraduationCap, Plus, Wallet } from 'lucide-react';
import { Modal, useFeedback } from '../context/FeedbackContext';
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  SectionHeader,
  SegmentedControl,
  Select
} from '../components/ui/Primitives';
import { api, calcTeacherSalary, currentMonth, fmt } from '../utils/api';

const EMPTY_TEACHER = { branch: '', name: '', base: '4000000', hours: '18', norm: '18', bonus: '0', deduction: '0' };

export default function TeachersPayrollPage({ data, activeBranch, onRefresh, offline }) {
  const { confirmAction } = useFeedback();
  const [tab, setTab] = useState('teachers');
  const [teacherModal, setTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState(EMPTY_TEACHER);
  const [viewTeacher, setViewTeacher] = useState(null);

  const [runModal, setRunModal] = useState(false);
  const [runForm, setRunForm] = useState({ branch: activeBranch || '', month: currentMonth() });

  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({ branch: activeBranch || '', id: '', amount: '', method: 'Naqd' });

  const [errors, setErrors] = useState({});

  const teachers = useMemo(
    () =>
      (activeBranch ? data.teachers.filter((t) => t.branch === activeBranch) : data.teachers).map((t) => ({
        ...t,
        calculated: calcTeacherSalary(t)
      })),
    [data.teachers, activeBranch]
  );

  const salaries = useMemo(
    () =>
      (activeBranch ? data.salaries.filter((s) => s.branch === activeBranch) : data.salaries).map((s) => ({
        ...s,
        teacherLabel: data.teachers.find((t) => t._id === s.teacher)?.name || '—',
        remaining: Math.max(0, s.amount - s.paid)
      })),
    [data.salaries, data.teachers, activeBranch]
  );

  const unpaidSalaries = salaries.filter((s) => s.remaining > 0);
  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';

  const openAddTeacher = () => {
    setEditingTeacher(null);
    setTeacherForm({ ...EMPTY_TEACHER, branch: activeBranch || data.branches[0]?._id || '' });
    setErrors({});
    setTeacherModal(true);
  };

  const openEditTeacher = (t) => {
    setEditingTeacher(t);
    setTeacherForm({
      branch: t.branch,
      name: t.name,
      base: String(t.base),
      hours: String(t.hours),
      norm: String(t.norm),
      bonus: String(t.bonus || 0),
      deduction: String(t.deduction || 0)
    });
    setErrors({});
    setTeacherModal(true);
  };

  const handleTeacherSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!teacherForm.branch) errs.branch = 'Filialni tanlang';
    if (!teacherForm.name.trim()) errs.name = 'F.I.Sh. majburiy';
    const base = Number(teacherForm.base);
    const hours = Number(teacherForm.hours);
    const norm = Number(teacherForm.norm);
    const bonus = Number(teacherForm.bonus || 0);
    const deduction = Number(teacherForm.deduction || 0);
    if (!Number.isSafeInteger(base) || base < 0) errs.base = 'Butun son';
    if (!Number.isSafeInteger(hours) || hours < 0) errs.hours = 'Butun son';
    if (!Number.isSafeInteger(norm) || norm < 1) errs.norm = 'Kamida 1';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    const isEdit = Boolean(editingTeacher);
    const payload = { branch: teacherForm.branch, name: teacherForm.name.trim(), base, hours, norm, bonus, deduction };
    setTeacherModal(false);
    confirmAction({
      title: isEdit ? 'O‘qituvchini tahrirlash' : 'Yangi o‘qituvchi qo‘shish',
      description: 'Tarifikatsiya ma’lumotlarini saqlashni tasdiqlaysizmi?',
      summary: [
        { label: 'F.I.Sh.', value: payload.name },
        { label: 'Stavka / Soat / Me’yor', value: `${fmt(base)} · ${hours}/${norm}` },
        { label: 'Hisobiy maosh', value: fmt(calcTeacherSalary(payload)) }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: isEdit ? 'O‘qituvchi tahrirlandi' : 'O‘qituvchi qo‘shildi',
      onConfirm: async () => {
        if (isEdit) await api(`teachers/${editingTeacher._id}`, payload, 'PATCH');
        else await api('teachers', payload);
        await onRefresh();
      }
    });
  };

  const handleDeleteTeacher = (t) => {
    confirmAction({
      title: 'O‘qituvchini o‘chirish',
      description: `Haqiqatan ham ${t.name} yozuvini o‘chirmoqchimisiz?`,
      summary: [
        { label: 'O‘qituvchi', value: t.name },
        { label: 'Filial', value: branchName(t.branch) }
      ],
      danger: true,
      confirmLabel: 'O‘chirish',
      logAction: 'O‘qituvchi o‘chirildi',
      onConfirm: async () => {
        await api(`teachers/${t._id}`, {}, 'DELETE');
        await onRefresh();
      }
    });
  };

  const handleRunSubmit = (e) => {
    e.preventDefault();
    if (!runForm.branch || !runForm.month) {
      setErrors({ branch: !runForm.branch ? 'Filialni tanlang' : '', month: !runForm.month ? 'Oyni tanlang' : '' });
      return;
    }
    setRunModal(false);
    confirmAction({
      title: 'Oylik maosh vedomostini hisoblash',
      description: 'Tanlangan oy uchun barcha o‘qituvchilarga maosh hisoblansinmi?',
      summary: [
        { label: 'Filial', value: branchName(runForm.branch) },
        { label: 'Oy', value: runForm.month }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Oylik maosh hisoblandi',
      onConfirm: async () => {
        await api('salaries', runForm);
        await onRefresh();
      }
    });
  };

  const handlePaySubmit = (e) => {
    e.preventDefault();
    const amt = Number(payForm.amount);
    if (!payForm.branch || !payForm.id || !Number.isSafeInteger(amt) || amt <= 0) {
      setErrors({ amount: 'To‘g‘ri summa va vedomost tanlang' });
      return;
    }
    const sal = unpaidSalaries.find((s) => s._id === payForm.id);
    setPayModal(false);
    confirmAction({
      title: 'Maosh to‘lovini tasdiqlash',
      description: 'Ushbu maosh to‘lovi bir marta chiqimga yoziladi. Tasdiqlaysizmi?',
      summary: [
        { label: 'O‘qituvchi', value: sal?.teacherLabel || '—' },
        { label: 'Oy', value: sal?.month || '—' },
        { label: 'Summa · Usul', value: `${fmt(amt)} · ${payForm.method}` }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Maosh to‘landi',
      onConfirm: async () => {
        await api('salary-pay', { branch: payForm.branch, id: payForm.id, amount: amt, method: payForm.method });
        await onRefresh();
      }
    });
  };

  const teacherColumns = [
    { key: 'name', label: 'F.I.Sh.', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    { key: 'base', label: 'Bazaviy stavka', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums', render: (t) => fmt(t.base) },
    { key: 'hours', label: 'Soat / Me’yor', align: 'right', cellClass: 'font-mono tabular-nums', render: (t) => `${t.hours} / ${t.norm}` },
    { key: 'bonus', label: 'Ustama', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums text-emerald-700 dark:text-emerald-400', render: (t) => fmt(t.bonus) },
    { key: 'deduction', label: 'Ushlanma', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums text-red-700 dark:text-red-400', render: (t) => fmt(t.deduction) },
    { key: 'calculated', label: 'Hisobiy oylik', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums font-semibold', render: (t) => fmt(t.calculated) }
  ];

  const salaryColumns = [
    { key: 'teacherLabel', label: 'O‘qituvchi', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    { key: 'month', label: 'Oy', sortable: true, cellClass: 'font-mono tabular-nums text-xs' },
    { key: 'amount', label: 'Hisoblangan', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums', render: (s) => fmt(s.amount) },
    { key: 'paid', label: 'To‘langan', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums text-emerald-700 dark:text-emerald-400', render: (s) => fmt(s.paid) },
    {
      key: 'remaining',
      label: 'Qoldiq',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums font-semibold',
      render: (s) => (
        <Badge tone={s.remaining > 0 ? 'warning' : 'success'}>
          {s.remaining > 0 ? fmt(s.remaining) : 'To‘langan'}
        </Badge>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'teachers', label: `O‘qituvchilar (${teachers.length})` },
            { value: 'payroll', label: `Oylik maosh (${salaries.length})` }
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            type="button"
            disabled={offline || !data.branches.length}
            onClick={() => {
              setErrors({});
              setRunForm({ branch: activeBranch || data.branches[0]?._id || '', month: currentMonth() });
              setRunModal(true);
            }}
          >
            <Calculator className="w-4 h-4" />
            <span>Oylik hisoblash</span>
          </Button>
          <Button
            variant="secondary"
            type="button"
            disabled={offline || !unpaidSalaries.length}
            onClick={() => {
              setErrors({});
              const first = unpaidSalaries[0];
              setPayForm({
                branch: first?.branch || activeBranch || '',
                id: first?._id || '',
                amount: first ? String(first.remaining) : '',
                method: 'Naqd'
              });
              setPayModal(true);
            }}
          >
            <Wallet className="w-4 h-4" />
            <span>Maosh to‘lash</span>
          </Button>
          <Button type="button" disabled={offline || !data.branches.length} onClick={openAddTeacher}>
            <Plus className="w-4 h-4" />
            <span>Yangi o‘qituvchi</span>
          </Button>
        </div>
      </div>

      {tab === 'teachers' && (
        <Card className="p-6 space-y-5">
          <SectionHeader title="O‘qituvchilar tarifikatsiyasi" subtitle={`${teachers.length} nafar o‘qituvchi`} />
          <DataTable
            columns={teacherColumns}
            rows={teachers}
            onView={(t) => setViewTeacher(t)}
            onEdit={openEditTeacher}
            onDelete={handleDeleteTeacher}
            emptyState={
              <EmptyState
                icon={GraduationCap}
                title="O‘qituvchilar kiritilmagan"
                description="Yangi o‘qituvchi qo‘shing yoki Excel import orqali yuklang."
              />
            }
          />
        </Card>
      )}

      {tab === 'payroll' && (
        <Card className="p-6 space-y-5">
          <SectionHeader title="Maosh vedomosti" subtitle={`${salaries.length} ta yozuv`} />
          <DataTable
            columns={salaryColumns}
            rows={salaries}
            emptyState={
              <EmptyState title="Maosh hisoblari hali yaratilmagan" description="Oylik hisoblash tugmasini bosing." />
            }
          />
        </Card>
      )}

      <Modal
        open={teacherModal}
        onClose={() => setTeacherModal(false)}
        title={editingTeacher ? 'O‘qituvchini tahrirlash' : 'Yangi o‘qituvchi qo‘shish'}
        subtitle={`Taxminiy oylik: ${fmt(calcTeacherSalary(teacherForm))}`}
      >
        <form onSubmit={handleTeacherSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="t-branch"
              label="Filial"
              disabled={Boolean(editingTeacher)}
              value={teacherForm.branch}
              onChange={(e) => setTeacherForm((f) => ({ ...f, branch: e.target.value }))}
              error={errors.branch}
            >
              <option value="">Filial tanlang</option>
              {data.branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </Select>
            <Input
              id="t-name"
              label="F.I.Sh."
              value={teacherForm.name}
              onChange={(e) => setTeacherForm((f) => ({ ...f, name: e.target.value }))}
              error={errors.name}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              id="t-base"
              label="Bazaviy stavka"
              type="number"
              min="0"
              value={teacherForm.base}
              onChange={(e) => setTeacherForm((f) => ({ ...f, base: e.target.value }))}
              error={errors.base}
            />
            <Input
              id="t-hours"
              label="Dars soati"
              type="number"
              min="0"
              value={teacherForm.hours}
              onChange={(e) => setTeacherForm((f) => ({ ...f, hours: e.target.value }))}
              error={errors.hours}
            />
            <Input
              id="t-norm"
              label="Me’yor soat"
              type="number"
              min="1"
              value={teacherForm.norm}
              onChange={(e) => setTeacherForm((f) => ({ ...f, norm: e.target.value }))}
              error={errors.norm}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="t-bonus"
              label="Ustama (so‘m)"
              type="number"
              min="0"
              value={teacherForm.bonus}
              onChange={(e) => setTeacherForm((f) => ({ ...f, bonus: e.target.value }))}
            />
            <Input
              id="t-ded"
              label="Ushlanma (so‘m)"
              type="number"
              min="0"
              value={teacherForm.deduction}
              onChange={(e) => setTeacherForm((f) => ({ ...f, deduction: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setTeacherModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewTeacher)} onClose={() => setViewTeacher(null)} title={viewTeacher?.name || ''} size="sm">
        {viewTeacher && (
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Filial</dt>
              <dd className="font-medium">{branchName(viewTeacher.branch)}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Bazaviy stavka</dt>
              <dd className="font-mono tabular-nums">{fmt(viewTeacher.base)}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Yuklama / Me’yor</dt>
              <dd className="font-mono tabular-nums">
                {viewTeacher.hours} / {viewTeacher.norm}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Hisobiy oylik</dt>
              <dd className="font-mono tabular-nums font-semibold">{fmt(viewTeacher.calculated)}</dd>
            </div>
          </dl>
        )}
      </Modal>

      <Modal open={runModal} onClose={() => setRunModal(false)} title="Oylik maosh hisoblash" size="sm">
        <form onSubmit={handleRunSubmit} className="space-y-4">
          <Select
            id="run-br"
            label="Filial"
            value={runForm.branch}
            onChange={(e) => setRunForm((f) => ({ ...f, branch: e.target.value }))}
            error={errors.branch}
          >
            <option value="">Filial tanlang</option>
            {data.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Input
            id="run-mo"
            label="Oy"
            type="month"
            value={runForm.month}
            onChange={(e) => setRunForm((f) => ({ ...f, month: e.target.value }))}
            error={errors.month}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setRunModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={payModal} onClose={() => setPayModal(false)} title="Maosh to‘lash" size="sm">
        <form onSubmit={handlePaySubmit} className="space-y-4">
          <Select
            id="sp-sal"
            label="O‘qituvchi / Oy"
            value={payForm.id}
            onChange={(e) => {
              const s = unpaidSalaries.find((x) => x._id === e.target.value);
              setPayForm((f) => ({
                ...f,
                id: e.target.value,
                branch: s?.branch || f.branch,
                amount: s ? String(s.remaining) : ''
              }));
            }}
          >
            <option value="">Tanlang</option>
            {unpaidSalaries.map((x) => (
              <option key={x._id} value={x._id}>
                {x.teacherLabel} · {x.month} · {fmt(x.remaining)}
              </option>
            ))}
          </Select>
          <Input
            id="sp-amt"
            label="Summa (so‘m)"
            type="number"
            min="1"
            value={payForm.amount}
            onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
            error={errors.amount}
          />
          <Select
            id="sp-met"
            label="To‘lov usuli"
            value={payForm.method}
            onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))}
          >
            <option>Naqd</option>
            <option>Bank</option>
            <option>Karta</option>
          </Select>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setPayModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
