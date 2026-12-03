import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Plus, Printer, Receipt } from 'lucide-react';
import { Modal, useFeedback } from '../context/FeedbackContext';
import {
  AlertBanner,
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
import { api, currentMonth, fmt } from '../utils/api';

const METHODS = ['Naqd', 'Terminal', 'Karta', 'Bank', 'Click', 'Payme', 'Uzum'];

export default function PaymentsPage({
  data,
  activeBranch,
  preselectedStudent,
  onClearPreselected,
  onRefresh,
  offline
}) {
  const { confirmAction, notify } = useFeedback();
  const [subTab, setSubTab] = useState('wizard');
  const [payBranch, setPayBranch] = useState(activeBranch || '');
  const [payer, setPayer] = useState('');
  const [selected, setSelected] = useState({});
  const [method, setMethod] = useState('Naqd');
  const [receiptInfo, setReceiptInfo] = useState(null);
  const [billFilter, setBillFilter] = useState('unpaid');

  const [billModal, setBillModal] = useState(false);
  const [billForm, setBillForm] = useState({ branch: activeBranch || '', month: currentMonth() });

  const [chargeModal, setChargeModal] = useState(false);
  const [chargeForm, setChargeForm] = useState({
    branch: activeBranch || '',
    student: '',
    category: '',
    amount: '',
    discount: '0',
    start: currentMonth(),
    end: '',
    recurring: 'true'
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (activeBranch) {
      setPayBranch(activeBranch);
      setBillForm((f) => ({ ...f, branch: activeBranch }));
      setChargeForm((f) => ({ ...f, branch: activeBranch }));
    }
  }, [activeBranch]);

  useEffect(() => {
    if (preselectedStudent) {
      setSubTab('wizard');
      setPayBranch(preselectedStudent.branch);
      setPayer(preselectedStudent._id);
      setSelected({});
      onClearPreselected();
    }
  }, [preselectedStudent, onClearPreselected]);

  const branchStudents = useMemo(
    () => data.students.filter((s) => !payBranch || s.branch === payBranch),
    [data.students, payBranch]
  );

  const chargeBranchStudents = useMemo(
    () => data.students.filter((s) => !chargeForm.branch || s.branch === chargeForm.branch),
    [data.students, chargeForm.branch]
  );

  const openBills = useMemo(
    () => data.bills.filter((b) => b.student === payer && b.amount > b.paid),
    [data.bills, payer]
  );

  const totalSelected = useMemo(
    () => Object.values(selected).reduce((a, b) => a + Number(b || 0), 0),
    [selected]
  );

  const studentName = (id) => data.students.find((s) => s._id === id)?.name || '—';
  const branchName = (id) => data.branches.find((b) => b._id === id)?.name || '—';
  const selectedStudentObj = data.students.find((s) => s._id === payer);

  const filteredBills = useMemo(() => {
    const scoped = activeBranch ? data.bills.filter((b) => b.branch === activeBranch) : data.bills;
    const mapped = scoped.map((b) => ({
      ...b,
      studentLabel: studentName(b.student),
      remaining: Math.max(0, b.amount - b.paid)
    }));
    if (billFilter === 'unpaid') return mapped.filter((b) => b.remaining > 0);
    if (billFilter === 'paid') return mapped.filter((b) => b.remaining === 0);
    return mapped;
  }, [data.bills, data.students, activeBranch, billFilter]);

  const scopedCharges = useMemo(
    () =>
      (activeBranch ? data.charges.filter((c) => c.branch === activeBranch) : data.charges).map((c) => ({
        ...c,
        studentLabel: studentName(c.student)
      })),
    [data.charges, data.students, activeBranch]
  );

  const toggleBill = (bill, checked) => {
    setSelected((old) => {
      const next = { ...old };
      if (checked) next[bill._id] = bill.amount - bill.paid;
      else delete next[bill._id];
      return next;
    });
  };

  const selectAllBills = () => {
    const all = {};
    openBills.forEach((b) => {
      all[b._id] = b.amount - b.paid;
    });
    setSelected(all);
  };

  const handlePayClick = (e) => {
    e.preventDefault();
    if (!Object.keys(selected).length || totalSelected <= 0 || offline) return;
    const items = Object.entries(selected).map(([id, amount]) => ({ id, amount: Number(amount) }));
    const invalid = items.find((i) => !Number.isSafeInteger(i.amount) || i.amount <= 0);
    if (invalid) {
      notify({ type: 'error', title: 'Summa noto‘g‘ri', message: 'Har bir tanlangan hisob summasi musbat butun son bo‘lishi kerak.' });
      return;
    }

    confirmAction({
      title: 'To‘lovni tasdiqlash',
      description: 'Tanlangan hisoblar bo‘yicha yagona kvitansiya rasmiylashtirilsinmi?',
      summary: [
        { label: 'O‘quvchi', value: selectedStudentObj?.name || '—' },
        { label: 'Hisoblar soni', value: `${items.length} ta` },
        { label: 'To‘lov usuli', value: method },
        { label: 'Jami summa', value: fmt(totalSelected) }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'To‘lov qabul qilindi',
      onConfirm: async () => {
        const res = await api('pay', { branch: payBranch, student: payer, method, items });
        const snapshot = items.map((item) => {
          const b = openBills.find((x) => x._id === item.id);
          return { category: b?.category || 'To‘lov', month: b?.month || '', amount: item.amount };
        });
        setReceiptInfo({
          receipt: res.receipt,
          student: selectedStudentObj?.name || '—',
          method,
          total: totalSelected,
          items: snapshot,
          date: new Date().toLocaleString('uz-UZ')
        });
        setSelected({});
        await onRefresh();
      }
    });
  };

  const handleBillSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!billForm.branch) errs.branch = 'Filialni tanlang';
    if (!billForm.month) errs.month = 'Oyni tanlang';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setBillModal(false);
    confirmAction({
      title: 'Oylik hisob-fakturalarni yaratish',
      description: 'Tanlangan oy uchun barcha o‘quvchilarga hisob ochilsinmi (mavjudlari takrorlanmaydi)?',
      summary: [
        { label: 'Filial', value: branchName(billForm.branch) },
        { label: 'Oy', value: billForm.month }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Oylik hisob yaratildi',
      onConfirm: async () => {
        await api('bills', billForm);
        await onRefresh();
      }
    });
  };

  const handleChargeSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!chargeForm.branch) errs.branch = 'Filialni tanlang';
    if (!chargeForm.student) errs.student = 'O‘quvchini tanlang';
    if (!chargeForm.category.trim()) errs.category = 'Kategoriya kiriting';
    const amt = Number(chargeForm.amount);
    const disc = Number(chargeForm.discount || 0);
    if (!Number.isSafeInteger(amt) || amt < 0) errs.amount = 'Summa butun musbat son bo‘lsin';
    if (!Number.isSafeInteger(disc) || disc < 0) errs.discount = 'Chegirma butun musbat son bo‘lsin';
    if (!chargeForm.start) errs.start = 'Boshlanish oyini tanlang';
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }
    setChargeModal(false);
    const stName = studentName(chargeForm.student);
    confirmAction({
      title: 'Qo‘shimcha to‘lov biriktirish',
      description: 'Ushbu individual qo‘shimcha to‘lovni saqlashni tasdiqlaysizmi?',
      summary: [
        { label: 'O‘quvchi', value: stName },
        { label: 'Turi', value: `${chargeForm.category.trim()} (${chargeForm.recurring === 'true' ? 'Har oy' : 'Bir martalik'})` },
        { label: 'Summa / Chegirma', value: `${fmt(amt)} / −${fmt(disc)}` }
      ],
      confirmLabel: 'Tasdiqlash',
      logAction: 'Qo‘shimcha to‘lov biriktirildi',
      onConfirm: async () => {
        await api('charges', {
          branch: chargeForm.branch,
          student: chargeForm.student,
          category: chargeForm.category.trim(),
          amount: amt,
          discount: disc,
          start: chargeForm.start,
          end: chargeForm.end || undefined,
          recurring: chargeForm.recurring === 'true'
        });
        await onRefresh();
      }
    });
  };

  const billColumns = [
    { key: 'studentLabel', label: 'O‘quvchi', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    { key: 'month', label: 'Oy', sortable: true, cellClass: 'font-mono tabular-nums text-xs' },
    { key: 'category', label: 'Kategoriya', sortable: true },
    { key: 'amount', label: 'Hisob', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums', render: (b) => fmt(b.amount) },
    {
      key: 'paid',
      label: 'To‘langan',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums text-emerald-700 dark:text-emerald-400',
      render: (b) => fmt(b.paid)
    },
    {
      key: 'remaining',
      label: 'Qoldiq',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums font-semibold',
      render: (b) => (
        <Badge tone={b.remaining > 0 ? 'danger' : 'success'}>
          {b.remaining > 0 ? fmt(b.remaining) : 'To‘langan'}
        </Badge>
      )
    }
  ];

  const chargeColumns = [
    { key: 'studentLabel', label: 'O‘quvchi', sortable: true, cellClass: 'font-medium text-slate-900 dark:text-white' },
    {
      key: 'category',
      label: 'Turi',
      sortable: true,
      render: (c) => `${c.category} · ${c.recurring ? 'Har oy' : 'Bir martalik'}`
    },
    {
      key: 'start',
      label: 'Davr',
      cellClass: 'font-mono tabular-nums text-xs text-slate-500',
      render: (c) => `${c.start}${c.end ? ` → ${c.end}` : ''}`
    },
    { key: 'amount', label: 'Summa', sortable: true, align: 'right', cellClass: 'font-mono tabular-nums', render: (c) => fmt(c.amount) },
    {
      key: 'discount',
      label: 'Chegirma',
      sortable: true,
      align: 'right',
      cellClass: 'font-mono tabular-nums text-emerald-700 dark:text-emerald-400',
      render: (c) => fmt(c.discount)
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: 'wizard', label: 'To‘lov qabul qilish' },
            { value: 'bills', label: `Hisob-fakturalar (${data.bills.length})` },
            { value: 'charges', label: `Qo‘shimcha to‘lovlar (${data.charges.length})` }
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            type="button"
            disabled={offline || !data.branches.length}
            onClick={() => {
              setErrors({});
              setBillForm({ branch: activeBranch || data.branches[0]?._id || '', month: currentMonth() });
              setBillModal(true);
            }}
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Oy hisobini yaratish</span>
          </Button>
          <Button
            variant="secondary"
            type="button"
            disabled={offline || !data.branches.length}
            onClick={() => {
              setErrors({});
              setChargeForm({
                branch: activeBranch || data.branches[0]?._id || '',
                student: '',
                category: '',
                amount: '',
                discount: '0',
                start: currentMonth(),
                end: '',
                recurring: 'true'
              });
              setChargeModal(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>Qo‘shimcha to‘lov</span>
          </Button>
        </div>
      </div>

      {subTab === 'wizard' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 p-6 space-y-5">
            <SectionHeader
              title="Birlashtirilgan to‘lov qabul qilish"
              subtitle="Bir o‘quvchining bir nechta ochiq hisoblarini tanlab, bitta kvitansiya bilan kiriting"
              action={
                openBills.length > 0 && (
                  <Button variant="secondary" type="button" onClick={selectAllBills}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Barchasini belgilash</span>
                  </Button>
                )
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                id="pay-branch"
                label="1. Filial"
                value={payBranch}
                onChange={(e) => {
                  setPayBranch(e.target.value);
                  setPayer('');
                  setSelected({});
                }}
              >
                <option value="">Filial tanlang</option>
                {data.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select
                id="pay-student"
                label="2. O‘quvchi"
                disabled={!payBranch}
                value={payer}
                onChange={(e) => {
                  setPayer(e.target.value);
                  setSelected({});
                }}
              >
                <option value="">O‘quvchini tanlang</option>
                {branchStudents.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.grade})
                  </option>
                ))}
              </Select>
            </div>

            {payer ? (
              openBills.length ? (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                  {openBills.map((b) => {
                    const remaining = b.amount - b.paid;
                    const checked = b._id in selected;
                    return (
                      <div
                        key={b._id}
                        className={`p-3.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                          checked ? 'bg-navy-50/50 dark:bg-navy-900/40' : ''
                        }`}
                      >
                        <label className="flex items-center gap-3 cursor-pointer min-w-0 flex-1">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => toggleBill(b, e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-navy focus:ring-navy"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {b.category}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              {b.month} · Qoldiq: {fmt(remaining)}
                            </p>
                          </div>
                        </label>
                        {checked && (
                          <input
                            type="number"
                            min="1"
                            max={remaining}
                            required
                            value={selected[b._id]}
                            onChange={(e) => setSelected((old) => ({ ...old, [b._id]: e.target.value }))}
                            className={`${inputCls} w-44 font-mono tabular-nums text-right`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  title="Ochiq qarzdor hisoblar yo‘q"
                  description="Barcha hisoblar to‘langan yoki oylik hisob yaratilmagan."
                />
              )
            ) : (
              <EmptyState
                icon={Receipt}
                title="O‘quvchini tanlang"
                description="Ochiq hisob-fakturalarni ko‘rish uchun filial va o‘quvchini tanlang."
              />
            )}
          </Card>

          <Card className="lg:col-span-4 p-6 flex flex-col justify-between space-y-5">
            <div>
              <SectionHeader title="3. Kvitansiya xulosasi" subtitle="Tasdiqlash oynasi orqali saqlanadi" />

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">O‘quvchi</dt>
                  <dd className="font-medium text-right truncate">{selectedStudentObj?.name || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Tanlangan hisoblar</dt>
                  <dd className="font-mono tabular-nums font-medium">{Object.keys(selected).length} ta</dd>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2 items-baseline">
                  <dt className="font-medium">Jami summa</dt>
                  <dd className="text-xl font-bold font-mono tabular-nums text-navy dark:text-gold">
                    {fmt(totalSelected)}
                  </dd>
                </div>
              </dl>

              <div className="mt-5">
                <Select label="To‘lov usuli" value={method} onChange={(e) => setMethod(e.target.value)}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <form onSubmit={handlePayClick} className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="submit"
                disabled={!Object.keys(selected).length || totalSelected <= 0 || offline}
                className="w-full"
              >
                <Receipt className="w-4 h-4" />
                <span>To‘lovni tasdiqlash</span>
              </Button>
            </form>
          </Card>
        </div>
      )}

      {subTab === 'bills' && (
        <Card className="p-6 space-y-5">
          <SectionHeader
            title="Hisob-fakturalar ro‘yxati"
            subtitle={`${filteredBills.length} ta hisob`}
            action={
              <SegmentedControl
                value={billFilter}
                onChange={setBillFilter}
                options={[
                  { value: 'unpaid', label: 'Qarzdor' },
                  { value: 'paid', label: 'To‘langan' },
                  { value: 'all', label: 'Barchasi' }
                ]}
              />
            }
          />
          <DataTable
            columns={billColumns}
            rows={filteredBills}
            emptyState={<EmptyState title="Hisoblar topilmadi" description="Oy hisobini yaratish tugmasini bosing." />}
          />
        </Card>
      )}

      {subTab === 'charges' && (
        <Card className="p-6 space-y-5">
          <SectionHeader title="Biriktirilgan qo‘shimcha to‘lovlar" subtitle={`${scopedCharges.length} ta yozuv`} />
          <DataTable
            columns={chargeColumns}
            rows={scopedCharges}
            emptyState={
              <EmptyState title="Qo‘shimcha to‘lovlar yo‘q" description="Yotoqxona yoki transport to‘lovini qo‘shing." />
            }
          />
        </Card>
      )}

      <Modal open={billModal} onClose={() => setBillModal(false)} title="Oylik hisob yaratish" size="sm">
        <form onSubmit={handleBillSubmit} className="space-y-4">
          <Select
            id="bill-branch"
            label="Filial"
            value={billForm.branch}
            onChange={(e) => setBillForm((f) => ({ ...f, branch: e.target.value }))}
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
            id="bill-month"
            label="Oy"
            type="month"
            value={billForm.month}
            onChange={(e) => setBillForm((f) => ({ ...f, month: e.target.value }))}
            error={errors.month}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setBillModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={chargeModal} onClose={() => setChargeModal(false)} title="Qo‘shimcha to‘lov biriktirish">
        <form onSubmit={handleChargeSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              id="ch-branch"
              label="Filial"
              value={chargeForm.branch}
              onChange={(e) => setChargeForm((f) => ({ ...f, branch: e.target.value, student: '' }))}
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
              id="ch-student"
              label="O‘quvchi"
              value={chargeForm.student}
              onChange={(e) => setChargeForm((f) => ({ ...f, student: e.target.value }))}
              error={errors.student}
            >
              <option value="">O‘quvchi tanlang</option>
              {chargeBranchStudents.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.grade})
                </option>
              ))}
            </Select>
          </div>

          <Input
            id="ch-cat"
            label="Kategoriya"
            placeholder="Yotoqxona, Transport, Ovqat..."
            value={chargeForm.category}
            onChange={(e) => setChargeForm((f) => ({ ...f, category: e.target.value }))}
            error={errors.category}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="ch-amt"
              label="Summa (so‘m)"
              type="number"
              min="0"
              value={chargeForm.amount}
              onChange={(e) => setChargeForm((f) => ({ ...f, amount: e.target.value }))}
              error={errors.amount}
            />
            <Input
              id="ch-disc"
              label="Chegirma (so‘m)"
              type="number"
              min="0"
              value={chargeForm.discount}
              onChange={(e) => setChargeForm((f) => ({ ...f, discount: e.target.value }))}
              error={errors.discount}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              id="ch-start"
              label="Boshlanish oyi"
              type="month"
              value={chargeForm.start}
              onChange={(e) => setChargeForm((f) => ({ ...f, start: e.target.value }))}
              error={errors.start}
            />
            <Input
              id="ch-end"
              label="Tugash (ixtiyoriy)"
              type="month"
              value={chargeForm.end}
              onChange={(e) => setChargeForm((f) => ({ ...f, end: e.target.value }))}
            />
            <Select
              id="ch-rec"
              label="Davriylik"
              value={chargeForm.recurring}
              onChange={(e) => setChargeForm((f) => ({ ...f, recurring: e.target.value }))}
            >
              <option value="true">Har oy</option>
              <option value="false">Bir martalik</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" type="button" onClick={() => setChargeModal(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(receiptInfo)} onClose={() => setReceiptInfo(null)} title="To‘lov kvitansiyasi">
        {receiptInfo && (
          <div className="space-y-4">
            <AlertBanner type="success" message="To‘lov muvaffaqiyatli qabul qilindi." />
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2 text-xs text-slate-500">
                <span>Kvitansiya raqami</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">{receiptInfo.receipt}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">O‘quvchi</span>
                <span className="font-semibold">{receiptInfo.student}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Usul · Sana</span>
                <span>
                  {receiptInfo.method} · {receiptInfo.date}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                {receiptInfo.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span>
                      {it.month} · {it.category}
                    </span>
                    <span className="font-mono tabular-nums">{fmt(it.amount)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between font-semibold">
                <span>Jami to‘landi</span>
                <span className="font-mono tabular-nums text-navy dark:text-gold">{fmt(receiptInfo.total)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 no-print">
              <Button variant="secondary" type="button" onClick={() => window.print()}>
                <Printer className="w-4 h-4" />
                <span>Chop etish</span>
              </Button>
              <Button type="button" onClick={() => setReceiptInfo(null)}>
                Yopish
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
