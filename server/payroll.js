import { Salary, Approval, Period, Journal } from "./models.js";
import { demand, journal } from "./core.js";
export async function submitSalary(branch, actor, id, session) {
  const salary = await Salary.findOne({ _id: id, branch }).session(session);
  demand(salary, "Maosh hisobi topilmadi", 404);
  if (salary.state === "submitted") {
    const existing = await Approval.findOne({
      branch,
      target: String(id),
      action: "salaries.approve",
      state: "submitted",
    }).session(session);
    demand(existing, "Tasdiqlash so‘rovi topilmadi", 409);
    return existing;
  }
  demand(
    salary.state === "draft" && salary.paid === 0,
    "Faqat qoralama hisob yuboriladi",
    409,
  );
  demand(
    !(await Period.exists({
      branch,
      month: salary.month,
      closed: true,
    }).session(session)),
    "Davr yopilgan",
    409,
  );
  salary.state = "submitted";
  await salary.save({ session });
  return (
    await Approval.create(
      [
        {
          branch,
          actor,
          action: "salaries.approve",
          target: String(id),
          payload: {
            month: salary.month,
            amount: salary.amount,
            teacher: String(salary.teacher),
            snapshot: salary.snapshot,
          },
        },
      ],
      { session },
    )
  )[0];
}
export async function approveSalary(approval, actor, session) {
  const salary = await Salary.findOne({
    _id: approval.target,
    branch: approval.branch,
    state: "submitted",
  }).session(session);
  demand(salary, "Tasdiq kutayotgan maosh topilmadi", 409);
  demand(
    salary.amount === approval.payload.amount &&
      salary.month === approval.payload.month,
    "Hisob parametrlari o‘zgargan",
    409,
  );
  demand(
    !(await Period.exists({
      branch: salary.branch,
      month: salary.month,
      closed: true,
    }).session(session)),
    "Davr yopilgan",
    409,
  );
  demand(
    !(await Journal.exists({
      branch: salary.branch,
      source: "salary:" + salary._id,
    }).session(session)),
    "Maosh allaqachon ledgerga yozilgan",
    409,
  );
  await journal(
    salary.branch,
    actor,
    "salary:" + salary._id,
    salary.month + "-01",
    [
      { account: "payroll-expense", debit: salary.amount },
      { account: "payroll-payable", credit: salary.amount },
    ],
    session,
  );
  salary.state = salary.amount === 0 ? "paid" : "approved";
  salary.approvedBy = actor;
  salary.approvedAt = new Date();
  await salary.save({ session });
  return salary;
}
