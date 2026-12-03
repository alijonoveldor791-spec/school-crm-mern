import { writeFileSync } from "node:fs";
const paths = {};
function operation(path, method, summary, body = "Command") {
  paths[path] ||= {};
  const op = (paths[path][method] = {
    summary,
    tags: [
      {
        login: "Kirish va sessiya",
        logout: "Kirish va sessiya",
        me: "Kirish va sessiya",
        health: "Tizim",
        pay: "To‘lovlar",
        advance: "To‘lovlar",
        payments: "To‘lovlar",
        "salary-pay": "Ish haqi",
        salaries: "Ish haqi",
        "payroll-rules": "Ish haqi",
        reports: "Hisobotlar",
        reconcile: "Kassa",
        accounts: "Kassa",
        "cash-closures": "Kassa",
        periods: "Davrlar",
        approvals: "Tasdiqlashlar",
        imports: "Excel import",
        "import-fields": "Excel import",
        branches: "Filiallar",
        users: "Foydalanuvchilar",
        roles: "Vakolatlar",
        permissions: "Vakolatlar",
        students: "O‘quvchilar",
        groups: "Guruhlar",
        teachers: "Xodimlar",
        tariffs: "Tariflar",
        charges: "Qo‘shimcha to‘lovlar",
        entries: "Kirim-chiqim",
        expenses: "Xarajatlar",
        transfers: "O‘tkazmalar",
      }[path.split("/")[1]] || "Tizim",
    ],
    security: ["/login", "/health"].includes(path) ? [] : [{ session: [] }],
    responses: {
      200: { description: "API natijasi" },
      201: { description: "Yaratildi" },
      401: { description: "Sessiya kerak" },
      403: { description: "Vakolat / filial rad etildi" },
      409: { description: "Dublikat, stale version, yopiq davr yoki qoldiq" },
      422: { description: "Validatsiya xatosi" },
    },
  });
  if (
    method === "get" &&
    !["/health", "/me", "/roles", "/users"].includes(path)
  )
    op.parameters = [
      {
        in: "query",
        name: "branch",
        schema: { type: "string" },
        description:
          "Filial ID. Super Admin list/summaryda tashlab ketishi mumkin.",
      },
    ];
  if (method !== "get")
    op.requestBody = {
      required: true,
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/" + body },
        },
      },
    };
  if (path.includes("{id}"))
    (op.parameters ||= []).push({
      in: "path",
      name: "id",
      required: true,
      schema: { type: "string" },
    });
}
for (const r of [
  "branches",
  "roles",
  "users",
  "groups",
  "students",
  "teachers",
  "tariffs",
  "charges",
  "bills",
  "salaries",
  "payroll-rules",
  "accounts",
  "payments",
  "entries",
  "expenses",
  "transfers",
  "periods",
  "audit",
  "approvals",
]) {
  operation("/" + r, "get", r + " ro‘yxati");
  if (!["payments", "periods", "audit", "approvals"].includes(r))
    operation("/" + r, "post", r + " yaratish / hisoblash");
}
operation("/health", "get", "MongoDB readiness");
operation("/me", "get", "Joriy foydalanuvchi va filial vakolatlari");
operation("/login", "post", "Login", "Login");
operation("/logout", "post", "Sessiyani bekor qilish");
for (const r of ["branches", "roles", "users", "students", "teachers"])
  operation("/" + r + "/{id}", "patch", r + " tahriri");
operation(
  "/branches/{id}",
  "delete",
  "Filialni ma’lumotlarini saqlagan holda o‘chirish",
);
operation("/branches/{id}/restore", "post", "O‘chirilgan filialni tiklash");
paths["/branches"].get.parameters = [
  {
    in: "query",
    name: "includeDeleted",
    schema: { type: "boolean", default: false },
    description:
      "Faqat Bosh admin uchun: o‘chirilgan filiallarni ham qaytaradi.",
  },
];
for (const action of ["preview", "{id}/commit"])
  operation("/imports/" + action, "post", "XLSX " + action);
