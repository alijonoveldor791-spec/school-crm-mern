import React, { useState } from 'react';
import { Building2, Plus, UserPlus } from 'lucide-react';
import { Modal, useFeedback } from '../context/FeedbackContext';
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  SectionHeader,
  Select
} from '../components/ui/Primitives';
import { api, fmt } from '../utils/api';

export default function BranchesPage({ me, data, onRefresh, offline }) {
  const { confirmAction } = useFeedback();
  const [branchModal, setBranchModal] = useState(false);
  const [adminModal, setAdminModal] = useState(false);
  const [viewBranch, setViewBranch] = useState(null);
  const [branchNameInput, setBranchNameInput] = useState('');
  const [adminForm, setAdminForm] = useState({ branch: '', login: '', password: '' });
  const [errors, setErrors] = useState({});

  const submitBranch = (e) => {
    e.preventDefault();
    const trimmed = branchNameInput.trim();
    if (!trimmed) {
      setErrors({ name: 'Filial nomini kiriting' });
      return;
    }
    setErrors({});
    setBranchModal(false);
    confirmAction({
      title: 'Yangi filial yaratish',
      description: 'Ushbu filialni tizimga qo‘shishni tasdiqlaysizmi?',
      summary: [{ label: 'Filial nomi', value: trimmed }],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Filial yaratildi',
      onConfirm: async () => {
        await api('branches', { name: trimmed });
        setBranchNameInput('');
        await onRefresh();
      }
    });
  };

  const submitAdmin = (e) => {
    e.preventDefault();
    const errs = {};
    if (!adminForm.branch) errs.branch = 'Filialni tanlang';
    if (!adminForm.login.trim()) errs.login = 'Login kiriting';
    if (adminForm.password.length < 12) errs.password = 'Parol kamida 12 ta belgidan iborat bo‘lishi kerak';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setErrors({});
    const bName = data.branches.find((b) => b._id === adminForm.branch)?.name || '—';
    setAdminModal(false);
    confirmAction({
      title: 'Filial adminini biriktirish',
      description: 'Yangi filial admini hisobi yaratilishini tasdiqlaysizmi?',
      summary: [
        { label: 'Filial', value: bName },
        { label: 'Login', value: adminForm.login.trim() }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Filial admini qo‘shildi',
      onConfirm: async () => {
        await api('users', {
          branch: adminForm.branch,
          login: adminForm.login.trim(),
          password: adminForm.password
        });
        setAdminForm({ branch: '', login: '', password: '' });
        await onRefresh();
      }
    });
  };

  const rows = data.branches.map((b) => {
    const stCount = data.students.filter((s) => s.branch === b._id).length;
    const grCount = data.groups.filter((g) => g.branch === b._id).length;
    const bEntries = data.entries.filter((e) => e.branch === b._id);
    const inc = bEntries.filter((e) => e.kind === 'income').reduce((a, e) => a + e.amount, 0);
    const exp = bEntries.filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amount, 0);
    const debt = data.bills
      .filter((x) => x.branch === b._id)
      .reduce((a, x) => a + Math.max(0, x.amount - x.paid), 0);
    return { ...b, stCount, grCount, inc, exp, debt };
  });

  const columns = [
    { key: 'name', label: 'Filial nomi', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    { key: 'grCount', label: 'Guruhlar', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums' },
    { key: 'stCount', label: 'O‘quvchilar', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums' },
    {
      key: 'inc',
      label: 'Kirim',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums text-emerald-700 dark:text-emerald-400',
      render: (r) => fmt(r.inc)
    },
    {
      key: 'exp',
      label: 'Chiqim',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums',
      render: (r) => fmt(r.exp)
    },
    {
      key: 'debt',
      label: 'Qarzdorlik',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums text-red-700 dark:text-red-400',
      render: (r) => fmt(r.debt)
    }
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-5">
        <SectionHeader
          title="Filiallar ro‘yxati"
          subtitle={`${rows.length} ta filial · Har bir filial moliyasi alohida ajratilgan`}
          action={
            me.role === 'super' && (
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="secondary"
                  type="button"
                  disabled={offline || !data.branches.length}
                  onClick={() => {
                    setErrors({});
                    setAdminForm({ branch: data.branches[0]?._id || '', login: '', password: '' });
                    setAdminModal(true);
                  }}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Admin biriktirish</span>
                </Button>
                <Button
                  type="button"
                  disabled={offline}
                  onClick={() => {
                    setErrors({});
                    setBranchNameInput('');
                    setBranchModal(true);
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Yangi filial</span>
                </Button>
              </div>
            )
          }
        />

        <DataTable
          columns={columns}
          rows={rows}
          onView={(r) => setViewBranch(r)}
          emptyState={
            <EmptyState
              icon={Building2}
              title="Hozircha filiallar mavjud emas"
              description="Birinchi filialni yaratib, guruhlar va o‘quvchilarni kiriting."
            />
          }
        />
      </Card>

      <Modal open={branchModal} onClose={() => setBranchModal(false)} title="Yangi filial qo‘shish" size="sm">
        <form onSubmit={submitBranch} className="space-y-4">
          <Input
            id="branch-name"
            label="Filial nomi"
            placeholder="Masalan, Chilonzor filiali"
            value={branchNameInput}
            onChange={(e) => setBranchNameInput(e.target.value)}
            error={errors.name}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setBranchModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={adminModal} onClose={() => setAdminModal(false)} title="Filial adminini biriktirish" size="sm">
        <form onSubmit={submitAdmin} className="space-y-4">
          <Select
            id="admin-branch"
            label="Filial"
            value={adminForm.branch}
            onChange={(e) => setAdminForm((f) => ({ ...f, branch: e.target.value }))}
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
            id="admin-login"
            label="Admin logini"
            placeholder="Masalan, chilonzor_admin"
            value={adminForm.login}
            onChange={(e) => setAdminForm((f) => ({ ...f, login: e.target.value }))}
            error={errors.login}
          />
          <Input
            id="admin-pw"
            label="Parol (kamida 12 belgi)"
            type="password"
            placeholder="Kamida 12 ta belgi"
            value={adminForm.password}
            onChange={(e) => setAdminForm((f) => ({ ...f, password: e.target.value }))}
            error={errors.password}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAdminModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewBranch)}
        onClose={() => setViewBranch(null)}
        title={viewBranch?.name || ''}
        subtitle="Filial bo‘yicha umumiy ma’lumot"
        size="sm"
      >
        {viewBranch && (
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Guruhlar soni</dt>
              <dd className="font-mono tabular-nums font-medium">{viewBranch.grCount}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">O‘quvchilar soni</dt>
              <dd className="font-mono tabular-nums font-medium">{viewBranch.stCount}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Jami kirim</dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {fmt(viewBranch.inc)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Jami chiqim</dt>
              <dd className="font-mono tabular-nums font-semibold">{fmt(viewBranch.exp)}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Ochiq qarz</dt>
              <dd className="font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                {fmt(viewBranch.debt)}
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
