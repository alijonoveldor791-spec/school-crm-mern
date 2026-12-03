import mongoose from "mongoose";
import { createHash } from "node:crypto";
import {
  Branch,
  Role,
  Audit,
  Command,
  Period,
  Journal,
  Account,
  Bill,
  Student,
  Salary,
} from "./models.js";
import { integer, sum } from "./finance.js";
export const resources = [
  "branches",
  "users",
  "roles",
  "groups",
  "students",
  "documents",
  "teachers",
  "tariffs",
  "charges",
  "bills",
  "payments",
  "accounts",
  "entries",
  "expenses",
  "transfers",
  "salaries",
  "payroll-rules",
  "reports",
  "periods",
  "audit",
  "imports",
  "approvals",
];
export const permissions = resources.flatMap((r) =>
  ["read", "create", "update", "approve", "reverse", "export"].map(
    (a) => `${r}.${a}`,
  ),
);
export class AppError extends Error {
  constructor(message, status = 422, code = "VALIDATION", details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}
export const demand = (condition, message, status = 422) => {
  if (!condition) throw new AppError(message, status);
};
export const text = (v, max = 200) => {
  demand(
    typeof v === "string" && v.trim() && v.trim().length <= max,
    "Matn noto‘g‘ri",
  );
  return v.trim();
};
export const objectId = (v) => {
  demand(typeof v === "string" && /^[a-f0-9]{24}$/i.test(v), "ID noto‘g‘ri");
  return v;
};
export const monthOf = (v) => {
  demand(
    typeof v === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(v),
    "Oy noto‘g‘ri",
  );
  return v;
};
export const dateOf = (v) => {
  demand(
    typeof v === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(v) &&
      !isNaN(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    "Sana noto‘g‘ri",
  );
  return v;
};
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export async function allowed(user, branch, permission) {
  if (user.role === "super") return true;
  const membership = user.memberships.find(
    (m) => String(m.branch) === String(branch),
  );
  if (!membership || membership.denies.includes(permission)) return false;
  const roles = await Role.find({ _id: { $in: membership.roles } }).lean();
  return (
    membership.grants.includes(permission) ||
    roles.some((r) => r.permissions.includes(permission))
  );
}
export async function branchFor(req, permission, write = false) {
  demand(
    !req.body?.branch ||
      !req.query.branch ||
      req.body.branch === req.query.branch,
    "Filial parametrlari bir xil bo‘lsin",
    403,
  );
  const branch = req.body?.branch || req.query.branch;
  objectId(branch);
  demand(
    await allowed(req.user, branch, permission),
    "Bu filial yoki amalga ruxsat yo‘q",
    403,
  );
  const found = await Branch.findById(branch);
  demand(found, "Filial topilmadi", 404);
  demand(!found.deletedAt, "Filial o‘chirilgan. Avval uni tiklang.", 403);
  demand(!write || !found.blocked, "Filial bloklangan", 403);
  return branch;
}
export async function audit(
  branch,
  actor,
  action,
  target,
  session,
  details = {},
) {
  await Audit.create(
    [
      {
        branch,
        actor,
        action,
        target: String(target),
        details: redact(details),
      },
    ],
    { session },
  );
}
export async function lockBranch(branch, session, date) {
  demand(
    await Branch.findOneAndUpdate(
      { _id: branch, blocked: false, deletedAt: null },
      { $inc: { lock: 1 } },
      { session },
    ),
    "Filial bloklangan",
    403,
  );
  if (date)
    demand(
      !(await Period.exists({
        branch,
        month: monthOf(date.slice(0, 7)),
        closed: true,
      }).session(session)),
      "Davr yopilgan",
      409,
    );
}
export function redact(value) {
  if (value == null || typeof value !== "object") return value;
  const plain = JSON.parse(JSON.stringify(value));
  if (Array.isArray(plain)) return plain.map(redact);
  return Object.fromEntries(
    Object.entries(plain).map(([key, v]) => [
      key,
      /certificate|password|secret|hash|phone|address|guardian|birth|name|login/i.test(
        key,
      )
        ? "[yashirilgan]"
        : redact(v),
    ]),
  );
}
export async function transaction(branch, actor, action, fn, date) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      await lockBranch(branch, session, date);
      result = await fn(session);
      await audit(
        branch,
        actor,
        action,
        result?._id || result?.id || branch,
        session,
        { after: redact(result) },
      );
    });
    return result;
  } finally {
    await session.endSession();
  }
}
export async function command(req, branch, action, fn) {
  const key = req.get("Idempotency-Key");
  demand(
    typeof key === "string" && /^[\w-]{8,128}$/.test(key),
    "Idempotency-Key kerak",
  );
  const canonical = (value) =>
    value && typeof value === "object"
      ? Array.isArray(value)
        ? value.map(canonical)
        : Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((k) => [k, canonical(value[k])]),
          )
      : value;
  const hash = createHash("sha256")
    .update(
      JSON.stringify(
        canonical({ action, actor: String(req.user._id), body: req.body }),
      ),
    )
    .digest("hex");
  const previous = await Command.findOne({ branch, key }).lean();
  if (previous) {
    demand(
      previous.hash === hash,
      "Kalit boshqa operatsiyada ishlatilgan",
      409,
    );
    return previous.result;
  }
  return transaction(
    branch,
    req.user._id,
    action,
    async (session) => {
      const existing = await Command.findOne({ branch, key }).session(session);
      if (existing) {
        demand(
          existing.hash === hash,
          "Kalit boshqa operatsiyada ishlatilgan",
          409,
        );
        return existing.result;
      }
      const result = JSON.parse(JSON.stringify(await fn(session)));
      await Command.create(
        [{ branch, actor: req.user._id, key, hash, result }],
        { session },
      );
      return result;
    },
    req.body.effectiveDate,
  );
}
export async function journal(
  branch,
  actor,
  source,
  effectiveDate,
  lines,
  session,
) {
  demand(
    sum(lines.map((l) => l.debit || 0)) ===
      sum(lines.map((l) => l.credit || 0)),
    "Ledger teng emas",
    409,
  );
  for (const line of lines) {
    integer(line.debit || 0);
    integer(line.credit || 0);
    demand(!(line.debit && line.credit), "Ledger qatori noto‘g‘ri");
  }
  return (
    await Journal.create([{ branch, actor, source, effectiveDate, lines }], {
      session,
    })
  )[0];
}
export async function moveAccount(branch, account, delta, session) {
  objectId(String(account));
  const match = { _id: account, branch };
  if (delta < 0) match.balance = { $gte: -delta };
  else match.balance = { $lte: Number.MAX_SAFE_INTEGER - delta };
  demand(
    await Account.findOneAndUpdate(
      match,
      { $inc: { balance: delta } },
      { session, new: true },
    ),
    "Kassa qoldig‘i yoki filial noto‘g‘ri",
    409,
  );
}
export async function reconcile(branch, session) {
  const journals = await Journal.find({ branch })
    .session(session || null)
    .lean();
  const balances = new Map();
  let balanced = true;
  for (const j of journals) {
    if (sum(j.lines.map((l) => l.debit)) !== sum(j.lines.map((l) => l.credit)))
      balanced = false;
    for (const l of j.lines)
      balances.set(
        l.account,
        (balances.get(l.account) || 0n) + BigInt(l.debit) - BigInt(l.credit),
      );
  }
  const accounts = await Account.find({ branch })
    .session(session || null)
    .lean();
  const rows = accounts.map((a) => ({
    id: a._id,
    name: a.name,
    balance: a.balance,
    ledger: Number(balances.get(String(a._id)) || 0n),
    matches: BigInt(a.balance) === (balances.get(String(a._id)) || 0n),
  }));
  const bills = await Bill.find({ branch })
      .session(session || null)
      .lean(),
    students = await Student.find({ branch })
      .session(session || null)
      .lean(),
    salaries = await Salary.find({
      branch,
      state: { $nin: ["draft", "submitted"] },
    })
      .session(session || null)
      .lean();
  const controls = [
    {
      account: "receivable",
      expected: sum(bills.map((b) => b.amount - b.paid)),
      ledger: Number(balances.get("receivable") || 0n),
    },
    {
      account: "advance",
      expected: sum(students.map((s) => s.advance)),
      ledger: -Number(balances.get("advance") || 0n),
    },
    {
      account: "payroll-payable",
      expected: sum(salaries.map((s) => s.amount - s.paid)),
      ledger: -Number(balances.get("payroll-payable") || 0n),
    },
  ].map((c) => ({ ...c, matches: c.expected === c.ledger }));
  return {
    balanced:
      balanced &&
      rows.every((r) => r.matches) &&
      controls.every((c) => c.matches),
    accounts: rows,
    controls,
    journals: journals.length,
  };
}