for (const path of [
  "/pay",
  "/advance/apply",
  "/salary-pay",
  "/salaries/{id}/submit",
  "/payments/{id}/reverse",
  "/payments/{id}/refund",
  "/expenses/{id}/approve",
  "/expenses/{id}/post",
  "/approvals/{id}/approve",
  "/approvals/{id}/reject",
  "/cash-closures",
  "/periods/close",
])
  operation(path, "post", path, path === "/pay" ? "Payment" : "Command");
for (const path of [
  "/reconcile",
  "/reports/summary",
  "/reports/export",
  "/students/export",
  "/payments/{id}/receipt",
  "/permissions",
  "/import-fields",
])
  operation(path, "get", path);
for (const path of [
  "/pay",
  "/advance/apply",
  "/salary-pay",
  "/payments/{id}/reverse",
  "/payments/{id}/refund",
  "/expenses/{id}/post",
  "/cash-closures",
  "/accounts",
  "/entries",
  "/transfers",
]) {
  (paths[path].post.parameters ||= []).push({
    in: "header",
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", minLength: 8, maxLength: 128 },
    description:
      "Bir xil kalit/payload — avvalgi natija; boshqa payload — 409.",
  });
}
const money = {
  type: "integer",
  minimum: 0,
  maximum: Number.MAX_SAFE_INTEGER,
  description:
    "Butun so‘m. Production oldidan Long/Decimal128 va string kontraktiga migratsiya ochiq.",
};
const schema = (properties, required = []) => ({
  type: "object",
  properties,
  required,
});
const string = { type: "string" },
  date = { type: "string", format: "date" };
const item = schema({ id: string, amount: money }, ["id", "amount"]);
const tender = schema(
  {
    account: string,
    method: {
      type: "string",
      enum: ["Naqd", "Bank", "Karta", "Terminal", "Click", "Payme", "Uzum"],
    },
    amount: money,
  },
  ["account", "method", "amount"],
);
const schemas = {
  Money: money,
  Command: {
    ...schema({ branch: string, effectiveDate: date }),
    additionalProperties: true,
  },
  Login: schema(
    { login: string, password: { type: "string", format: "password" } },
    ["login", "password"],
  ),
  Payment: schema(
    {
      branch: string,
      student: string,
      effectiveDate: date,
      items: { type: "array", items: item },
      tenders: { type: "array", minItems: 1, maxItems: 10, items: tender },
    },
    ["branch", "student", "tenders", "effectiveDate"],
  ),
};
const spec = {
  openapi: "3.0.3",
  info: {
    title: "E’tirof ERP — amaldagi demo API",
    version: "0.2.0",
    description:
      "API bilan ishlash: 1) POST /login → Try it out orqali login/parol yuboring. 2) HttpOnly sessiya cookie brauzerda saqlanadi; uni Authorize maydoniga kiritish shart emas. 3) GET /branches dan filial ID oling. 4) Boshqa endpointlarda branch va kerakli parametrlarni kiriting. Pul operatsiyalarida yangi Idempotency-Key yuboring; bir xil komandani takrorlashda shu kalitni saqlang. P0 qabul qilinmagan, production bloklangan. /api va /api/v1 aliaslari mavjud. OpenAPI JSON Postmanga import qilinadi.",
  },
  servers: [{ url: "/api/v1" }],
  paths,
  components: {
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "session" },
    },
    schemas,
  },
};
const branch = "000000000000000000000001",
  student = "000000000000000000000002",
  account = "000000000000000000000003",
  bill = "000000000000000000000004";
