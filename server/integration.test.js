import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { createApp } from "./app.js";
import * as M from "./models.js";
import { reconcile } from "./core.js";
import { backup, restore } from "../scripts/backup.mjs";
import { randomBytes } from "node:crypto";
import { unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("P0: admin request takes effect only after Super Admin approval", async () => {
  const { branch, student } = await fixture();
  const role = await post("roles", {
    name: randomUUID(),
    permissions: [
      "tariffs.create",
      "students.update",
      "documents.update",
      "payments.reverse",
    ],
  });
  const loginName = "approval-" + randomUUID();
  await post("users", {
    login: loginName,
    password: "Synthetic-Password-Only",
    memberships: [{ branch, roles: [role._id], grants: [], denies: [] }],
  });
  const login = await request(
    "login",
    { login: loginName, password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  const approval = await post(
    "tariffs",
    {
      branch,
      name: "Tasdiq kutilgan tarif",
      residence: "commuter",
      amount: 3000000,
      start: "2027-01",
    },
    { cookie, status: 201 },
  );
  assert.equal(approval.state, "submitted");
  assert.equal(await M.Tariff.countDocuments({ branch }), 0);
  await post(
    "approvals/" + approval._id + "/approve",
    { branch },
    { cookie, status: 403 },
  );
  await post("approvals/" + approval._id + "/approve", { branch });
  await post("approvals/" + approval._id + "/approve", { branch });
  assert.equal(await M.Tariff.countDocuments({ branch }), 1);
  const discount = await post(
    "students/" + student._id,
    { branch, version: 0, discount: 100000 },
    { cookie, method: "PATCH" },
  );
  assert.equal((await M.Student.findById(student._id)).discount, 0);
  await post("approvals/" + discount._id + "/approve", { branch });
  assert.equal((await M.Student.findById(student._id)).discount, 100000);
  const stale = await post(
    "students/" + student._id,
    { branch, version: 1, discount: 200000 },
    { cookie, method: "PATCH" },
  );
  await post(
    "students/" + student._id,
    { branch, version: 1, name: "Yangi ism" },
    { method: "PATCH" },
  );
  await post(
    "approvals/" + stale._id + "/approve",
    { branch },
    { status: 409 },
  );
  const rejected = await post(
    "tariffs",
    {
      branch,
      name: "Rad tarif",
      residence: "boarding",
      amount: 9,
      start: "2027-01",
    },
    { cookie, status: 201 },
  );
  await post("approvals/" + rejected._id + "/reject", {
    branch,
    reason: "Sinov rad etish",
  });
  assert.equal(await M.Tariff.countDocuments({ branch }), 1);
});

test("API docs and CORS: standalone backend docs, allowed frontend origin and rejected origin", async () => {
  const docs = await fetch(base + "/api/docs/");
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/);
  const asset = await fetch(base + "/api/docs/swagger-ui-bundle.js");
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("content-type"), /javascript/);
  const preflight = await fetch(base + "/api/v1/pay", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:5173",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,idempotency-key",
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(
    preflight.headers.get("access-control-allow-origin"),
    "http://localhost:5173",
  );
  assert.equal(
    preflight.headers.get("access-control-allow-credentials"),
    "true",
  );
  const rejected = await fetch(base + "/api/v1/login", {
    method: "POST",
    headers: {
      Origin: "https://untrusted.example",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      login: "test-super",
      password: "Synthetic-Password-Only",
    }),
  });
  assert.equal(rejected.status, 403);
  const ownOrigin = await fetch(base + "/api/v1/login", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({
      login: "test-super",
      password: "Synthetic-Password-Only",
    }),
  });
  assert.equal(ownOrigin.status, 200);
  assert.match(ownOrigin.headers.get("set-cookie"), /HttpOnly/);
});

