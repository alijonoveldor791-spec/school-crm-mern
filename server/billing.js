import mongoose from "mongoose";
import {
  Student,
  Teacher,
  Tariff,
  Charge,
  Bill,
  Salary,
  PayrollRule,
  Payment,
  Entry,
  Journal,
} from "./models.js";
import { integer, net, payroll, sum } from "./finance.js";
import { demand, monthOf, dateOf, text, journal, moveAccount } from "./core.js";
export async function generateBills(branch, actor, month, session) {
  monthOf(month);
  let count = 0;
  for (const student of await Student.find({ branch, status: "active" })
    .session(session)
    .lean()) {
    const templates = await Tariff.find({
      branch,
      residence: student.residence,
      start: { $lte: month },
      $or: [{ end: "" }, { end: null }, { end: { $gte: month } }],
    })
      .sort({ start: -1, createdAt: -1 })
      .session(session)
      .lean();
    const template =
      templates.find((t) => t.grade === student.grade) ||
      templates.find((t) => !t.grade);
    demand(
      student.tariff !== undefined || template,
      student.name + ": asosiy tarif biriktirilmagan",
    );
    const includesBoarding =
      student.tariff !== undefined
        ? student.tariffIncludesBoarding
        : template?.includesBoarding;
    const base = {
      category: "Kontrakt",
      source: "base",
      amount: student.tariff ?? template.amount,
      discount: student.discount,
      percent: student.percent,
      benefit: student.benefit,
      tariff: template,
      includesBoarding,
    };
    const charges = await Charge.find({
      branch,
      student: student._id,
      start: { $lte: month },
      $or: [{ end: "" }, { end: null }, { end: { $gte: month } }],
    })
      .session(session)
      .lean();
    for (const c of [base, ...charges]) {
      if (
        c !== base &&
        ((!c.recurring && c.start !== month) ||
          (includesBoarding &&
            c.category.toLocaleLowerCase("uz").includes("yotoq")))
      )
        continue;
      const source = c.source || String(c._id);
      if (
        await Bill.exists({
          branch,
          student: student._id,
          month,
          source,
        }).session(session)
      )
        continue;
      const amount = net(c.amount, c.discount || 0, c.percent || 0);
      const [bill] = await Bill.create(
        [
          {
            branch,
            actor,
            student: student._id,
            month,
            source,
            category: c.category,
            amount,
            snapshot: c,
          },
        ],
        { session },
      );
      await journal(
        branch,
        actor,
        "bill:" + bill._id,
        month + "-01",
        [
          { account: "receivable", debit: amount },
          { account: "revenue", credit: amount },
        ],
        session,
      );
      count++;
    }
  }
  return { count };
}
export async function generateSalaries(branch, actor, month, session) {
  monthOf(month);
  let count = 0;
  for (const teacher of await Teacher.find({ branch, status: "active" })
    .session(session)
    .lean()) {
    if (
      await Salary.exists({ branch, teacher: teacher._id, month }).session(
        session,
      )
    )
      continue;
    let rule;
    if (teacher.rule)
      rule = await PayrollRule.findOne({
        _id: teacher.rule,
        branch,
        start: { $lte: month },
      })
        .session(session)
        .lean();
    demand(!teacher.rule || rule, teacher.name + ": formula davri noto‘g‘ri");
    rule ||= {
      name: "Demo tarif",
      version: 1,
      mode: "tariff",
      additions: [],
      deductions: [],
      demo: true,
    };
    const amount = payroll(teacher, rule);
    const [salary] = await Salary.create(
      [
        {
          branch,
          actor,
          teacher: teacher._id,
          month,
          amount,
          snapshot: { teacher, rule },
        },
      ],
      { session },
    );
    // Accrual is posted only after a separate Super Admin approval.
    count++;
  }
  return { count };
}
export const methods = [
  "Naqd",
  "Bank",
  "Karta",
  "Terminal",
  "Click",
  "Payme",
  "Uzum",
];
export async function allocate(branch, student, items, session) {
  demand(
    Array.isArray(items) &&
      items.length <= 100 &&
      new Set(items.map((i) => i.id)).size === items.length,
    "Hisoblar noto‘g‘ri",
  );
  const allocations = [];
  for (const item of items) {
    const amount = integer(item.amount, 1);
    const bill = await Bill.findOneAndUpdate(
      {
        _id: item.id,
        branch,
        student,
        $expr: { $gte: [{ $subtract: ["$amount", "$paid"] }, amount] },
      },
      { $inc: { paid: amount } },
      { session, new: true },
    );
    demand(bill, "Hisob qoldig‘i yoki filial noto‘g‘ri", 409);
    allocations.push({ bill: bill._id, amount });
  }
  return allocations;
}
export async function receivePayment(req, branch, session) {
  const { student, items = [], tenders } = req.body;
  const effectiveDate = dateOf(req.body.effectiveDate);
  demand(
    await Student.exists({ _id: student, branch }).session(session),
    "O‘quvchi topilmadi",
    404,
  );
  demand(
    Array.isArray(tenders) && tenders.length > 0 && tenders.length <= 10,
    "To‘lov usullarini kiriting",
  );
  const normalized = tenders.map((t) => {
    demand(methods.includes(t.method), "To‘lov usuli noto‘g‘ri");
    return {
      account: t.account,
      method: t.method,
      amount: integer(t.amount, 1),
    };
  });
  const amount = sum(normalized.map((t) => t.amount));
  const allocations = await allocate(branch, student, items, session);
  const allocated = sum(allocations.map((a) => a.amount));
  demand(amount >= allocated, "To‘lov summasi allocationdan kam");
  const advance = amount - allocated;
  const receipt = new mongoose.Types.ObjectId().toString();
  const [payment] = await Payment.create(
    [
      {
        branch,
        actor: req.user._id,
        student,
        amount,
        advance,
        tenders: normalized,
        allocations,
        effectiveDate,
        receipt,
      },
    ],
    { session },
  );
  for (const t of normalized)
    await moveAccount(branch, t.account, t.amount, session);
  if (advance) {
    const updated = await Student.updateOne(
      {
        _id: student,
        branch,
        advance: { $lte: Number.MAX_SAFE_INTEGER - advance },
      },
      { $inc: { advance } },
      { session },
    );
    demand(updated.modifiedCount === 1, "Avans limitdan oshdi");
  }
  await journal(
    branch,
    req.user._id,
    "payment:" + payment._id,
    effectiveDate,
    [
      ...normalized.map((t) => ({
        account: String(t.account),
        debit: t.amount,
      })),
      { account: "receivable", credit: allocated },
      { account: "advance", credit: advance },
    ],
    session,
  );
  // One receipt, one incoming entry, multiple embedded allocations and tenders.
  await Entry.create(
    [
      {
        branch,
        actor: req.user._id,
        kind: "income",
        category: "O‘quvchi to‘lovi",
        amount,
        method: normalized.length > 1 ? "Aralash" : normalized[0].method,
        payment: payment._id,
        receipt,
        effectiveDate,
      },
    ],
    { session },
  );
  return { id: payment._id, receipt, amount, advance, allocations };
}
export async function applyAdvance(req, branch, session) {
  const { student, items } = req.body;
  const allocations = await allocate(branch, student, items, session);
  const amount = sum(allocations.map((a) => a.amount));
  demand(amount > 0, "Hisob tanlang");
  const updated = await Student.updateOne(
    { _id: student, branch, advance: { $gte: amount } },
    { $inc: { advance: -amount } },
    { session },
  );
  demand(updated.modifiedCount === 1, "Avans yetarli emas", 409);
  // Consume source advances so refunds/reversals cannot return spent money.
  let left = amount;
  for (const payment of await Payment.find({
    branch,
    student,
    state: "posted",
    advance: { $gt: 0 },
  })
    .sort({ createdAt: 1 })
    .session(session)) {
    const consumed = Math.min(left, payment.advance);
    payment.advance -= consumed;
    await payment.save({ session });
    left -= consumed;
    if (!left) break;
  }
  demand(!left, "Avans manbasi mos emas", 409);
  const source = "advance:" + new mongoose.Types.ObjectId();
  await journal(
    branch,
    req.user._id,
    source,
    dateOf(req.body.effectiveDate),
    [
      { account: "advance", debit: amount },
      { account: "receivable", credit: amount },
    ],
    session,
  );
  return { amount, allocations };
}
export async function reversePayment(req, branch, session) {
  const payment = await Payment.findOne({
    _id: req.params.id,
    branch,
    state: "posted",
  }).session(session);
  demand(payment, "Faol to‘lov topilmadi", 409);
  demand(
    payment.refunded === 0 &&
      payment.advance ===
        payment.amount - sum(payment.allocations.map((a) => a.amount)),
    "Avans ishlatilgan yoki qaytarilgan; to‘liq reversal mumkin emas",
    409,
  );
  for (const allocation of payment.allocations) {
    const updated = await Bill.updateOne(
      { _id: allocation.bill, branch, paid: { $gte: allocation.amount } },
      { $inc: { paid: -allocation.amount } },
      { session },
    );
    demand(updated.modifiedCount === 1, "Allocation mos emas", 409);
  }
  if (payment.advance)
    demand(
      (
        await Student.updateOne(
          { _id: payment.student, branch, advance: { $gte: payment.advance } },
          { $inc: { advance: -payment.advance } },
          { session },
        )
      ).modifiedCount === 1,
      "Avans mos emas",
      409,
    );
  for (const t of payment.tenders)
    await moveAccount(branch, t.account, -t.amount, session);
  const original = await Journal.findOne({
    branch,
    source: "payment:" + payment._id,
  }).session(session);
  await journal(
    branch,
    req.user._id,
    "reversal:" + payment._id,
    dateOf(req.body.effectiveDate),
    original.lines.map((l) => ({
      account: l.account,
      debit: l.credit,
      credit: l.debit,
    })),
    session,
  );
  payment.state = "reversed";
  await payment.save({ session });
  await Entry.create(
    [
      {
        branch,
        actor: req.user._id,
        kind: "expense",
        category: "To‘lov reversal",
        amount: payment.amount,
        payment: payment._id,
        effectiveDate: req.body.effectiveDate,
        note: text(req.body.reason),
      },
    ],
    { session },
  );
  return { id: payment._id, state: "reversed" };
}
