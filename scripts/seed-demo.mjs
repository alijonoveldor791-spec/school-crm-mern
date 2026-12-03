import dotenv from "dotenv";
import { appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { permissions, today } from "../server/core.js";
const envFile = new URL("../server/.env", import.meta.url);
dotenv.config({ path: envFile });
if (
  process.env.NODE_ENV === "production" ||
  !process.env.MONGO_URI?.includes("/etirof_dev_")
)
  throw Error("Demo seed faqat etirof_dev_ bazaga ruxsat");
const base = "http://127.0.0.1:" + (process.env.PORT || 4000) + "/api/";
let cookie;
async function api(path, body, key) {
  const res = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error);
  if (res.headers.get("set-cookie"))
    cookie = res.headers.get("set-cookie").split(";")[0];
  return result;
}
await api("login", {
  login: process.env.ADMIN_LOGIN || "admin",
  password: process.env.ADMIN_PASSWORD,
});
let b = (await api("branches")).find((x) => x.code === "DEMO-01");
b ||= await api("branches", {
  name: "Demo · Markaziy filial",
  code: "DEMO-01",
  capacity: 300,
});
const branch = b._id,
  month = today().slice(0, 7),
  scoped = (path) => api(path + "?branch=" + branch),
  post = (path, data, key) => api(path, { ...data, branch }, key);
let role = (await api("roles")).find((r) => r.name === "Demo · Filial admini");
role ||= await api("roles", {
  name: "Demo · Filial admini",
  permissions: permissions.filter(
    (p) =>
      !["users", "roles", "branches", "approvals"].includes(p.split(".")[0]) &&
      p !== "expenses.approve",
  ),
});
if (!(await api("users")).some((u) => u.login === "demo.admin")) {
  const password =
    process.env.DEMO_PASSWORD || randomBytes(18).toString("base64url");
  if (!process.env.DEMO_PASSWORD)
    appendFileSync(envFile, `\nDEMO_PASSWORD=${password}\n`);
  await api("users", {
    login: "demo.admin",
    password,
    memberships: [{ branch, roles: [role._id], grants: [], denies: [] }],
  });
}
if (!(await scoped("groups")).some((g) => g.name === "5-A"))
  await post("groups", { name: "5-A", language: "uz", capacity: 25 });
for (const [residence, amount, includesBoarding] of [
  ["commuter", 2500000, false],
  ["boarding", 3300000, true],
]) {
  if (!(await scoped("tariffs")).some((t) => t.residence === residence))
    await post("tariffs", {
      name:
        residence === "commuter" ? "Demo qatnovchi" : "Demo yotoqxona paketi",
      residence,
      amount,
      includesBoarding,
      start: month,
    });
}
for (let i = 1; i <= 2; i++)
  if (!(await scoped("students")).some((s) => s.externalId === "DEMO-S" + i))
    await post("students", {
      name: "Demo O‘quvchi 0" + i,
      externalId: "DEMO-S" + i,
      grade: "5-A",
      residence: i === 1 ? "commuter" : "boarding",
      ...(i === 2 ? { tariff: 2500000 } : {}),
    });
const students = await scoped("students");
for (const student of students.filter((s) =>
  s.externalId?.startsWith("DEMO-S"),
)) {
  for (const [category, amount] of [
    ["Transport", 200000],
    ...(student.residence === "boarding" ? [["Yotoqxona", 800000]] : []),
  ])
    if (
      !(await scoped("charges")).some(
        (c) => c.student === student._id && c.category === category,
      )
    )
      await post("charges", {
        student: student._id,
        category,
        amount,
        start: month,
        recurring: true,
      });
}
if (!(await scoped("accounts")).some((a) => a.name === "Demo naqd kassa"))
  await post(
    "accounts",
    {
      name: "Demo naqd kassa",
      kind: "cash",
      opening: 10000000,
      effectiveDate: today(),
    },
    "demo-opening-cash-v1",
  );
if (!(await scoped("teachers")).some((t) => t.externalId === "DEMO-T1"))
  await post("teachers", {
    name: "Demo O‘qituvchi 01",
    externalId: "DEMO-T1",
    position: "O‘qituvchi",
    qualification: "Demo",
    base: 4000000,
    hours: 12,
    norm: 18,
    bonus: 300000,
    deduction: 0,
  });
await post("bills", { month });
await post("salaries", { month });
console.log(
  "Sun’iy demo ma’lumotlar tayyor. Login: demo.admin. Parol server/.env ichidagi DEMO_PASSWORD maydonida.",
);
