import React, { useMemo, useState } from 'react';
import { Layers, Plus } from 'lucide-react';
import { Modal, useFeedback } from '../context/FeedbackContext';
import { Button, Card, DataTable, EmptyState, Input, SectionHeader, Select } from '../components/ui/Primitives';
import { api, fmt } from '../utils/api';

export default function GroupsPage({ data, activeBranch, onRefresh, offline }) {
  const { confirmAction } = useFeedback();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewGroup, setViewGroup] = useState(null);
  const [form, setForm] = useState({ branch: '', name: '' });
  const [errors, setErrors] = useState({});

  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';

  const groups = useMemo(
    () =>
      (activeBranch ? data.groups.filter((g) => g.branch === activeBranch) : data.groups).map((g) => {
        const st = data.students.filter((s) => s.branch === g.branch && s.grade === g.name);
        return {
          ...g,
          branchLabel: branchName(g.branch),
          studentCount: st.length,
          sumTariff: st.reduce((a, s) => a + Number(s.tariff || 0), 0)
        };
      }),
    [data.groups, data.students, data.branches, activeBranch]
  );

  const openAdd = () => {
    setEditing(null);
    setForm({ branch: activeBranch || data.branches[0]?._id || '', name: '' });
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (g) => {
    setEditing(g);
    setForm({ branch: g.branch, name: g.name });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.branch) errs.branch = 'Filialni tanlang';
    if (!form.name.trim()) errs.name = 'Guruh nomini kiriting';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    const isEdit = Boolean(editing);
    const payload = { branch: form.branch, name: form.name.trim() };
    setFormOpen(false);
    confirmAction({
      title: isEdit ? 'Guruh nomini yangilash' : 'Yangi guruh yaratish',
      description: 'O‘zgarishni tasdiqlaysizmi?',
      summary: [
        { label: 'Filial', value: branchName(payload.branch) },
        { label: 'Guruh', value: payload.name }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: isEdit ? 'Guruh tahrirlandi' : 'Yangi guruh qo‘shildi',
      onConfirm: async () => {
        if (isEdit) await api(`groups/${editing._id}`, { name: payload.name }, 'PATCH');
        else await api('groups', payload);
        await onRefresh();
      }
    });
  };

  const handleDelete = (g) => {
    confirmAction({
      title: 'Guruhni o‘chirish',
      description: `Haqiqatan ham "${g.name}" guruhini o‘chirmoqchimisiz?`,
      summary: [
        { label: 'Guruh', value: g.name },
        { label: 'Filial', value: g.branchLabel }
      ],
      danger: true,
      confirmLabel: 'O‘chirish',
      logAction: 'Guruh o‘chirildi',
      onConfirm: async () => {
        await api(`groups/${g._id}`, {}, 'DELETE');
        await onRefresh();
      }
    });
  };

  const columns = [
    { key: 'name', label: 'Guruh / Sinf', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    { key: 'branchLabel', label: 'Filial', sortable: true },
    { key: 'studentCount', label: 'O‘quvchilar', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums' },
    {
      key: 'sumTariff',
      label: 'Jami oylik kontrakt',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums',
      render: (g) => fmt(g.sumTariff)
    }
  ];

  return (
    <div className="space-y-6">
      <Card className="p-6 space-y-5">
        <SectionHeader
          title="Sinflar va guruhlar"
          subtitle={`${groups.length} ta guruh · O‘quvchilarni import qilishdan avval guruhlarni yarating`}
          action={
            <Button type="button" onClick={openAdd} disabled={offline || !data.branches.length}>
              <Plus className="w-4 h-4" />
              <span>Yangi guruh</span>
            </Button>
          }
        />

        <DataTable
          columns={columns}
          rows={groups}
          onView={(g) => setViewGroup(g)}
          onEdit={openEdit}
          onDelete={handleDelete}
          emptyState={
            <EmptyState
              icon={Layers}
              title="Guruhlar mavjud emas"
              description="Yangi guruh qo‘shing yoki Excel import orqali yuklang."
            />
          }
        />
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Guruhni tahrirlash' : 'Yangi guruh qo‘shish'}
        size="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            id="gr-branch"
            label="Filial"
            disabled={Boolean(editing)}
            value={form.branch}
            onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}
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
            id="gr-name"
            label="Guruh / Sinf nomi"
            placeholder="Masalan, 7-A"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            error={errors.name}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewGroup)}
        onClose={() => setViewGroup(null)}
        title={viewGroup?.name || ''}
        subtitle={viewGroup?.branchLabel}
        size="sm"
      >
        {viewGroup && (
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Filial</dt>
              <dd className="font-medium">{viewGroup.branchLabel}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">O‘quvchilar soni</dt>
              <dd className="font-mono tabular-nums font-medium">{viewGroup.studentCount}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Jami kontrakt</dt>
              <dd className="font-mono tabular-nums font-semibold">{fmt(viewGroup.sumTariff)}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