const examples = {
  "/login": { login: "admin", password: "" },
  "/branches": { name: "Yangi filial", code: "FIL-01", capacity: 300 },
  "/roles": {
    name: "Filial operatori",
    permissions: ["students.read", "groups.read", "payments.create"],
  },
  "/users": {
    login: "operator",
    password: "",
    memberships: [
      { branch, roles: ["000000000000000000000005"], grants: [], denies: [] },
    ],
  },
  "/groups": { branch, name: "5-A", language: "uz", capacity: 25 },
  "/students": {
    branch,
    name: "Sun’iy o‘quvchi",
    grade: "5-A",
    residence: "commuter",
    externalId: "DEMO-001",
  },
  "/teachers": {
    branch,
    name: "Sun’iy o‘qituvchi",
    base: 4000000,
    hours: 12,
    norm: 18,
    bonus: 300000,
    deduction: 0,
  },
  "/tariffs": {
    branch,
    name: "Demo tarif",
    residence: "commuter",
    amount: 2500000,
    start: "2026-12",
    includesBoarding: false,
  },
  "/charges": {
    branch,
    student,
    category: "Transport",
    amount: 200000,
    discount: 0,
    percent: 0,
    start: "2026-12",
    recurring: true,
  },
  "/bills": { branch, month: "2026-12" },
  "/salaries": { branch, month: "2026-12" },
  "/payroll-rules": {
    branch,
    name: "Demo tarif formulasi",
    mode: "tariff",
    start: "2026-12",
    additions: [],
    deductions: [],
  },
  "/accounts": {
    branch,
    name: "Naqd kassa",
    kind: "cash",
    opening: 0,
    effectiveDate: "2026-12-03",
  },
  "/pay": {
    branch,
    student,
    effectiveDate: "2026-12-03",
    items: [{ id: bill, amount: 500000 }],
    tenders: [{ account, method: "Naqd", amount: 500000 }],
  },
  "/advance/apply": {
    branch,
    student,
    effectiveDate: "2026-12-03",
    items: [{ id: bill, amount: 200000 }],
  },
  "/salary-pay": {
    branch,
    id: "000000000000000000000006",
    account,
    amount: 1000000,
    effectiveDate: "2026-12-03",
  },
  "/entries": {
    branch,
    kind: "income",
    category: "Homiylik",
    account,
    amount: 100000,
    effectiveDate: "2026-12-03",
  },
  "/expenses": {
    branch,
    category: "Xarajat",
    account,
    amount: 100000,
    effectiveDate: "2026-12-03",
    note: "Izoh",
  },
  "/transfers": {
    branch,
    from: account,
    to: "000000000000000000000007",
    amount: 100000,
    effectiveDate: "2026-12-03",
  },
  "/imports/preview": {
    branch,
    type: "groups",
    rows: [{ name: "5-A", language: "uz" }],
  },
  "/payments/{id}/reverse": {
    branch,
    effectiveDate: "2026-12-03",
    reason: "Bekor qilish sababi",
  },
  "/payments/{id}/refund": {
    branch,
    account,
    amount: 100000,
    effectiveDate: "2026-12-03",
    reason: "Qaytarish sababi",
    items: [],
  },
  "/cash-closures": {
    branch,
    account,
    counted: 0,
    effectiveDate: "2026-12-03",
    reason: "",
  },
  "/periods/close": { branch, month: "2026-12" },
  "/approvals/{id}/reject": { branch, reason: "Rad etish sababi" },
  "/expenses/{id}/post": { branch, effectiveDate: "2026-12-03" },
};
for (const [path, methods] of Object.entries(paths))
  for (const [method, op] of Object.entries(methods)) {
    if (op.requestBody)
      op.requestBody.content["application/json"].example = examples[path] || {
        branch,
      };
    if (path === "/reports/export" && method === "get")
      (op.parameters ||= []).push({
        in: "query",
        name: "format",
        required: true,
        schema: { type: "string", enum: ["xlsx", "pdf"] },
      });
    if (path.startsWith("/reports/") && method === "get")
      for (const name of ["from", "to"])
        (op.parameters ||= []).push({
          in: "query",
          name,
          schema: { type: "string", format: "date" },
        });
  }
writeFileSync(
  new URL("../server/openapi.json", import.meta.url),
  JSON.stringify(spec, null, 2) + "\n",
);
console.log("server/openapi.json yangilandi.");
