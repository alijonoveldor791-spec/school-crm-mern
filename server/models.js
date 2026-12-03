import mongoose from "mongoose";
const { Schema } = mongoose;
const oid = Schema.Types.ObjectId;
const text = { type: String, trim: true, required: true };
const money = {
  type: Number,
  min: 0,
  validate: Number.isSafeInteger,
  default: 0,
};
const scoped = {
  branch: { type: oid, required: true, index: true },
  actor: oid,
};
function model(name, fields, indexes = []) {
  const schema = new Schema(fields, { timestamps: true, strict: "throw" });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.models[name] || mongoose.model(name, schema);
}
export const Branch = model(
  "Branch",
  {
    name: text,
    code: text,
    blocked: { type: Boolean, default: false },
    capacity: money,
    logo: String,
    billingEnabled: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: oid,
    lock: { type: Number, default: 0 },
  },
  [[{ code: 1 }, { unique: true }]],
);
export const Role = model("Role", { name: text, permissions: [String] }, [
  [{ name: 1 }, { unique: true }],
]);
export const User = model(
  "User",
  {
    login: text,
    hash: text,
    role: { type: String, enum: ["super", "branch"], default: "branch" },
    active: { type: Boolean, default: true },
    memberships: [
      { branch: oid, roles: [oid], grants: [String], denies: [String] },
    ],
    sessionVersion: { type: Number, default: 0 },
  },
  [[{ login: 1 }, { unique: true }]],
);
export const Group = model(
  "Group",
  {
    ...scoped,
    name: text,
    language: { type: String, default: "uz" },
    capacity: money,
  },
  [[{ branch: 1, name: 1 }, { unique: true }]],
);
export const Student = model(
  "Student",
  {
    ...scoped,
    name: text,
    grade: text,
    birth: String,
    certificate: { type: String, default: "" },
    externalId: String,
    residence: {
      type: String,
      enum: ["commuter", "boarding"],
      default: "commuter",
    },
    tariff: { ...money, default: undefined },
    tariffIncludesBoarding: Boolean,
    discount: money,
    percent: money,
    benefit: String,
    address: String,
    phone: String,
    guardian: String,
    gender: String,
    status: {
      type: String,
      enum: ["active", "paused", "archived"],
      default: "active",
    },
    advance: money,
    version: { type: Number, default: 0 },
  },
  [
    [
      { branch: 1, certificate: 1 },
      { unique: true, partialFilterExpression: { certificate: { $gt: "" } } },
    ],
    [
      { branch: 1, externalId: 1 },
      { unique: true, partialFilterExpression: { externalId: { $gt: "" } } },
    ],
  ],
);
export const Teacher = model(
  "Teacher",
  {
    ...scoped,
    name: text,
    externalId: String,
    position: String,
    qualification: String,
    base: money,
    hours: money,
    norm: { ...money, default: 1, min: 1 },
    days: money,
    bonus: money,
    deduction: money,
    rule: oid,
    status: { type: String, default: "active" },
  },
  [
    [
      { branch: 1, externalId: 1 },
      { unique: true, partialFilterExpression: { externalId: { $gt: "" } } },
    ],
  ],
);
export const Tariff = model("Tariff", {
  ...scoped,
  name: text,
  residence: { type: String, enum: ["commuter", "boarding"], required: true },
  grade: String,
  amount: money,
  includesBoarding: Boolean,
  start: text,
  end: String,
});
export const Charge = model("Charge", {
  ...scoped,
  student: { type: oid, required: true },
  category: text,
  amount: money,
  discount: money,
  percent: money,
  benefit: String,
  start: text,
  end: String,
  recurring: Boolean,
});
export const Bill = model(
  "Bill",
  {
    ...scoped,
    student: oid,
    month: text,
    category: text,
    source: text,
    amount: money,
    paid: money,
    snapshot: Schema.Types.Mixed,
  },
  [[{ branch: 1, student: 1, month: 1, source: 1 }, { unique: true }]],
);
export const PayrollRule = model(
  "PayrollRule",
  {
    ...scoped,
    name: text,
    version: { type: Number, required: true },
    mode: {
      type: String,
      enum: ["fixed", "hourly", "daily", "tariff"],
      required: true,
    },
    additions: [
      {
        name: text,
        kind: { type: String, enum: ["amount", "percent"] },
        value: money,
      },
    ],
    deductions: [
      {
        name: text,
        kind: { type: String, enum: ["amount", "percent"] },
        value: money,
      },
    ],
    start: text,
    demo: { type: Boolean, default: true },
  },
  [[{ branch: 1, name: 1, version: 1 }, { unique: true }]],
);
export const Salary = model(
  "Salary",
  {
    ...scoped,
    teacher: oid,
    month: text,
    amount: money,
    paid: money,
    snapshot: Schema.Types.Mixed,
    state: {
      type: String,
      enum: ["draft", "submitted", "approved", "part_paid", "paid"],
      default: "draft",
    },
    approvedBy: oid,
    approvedAt: Date,
  },
  [[{ branch: 1, teacher: 1, month: 1 }, { unique: true }]],
);
export const Account = model("Account", {
  ...scoped,
  name: text,
  kind: { type: String, enum: ["cash", "bank"], required: true },
  balance: money,
});
export const Payment = model("Payment", {
  ...scoped,
  student: oid,
  amount: money,
  advance: money,
  refunded: money,
  state: { type: String, enum: ["posted", "reversed"], default: "posted" },
  tenders: [{ account: oid, method: String, amount: money }],
  allocations: [{ bill: oid, amount: money }],
  effectiveDate: text,
  receipt: text,
});
export const Entry = model("Entry", {
  ...scoped,
  kind: { type: String, enum: ["income", "expense"], required: true },
  category: text,
  amount: money,
  method: String,
  note: String,
  account: oid,
  payment: oid,
  payroll: oid,
  receipt: String,
  effectiveDate: text,
});
export const Journal = model(
  "Journal",
  {
    ...scoped,
    source: text,
    effectiveDate: text,
    lines: [{ account: text, debit: money, credit: money }],
  },
  [[{ branch: 1, source: 1 }, { unique: true }]],
);
export const Expense = model("Expense", {
  ...scoped,
  category: text,
  amount: money,
  account: oid,
  note: String,
  effectiveDate: text,
  state: {
    type: String,
    enum: ["submitted", "approved", "posted", "rejected"],
    default: "submitted",
  },
  approvedBy: oid,
});
export const Transfer = model("Transfer", {
  ...scoped,
  from: oid,
  to: oid,
  amount: money,
  effectiveDate: text,
});
export const Period = model(
  "Period",
  { ...scoped, month: text, closed: { type: Boolean, default: false } },
  [[{ branch: 1, month: 1 }, { unique: true }]],
);
export const CashClosure = model("CashClosure", {
  ...scoped,
  account: oid,
  effectiveDate: text,
  expected: money,
  counted: money,
  difference: Number,
  reason: String,
});
export const Audit = model("Audit", {
  ...scoped,
  action: text,
  target: String,
  details: Schema.Types.Mixed,
});
export const Command = model(
  "Command",
  { ...scoped, key: text, hash: text, result: Schema.Types.Mixed },
  [[{ branch: 1, key: 1 }, { unique: true }]],
);
export const ImportBatch = model("ImportBatch", {
  ...scoped,
  type: text,
  rows: [Schema.Types.Mixed],
  rowErrors: [Schema.Types.Mixed],
  duplicates: [Schema.Types.Mixed],
  state: { type: String, default: "preview" },
  result: Schema.Types.Mixed,
});
export const Approval = model("Approval", {
  ...scoped,
  action: text,
  target: String,
  payload: Schema.Types.Mixed,
  state: {
    type: String,
    enum: ["submitted", "approved", "rejected"],
    default: "submitted",
  },
  approvedBy: oid,
  reason: String,
  result: Schema.Types.Mixed,
});
export const Refund = model("Refund", {
  ...scoped,
  payment: oid,
  account: oid,
  amount: money,
  advance: money,
  allocations: [{ bill: oid, amount: money }],
  effectiveDate: text,
  reason: text,
});
export const models = {
  Refund,
  Branch,
  Role,
  User,
  Group,
  Student,
  Teacher,
  Tariff,
  Charge,
  Bill,
  PayrollRule,
  Salary,
  Account,
  Payment,
  Entry,
  Journal,
  Expense,
  Transfer,
  Period,
  CashClosure,
  Audit,
  Command,
  ImportBatch,
  Approval,
};
export async function initModels() {
  await Promise.all(Object.values(models).map((m) => m.init()));
}
