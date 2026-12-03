import { test, expect } from "@playwright/test";
import { testAccount } from "./test-account.js";
import { createRequire } from "node:module";
const ExcelJS = createRequire(import.meta.url)("exceljs");

test("Swagger UI: browse endpoints, login and execute authenticated API calls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:4100/api/docs/");
  await expect(page.locator(".swagger-ui .info .title")).toContainText(
    "E’tirof ERP",
  );
  await page
    .locator(".opblock-summary")
    .filter({ has: page.locator('[data-path="/login"]') })
    .click();
  await page.getByRole("button", { name: "Try it out", exact: true }).click();
  await page
    .locator("textarea.body-param__text")
    .fill(JSON.stringify({ login: "admin", password: env.ADMIN_PASSWORD }));
  await page.getByRole("button", { name: "Execute", exact: true }).click();
  await expect(
    page.locator(".responses-table.live-responses-table"),
  ).toContainText("200");
  const me = await page.request.get("http://localhost:4100/api/v1/me");
  expect(me.ok()).toBeTruthy();
  expect((await me.json()).login).toBe("admin");
  expect(errors).toEqual([]);
});

test("Branch UI: confirm deletion, retained group data and restore; hidden scrollbars keep scrolling", async ({
  page,
}) => {
  await login(page);
  const suffix = Date.now().toString(),
    label = "Restore " + suffix;
  const created = await page.request.post("/api/branches", {
    data: { name: label, code: "REST-" + suffix },
  });
  expect(created.ok()).toBeTruthy();
  const branch = await created.json();
  expect(
    (
      await page.request.post("/api/groups", {
        data: { branch: branch._id, name: "Saqlangan guruh" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  await page.getByLabel("Faol filial").selectOption(branch._id);
  await page.getByRole("button", { name: "Filiallar", exact: true }).click();
  const active = page.locator("section").filter({
      has: page.getByRole("heading", {
        name: "Filiallar ro‘yxati",
        exact: true,
      }),
    }),
    removed = page.locator("section").filter({
      has: page.getByRole("heading", {
        name: "O‘chirilgan filiallar",
        exact: true,
      }),
    });
  page.once("dialog", (dialog) => dialog.dismiss());
  await active
    .getByRole("row")
    .filter({ hasText: label })
    .getByRole("button", { name: "O‘chirish", exact: true })
    .click();
  await expect(
    active.getByRole("cell", { name: label, exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await active
    .getByRole("row")
    .filter({ hasText: label })
    .getByRole("button", { name: "O‘chirish", exact: true })
    .click();
  await expect(
    active.getByRole("cell", { name: label, exact: true }),
  ).toHaveCount(0);
  await expect(
    removed.getByRole("cell", { name: label, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Faol filial").locator("option").filter({ hasText: label }),
  ).toHaveCount(0);
  await removed
    .getByRole("row")
    .filter({ hasText: label })
    .getByRole("button", { name: "Tiklash", exact: true })
    .click();
  await expect(
    active.getByRole("cell", { name: label, exact: true }),
  ).toBeVisible();
  await expect(
    removed.getByRole("cell", { name: label, exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Faol filial").selectOption(branch._id);
  await page.getByRole("button", { name: "Guruhlar", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Saqlangan guruh", exact: true }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => getComputedStyle(document.documentElement).scrollbarWidth,
      ),
    )
    .toBe("none");
  await page.setViewportSize({ width: 390, height: 500 });
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 1000);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);
});
const env = { ADMIN_PASSWORD: testAccount.password };
async function login(page) {
  await page.goto("/");
  await page.getByLabel("Login", { exact: true }).fill("admin");
  await page.getByLabel("Parol", { exact: true }).fill(env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Tizimga kirish" }).click();
  await expect(
    page.getByRole("heading", { name: "Bosh sahifa", exact: true }),
  ).toBeVisible();
}
test("P0 browser: branch, group XLSX preview, student, three invoices, mixed payment, receipt and themes", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page);
  const suffix = Date.now().toString();
  await page.getByRole("button", { name: "Filiallar", exact: true }).click();
  const branchCard = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Yangi filial", exact: true }),
  });
  await branchCard.getByLabel("Filial nomi").fill("E2E " + suffix);
  await branchCard.getByLabel("Noyob filial kodi").fill("E2E-" + suffix);
  await branchCard
    .getByRole("button", { name: "Saqlash", exact: true })
    .click();
  await page.getByLabel("Faol filial").selectOption({ label: "E2E " + suffix });
  await page.getByRole("button", { name: "Excel import", exact: true }).click();
  const wb = new ExcelJS.Workbook(),
    ws = wb.addWorksheet("Guruhlar");
  ws.addRow(["name"]);
  ws.addRow(["5-A"]);
  await page.getByLabel("Excel fayl").setInputFiles({
    name: "groups.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(await wb.xlsx.writeBuffer()),
  });
  await page.getByRole("button", { name: "Previewni tekshirish" }).click();
  await expect(
    page.getByRole("heading", { name: "Import preview", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Importni tasdiqlash" }).click();
  await expect(
    page.getByRole("button", { name: "Import yakunlandi" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "O‘quvchilar", exact: true }).click();
  const studentCard = page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "O‘quvchi qo‘shish",
      exact: true,
    }),
  });
  await studentCard.getByLabel("F.I.Sh.").fill("E2E O‘quvchi");
  await studentCard.getByLabel("Sinf / guruh").selectOption("5-A");
  await studentCard.getByLabel("Individual tarif (ixtiyoriy)").fill("2500000");
  await studentCard
    .getByRole("button", { name: "Saqlash", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "E2E O‘quvchi", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Kassa va xarajat", exact: true })
    .click();
  const accountCard = page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Kassa va bank hisoblari",
      exact: true,
    }),
  });
  await accountCard.getByLabel("Hisob nomi").fill("E2E Kassa");
  await accountCard.getByLabel("Hisob turi").selectOption("cash");
  await accountCard
    .getByRole("button", { name: "Saqlash", exact: true })
    .click();
  await expect(
    page.getByRole("cell", { name: "E2E Kassa", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tariflar", exact: true }).click();
  const chargeCard = page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Individual qo‘shimcha to‘lov",
      exact: true,
    }),
  });
  for (const [category, amount] of [
    ["Yotoqxona", "800000"],
    ["Transport", "200000"],
  ]) {
    await chargeCard
      .getByLabel("O‘quvchi", { exact: true })
      .selectOption({ label: "E2E O‘quvchi" });
    await chargeCard.getByLabel("To‘lov turi", { exact: true }).fill(category);
    await chargeCard.getByLabel("Summa", { exact: true }).fill(amount);
    await chargeCard
      .getByRole("button", { name: "Saqlash", exact: true })
      .click();
    await expect(
      chargeCard.getByRole("cell", { name: category, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "To‘lovlar", exact: true }).click();
  const billsCard = page.locator("section").filter({
    has: page.getByRole("heading", {
      name: "Oylik hisoblarni yaratish",
      exact: true,
    }),
  });
  await billsCard
    .getByRole("button", { name: "Hisoblash", exact: true })
    .click();
  await page
    .getByLabel("To‘lovchi o‘quvchi")
    .selectOption({ label: "E2E O‘quvchi · 5-A" });
  await expect(page.locator(".invoice-option")).toHaveCount(3);
  for (const checkbox of await page
    .locator(".invoice-option input[type=checkbox]")
    .all())
    await checkbox.check();
  await expect(page.getByTestId("payment-total")).toContainText(
    /3\s*500\s*000/,
  );
  await page
    .getByLabel("To‘lov kassasi 1")
    .selectOption({ label: "E2E Kassa" });
  await page.getByLabel("Qabul summasi 1").fill("3000000");
  await page
    .getByRole("button", { name: "+ To‘lov usuli qo‘shish", exact: true })
    .click();
  await page
    .getByLabel("To‘lov kassasi 2")
    .selectOption({ label: "E2E Kassa" });
  await page.getByLabel("Qabul summasi 2").fill("500000");
  await page
    .getByRole("button", { name: "To‘lovni saqlash", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: "Kvitansiya" })).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { name: /Jami:/ }),
  ).toContainText(/3\s*500\s*000/);
  await page.getByLabel("Kvitansiyani yopish").click();
  await page.getByLabel("Rang rejimini almashtirish").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await page.getByLabel("Menyuni ochish").click();
  await page.getByRole("button", { name: "Bosh sahifa", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Bosh sahifa", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("Bosh admin browser approval: submitted tariff is invisible until approved", async ({
  page,
  browser,
}) => {
  await login(page);
  const suffix = Date.now().toString();
  const branchResponse = await page.request.post("/api/branches", {
    data: { name: "Tasdiq E2E " + suffix, code: "APP-" + suffix },
  });
  expect(branchResponse.ok()).toBeTruthy();
  const branch = await branchResponse.json();
  const roleResponse = await page.request.post("/api/roles", {
    data: {
      name: "Tarif operator " + suffix,
      permissions: ["tariffs.create", "tariffs.read"],
    },
  });
  const role = await roleResponse.json();
  const username = "operator-" + suffix,
    password = "E2E-Only-Password-123";
  const created = await page.request.post("/api/users", {
    data: {
      login: username,
      password,
      memberships: [
        { branch: branch._id, roles: [role._id], grants: [], denies: [] },
      ],
    },
  });
  expect(created.ok()).toBeTruthy();
  const context = await browser.newContext(),
    operator = await context.newPage();
  try {
    await operator.goto("http://localhost:5174");
    await operator.getByLabel("Login", { exact: true }).fill(username);
    await operator.getByLabel("Parol", { exact: true }).fill(password);
    await operator.getByRole("button", { name: "Tizimga kirish" }).click();
    await operator
      .getByRole("button", { name: "Tariflar", exact: true })
      .click();
    await operator
      .getByLabel("Tarif nomi", { exact: true })
      .fill("Tasdiqlanadigan tarif");
    await operator
      .getByLabel("O‘quvchi turi", { exact: true })
      .selectOption("commuter");
    await operator.getByLabel("Asosiy summa", { exact: true }).fill("2500000");
    const card = operator.locator("section").filter({
      has: operator.getByRole("heading", {
        name: "Asosiy tarif shablonlari",
        exact: true,
      }),
    });
    await card.getByRole("button", { name: "Saqlash", exact: true }).click();
    await expect(operator.locator(".notice")).toContainText(
      "So‘rov Bosh adminga yuborildi",
    );
    await expect(
      operator.getByRole("cell", {
        name: "Tasdiqlanadigan tarif",
        exact: true,
      }),
    ).toHaveCount(0);
    await page.reload();
    await page.getByLabel("Faol filial").selectOption(branch._id);
    await page
      .getByRole("button", { name: "Tasdiqlashlar", exact: true })
      .click();
    await page.getByRole("button", { name: "Tasdiqlash", exact: true }).click();
    await expect(
      page.getByRole("cell", { name: "Tasdiqlangan", exact: true }),
    ).toBeVisible();
    await operator.reload();
    await operator
      .getByRole("button", { name: "Tariflar", exact: true })
      .click();
    await expect(
      operator.getByRole("cell", {
        name: "Tasdiqlanadigan tarif",
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await context.close();
  }
});

test("Payroll browser: draft → request → Super Admin approval → payment", async ({
  page,
  browser,
}) => {
  await login(page);
  const suffix = Date.now().toString();
  async function post(path, data, key) {
    const res = await page.request.post("/api/" + path, {
      data,
      headers: key ? { "Idempotency-Key": key } : {},
    });
    expect(res.ok()).toBeTruthy();
    return res.json();
  }
  const b = await post("branches", {
      name: "Maosh E2E " + suffix,
      code: "PAY-" + suffix,
    }),
    branch = b._id;
  await post("teachers", {
    branch,
    name: "Demo maosh xodimi",
    base: 1000,
    hours: 1,
    norm: 1,
  });
  await post(
    "accounts",
    {
      branch,
      name: "Maosh kassa",
      kind: "cash",
      opening: 10000,
      effectiveDate: "2026-12-03",
    },
    "payroll-e2e-" + suffix,
  );
  const role = await post("roles", {
    name: "Maosh operator " + suffix,
    permissions: [
      "teachers.read",
      "salaries.read",
      "salaries.create",
      "salaries.approve",
      "accounts.read",
    ],
  });
  const username = "payroll-" + suffix,
    password = "E2E-Payroll-Password-123";
  await post("users", {
    login: username,
    password,
    memberships: [{ branch, roles: [role._id], grants: [], denies: [] }],
  });
  const context = await browser.newContext(),
    operator = await context.newPage();
  try {
    await operator.goto("http://localhost:5174");
    await operator.getByLabel("Login", { exact: true }).fill(username);
    await operator.getByLabel("Parol", { exact: true }).fill(password);
    await operator.getByRole("button", { name: "Tizimga kirish" }).click();
    await operator
      .getByRole("button", { name: "Xodimlar va maosh", exact: true })
      .click();
    await operator
      .getByRole("button", { name: "Maosh hisoblash", exact: true })
      .click();
    const row = operator
      .getByRole("row")
      .filter({ hasText: "Demo maosh xodimi" })
      .filter({ hasText: "Qoralama" });
    await expect(row).toBeVisible();
    await expect(
      operator.getByLabel("Maosh hisobi").locator("option"),
    ).toHaveCount(1);
    await row
      .getByRole("button", { name: "Tasdiqqa yuborish", exact: true })
      .click();
    await expect(
      operator.getByRole("cell", {
        name: "Bosh admin tasdig‘i kutilmoqda",
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await page.getByLabel("Faol filial").selectOption(branch);
    await page
      .getByRole("button", { name: "Tasdiqlashlar", exact: true })
      .click();
    await page.getByRole("button", { name: "Tasdiqlash", exact: true }).click();
    await expect(
      page.getByRole("cell", { name: "Tasdiqlangan", exact: true }),
    ).toBeVisible();
    await operator.reload();
    await operator
      .getByRole("button", { name: "Xodimlar va maosh", exact: true })
      .click();
    const payCard = operator.locator("section").filter({
      has: operator.getByRole("heading", {
        name: "Maosh to‘lash",
        exact: true,
      }),
    });
    await payCard.getByLabel("Maosh hisobi").selectOption({ index: 1 });
    await payCard
      .getByLabel("Kassa / bank hisobi")
      .selectOption({ label: "Maosh kassa" });
    await payCard.getByLabel("To‘lov summasi").fill("1000");
    await payCard.getByRole("button", { name: "Saqlash", exact: true }).click();
    await expect(
      operator.getByRole("cell", { name: "To‘langan", exact: true }),
    ).toBeVisible();
    await expect(
      payCard.getByLabel("Maosh hisobi").locator("option"),
    ).toHaveCount(1);
  } finally {
    await context.close();
  }
});
