import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Wallet } from 'lucide-react';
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
  Select,
  inputCls
} from '../components/ui/Primitives';
import { api, exportCsvSafe, fmt } from '../utils/api';

const EMPTY_ENTRY = { branch: '', kind: 'expense', category: '', amount: '', method: 'Naqd', note: '' };

export default function EntriesPage({ data, activeBranch, globalSearch, onRefresh, offline }) {
  const { confirmAction } = useFeedback();
  const [kindFilter, setKindFilter] = useState('all');
  const [localSearch, setLocalSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ENTRY);
  const [errors, setErrors] = useState({});
  const [viewEntry, setViewEntry] = useState(null);

  const query = (localSearch || globalSearch || '').trim().toLowerCase();
  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';

  const entries = useMemo(
    () =>
      (activeBranch ? data.entries.filter((e) => e.branch === activeBranch) : data.entries).map((e) => ({
        ...e,
        branchLabel: branchName(e.branch)
      })),
    [data.entries, data.branches, activeBranch]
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

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.branch) errs.branch = 'Filialni tanlang';
    if (!form.category.trim()) errs.category = 'Kategoriya kiriting';
    const amt = Number(form.amount);
    if (!Number.isSafeInteger(amt) || amt <= 0) errs.amount = 'Summa musbat butun son bo‘lsin';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    const payload = {
      branch: form.branch,
      kind: form.kind,
      category: form.category.trim(),
      amount: amt,
      method: form.method,
      note: form.note.trim()
    };
    setFormOpen(false);
    confirmAction({
      title: payload.kind === 'income' ? 'Kirim yozuvini tasdiqlash' : 'Chiqim yozuvini tasdiqlash',
      description: 'Ushbu moliyaviy operatsiya kassa jurnaliga yozilsinmi?',
      summary: [
        { label: 'Filial', value: branchName(payload.branch) },
        { label: 'Turi · Kategoriya', value: `${payload.kind === 'income' ? 'Kirim' : 'Chiqim'} · ${payload.category}` },
        { label: 'Summa · Usul', value: `${fmt(payload.amount)} · ${payload.method}` }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: payload.kind === 'income' ? 'Qo‘lda kirim kiritildi' : 'Xarajat kiritildi',
      onConfirm: async () => {
        await api('entries', payload);
        await onRefresh();
      }
    });
  };

  const handleDelete = (entry) => {
    confirmAction({
      title: 'Moliyaviy yozuvni o‘chirish',
      description: 'Haqiqatan ham ushbu kirim-chiqim yozuvini o‘chirmoqchimisiz?',
      summary: [
        { label: 'Kategoriya', value: entry.category },
        { label: 'Summa', value: fmt(entry.amount) },
        { label: 'Filial', value: entry.branchLabel }
      ],
      danger: true,
      confirmLabel: 'O‘chirish',
      logAction: 'Kirim-chiqim yozuvi o‘chirildi',
      onConfirm: async () => {
        await api(`entries/${entry._id}`, {}, 'DELETE');
        await onRefresh();
      }
    });
  };

  const handleExport = () => {
    confirmAction({
      title: 'Kirim-chiqim hisobotini eksport qilish',
      description: 'Filtrlangan yozuvlar CSV fayl ko‘rinishida yuklab olinsinmi?',
      summary: [{ label: 'Yozuvlar soni', value: `${filtered.length} ta` }],
      confirmLabel: 'Yuklab olish',
      logAction: 'Kirim-chiqim CSV eksport qilindi',
      onConfirm: async () => {
        exportCsvSafe(
          'kirim_chiqim_hisobot.csv',
          ['Sana', 'Filial', 'Turi', 'Kategoriya', 'Usul', 'Summa', 'Izoh', 'Kvitansiya'],
          filtered.map((e) => [
            e.createdAt,
            e.branchLabel,
            e.kind === 'income' ? 'Kirim' : 'Chiqim',
            e.category,
            e.method || '',
            e.amount,
            e.note || '',
            e.receipt || ''
          ])
        );
      }
    });
  };

  const columns = [
    {
      key: 'createdAt',
      label: 'Sana',
      sortable: true,
      cellClass: 'font-mono tabular-nums text-xs text-slate-500',
      render: (e) => String(e.createdAt || '').slice(0, 10)
    },
    { key: 'branchLabel', label: 'Filial', sortable: true },
    {
      key: 'category',
      label: 'Turi / Kategoriya',
      sortable: true,
      render: (e) => (
        <span>
          <Badge tone={e.kind === 'income' ? 'success' : 'danger'}>
            {e.kind === 'income' ? 'Kirim' : 'Chiqim'}
          </Badge>
          <span className="mx-1.5 text-slate-400">·</span>
          <span>{e.category}</span>
        </span>
      )
    },
    { key: 'method', label: 'Usul', render: (e) => e.method || '—' },
    {
      key: 'note',
      label: 'Izoh / Kvitansiya',
      cellClass: 'text-xs text-slate-500 max-w-xs truncate',
      render: (e) => e.note || (e.receipt ? `Kvitansiya: ${e.receipt}` : '—')
    },
    {
      key: 'amount',
      label: 'Summa',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums font-medium',
      render: (e) => (
        <span className={e.kind === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
          {e.kind === 'income' ? '+' : '−'}
          {fmt(e.amount)}
        </span>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Jami kirim</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmt(income)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Jami chiqim</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-red-700 dark:text-red-400">
            {fmt(expense)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Sof pul oqimi</p>
          <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {fmt(income - expense)}
          </p>
        </Card>
      </div>

      <Card className="p-6 space-y-5">
        <SectionHeader
          title="Moliyaviy operatsiyalar jurnali"
          subtitle={`${filtered.length} ta yozuv`}
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" type="button" onClick={handleExport} disabled={!filtered.length}>
                <Download className="w-4 h-4" />
                <span>CSV eksport</span>
              </Button>
              <Button
                type="button"
                disabled={offline || !data.branches.length}
                onClick={() => {
                  setErrors({});
                  setForm({ ...EMPTY_ENTRY, branch: activeBranch || data.branches[0]?._id || '' });
                  setFormOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Yangi yozuv</span>
              </Button>
            </div>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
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

        <DataTable
          columns={columns}
          rows={filtered}
          onView={(e) => setViewEntry(e)}
          onDelete={handleDelete}
          emptyState={
            <EmptyState icon={Wallet} title="Yozuvlar topilmadi" description="Yangi kirim yoki chiqim yozuvini qo‘shing." />
          }
        />
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Qo‘lda kirim / chiqim kiritish">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="en-br"
              label="Filial"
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
            <Select
              id="en-kind"
              label="Operatsiya turi"
              value={form.kind}
              onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}
            >
              <option value="income">Kirim</option>
              <option value="expense">Chiqim</option>
            </Select>
          </div>
          <Input
            id="en-cat"
            label="Kategoriya"
            placeholder="Ijara, Kommunal, Homiylik..."
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            error={errors.category}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="en-amt"
              label="Summa (so‘m)"
              type="number"
              min="1"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              error={errors.amount}
            />
            <Select
              id="en-met"
              label="Usul"
              value={form.method}
              onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}
            >
              <option>Naqd</option>
              <option>Bank</option>
              <option>Karta</option>
            </Select>
          </div>
          <Input
            id="en-note"
            label="Izoh"
            placeholder="Qo‘shimcha ma’lumot"
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewEntry)} onClose={() => setViewEntry(null)} title="Operatsiya tafsilotlari" size="sm">
        {viewEntry && (
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Sana</dt>
              <dd className="font-mono tabular-nums">{new Date(viewEntry.createdAt).toLocaleString('uz-UZ')}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Filial</dt>
              <dd className="font-medium">{viewEntry.branchLabel}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Turi · Kategoriya</dt>
              <dd>
                {viewEntry.kind === 'income' ? 'Kirim' : 'Chiqim'} · {viewEntry.category}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Summa</dt>
              <dd className="font-mono tabular-nums font-semibold">{fmt(viewEntry.amount)}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">Izoh / Kvitansiya</dt>
              <dd className="text-right">{viewEntry.note || viewEntry.receipt || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}