test("Branch soft delete: Super Admin only, preserved data, hidden lists, blocked writes and restore", async () => {
  const { branch, student, account } = await fixture();
  await post("bills", { branch, month: "2026-12" });
  const role = await post("roles", {
    name: randomUUID(),
    permissions: ["students.read", "groups.create", "branches.update"],
  });
  const user = await post("users", {
    login: randomUUID(),
    password: "Synthetic-Password-Only",
    memberships: [{ branch, roles: [role._id], grants: [], denies: [] }],
  });
  const login = await request(
    "login",
    { login: user.login, password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  await post(
    "branches/" + branch,
    {},
    { cookie, method: "DELETE", status: 403 },
  );
  await post("branches/" + branch + "/restore", {}, { cookie, status: 403 });
  await get("branches?includeDeleted=true", { cookie, status: 403 });
  const beforeStudent = (await M.Student.findById(student._id)).toObject(),
    beforeAccount = (await M.Account.findById(account._id)).toObject(),
    journalCount = await M.Journal.countDocuments({ branch });
  await post(
    "branches/" + branch,
    { billingEnabled: true },
    { method: "PATCH" },
  );
  await post("branches/" + branch, {}, { method: "DELETE" });
  await post("branches/" + branch, {}, { method: "DELETE" });
  assert.ok((await M.Branch.findById(branch)).deletedAt);
  assert.equal(
    (await get("branches")).some((b) => b._id === branch),
    false,
  );
  assert.equal((await get("branches", { cookie })).length, 0);
  assert.equal(
    (await get("branches?includeDeleted=true")).find((b) => b._id === branch)
      .deletedBy,
    (await M.User.findOne({ login: "test-super" }))._id.toString(),
  );
  for (const options of [{}, { cookie }])
    await get("students?branch=" + branch, { ...options, status: 403 });
  assert.equal((await get("students", { cookie })).length, 0);
  assert.equal(
    (await get("students")).some((s) => s.branch === branch),
    false,
  );
  await get("approvals?branch=" + branch, { cookie, status: 403 });
  await post("groups", { branch, name: "Must not write" }, { status: 403 });
  await post(
    "branches/" + branch,
    { name: "No edit" },
    { method: "PATCH", status: 409 },
  );
  await moneyPost(
    "entries",
    {
      branch,
      account: account._id,
      kind: "income",
      category: "No write",
      amount: 1,
    },
    { status: 403 },
  );
  assert.deepEqual(
    (await M.Student.findById(student._id)).toObject(),
    beforeStudent,
  );
  assert.deepEqual(
    (await M.Account.findById(account._id)).toObject(),
    beforeAccount,
  );
  assert.equal(await M.Journal.countDocuments({ branch }), journalCount);
  await post("branches/" + branch + "/restore", {});
  await post("branches/" + branch + "/restore", {});
  assert.equal(
    (await get("students?branch=" + branch, { cookie }))[0]._id,
    student._id,
  );
  assert.equal((await M.Branch.findById(branch)).billingEnabled, true);
  assert.equal((await reconcile(branch)).balanced, true);
  assert.equal(
    await M.Audit.countDocuments({ branch, action: "branches.delete" }),
    1,
  );
  assert.equal(
    await M.Audit.countDocuments({ branch, action: "branches.restore" }),
    1,
  );
});

test("T11: encrypted mongodump restores to isolated database and preserves ledger balances", async () => {
  const { branch, account } = await fixture();
  await moneyPost("entries", {
    branch,
    kind: "income",
    account: account._id,
    amount: 123456,
    category: "Backup sinov",
  });
  const key = randomBytes(32).toString("hex"),
    file = join(tmpdir(), "etirof-" + randomUUID() + ".enc"),
    target = "etirof_restore_" + Date.now();
  try {
    backup(db, file, key);
    restore(file, db, target, key);
    const restored = mongoose.connection.useDb(target);
    assert.equal(
      await restored.collection("accounts").countDocuments(),
      await M.Account.countDocuments(),
    );
    const a = await restored
      .collection("accounts")
      .findOne({ _id: new mongoose.Types.ObjectId(account._id) });
    const journals = await restored
      .collection("journals")
      .find({ branch: new mongoose.Types.ObjectId(branch) })
      .toArray();
    let ledger = 0n;
    for (const j of journals)
      for (const l of j.lines)
        if (l.account === account._id)
          ledger += BigInt(l.debit) - BigInt(l.credit);
    assert.equal(ledger, BigInt(a.balance));
    assert.throws(() => restore(file, db, "etirof_dev_v2", key));
    assert.throws(() =>
      restore(
        file,
        db,
        "etirof_restore_wrong",
        randomBytes(32).toString("hex"),
      ),
    );
    await restored.dropDatabase();
  } finally {
    unlinkSync(file);
  }
});

let server, base, admin;
const date = "2026-12-03";
const db = "etirof_test_" + Date.now();
async function request(
  path,
  body,
  { cookie = admin, status = 200, method = "POST", key } = {},
) {
  const response = await fetch(base + "/api/" + path, {
    method: body === undefined ? "GET" : method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify({ path, data }));
  return { data, response };
}
const get = async (path, options) =>
  (await request(path, undefined, options)).data;
const post = async (path, body, options) =>
  (await request(path, body, options)).data;
const moneyPost = (path, body, options = {}) =>
  post(
    path,
    { effectiveDate: date, ...body },
    { key: randomUUID(), ...options },
  );
async function fixture() {
  const b = await post(
    "branches",
    { name: "Sinov filial " + randomUUID(), code: randomUUID().slice(0, 20) },
    { status: 200 },
  );
  const branch = String(b._id);
  await post("groups", { branch, name: "5-A" }, { status: 201 });
  const student = await post(
    "students",
    { branch, name: "Sun’iy o‘quvchi", grade: "5-A", tariff: 2500000 },
    { status: 201 },
  );
  const account = await moneyPost("accounts", {
    branch,
    name: "Sinov kassa",
    kind: "cash",
    opening: 10000000,
  });
  return { branch, student, account };
}
before(async () => {
  await mongoose.connect(
    `mongodb://127.0.0.1:27017/${db}?replicaSet=rs0&directConnection=true`,
  );
  await M.initModels();
  await M.User.create({
    login: "test-super",
    hash: await bcrypt.hash("Synthetic-Password-Only", 4),
    role: "super",
  });
  server = createApp({ jwtSecret: "test-only-secret-".repeat(4) }).listen(
    0,
    "127.0.0.1",
  );
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  const { response } = await request(
    "login",
    { login: "test-super", password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  admin = response.headers.get("set-cookie").split(";")[0];
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("T01: real replica-set health, authentication, branch IDOR and deny precedence", async () => {
  assert.equal((await get("health")).ok, true);
  assert.equal((await get("v1/health")).ok, true);
  const contract = await get("v1/openapi.json");
  assert.equal(contract.openapi, "3.0.3");
  assert.ok(
    contract.paths["/pay"].post.parameters.some(
      (p) => p.name === "Idempotency-Key",
    ),
  );
  await get("students", { cookie: null, status: 401 });
  const a = await fixture(),
    b = await fixture();
  const role = await post("roles", {
    name: randomUUID(),
    permissions: [
      "students.read",
      "students.create",
      "students.update",
      "groups.read",
      "groups.create",
      "documents.update",
      "documents.read",
      "payments.create",
      "payments.read",
      "bills.read",
      "accounts.read",
      "reports.read",
    ],
  });
  await post("users", {
    login: "scoped-user",
    password: "Synthetic-Password-Only",
    memberships: [
      {
        branch: a.branch,
        roles: [role._id],
        grants: [],
        denies: ["students.update"],
      },
    ],
  });
  const login = await request(
    "login",
    { login: "scoped-user", password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  const students = await get("students", { cookie });
  assert.equal(students.length, 1);
  assert.equal(students[0].branch, a.branch);
  for (const resource of [
    "students",
    "groups",
    "bills",
    "accounts",
    "payments",
    "teachers",
    "charges",
    "entries",
    "salaries",
    "tariffs",
    "audit",
    "periods",
    "expenses",
    "transfers",
    "payroll-rules",
  ])
    await get(resource + "?branch=" + b.branch, { cookie, status: 403 });
  for (const resource of [
    "students",
    "groups",
    "teachers",
    "charges",
    "bills",
    "salaries",
    "pay",
    "salary-pay",
    "entries",
    "accounts",
    "expenses",
    "transfers",
    "cash-closures",
    "periods/close",
    "imports/preview",
  ])
    await post(
      resource,
      { branch: b.branch, type: "students" },
      { cookie, status: 403 },
    );
  await post(
    "students/" + a.student._id,
    { branch: a.branch, version: 0, name: "O‘zgartirilgan" },
    { cookie, method: "PATCH", status: 403 },
  );
  await post(
    "charges",
    {
      branch: a.branch,
      student: b.student._id,
      category: "Transport",
      amount: 1,
      start: "2026-12",
      recurring: true,
    },
    { status: 404 },
  );
  await moneyPost(
    "pay",
    {
      branch: a.branch,
      student: b.student._id,
      tenders: [{ account: a.account._id, method: "Naqd", amount: 100 }],
    },
    { cookie, status: 404 },
  );
  await post("branches/" + a.branch, { blocked: true }, { method: "PATCH" });
  await post(
    "groups",
    { branch: a.branch, name: "Bloklangan" },
    { cookie, status: 403 },
  );
  await post("branches/" + a.branch, { blocked: false }, { method: "PATCH" });
  await post(
    "roles/" + role._id,
    { name: role.name, permissions: [] },
    { method: "PATCH" },
  );
  await get("students?branch=" + a.branch, { cookie, status: 403 });
});

test("P0: allocated refund reopens debt once and preserves original receipt", async () => {
  const { branch, student, account } = await fixture();
  await post("bills", { branch, month: "2026-12" });
  const [bill] = await get("bills?branch=" + branch);
  const p = await moneyPost("pay", {
    branch,
    student: student._id,
    items: [{ id: bill._id, amount: 100000 }],
    tenders: [{ account: account._id, method: "Naqd", amount: 100000 }],
  });
  const key = randomUUID(),
    refund = {
      branch,
      account: account._id,
      amount: 40000,
      reason: "Qisman xizmat qaytarish",
      items: [{ id: bill._id, amount: 40000 }],
    };
  await moneyPost("payments/" + p.id + "/refund", refund, { key });
  await moneyPost("payments/" + p.id + "/refund", refund, { key });
  assert.equal((await M.Bill.findById(bill._id)).paid, 60000);
  assert.equal(await M.Refund.countDocuments({ branch }), 1);
  assert.equal((await M.Payment.findById(p.id)).allocations[0].amount, 100000);
  await moneyPost(
    "payments/" + p.id + "/refund",
    { ...refund, amount: 70000, items: [{ id: bill._id, amount: 70000 }] },
    { status: 409 },
  );
  assert.equal((await reconcile(branch)).balanced, true);
});

test("T02: XLSX mapping, leading zero certificates, duplicates, commit retry and transaction rollback", async () => {
  const { branch, student } = await fixture();
  const wb = new ExcelJS.Workbook(),
    ws = wb.addWorksheet("Sinov");
  ws.addRow(["Sinf nomi"]);
  ws.addRow(["6-A"]);
  const file = Buffer.from(await wb.xlsx.writeBuffer()).toString("base64");
  const preview = await post("imports/preview", {
    branch,
    type: "groups",
    file,
    mapping: { name: "Sinf nomi" },
  });
  assert.equal(preview.errors.length, 0);
  const result = await post("imports/" + preview._id + "/commit", { branch });
  assert.equal(result.count, 1);
  assert.equal(
    (await post("imports/" + preview._id + "/commit", { branch })).count,
    1,
  );
  const invalid = await post("imports/preview", {
    branch,
    type: "students",
    rows: [
      { name: "Yangi", grade: "6-A", tariff: 1 },
      { name: "Noto‘g‘ri", grade: "Noma’lum" },
    ],
  });
  assert.equal(invalid.errors.length, 1);
  await post("imports/" + invalid._id + "/commit", { branch }, { status: 409 });
  assert.equal(await M.Student.countDocuments({ branch }), 1);
  const duplicate = await post("imports/preview", {
    branch,
    type: "groups",
    rows: [{ name: "6-A" }],
  });
  assert.equal(duplicate.duplicates.length, 1);
  const cert = await post("imports/preview", {
    branch,
    type: "certificates",
    rows: [{ studentId: student._id, certificate: "00001234" }],
  });
  await post("imports/" + cert._id + "/commit", { branch });
  assert.equal((await M.Student.findById(student._id)).certificate, "00001234");
  const batch = await post("imports/preview", {
    branch,
    type: "groups",
    rows: [{ name: "Rollback-A" }, { name: "Rollback-B" }],
  });
  const original = M.Group.create;
  let calls = 0;
  M.Group.create = async function (...args) {
    if (++calls === 2) throw Error("Injected storage failure");
    return original.apply(this, args);
  };
  try {
    await post("imports/" + batch._id + "/commit", { branch }, { status: 422 });
  } finally {
    M.Group.create = original;
  }
  assert.equal(
    await M.Group.countDocuments({
      branch,
      name: { $in: ["Rollback-A", "Rollback-B"] },
    }),
    0,
  );
  assert.equal((await M.ImportBatch.findById(batch._id)).state, "preview");
});

test("T04–T06: 3.5m receipt, three allocations, one income, concurrency and idempotency", async () => {
  const { branch, student, account } = await fixture();
  for (const [category, amount] of [
    ["Yotoqxona", 800000],
    ["Transport", 200000],
  ])
    await post(
      "charges",
      {
        branch,
        student: student._id,
        category,
        amount,
        start: "2026-12",
        recurring: true,
      },
      { status: 201 },
    );
  assert.equal((await post("bills", { branch, month: "2026-12" })).count, 3);
  assert.equal((await post("bills", { branch, month: "2026-12" })).count, 0);
  const bills = await get("bills?branch=" + branch),
    items = bills.map((b) => ({ id: b._id, amount: b.amount }));
  assert.equal(
    items.reduce((a, i) => a + i.amount, 0),
    3500000,
  );
  const key = randomUUID(),
    body = {
      branch,
      student: student._id,
      items,
      tenders: [
        { account: account._id, method: "Naqd", amount: 3000000 },
        { account: account._id, method: "Bank", amount: 500000 },
      ],
    };
  const responses = await Promise.all([
    moneyPost("pay", body, { key }),
    moneyPost("pay", body, { key }),
  ]);
  assert.equal(responses[0].receipt, responses[1].receipt);
  assert.equal(responses[0].allocations.length, 3);
  assert.equal(await M.Entry.countDocuments({ branch, kind: "income" }), 1);
  assert.equal((await M.Account.findById(account._id)).balance, 13500000);
  await moneyPost(
    "pay",
    {
      ...body,
      tenders: [{ account: account._id, method: "Naqd", amount: 3500001 }],
    },
    { key, status: 409 },
  );
  await moneyPost("pay", body, { status: 409 });
  assert.equal((await reconcile(branch)).balanced, true);
  const receipt = await get(
    "payments/" + responses[0].id + "/receipt?branch=" + branch,
  );
  assert.equal(receipt.amount, 3500000);
  // Two distinct commands compete for the same remaining debt.
  await post("bills", { branch, month: "2027-01" });
  const next = await get("bills?branch=" + branch + "&month=2027-01");
  const payment = {
    branch,
    student: student._id,
    items: [{ id: next[0]._id, amount: next[0].amount }],
    tenders: [{ account: account._id, method: "Naqd", amount: next[0].amount }],
    effectiveDate: "2027-01-03",
  };
  const race = await Promise.all([
    fetch(base + "/api/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: admin,
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify(payment),
    }),
    fetch(base + "/api/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: admin,
        "Idempotency-Key": randomUUID(),
      },
      body: JSON.stringify(payment),
    }),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await reconcile(branch)).balanced, true);
});

test("T05: partial payment, advance consumption, refund, reversal and atomic failed payment", async () => {
  const { branch, student, account } = await fixture();
  await post("bills", { branch, month: "2026-12" });
  const [bill] = await get("bills?branch=" + branch);
  const payment = await moneyPost("pay", {
    branch,
    student: student._id,
    items: [{ id: bill._id, amount: 500000 }],
    tenders: [{ account: account._id, method: "Naqd", amount: 700000 }],
  });
  assert.equal((await M.Bill.findById(bill._id)).paid, 500000);
  assert.equal((await M.Student.findById(student._id)).advance, 200000);
  await moneyPost("payments/" + payment.id + "/refund", {
    branch,
    amount: 50000,
    account: account._id,
    reason: "Sinov qaytarish",
  });
  await moneyPost("advance/apply", {
    branch,
    student: student._id,
    items: [{ id: bill._id, amount: 150000 }],
  });
  assert.equal((await M.Student.findById(student._id)).advance, 0);
  await moneyPost(
    "payments/" + payment.id + "/reverse",
    { branch, reason: "Ishlatilgan avans" },
    { status: 409 },
  );
  const normal = await moneyPost("pay", {
    branch,
    student: student._id,
    items: [{ id: bill._id, amount: 100000 }],
    tenders: [{ account: account._id, method: "Naqd", amount: 100000 }],
  });
  await moneyPost("payments/" + normal.id + "/reverse", {
    branch,
    reason: "Sinov reversal",
  });
  assert.equal((await M.Bill.findById(bill._id)).paid, 650000);
  const before = (await M.Bill.findById(bill._id)).paid;
  await moneyPost(
    "pay",
    {
      branch,
      student: student._id,
      items: [{ id: bill._id, amount: 100 }],
      tenders: [
        {
          account: new mongoose.Types.ObjectId().toString(),
          method: "Naqd",
          amount: 100,
        },
      ],
    },
    { status: 409 },
  );
  assert.equal((await M.Bill.findById(bill._id)).paid, before);
  assert.equal((await reconcile(branch)).balanced, true);
});

test("T04/T07: boarding package snapshot, demo formula versions and salary paid once", async () => {
  const { branch, student, account } = await fixture();
  await post(
    "students/" + student._id,
    { branch, version: 0, tariffIncludesBoarding: true },
    { method: "PATCH" },
  );
  await post(
    "charges",
    {
      branch,
      student: student._id,
      category: "Yotoqxona",
      amount: 800000,
      start: "2026-12",
      recurring: true,
    },
    { status: 201 },
  );
  assert.equal((await post("bills", { branch, month: "2026-12" })).count, 1);
  const rule = await post(
    "payroll-rules",
    {
      branch,
      name: "Demo formula",
      mode: "tariff",
      start: "2026-12",
      additions: [{ name: "Ustama", kind: "amount", value: 300000 }],
    },
    { status: 201 },
  );
  const teacher = await post(
    "teachers",
    {
      branch,
      name: "Sun’iy o‘qituvchi",
      base: 4000000,
      hours: 12,
      norm: 18,
      rule: rule._id,
    },
    { status: 201 },
  );
  assert.equal((await post("salaries", { branch, month: "2026-12" })).count, 1);
  assert.equal((await post("salaries", { branch, month: "2026-12" })).count, 0);
  const [salary] = await get("salaries?branch=" + branch);
  assert.equal(salary.amount, 2966667);
  assert.equal(salary.snapshot.rule.demo, true);
  const key = randomUUID(),
    body = {
      branch,
      id: salary._id,
      account: account._id,
      amount: salary.amount,
    };
  assert.equal(salary.state, "draft");
  assert.equal(
    await M.Journal.countDocuments({ branch, source: "salary:" + salary._id }),
    0,
  );
  assert.equal((await reconcile(branch)).balanced, true);
  await moneyPost("salary-pay", body, { status: 409 });
  const approval = await post("salaries/" + salary._id + "/submit", { branch });
  await post(
    "approvals/" + approval._id + "/approve",
    { branch },
    { status: 409 },
  );
  const checker = await M.User.create({
    login: randomUUID(),
    hash: await bcrypt.hash("Synthetic-Password-Only", 4),
    role: "super",
  });
  const login = await request(
    "login",
    { login: checker.login, password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  await post("approvals/" + approval._id + "/approve", { branch }, { cookie });
  await post("approvals/" + approval._id + "/approve", { branch }, { cookie });
  assert.equal(
    await M.Journal.countDocuments({ branch, source: "salary:" + salary._id }),
    1,
  );
  await moneyPost("salary-pay", body, { key });
  await moneyPost("salary-pay", body, { key });
  assert.equal(
    await M.Entry.countDocuments({ branch, payroll: salary._id }),
    1,
  );
  await moneyPost("salary-pay", body, { status: 409 });
  assert.equal((await reconcile(branch)).balanced, true);
  assert.equal((await M.Salary.findById(salary._id)).state, "paid");
});

test("T06/T08/T11: maker-checker, no negative cash, transfers, period locks and exports", async () => {
  const { branch, account } = await fixture();
  const other = await moneyPost("accounts", {
    branch,
    name: "Bank",
    kind: "bank",
    opening: 0,
  });
  await moneyPost("transfers", {
    branch,
    from: account._id,
    to: other._id,
    amount: 1000,
  });
  assert.equal((await M.Account.findById(other._id)).balance, 1000);
  await moneyPost(
    "transfers",
    { branch, from: other._id, to: account._id, amount: 1001 },
    { status: 409 },
  );
  assert.equal((await M.Account.findById(other._id)).balance, 1000);
  const expense = await post(
    "expenses",
    {
      branch,
      account: account._id,
      category: "Sinov xarajat",
      amount: 100,
      effectiveDate: date,
    },
    { status: 201 },
  );
  await post(
    "expenses/" + expense._id + "/approve",
    { branch },
    { status: 409 },
  );
  const checker = await M.User.create({
    login: randomUUID(),
    hash: await bcrypt.hash("Synthetic-Password-Only", 4),
    role: "super",
  });
  const login = await request(
    "login",
    { login: checker.login, password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  await post("expenses/" + expense._id + "/approve", { branch }, { cookie });
  await moneyPost("expenses/" + expense._id + "/post", { branch });
  await post("periods/close", { branch, month: "2026-12" });
  await moneyPost(
    "entries",
    {
      branch,
      account: account._id,
      kind: "income",
      category: "Yopiq davr",
      amount: 1,
    },
    { status: 409 },
  );
  assert.equal((await reconcile(branch)).balanced, true);
  for (const format of ["xlsx", "pdf"]) {
    const r = await fetch(
      base + `/api/reports/export?branch=${branch}&format=${format}`,
      { headers: { Cookie: admin } },
    );
    assert.equal(r.status, 200);
    assert.ok((await r.arrayBuffer()).byteLength > 100);
  }
});

test("P0 payroll: branch scope, rejected request retry, closed period and partial payments", async () => {
  const { branch, account } = await fixture(),
    other = await fixture();
  await post(
    "teachers",
    { branch, name: "Payroll fixture", base: 1000, hours: 1, norm: 1 },
    { status: 201 },
  );
  await post("salaries", { branch, month: "2027-01" });
  const [salary] = await get("salaries?branch=" + branch);
  const role = await post("roles", {
    name: randomUUID(),
    permissions: ["salaries.create", "salaries.read", "salaries.approve"],
  });
  const user = await post("users", {
    login: randomUUID(),
    password: "Synthetic-Password-Only",
    memberships: [{ branch, roles: [role._id], grants: [], denies: [] }],
  });
  const login = await request(
    "login",
    { login: user.login, password: "Synthetic-Password-Only" },
    { cookie: null },
  );
  const cookie = login.response.headers.get("set-cookie").split(";")[0];
  await post(
    "salaries/" + salary._id + "/submit",
    { branch: other.branch },
    { cookie, status: 403 },
  );
  await post(
    "salaries/" + new mongoose.Types.ObjectId() + "/submit",
    { branch },
    { cookie, status: 404 },
  );
  const first = await post(
    "salaries/" + salary._id + "/submit",
    { branch },
    { cookie },
  );
  assert.equal(
    (await post("salaries/" + salary._id + "/submit", { branch }, { cookie }))
      ._id,
    first._id,
  );
  await post(
    "approvals/" + first._id + "/approve",
    { branch },
    { cookie, status: 403 },
  );
  await post("periods/close", { branch, month: "2027-01" }, { status: 409 });
  await post("approvals/" + first._id + "/reject", {
    branch,
    reason: "Qayta ko‘rib chiqing",
  });
  assert.equal((await M.Salary.findById(salary._id)).state, "draft");
  const second = await post(
    "salaries/" + salary._id + "/submit",
    { branch },
    { cookie },
  );
  assert.notEqual(second._id, first._id);
  await post("approvals/" + second._id + "/approve", { branch });
  assert.equal(
    (await M.Salary.findById(salary._id)).approvedBy.toString(),
    (await M.User.findOne({ login: "test-super" }))._id.toString(),
  );
  await moneyPost(
    "salary-pay",
    {
      branch,
      id: salary._id,
      account: account._id,
      amount: 400,
      effectiveDate: "2027-01-03",
    },
    { cookie },
  );
  assert.equal((await M.Salary.findById(salary._id)).state, "part_paid");
  await moneyPost(
    "salary-pay",
    {
      branch,
      id: salary._id,
      account: account._id,
      amount: 600,
      effectiveDate: "2027-01-03",
    },
    { cookie },
  );
  assert.equal((await M.Salary.findById(salary._id)).state, "paid");
  assert.equal((await reconcile(branch)).balanced, true);
  await post("salaries", { branch, month: "2027-02" });
  const [feb] = await get("salaries?branch=" + branch + "&month=2027-02");
  const pending = await post(
    "salaries/" + feb._id + "/submit",
    { branch },
    { cookie },
  );
  await M.Period.create({ branch, month: "2027-02", closed: true });
  await post(
    "approvals/" + pending._id + "/approve",
    { branch },
    { status: 409 },
  );
  assert.equal(
    await M.Journal.countDocuments({ branch, source: "salary:" + feb._id }),
    0,
  );
});
