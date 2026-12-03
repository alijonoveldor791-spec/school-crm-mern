import mongoose from "mongoose";
import { Payment, Student, Bill, Entry, models } from "./models.js";
import { integer, sum } from "./finance.js";
import { demand, dateOf, text, moveAccount, journal } from "./core.js";
export async function refundPayment(req, branch, session) {
  const amount = integer(req.body.amount, 1),
    effectiveDate = dateOf(req.body.effectiveDate),
    reason = text(req.body.reason);
  const payment = await Payment.findOne({
    _id: req.params.id,
    branch,
    state: "posted",
  }).session(session);
  demand(payment, "To‘lov topilmadi", 409);
  const previous = await models.Refund.find({ branch, payment: payment._id })
    .session(session)
    .lean();
  const account = req.body.account,
    received = sum(
      payment.tenders
        .filter((t) => String(t.account) === account)
        .map((t) => t.amount),
    ),
    returned = sum(
      previous
        .filter((r) => String(r.account) === account)
        .map((r) => r.amount),
    );
  demand(
    received - returned >= amount,
    "Asl to‘lov hisobidagi qaytariladigan summa yetarli emas",
    409,
  );
  const items = req.body.items || [];
  demand(
    Array.isArray(items) &&
      items.length <= 100 &&
      new Set(items.map((x) => x.id)).size === items.length,
    "Qaytarish hisoblari noto‘g‘ri",
  );
  const allocations = [];
  for (const item of items) {
    const value = integer(item.amount, 1),
      original = payment.allocations.find((a) => String(a.bill) === item.id);
    const refunded = sum(
      previous.flatMap((r) =>
        r.allocations
          .filter((a) => String(a.bill) === item.id)
          .map((a) => a.amount),
      ),
    );
    demand(
      original && original.amount - refunded >= value,
      "Asl allocation qoldig‘i yetarli emas",
      409,
    );
    demand(
      (
        await Bill.updateOne(
          {
            _id: item.id,
            branch,
            student: payment.student,
            paid: { $gte: value },
          },
          { $inc: { paid: -value } },
          { session },
        )
      ).modifiedCount === 1,
      "Hisob qoldig‘i mos emas",
      409,
    );
    allocations.push({ bill: item.id, amount: value });
  }
  const allocated = sum(allocations.map((a) => a.amount)),
    advance = amount - allocated;
  demand(
    advance >= 0 && payment.advance >= advance,
    "Qaytariladigan avans yetarli emas",
    409,
  );
  if (advance)
    demand(
      (
        await Student.updateOne(
          { _id: payment.student, branch, advance: { $gte: advance } },
          { $inc: { advance: -advance } },
          { session },
        )
      ).modifiedCount === 1,
      "Avans yetarli emas",
      409,
    );
  payment.advance -= advance;
  payment.refunded = sum([payment.refunded, amount]);
  await payment.save({ session });
  await moveAccount(branch, account, -amount, session);
  const [refund] = await models.Refund.create(
    [
      {
        branch,
        actor: req.user._id,
        payment: payment._id,
        account,
        amount,
        advance,
        allocations,
        effectiveDate,
        reason,
      },
    ],
    { session },
  );
  await journal(
    branch,
    req.user._id,
    "refund:" + refund._id,
    effectiveDate,
    [
      { account: "advance", debit: advance },
      { account: "receivable", debit: allocated },
      { account, credit: amount },
    ],
    session,
  );
  await Entry.create(
    [
      {
        branch,
        actor: req.user._id,
        kind: "expense",
        category: "To‘lov qaytarish",
        amount,
        payment: payment._id,
        account,
        effectiveDate,
        note: reason,
      },
    ],
    { session },
  );
  return { id: refund._id, amount, allocations };
}
