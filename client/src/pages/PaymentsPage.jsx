import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Check, Plus, Printer, Receipt } from 'lucide-react';
import {
  AlertBanner,
  EmptyState,
  Modal,
  SectionHeader,
  SegmentedControl,
  Surface,
  btnPrimary,
  btnSecondary,
  inputCls
} from '../components/ui/Primitives';
import { api, currentMonth, fmt } from '../utils/api';

const METHODS = ['Naqd', 'Terminal', 'Karta', 'Bank', 'Click', 'Payme', 'Uzum'];

export default function PaymentsPage({ data, activeBranch, preselectedStudent, onClearPreselected, onRefresh, submitForm, onError, offline }) {
  const [subTab, setSubTab] = useState('wizard');
  const [payBranch, setPayBranch] = useState(activeBranch || '');
  const [payer, setPayer] = useState('');
  const [selected, setSelected] = useState({});
  const [method, setMethod] = useState('Naqd');
  const [busy, setBusy] = useState(false);
  const [receiptInfo, setReceiptInfo] = useState(null);
  const [billFilter, setBillFilter] = useState('unpaid');
  const [chargeBranch, setChargeBranch] = useState(activeBranch || '');

  useEffect(() => {
    if (activeBranch) {
      setPayBranch(activeBranch);
      setChargeBranch(activeBranch);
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
    () => data.students.filter((s) => !chargeBranch || s.branch === chargeBranch),
    [data.students, chargeBranch]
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
  const selectedStudentObj = data.students.find((s) => s._id === payer);

  const filteredBills = useMemo(() => {
    const scoped = activeBranch ? data.bills.filter((b) => b.branch === activeBranch) : data.bills;
    if (billFilter === 'unpaid') return scoped.filter((b) => b.amount > b.paid);
    if (billFilter === 'paid') return scoped.filter((b) => b.paid >= b.amount);
    return scoped;
  }, [data.bills, activeBranch, billFilter]);

  const scopedCharges = useMemo(
    () => (activeBranch ? data.charges.filter((c) => c.branch === activeBranch) : data.charges),
    [data.charges, activeBranch]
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

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (!Object.keys(selected).length || busy || offline) return;
    setBusy(true);
    onError('');
    try {
      const items = Object.entries(selected).map(([id, amount]) => ({ id, amount: Number(amount) }));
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
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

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
      </div>

      {subTab === 'wizard' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Surface className="lg:col-span-8 p-6 space-y-5">
            <SectionHeader
              title="Birlashtirilgan to‘lov qabul qilish"
              subtitle="Bir o‘quvchining bir nechta ochiq hisoblarini tanlab, bitta kvitansiya bilan kiriting"
              action={
                openBills.length > 0 && (
                  <button type="button" onClick={selectAllBills} className={btnSecondary}>
                    <Check className="w-3.5 h-3.5" />
                    <span>Barchasini belgilash</span>
                  </button>
                )
              }
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">1. Filial</label>
                <select
                  value={payBranch}
                  onChange={(e) => {
                    setPayBranch(e.target.value);
                    setPayer('');
                    setSelected({});
                  }}
                  className={inputCls}
                >
                  <option value="">Filial tanlang</option>
                  {data.branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  2. O‘quvchi
                </label>
                <select
                  value={payer}
                  onChange={(e) => {
                    setPayer(e.target.value);
                    setSelected({});
                  }}
                  disabled={!payBranch}
                  className={inputCls}
                >
                  <option value="">O‘quvchini tanlang</option>
                  {branchStudents.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.grade})
                    </option>
                  ))}
                </select>
              </div>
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
                  description="Ushbu o‘quvchining barcha yaratilgan hisoblari to‘langan yoki joriy oy hisobi hali yaratilmagan."
                />
              )
            ) : (
              <EmptyState
                icon={Receipt}
                title="O‘quvchini tanlang"
                description="Ochiq hisob-fakturalar ro‘yxatini ko‘rish uchun filial va o‘quvchini tanlang."
              />
            )}
          </Surface>

          <Surface className="lg:col-span-4 p-6 flex flex-col justify-between space-y-5">
            <div>
              <SectionHeader title="3. Kvitansiya xulosasi" subtitle="To‘lov usulini tanlang va tasdiqlang" />

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">O‘quvchi</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 text-right truncate">
                    {selectedStudentObj?.name || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Tanlangan hisoblar</dt>
                  <dd className="font-mono tabular-nums font-medium">{Object.keys(selected).length} ta</dd>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between gap-2 items-baseline">
                  <dt className="font-medium text-slate-700 dark:text-slate-300">Jami summa</dt>
                  <dd className="text-xl font-bold font-mono tabular-nums text-navy dark:text-gold">
                    {fmt(totalSelected)}
                  </dd>
                </div>
              </dl>

              <div className="mt-5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  To‘lov usuli
                </label>
                <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <form onSubmit={handlePaySubmit} className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={!Object.keys(selected).length || totalSelected <= 0 || busy || offline}
                className={`${btnPrimary} w-full`}
              >
                <Receipt className="w-4 h-4" />
                <span>{busy ? 'Saqlanmoqda...' : 'To‘lovni tasdiqlash'}</span>
              </button>
            </form>
          </Surface>
        </div>
      )}

      {subTab === 'bills' && (
        <div className="space-y-6">
          <Surface className="p-6">
            <SectionHeader
              title="Oylik hisob-fakturalar yaratish"
              subtitle="Tanlangan oy uchun barcha o‘quvchilarga kontrakt va faol qo‘shimcha to‘lovlar bo‘yicha hisob ochadi (dublikatsiz)"
            />
            <form onSubmit={(e) => submitForm(e, 'bills')} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <CalendarPlus className="w-4 h-4" />
                <span>Oy hisobini yaratish</span>
              </button>
            </form>
          </Surface>

          <Surface className="p-6">
            <SectionHeader
              title="Hisob-fakturalar ro‘yxati"
              subtitle={`${filteredBills.length} ta yozuv`}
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
            {filteredBills.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 text-left">O‘quvchi</th>
                      <th className="py-2.5 px-4 text-left">Oy</th>
                      <th className="py-2.5 px-4 text-left">Kategoriya</th>
                      <th className="py-2.5 px-4 text-right">Hisob</th>
                      <th className="py-2.5 px-4 text-right">To‘langan</th>
                      <th className="py-2.5 pl-4 text-right">Qoldiq</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredBills.map((b) => {
                      const rem = Math.max(0, b.amount - b.paid);
                      return (
                        <tr key={b._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                          <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {studentName(b.student)}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                            {b.month}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {b.category}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmt(b.amount)}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {fmt(b.paid)}
                          </td>
                          <td
                            className={`py-2.5 pl-4 text-right font-mono tabular-nums font-medium ${
                              rem > 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-400'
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
              <EmptyState title="Hisoblar topilmadi" description="Tanlangan filtr bo‘yicha hisob-fakturalar yo‘q." />
            )}
          </Surface>
        </div>
      )}

      {subTab === 'charges' && (
        <div className="space-y-6">
          <Surface className="p-6">
            <SectionHeader
              title="Individual qo‘shimcha to‘lov biriktirish"
              subtitle="Yotoqxona, transport, ovqat yoki to‘garak to‘lovlari (chegirma bilan)"
            />
            <form onSubmit={(e) => submitForm(e, 'charges')} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                name="branch"
                value={chargeBranch}
                onChange={(e) => setChargeBranch(e.target.value)}
                required
                className={inputCls}
              >
                <option value="">Filial tanlang</option>
                {data.branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select name="student" required className={inputCls}>
                <option value="">O‘quvchi tanlang</option>
                {chargeBranchStudents.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.grade})
                  </option>
                ))}
              </select>
              <input name="category" placeholder="Kategoriya (masalan, Yotoqxona)" required className={inputCls} />
              <input name="amount" type="number" min="0" placeholder="Summa (so‘m)" required className={inputCls} />
              <input name="discount" type="number" min="0" defaultValue="0" placeholder="Chegirma (so‘m)" required className={inputCls} />
              <input name="start" type="month" defaultValue={currentMonth()} required className={inputCls} />
              <input name="end" type="month" placeholder="Tugash oyi (ixtiyoriy)" className={inputCls} />
              <div className="flex gap-2">
                <select name="recurring" className={inputCls}>
                  <option value="true">Har oy</option>
                  <option value="false">Bir martalik</option>
                </select>
                <button type="submit" disabled={offline || !data.branches.length} className={btnPrimary}>
                  <Plus className="w-4 h-4" />
                  <span>Saqlash</span>
                </button>
              </div>
            </form>
          </Surface>

          <Surface className="p-6">
            <SectionHeader title="Biriktirilgan qo‘shimcha to‘lovlar" subtitle={`${scopedCharges.length} ta yozuv`} />
            {scopedCharges.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 text-left">O‘quvchi</th>
                      <th className="py-2.5 px-4 text-left">Turi</th>
                      <th className="py-2.5 px-4 text-left">Davr</th>
                      <th className="py-2.5 px-4 text-right">Summa</th>
                      <th className="py-2.5 pl-4 text-right">Chegirma</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {scopedCharges.map((c) => (
                      <tr key={c._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {studentName(c.student)}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {c.category} · {c.recurring ? 'Har oy' : 'Bir martalik'}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {c.start}
                          {c.end ? ` → ${c.end}` : ''}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">{fmt(c.amount)}</td>
                        <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {fmt(c.discount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="Qo‘shimcha to‘lovlar yo‘q" description="Yotoqxona yoki transport to‘lovini yuqoridan qo‘shing." />
            )}
          </Surface>
        </div>
      )}

      <Modal open={Boolean(receiptInfo)} onClose={() => setReceiptInfo(null)} title="To‘lov kvitansiyasi">
        {receiptInfo && (
          <div className="space-y-4">
            <AlertBanner type="success" message="To‘lov muvaffaqiyatli qabul qilindi." />
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Kvitansiya raqami</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">{receiptInfo.receipt}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">O‘quvchi</span>
                <span className="font-semibold">{receiptInfo.student}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Usul · Sana</span>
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
              <button type="button" onClick={() => window.print()} className={btnSecondary}>
                <Printer className="w-4 h-4" />
                <span>Chop etish</span>
              </button>
              <button type="button" onClick={() => setReceiptInfo(null)} className={btnPrimary}>
                Yopish
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
