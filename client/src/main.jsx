import React, { useEffect, useId, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Building2,
  Users,
  Wallet,
  Receipt,
  LogOut,
  LayoutDashboard,
  GraduationCap,
  ShieldCheck,
  FileSpreadsheet,
  SlidersHorizontal,
  Sun,
  Moon,
  Menu,
  X,
  ArrowUpRight,
  Search,
  CheckCircle2,
  AlertCircle,
  Landmark,
  History,
  Download,
  Eye,
  EyeOff,
} from "lucide-react";
import "./style.css";
import { api, apiUrl } from "./services/api.js";

const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const month = today().slice(0, 7);
const money = (n) =>
  Number(n || 0)
    .toLocaleString("uz-UZ")
    .replaceAll(",", " ") + " so‘m";
const titles = {
  groups: "Guruhlar",
  students: "O‘quvchilar",
  teachers: "Xodimlar",
  tariffs: "Tariflar",
  charges: "Qo‘shimcha xizmatlar",
  bills: "Hisoblar",
  salaries: "Ish haqi",
  accounts: "Kassalar",
  payments: "To‘lovlar",
  entries: "Kirim-chiqim",
  expenses: "Xarajatlar",
  transfers: "O‘tkazmalar",
  periods: "Davrlar",
  audit: "Audit",
  "payroll-rules": "Maosh formulalari",
};
const allResources = Object.keys(titles);
const permissionLabel = (p) => {
  const [r, a] = p.split(".");
  return `${{ ...titles, branches: "Filiallar", users: "Foydalanuvchilar", roles: "Rollar", documents: "Hujjatlar", reports: "Hisobotlar", imports: "Import", approvals: "Tasdiqlashlar" }[r] || r}: ${{ read: "Ko‘rish", create: "Yaratish", update: "Tahrirlash", approve: "Tasdiqlash", reverse: "Qaytarish / bekor qilish", export: "Eksport" }[a] || a}`;
};
const nav = [
  ["Bosh sahifa", LayoutDashboard],
  ["Filiallar", Building2],
  ["Vakolatlar", ShieldCheck],
  ["Tasdiqlashlar", CheckCircle2],
  ["O‘quvchilar", Users],
  ["Guruhlar", GraduationCap],
  ["Excel import", FileSpreadsheet],
  ["Tariflar", SlidersHorizontal],
  ["To‘lovlar", Receipt],
  ["Xodimlar va maosh", Users],
  ["Kassa va xarajat", Landmark],
  ["Hisobotlar", Wallet],
  ["Audit", History],
];
const navPermission = {
  "O‘quvchilar": "students.read",
  Guruhlar: "groups.read",
  Tariflar: "tariffs.read",
  "To‘lovlar": "payments.read",
  "Xodimlar va maosh": "teachers.read",
  "Kassa va xarajat": "accounts.read",
  Hisobotlar: "reports.read",
  Audit: "audit.read",
};
function Field({
  label,
  name,
  type = "text",
  options,
  value,
  required = true,
  ...props
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordId = useId();
  if (type === "password" && !options) {
    const toggleLabel = passwordVisible
      ? "Parolni berkitish"
      : "Parolni ko‘rsatish";
    return (
      <div className="field">
        <label htmlFor={props.id ?? passwordId}>{label}</label>
        <div className="password-input">
          <input
            id={passwordId}
            name={name}
            aria-label={label}
            defaultValue={value ?? ""}
            required={required}
            {...props}
            type={passwordVisible ? "text" : "password"}
          />
          <button
            className="icon-button password-toggle"
            type="button"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
    );
  }
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select
          name={name}
          aria-label={label}
          defaultValue={value ?? ""}
          required={required}
          {...props}
        >
          <option value="">Tanlang</option>
          {options.map((o) => (
            <option key={o.value ?? o} value={o.value ?? o}>
              {o.label ?? o}
            </option>
          ))}
        </select>
      ) : type === "checkbox" ? (
        <input
          name={name}
          aria-label={label}
          type="checkbox"
          defaultChecked={Boolean(value)}
          {...props}
        />
      ) : (
        <input
          name={name}
          aria-label={label}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          {...props}
        />
      )}
    </label>
  );
}
function Form({ children, onSubmit, title = "Saqlash", disabled = false }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form-grid"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const el = e.currentTarget;
        const values = Object.fromEntries(new FormData(el));
        setBusy(true);
        try {
          const ok = await onSubmit(values);
          if (ok !== false) el.reset();
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <div className="form-action">
        <button className="primary" disabled={busy || disabled}>
          {busy ? "Bajarilmoqda…" : title}
        </button>
      </div>
    </form>
  );
}
function Table({ headers, rows, empty = "Hozircha ma’lumot yo‘q" }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{c ?? "—"}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={headers.length}>
                <div className="empty">
                  <FileSpreadsheet size={26} />
                  <span>{empty}</span>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function Card({ title, subtitle, children, action }) {
  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Badge({ children, tone = "" }) {
  return <span className={"badge " + tone}>{children}</span>;
}
function App() {
  const [me, setMe] = useState(null),
    [booting, setBooting] = useState(true),
    [branches, setBranches] = useState([]),
    [deletedBranches, setDeletedBranches] = useState([]),
    [branchAction, setBranchAction] = useState(false),
    [branch, setBranch] = useState(""),
    [page, setPage] = useState("Bosh sahifa"),
    [data, setData] = useState({}),
    [loading, setLoading] = useState(false),
    [notice, setNotice] = useState(null),
    [theme, setTheme] = useState(localStorage.getItem("theme") || "light"),
    [mobile, setMobile] = useState(false),
    [search, setSearch] = useState(""),
    [profile, setProfile] = useState(null),
    [receipt, setReceipt] = useState(null),
    [refund, setRefund] = useState(null);
  const keys = useRef(new Map()),
    loadVersion = useRef(0);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);
  const can = (p) =>
    me?.role === "super" ||
    (p !== "expenses.approve" &&
      p !== "approvals.approve" &&
      me?.access?.[branch]?.includes(p));
  const rows = (name) => data[name] || [];
  const opts = (name) =>
    rows(name).map((x) => ({ value: x._id, label: x.name || x.category }));
  const name = (resource, id) =>
    rows(resource).find((x) => x._id === id)?.name || "—";
  const hasBranch = Boolean(
    branch && branches.some((b) => b._id === branch && !b.blocked),
  );
  async function boot() {
    try {
      const user = await api("me");
      const bs = await api("branches");
      const deleted =
        user.role === "super"
          ? (await api("branches?includeDeleted=true")).filter(
              (b) => b.deletedAt,
            )
          : [];
      setMe(user);
      setBranches(bs);
      setDeletedBranches(deleted);
      setBranch((old) =>
        bs.some((b) => b._id === old) ? old : bs[0]?._id || "",
      );
    } catch {
      setMe(null);
    } finally {
      setBooting(false);
    }
  }
  useEffect(() => {
    boot();
  }, []);
  async function changeBranchLifecycle(b, restore) {
    if (branchAction) return;
    if (
      !restore &&
      !window.confirm(
        `«${b.name}» filialini o‘chirasizmi? Ma’lumotlari saqlanadi va keyin tiklash mumkin.`,
      )
    )
      return;
    setBranchAction(true);
    try {
      await api(
        "branches/" + b._id + (restore ? "/restore" : ""),
        {},
        restore ? "POST" : "DELETE",
      );
      await boot();
      setNotice({
        text: restore
          ? "Filial ma’lumotlari bilan birga tiklandi."
          : "Filial o‘chirildi. Ma’lumotlari saqlandi; «O‘chirilgan filiallar»dan tiklashingiz mumkin.",
      });
    } catch (e) {
      setNotice({ error: true, text: e.message });
    } finally {
      setBranchAction(false);
    }
  }
  async function reload() {
    const version = ++loadVersion.current;
    if (!branch || !me) return;
    setLoading(true);
    try {
      const resources = allResources.filter((r) => can(r + ".read"));
      const entries = await Promise.all(
        resources.map(async (r) => [r, await api(r + "?branch=" + branch)]),
      );
      entries.push(["approvals", await api("approvals?branch=" + branch)]);
      if (me.role === "super")
        for (const r of ["roles", "users", "permissions"])
          entries.push([r, await api(r)]);
      if (version === loadVersion.current) setData(Object.fromEntries(entries));
    } catch (e) {
      if (version === loadVersion.current)
        setNotice({ error: true, text: e.message });
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }
  useEffect(() => {
    setData({});
    setProfile(null);
    setReceipt(null);
    reload();
    return () => {
      loadVersion.current++;
    };
  }, [branch, me]);
  async function run(path, values = {}, method = "POST", financial = false) {
    const body = { ...values, branch },
      signature = JSON.stringify([path, body]);
    if (financial && !keys.current.has(signature))
      keys.current.set(signature, crypto.randomUUID());
    try {
      const result = await api(
        path,
        body,
        method,
        financial ? keys.current.get(signature) : undefined,
      );
      keys.current.delete(signature);
      setNotice({
        text:
          result.state === "submitted"
            ? "So‘rov Bosh adminga yuborildi. Tasdiqlangandan keyin kuchga kiradi."
            : "Amal muvaffaqiyatli bajarildi",
      });
      await reload();
      return result;
    } catch (e) {
      setNotice({ error: true, text: e.message });
      return false;
    }
  }
  const filtered = (resource) =>
    rows(resource).filter(
      (r) =>
        !search ||
        JSON.stringify(Object.values(r).filter((v) => typeof v === "string"))
          .toLocaleLowerCase("uz")
          .includes(search.toLocaleLowerCase("uz")),
    );
  const dateField = (
    <Field
      name="effectiveDate"
      label="Operatsiya sanasi"
      type="date"
      value={today()}
    />
  );
  const accountField = (field = "account", label = "Kassa / bank hisobi") => (
    <Field name={field} label={label} options={opts("accounts")} />
  );
  const numeric = (field, label, value = 0) => (
    <Field
      name={field}
      label={label}
      type="number"
      min="0"
      step="1"
      value={value}
    />
  );
  const disabled = (p) => !hasBranch || !can(p);
  if (booting) return <div className="startup">E’tirof ERP yuklanmoqda…</div>;
  if (!me)
    return (
      <div className="login-screen">
        <div className="login-brand">
          <div className="brand-mark">E</div>
          <h1>
            Har bir qaror
            <br />
            aniq ma’lumotga tayansin.
          </h1>
          <p>E’tirof xalqaro maktabi uchun yagona boshqaruv maydoni.</p>
          <div className="login-foot">E’TIROF · MAKTAB BOSHQARUVI</div>
        </div>
        <main className="login-panel">
          <div className="login-box">
            <Badge>ERP BOSHQARUV TIZIMI</Badge>
            <h2>Xush kelibsiz</h2>
            <p>Davom etish uchun hisobingizga kiring.</p>
            {notice && (
              <div role="alert" className="notice error">
                {notice.text}
              </div>
            )}
            <Form
              title="Tizimga kirish"
              onSubmit={async (values) => {
                try {
                  await api("login", values);
                  setNotice(null);
                  await boot();
                  return true;
                } catch (e) {
                  setNotice({ error: true, text: e.message });
                  return false;
                }
              }}
            >
              <Field name="login" label="Login" autoComplete="username" />
              <Field
                name="password"
                label="Parol"
                type="password"
                autoComplete="current-password"
              />
            </Form>
            <small>Faqat vakolat berilgan foydalanuvchilar uchun.</small>
          </div>
        </main>
      </div>
    );
  return (
    <div className="app-shell">
      <aside className={mobile ? "sidebar open" : "sidebar"}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Bosh sahifa");
          }}
        >
          <div className="brand-mark">E</div>
          <div>
            E’tirof<span>XALQARO MAKTABI</span>
          </div>
        </a>
        <div className="nav-caption">BOSHQARUV</div>
        <nav>
          {nav
            .filter(([n]) =>
              n === "Vakolatlar"
                ? me.role === "super"
                : n === "Excel import"
                  ? [
                      "groups.create",
                      "students.create",
                      "teachers.create",
                      "documents.update",
                    ].some(can)
                  : !navPermission[n] || can(navPermission[n]),
            )
            .map(([n, Icon]) => (
              <button
                key={n}
                className={page === n ? "nav-item active" : "nav-item"}
                onClick={() => {
                  setPage(n);
                  setSearch("");
                  setMobile(false);
                }}
              >
                <Icon size={19} />
                <span>{n}</span>
                {page === n && <span className="nav-dot" />}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{me.login.slice(0, 2).toUpperCase()}</div>
          <div>
            <strong>{me.login}</strong>
            <small>
              {me.role === "super" ? "Super Admin" : "Filial xodimi"}
            </small>
          </div>
          <button
            className="icon-button"
            title="Chiqish"
            aria-label="Chiqish"
            onClick={async () => {
              await api("logout", {});
              setMe(null);
              setData({});
              setNotice(null);
            }}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
      {mobile && <div className="scrim" onClick={() => setMobile(false)} />}
      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="Menyuni ochish"
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <span className="breadcrumb">
              Boshqaruv <span>/</span> <strong>{page}</strong>
            </span>
          </div>
          <div className="topbar-right">
            <label className="branch-switch">
              <Building2 size={16} />
              <select
                aria-label="Faol filial"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                    {b.blocked ? " · Bloklangan" : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="icon-button"
              title="Rang rejimini almashtirish"
              aria-label="Rang rejimini almashtirish"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <div className="top-avatar">
              {me.login.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <main className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                E’TIROF ERP /{" "}
                {new Intl.DateTimeFormat("uz-UZ", {
                  dateStyle: "long",
                  timeZone: "Asia/Tashkent",
                }).format(new Date())}
              </div>
              <h1>{page}</h1>
              <p>
                {branches.find((b) => b._id === branch)?.name ||
                  "Ishni filial yaratishdan boshlang"}{" "}
                · Ma’lumotlar tanlangan filialga tegishli
              </p>
            </div>
            <Badge tone="gold">SINOV MUHITI</Badge>
          </div>
          {notice && (
            <div
              role={notice.error ? "alert" : "status"}
              className={"notice " + (notice.error ? "error" : "success")}
            >
              {notice.error ? (
                <AlertCircle size={18} />
              ) : (
                <CheckCircle2 size={18} />
              )}
              <span>{notice.text}</span>
              <button
                className="icon-button"
                aria-label="Xabarni yopish"
                onClick={() => setNotice(null)}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {branches.find((b) => b._id === branch)?.blocked && (
            <div className="notice error">
              Filial bloklangan. Yangi operatsiyalar vaqtincha to‘xtatilgan.
            </div>
          )}
          {loading ? (
            <div className="loading-bar" role="status">
              Ma’lumotlar yangilanmoqda…
            </div>
          ) : null}
          {page === "Bosh sahifa" && (
            <>
              <div className="metrics">
                {[
                  [
                    "O‘quvchilar",
                    rows("students").length,
                    Users,
                    "Ro‘yxatdagi o‘quvchilar",
                  ],
                  [
                    "Haqiqiy kirim",
                    money(
                      rows("entries")
                        .filter((e) => e.kind === "income")
                        .reduce((a, e) => a + e.amount, 0),
                    ),
                    ArrowUpRight,
                    "Barcha davr bo‘yicha",
                  ],
                  [
                    "Jami qarzdorlik",
                    money(
                      rows("bills").reduce((a, b) => a + b.amount - b.paid, 0),
                    ),
                    Receipt,
                    "Ochiq hisoblar qoldig‘i",
                  ],
                  [
                    "Kassa va bank",
                    money(rows("accounts").reduce((a, b) => a + b.balance, 0)),
                    Landmark,
                    "Joriy mavjud mablag‘",
                  ],
                ].map(([label, value, Icon, hint]) => (
                  <div className="metric" key={label}>
                    <div className="metric-label">
                      {label}
                      <Icon size={20} />
                    </div>
                    <strong>{value}</strong>
                    <small>{hint}</small>
                  </div>
                ))}
              </div>
              <div className="two-columns">
                <Card
                  title="So‘nggi operatsiyalar"
                  subtitle="Haqiqiy kirim va chiqimlar"
                  action={
                    <button
                      className="text-button"
                      onClick={() => setPage("Hisobotlar")}
                    >
                      Hisobotni ochish ↗
                    </button>
                  }
                >
                  <Table
                    headers={["Kategoriya", "Sana", "Summa"]}
                    rows={rows("entries")
                      .slice(0, 6)
                      .map((e) => [
                        <span className="row-title">{e.category}</span>,
                        e.effectiveDate,
                        <span
                          className={
                            e.kind === "income" ? "positive" : "negative"
                          }
                        >
                          {e.kind === "income" ? "+" : "−"}
                          {money(e.amount)}
                        </span>,
                      ])}
                  />
                </Card>
                <Card
                  title="Ish maydoni"
                  subtitle="Birinchi bosqichdagi asosiy jarayonlar"
                >
                  <div className="quick-actions">
                    {[
                      [
                        "Excel import",
                        "Ro‘yxatni tekshirib yuklang",
                        FileSpreadsheet,
                      ],
                      [
                        "To‘lovlar",
                        "Hisoblarni bir kvitansiyada yoping",
                        Receipt,
                      ],
                      [
                        "Kassa va xarajat",
                        "Qoldiq va tasdiqlashlarni tekshiring",
                        Landmark,
                      ],
                    ]
                      .filter(
                        ([n]) => !navPermission[n] || can(navPermission[n]),
                      )
                      .map(([n, desc, Icon]) => (
                        <button key={n} onClick={() => setPage(n)}>
                          <span className="quick-icon">
                            <Icon size={21} />
                          </span>
                          <span>
                            <strong>{n}</strong>
                            <small>{desc}</small>
                          </span>
                          <ArrowUpRight size={18} />
                        </button>
                      ))}
                  </div>
                  <div className="info-box">
                    Ish haqi parametrlari demo. Rasmiy stavkalar va soliq
                    me’yorlari mas’ullar tasdig‘idan keyin faollashtiriladi.
                  </div>
                </Card>
              </div>
            </>
          )}
          {page === "Filiallar" && (
            <>
              <Card
                title="Filiallar ro‘yxati"
                subtitle="Har bir filial uchun alohida ma’lumotlar va hisoblar"
              >
                <Table
                  headers={[
                    "Filial",
                    "Kod",
                    "Sig‘im",
                    "Holat",
                    "Avtomatik hisob",
                    "Amal",
                  ]}
                  rows={branches.map((b) => [
                    b.name,
                    b.code,
                    b.capacity,
                    <Badge tone={b.blocked ? "red" : "green"}>
                      {b.blocked ? "Bloklangan" : "Faol"}
                    </Badge>,
                    b.billingEnabled ? "Yoqilgan" : "O‘chirilgan",
                    me.role === "super" && (
                      <div className="actions">
                        <button
                          onClick={async () => {
                            const result = await run(
                              "branches/" + b._id,
                              { blocked: !b.blocked },
                              "PATCH",
                            );
                            if (result) await boot();
                          }}
                        >
                          {b.blocked ? "Ochish" : "Bloklash"}
                        </button>
                        <button
                          disabled={branchAction}
                          onClick={() => changeBranchLifecycle(b, false)}
                        >
                          O‘chirish
                        </button>
                        <button
                          onClick={async () => {
                            const result = await run(
                              "branches/" + b._id,
                              { billingEnabled: !b.billingEnabled },
                              "PATCH",
                            );
                            if (result) await boot();
                          }}
                        >
                          Avtohisobni{" "}
                          {b.billingEnabled ? "o‘chirish" : "yoqish"}
                        </button>
                      </div>
                    ),
                  ])}
                />
              </Card>
              {me.role === "super" && (
                <Card
                  title="O‘chirilgan filiallar"
                  subtitle="O‘quvchilar, xodimlar, hisoblar va moliyaviy tarix saqlanadi. Tiklash avvalgi filial IDsi va vakolatlarini qaytaradi."
                >
                  <Table
                    headers={["Filial", "Kod", "O‘chirilgan sana", "Amal"]}
                    rows={deletedBranches.map((b) => [
                      b.name,
                      b.code,
                      new Date(b.deletedAt).toLocaleString("uz-UZ", {
                        timeZone: "Asia/Tashkent",
                      }),
                      <button
                        disabled={branchAction}
                        onClick={() => changeBranchLifecycle(b, true)}
                      >
                        Tiklash
                      </button>,
                    ])}
                    empty="O‘chirilgan filiallar yo‘q"
                  />
                </Card>
              )}
              {me.role === "super" && (
                <Card title="Yangi filial">
                  <Form
                    onSubmit={async (v) => {
                      try {
                        await api("branches", v);
                        await boot();
                        return true;
                      } catch (e) {
                        setNotice({ error: true, text: e.message });
                        return false;
                      }
                    }}
                  >
                    <Field name="name" label="Filial nomi" />
                    <Field name="code" label="Noyob filial kodi" />
                    {numeric("capacity", "Sig‘im")}
                  </Form>
                </Card>
              )}
            </>
          )}
          {page === "Vakolatlar" && (
            <AccessPanel
              data={data}
              branches={branches}
              run={run}
              boot={boot}
            />
          )}
          {page === "Guruhlar" && (
            <>
              <Card title="Guruhlar va sinflar">
                <Table
                  headers={["Nomi", "Ta’lim tili", "Sig‘im"]}
                  rows={filtered("groups").map((g) => [
                    g.name,
                    g.language,
                    g.capacity,
                  ])}
                />
              </Card>
              <Card title="Guruh yaratish">
                <Form
                  disabled={disabled("groups.create")}
                  onSubmit={(v) => run("groups", v)}
                >
                  <Field name="name" label="Sinf / guruh nomi" />
                  <Field
                    name="language"
                    label="Ta’lim tili"
                    options={[
                      { value: "uz", label: "O‘zbekcha" },
                      { value: "ru", label: "Ruscha" },
                      { value: "en", label: "Inglizcha" },
                    ]}
                  />
                  {numeric("capacity", "Sig‘im")}
                </Form>
              </Card>
            </>
          )}
          {page === "O‘quvchilar" && (
            <>
              <Card
                title="O‘quvchilar ro‘yxati"
                action={
                  <label className="search">
                    <Search size={16} />
                    <input
                      aria-label="O‘quvchi qidirish"
                      placeholder="Ism yoki sinf bo‘yicha qidirish"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                }
              >
                {can("students.export") && (
                  <a
                    className="button"
                    href={apiUrl("students/export?branch=" + branch)}
                    download="oquvchilar.xlsx"
                  >
                    <Download size={15} />
                    ID bilan Excel eksport
                  </a>
                )}
                <Table
                  headers={[
                    "F.I.Sh.",
                    "Sinf",
                    "Yashash turi",
                    "Tarif",
                    "Avans",
                    "Profil",
                  ]}
                  rows={filtered("students").map((s) => [
                    s.name,
                    s.grade,
                    s.residence === "boarding" ? "Yotoqxona" : "Qatnovchi",
                    s.tariff === undefined
                      ? "Shablon bo‘yicha"
                      : money(s.tariff),
                    money(s.advance),
                    <button onClick={() => setProfile(s)}>Ochish</button>,
                  ])}
                />
              </Card>
              <Card
                title="O‘quvchi qo‘shish"
                subtitle="Guvohnoma keyin ham biriktiriladi. Asosiy tarif bo‘sh bo‘lsa shablondan olinadi."
              >
                <Form
                  disabled={disabled("students.create")}
                  onSubmit={(v) => run("students", v)}
                >
                  <Field name="name" label="F.I.Sh." />
                  <Field
                    name="grade"
                    label="Sinf / guruh"
                    options={rows("groups").map((g) => g.name)}
                  />
                  <Field
                    name="birth"
                    label="Tug‘ilgan sana"
                    type="date"
                    required={false}
                  />
                  <Field name="externalId" label="Tashqi ID" required={false} />
                  <Field
                    name="residence"
                    label="Yashash turi"
                    value="commuter"
                    options={[
                      { value: "commuter", label: "Qatnovchi" },
                      { value: "boarding", label: "Yotoqxona" },
                    ]}
                  />
                  <Field
                    name="tariff"
                    label="Individual tarif (ixtiyoriy)"
                    type="number"
                    min="0"
                    required={false}
                  />
                  {can("documents.update") && (
                    <Field
                      name="certificate"
                      label="Guvohnoma raqami"
                      required={false}
                    />
                  )}
                </Form>
              </Card>
            </>
          )}
          {page === "Excel import" && (
            <ImportPanel
              branch={branch}
              run={run}
              can={can}
              hasBranch={hasBranch}
            />
          )}
          {page === "Tariflar" && (
            <>
              <Card
                title="Asosiy tarif shablonlari"
                subtitle="Individual tarif → sinf shabloni → filial shabloni. Yangi shablon tarixiy hisobni o‘zgartirmaydi."
              >
                <Table
                  headers={[
                    "Nomi",
                    "Turi",
                    "Sinf",
                    "Summa",
                    "Yotoqxona ichida",
                    "Davr",
                  ]}
                  rows={rows("tariffs").map((t) => [
                    t.name,
                    t.residence === "boarding" ? "Yotoqxona" : "Qatnovchi",
                    t.grade || "Barcha sinflar",
                    money(t.amount),
                    t.includesBoarding ? "Ha" : "Yo‘q",
                    `${t.start} — ${t.end || "davomiy"}`,
                  ])}
                />
                <Form
                  disabled={disabled("tariffs.create")}
                  onSubmit={(v) =>
                    run("tariffs", {
                      ...v,
                      includesBoarding: v.includesBoarding === "on",
                    })
                  }
                >
                  <Field name="name" label="Tarif nomi" />
                  <Field
                    name="residence"
                    label="O‘quvchi turi"
                    options={[
                      { value: "commuter", label: "Qatnovchi" },
                      { value: "boarding", label: "Yotoqxona" },
                    ]}
                  />
                  <Field
                    name="grade"
                    label="Sinf (ixtiyoriy)"
                    required={false}
                    options={rows("groups").map((g) => g.name)}
                  />
                  {numeric("amount", "Asosiy summa")}
                  <Field
                    name="start"
                    label="Amal boshlanishi"
                    type="month"
                    value={month}
                  />
                  <Field
                    name="end"
                    label="Amal tugashi"
                    type="month"
                    required={false}
                  />
                  <Field
                    name="includesBoarding"
                    label="Paketga yotoqxona kiritilgan"
                    type="checkbox"
                  />
                </Form>
              </Card>
              <Card
                title="Individual qo‘shimcha to‘lov"
                subtitle="Yotoqxona, ovqatlanish, transport va boshqa xizmatlar"
              >
                <Form
                  disabled={disabled("charges.create")}
                  onSubmit={(v) =>
                    run("charges", { ...v, recurring: v.recurring === "true" })
                  }
                >
                  <Field
                    name="student"
                    label="O‘quvchi"
                    options={opts("students")}
                  />
                  <Field name="category" label="To‘lov turi" />
                  {numeric("amount", "Summa")}
                  {numeric("discount", "Summali chegirma")}
                  {numeric("percent", "Foiz chegirma (100 = 1%)")}
                  <Field
                    name="benefit"
                    label="Imtiyoz sababi"
                    required={false}
                  />
                  <Field
                    name="start"
                    label="Boshlanish"
                    type="month"
                    value={month}
                  />
                  <Field
                    name="end"
                    label="Tugash"
                    type="month"
                    required={false}
                  />
                  <Field
                    name="recurring"
                    label="Takrorlanish"
                    value="true"
                    options={[
                      { value: "true", label: "Har oy" },
                      { value: "false", label: "Bir martalik" },
                    ]}
                  />
                </Form>
                <Table
                  headers={["O‘quvchi", "Xizmat", "Summa", "Chegirma", "Davr"]}
                  rows={rows("charges").map((c) => [
                    name("students", c.student),
                    c.category,
                    money(c.amount),
                    `${money(c.discount)} + ${c.percent / 100}%`,
                    c.start + " / " + (c.end || "davomiy"),
                  ])}
                />
              </Card>
            </>
          )}
          {page === "To‘lovlar" && (
            <>
              <Card
                title="Oylik hisoblarni yaratish"
                subtitle="Takroriy ishga tushirish ikkinchi hisob yaratmaydi."
              >
                <Form
                  disabled={disabled("bills.create")}
                  title="Hisoblash"
                  onSubmit={(v) => run("bills", v)}
                >
                  <Field
                    name="month"
                    label="Hisob oyi"
                    type="month"
                    value={month}
                  />
                </Form>
              </Card>
              <PaymentPanel
                branch={branch}
                data={data}
                can={can}
                hasBranch={hasBranch}
                run={run}
                onReceipt={async (id) => {
                  try {
                    setReceipt(
                      await api(`payments/${id}/receipt?branch=${branch}`),
                    );
                  } catch (e) {
                    setNotice({ error: true, text: e.message });
                  }
                }}
              />
              <Card title="Barcha hisoblar">
                <Table
                  headers={[
                    "O‘quvchi",
                    "Oy",
                    "Turi",
                    "Hisob",
                    "To‘langan",
                    "Qoldiq",
                  ]}
                  rows={rows("bills").map((b) => [
                    name("students", b.student),
                    b.month,
                    b.category,
                    money(b.amount),
                    money(b.paid),
                    <span
                      className={b.amount > b.paid ? "negative" : "positive"}
                    >
                      {money(b.amount - b.paid)}
                    </span>,
                  ])}
                />
              </Card>
              <Card title="To‘lovlar tarixi">
                <Table
                  headers={[
                    "Kvitansiya",
                    "O‘quvchi",
                    "Sana",
                    "Summa",
                    "Holat",
                    "Amal",
                  ]}
                  rows={rows("payments").map((p) => [
                    p.receipt.slice(-8),
                    name("students", p.student),
                    p.effectiveDate,
                    money(p.amount),
                    p.state === "posted" ? "Qabul qilingan" : "Bekor qilingan",
                    <div className="actions">
                      <button
                        onClick={async () => {
                          setReceipt(
                            await api(
                              `payments/${p._id}/receipt?branch=${branch}`,
                            ),
                          );
                        }}
                      >
                        Kvitansiya
                      </button>
                      {can("payments.reverse") && p.state === "posted" && (
                        <button
                          onClick={async () => {
                            const reason = prompt(
                              "To‘lovni bekor qilish sababi",
                            );
                            if (reason)
                              await run(
                                "payments/" + p._id + "/reverse",
                                { reason, effectiveDate: today() },
                                "POST",
                                true,
                              );
                          }}
                        >
                          Reversal
                        </button>
                      )}
                      {can("payments.reverse") &&
                        p.state === "posted" &&
                        p.amount > p.refunded && (
                          <button onClick={() => setRefund(p)}>
                            Qaytarish
                          </button>
                        )}
                    </div>,
                  ])}
                />
              </Card>
            </>
          )}
          {page === "Xodimlar va maosh" && (
            <PayrollPanel
              rows={rows}
              opts={opts}
              name={name}
              numeric={numeric}
              disabled={disabled}
              run={run}
              dateField={dateField}
              accountField={accountField}
            />
          )}
          {page === "Kassa va xarajat" && (
            <CashPanel
              branch={branch}
              rows={rows}
              name={name}
              numeric={numeric}
              disabled={disabled}
              run={run}
              dateField={dateField}
              accountField={accountField}
              can={can}
              onError={(e) => setNotice({ error: true, text: e.message })}
            />
          )}
          {page === "Hisobotlar" && (
            <ReportsPanel
              superAdmin={me.role === "super"}
              branch={branch}
              can={can}
              onError={(e) => setNotice({ error: true, text: e.message })}
            />
          )}
          {page === "Audit" && (
            <Card
              title="Operatsiyalar auditi"
              subtitle="Actor, filial, amal va vaqt server tomonidan qayd etiladi."
            >
              <Table
                headers={["Vaqt", "Amal", "Obyekt", "Xodim ID"]}
                rows={rows("audit").map((a) => [
                  new Date(a.createdAt).toLocaleString("uz-UZ", {
                    timeZone: "Asia/Tashkent",
                  }),
                  a.action,
                  a.target,
                  a.actor,
                ])}
              />
            </Card>
          )}
          {page === "Tasdiqlashlar" && (
            <Card
              title="Bosh admin tasdiqlash navbati"
              subtitle="Admin so‘rov yuboradi, Bosh admin tasdiqlagandan keyin o‘zgarish kuchga kiradi."
            >
              <Table
                headers={[
                  "Amal",
                  "Yuborilgan vaqt",
                  "Holat",
                  "Tafsilot",
                  "Qaror",
                ]}
                rows={rows("approvals").map((a) => [
                  a.action,
                  new Date(a.createdAt).toLocaleString("uz-UZ"),
                  {
                    submitted: "Tasdiq kutilmoqda",
                    approved: "Tasdiqlangan",
                    rejected: "Rad etilgan",
                  }[a.state],
                  <details>
                    <summary>Ko‘rish</summary>
                    <pre>{JSON.stringify(a.payload, null, 2)}</pre>
                  </details>,
                  me.role === "super" && a.state === "submitted" && (
                    <div className="actions">
                      <button
                        onClick={() => run("approvals/" + a._id + "/approve")}
                      >
                        Tasdiqlash
                      </button>
                      <button
                        onClick={() => {
                          const reason = prompt("Rad etish sababi");
                          if (reason)
                            run("approvals/" + a._id + "/reject", { reason });
                        }}
                      >
                        Rad etish
                      </button>
                    </div>
                  ),
                ])}
              />
            </Card>
          )}
          <footer className="footer">
            <span>E’tirof ERP · Birinchi bosqich</span>
            <span>UZS · Asia/Tashkent</span>
          </footer>
        </main>
      </div>
      {refund && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="To‘lov qaytarish"
          >
            <div className="card-heading">
              <h2>To‘lovni qaytarish</h2>
              <button
                className="icon-button"
                aria-label="Qaytarishni yopish"
                onClick={() => setRefund(null)}
              >
                <X />
              </button>
            </div>
            <p>
              Hisobga biriktirilgan pul qaytarilsa shu hisobning qarzi qayta
              ochiladi. Admin so‘rovini Bosh admin tasdiqlaydi.
            </p>
            <Form
              title="Qaytarishni yuborish"
              onSubmit={async (v) => {
                const result = await run(
                  "payments/" + refund._id + "/refund",
                  {
                    amount: v.amount,
                    account: v.account,
                    reason: v.reason,
                    effectiveDate: v.effectiveDate,
                    items:
                      v.source === "advance"
                        ? []
                        : [{ id: v.source, amount: Number(v.amount) }],
                  },
                  "POST",
                  true,
                );
                if (result) setRefund(null);
                return result;
              }}
            >
              <Field
                name="source"
                label="Qaytarish manbasi"
                options={[
                  {
                    value: "advance",
                    label: "Ishlatilmagan avans: " + money(refund.advance),
                  },
                  ...refund.allocations.map((a) => ({
                    value: a.bill,
                    label:
                      (rows("bills").find((b) => b._id === a.bill)?.category ||
                        "Hisob") +
                      " · dastlab " +
                      money(a.amount),
                  })),
                ]}
              />
              <Field
                name="account"
                label="Asl to‘lov hisobi"
                options={[...new Set(refund.tenders.map((t) => t.account))].map(
                  (id) => ({ value: id, label: name("accounts", id) }),
                )}
              />
              {numeric("amount", "Qaytariladigan summa")}
              {dateField}
              <Field name="reason" label="Qaytarish sababi" />
            </Form>
          </section>
        </div>
      )}
      {profile && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label="O‘quvchi profili"
          >
            <div className="card-heading">
              <h2>O‘quvchi profili</h2>
              <button
                className="icon-button"
                aria-label="Profilni yopish"
                onClick={() => setProfile(null)}
              >
                <X />
              </button>
            </div>
            <p>
              Tarif va profil o‘zgarishlari keyingi yangi hisoblarga tatbiq
              etiladi.
            </p>
            <Form
              disabled={disabled("students.update")}
              onSubmit={async (v) => {
                const result = await run(
                  "students/" + profile._id,
                  {
                    ...v,
                    version: profile.version,
                    tariff: v.tariff === "" ? null : v.tariff,
                    tariffIncludesBoarding: v.tariffIncludesBoarding === "on",
                  },
                  "PATCH",
                );
                if (result) setProfile(null);
                return result;
              }}
            >
              <Field name="name" label="F.I.Sh." value={profile.name} />
              <Field
                name="grade"
                label="Sinf"
                value={profile.grade}
                options={rows("groups").map((g) => g.name)}
              />
              <Field
                name="birth"
                label="Tug‘ilgan sana"
                type="date"
                value={profile.birth}
                required={false}
              />
              <Field
                name="phone"
                label="Telefon"
                value={profile.phone}
                required={false}
              />
              <Field
                name="guardian"
                label="Ota-ona F.I.Sh."
                value={profile.guardian}
                required={false}
              />
              <Field
                name="address"
                label="Manzil"
                value={profile.address}
                required={false}
              />
              {can("documents.update") && (
                <Field
                  name="certificate"
                  label="Guvohnoma"
                  value={
                    profile.certificate === "••••" ? "" : profile.certificate
                  }
                  required={false}
                />
              )}
              <Field
                name="residence"
                label="Yashash turi"
                value={profile.residence}
                options={[
                  { value: "commuter", label: "Qatnovchi" },
                  { value: "boarding", label: "Yotoqxona" },
                ]}
              />
              <Field
                name="status"
                label="Holat"
                value={profile.status}
                options={[
                  { value: "active", label: "Faol" },
                  { value: "paused", label: "Vaqtincha" },
                  { value: "archived", label: "Arxiv" },
                ]}
              />
              <Field
                name="tariff"
                label="Individual tarif (bo‘sh = shablon)"
                type="number"
                min="0"
                value={profile.tariff}
                required={false}
              />
              {numeric("discount", "Summali chegirma", profile.discount)}
              {numeric("percent", "Foiz chegirma (100 = 1%)", profile.percent)}
              <Field
                name="benefit"
                label="Imtiyoz"
                value={profile.benefit}
                required={false}
              />
              <Field
                name="tariffIncludesBoarding"
                label="Individual paketga yotoqxona kiradi"
                type="checkbox"
                value={profile.tariffIncludesBoarding}
              />
            </Form>
          </section>
        </div>
      )}
      {receipt && (
        <div className="modal-backdrop">
          <section
            className="modal receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Kvitansiya"
          >
            <div className="card-heading">
              <h2>E’tirof · Kvitansiya</h2>
              <button
                className="icon-button no-print"
                aria-label="Kvitansiyani yopish"
                onClick={() => setReceipt(null)}
              >
                <X />
              </button>
            </div>
            <p>№ {receipt.receipt}</p>
            <h3>{receipt.studentName}</h3>
            <p>
              {receipt.effectiveDate} ·{" "}
              {receipt.state === "reversed"
                ? "Bekor qilingan"
                : "Qabul qilingan"}
            </p>
            <Table
              headers={["Hisob ID", "Summa"]}
              rows={receipt.allocations.map((a) => [a.bill, money(a.amount)])}
            />
            <h2>Jami: {money(receipt.amount)}</h2>
            <p>Joriy avans qoldig‘i: {money(receipt.advance)}</p>
            <p>{receipt.notice}</p>
            <button className="primary no-print" onClick={() => window.print()}>
              Chop etish / PDF saqlash
            </button>
          </section>
        </div>
      )}
    </div>
  );
}

function AccessPanel({ data, branches, run }) {
  const [selected, setSelected] = useState([]),
    [grants, setGrants] = useState([]),
    [denies, setDenies] = useState([]),
    [editingRole, setEditingRole] = useState(null),
    [editingUser, setEditingUser] = useState(null),
    [memberBranch, setMemberBranch] = useState(""),
    [memberRoles, setMemberRoles] = useState([]);
  function editUser(user, branch = user?.memberships[0]?.branch || "") {
    setEditingUser(user);
    setMemberBranch(branch);
    const member = user?.memberships.find((m) => m.branch === branch);
    setMemberRoles(member?.roles || []);
    setGrants(member?.grants || []);
    setDenies(member?.denies || []);
  }
  const ps = data.permissions || [];
  const checkList = (values, setter, label) => (
    <fieldset className="permission-field">
      <legend>{label}</legend>
      <div className="permission-grid">
        {ps.map((p) => (
          <label key={p}>
            <input
              type="checkbox"
              checked={values.includes(p)}
              onChange={(e) =>
                setter((old) =>
                  e.target.checked ? [...old, p] : old.filter((x) => x !== p),
                )
              }
            />
            {permissionLabel(p)}
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <>
      <Card
        title="Individual rollar"
        subtitle="Vakolatlar serverda tekshiriladi. Individual taqiq rol vakolatidan ustun."
      >
        <Form
          key={editingRole?._id || "new-role"}
          onSubmit={async (v) => {
            const result = await run(
              editingRole ? "roles/" + editingRole._id : "roles",
              { ...v, permissions: selected },
              editingRole ? "PATCH" : "POST",
            );
            if (result) {
              setEditingRole(null);
              setSelected([]);
            }
            return result;
          }}
        >
          <Field name="name" label="Rol nomi" value={editingRole?.name} />
          {checkList(selected, setSelected, "Rol vakolatlari")}
        </Form>
        <Table
          headers={["Rol", "Vakolatlar soni", "Amal"]}
          rows={(data.roles || []).map((r) => [
            r.name,
            r.permissions.length,
            <button
              onClick={() => {
                setEditingRole(r);
                setSelected(r.permissions);
              }}
            >
              Tahrirlash
            </button>,
          ])}
        />
      </Card>
      <Card title="Xodimga kirish huquqi berish">
        <Form
          key={editingUser?._id || "new-user"}
          onSubmit={async (v) => {
            const member = {
                branch: v.memberBranch,
                roles: memberRoles,
                grants,
                denies,
              },
              others = (editingUser?.memberships || [])
                .filter((m) => m.branch !== v.memberBranch)
                .map(({ branch, roles, grants, denies }) => ({
                  branch,
                  roles,
                  grants,
                  denies,
                }));
            const result = await run(
              editingUser ? "users/" + editingUser._id : "users",
              {
                ...(editingUser
                  ? {}
                  : { login: v.login, password: v.password }),
                memberships: [...others, member],
              },
              editingUser ? "PATCH" : "POST",
            );
            if (result) editUser(null);
            return result;
          }}
        >
          <Field
            name="login"
            label="Login"
            value={editingUser?.login}
            disabled={Boolean(editingUser)}
          />
          {!editingUser && (
            <Field
              name="password"
              label="Parol (12+ belgi)"
              type="password"
              minLength="12"
            />
          )}
          <label className="field">
            <span>Filial</span>
            <select
              name="memberBranch"
              aria-label="Filial"
              required
              value={memberBranch}
              onChange={(e) => editUser(editingUser, e.target.value)}
            >
              <option value="">Tanlang</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="permission-field">
            <legend>Biriktiriladigan rollar</legend>
            <div className="permission-grid">
              {(data.roles || []).map((r) => (
                <label key={r._id}>
                  <input
                    type="checkbox"
                    checked={memberRoles.includes(r._id)}
                    onChange={(e) =>
                      setMemberRoles((old) =>
                        e.target.checked
                          ? [...old, r._id]
                          : old.filter((id) => id !== r._id),
                      )
                    }
                  />
                  {r.name}
                </label>
              ))}
            </div>
          </fieldset>
          {checkList(grants, setGrants, "Qo‘shimcha individual vakolat")}
          {checkList(denies, setDenies, "Individual taqiq")}
        </Form>
        {editingUser && (
          <button onClick={() => editUser(null)}>Tahrirni bekor qilish</button>
        )}
        <Table
          headers={["Login", "Holat", "Filiallar", "Amal"]}
          rows={(data.users || []).map((u) => [
            u.login,
            u.active ? "Faol" : "Bloklangan",
            u.role === "super"
              ? "Barcha filiallar"
              : u.memberships
                  .map((m) => branches.find((b) => b._id === m.branch)?.name)
                  .join(", "),
            u.role !== "super" && (
              <div className="actions">
                <button
                  onClick={() =>
                    run("users/" + u._id, { active: !u.active }, "PATCH")
                  }
                >
                  {u.active ? "Bloklash" : "Ochish"}
                </button>
                <button onClick={() => editUser(u)}>
                  Vakolatni tahrirlash
                </button>
                <button onClick={() => editUser(u, "")}>
                  Filial biriktirish
                </button>
              </div>
            ),
          ])}
        />
      </Card>
    </>
  );
}

function ImportPanel({ branch, run, can, hasBranch }) {
  const fields = {
    groups: ["name", "language", "capacity"],
    students: [
      "name",
      "externalId",
      "grade",
      "birth",
      "certificate",
      "tariff",
      "residence",
    ],
    teachers: [
      "name",
      "externalId",
      "position",
      "qualification",
      "base",
      "hours",
      "norm",
      "days",
      "bonus",
      "deduction",
    ],
    certificates: ["studentId", "certificate"],
  };
  const [type, setType] = useState("groups"),
    [headers, setHeaders] = useState([]),
    [mapping, setMapping] = useState({}),
    [file, setFile] = useState(""),
    [preview, setPreview] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    setPreview(null);
    setFile("");
    setHeaders([]);
    setMapping({});
    setError("");
  }, [type, branch]);
  const permitted = (t) =>
    can(t === "certificates" ? "documents.update" : t + ".create");
  async function readFile(f) {
    setPreview(null);
    setError("");
    setBusy(true);
    try {
      if (!f || !f.name.endsWith(".xlsx") || f.size > 3_000_000)
        throw Error("3 MB gacha XLSX fayl tanlang");
      const buffer = await f.arrayBuffer(),
        { default: ExcelJS } = await import("exceljs"),
        wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer);
      const h = wb.worksheets[0].getRow(1).values.slice(1).map(String);
      setHeaders(h);
      setMapping(
        Object.fromEntries(
          fields[type].map((k) => [k, h.includes(k) ? k : ""]),
        ),
      );
      const bytes = new Uint8Array(buffer);
      let binary = "";
      for (const b of bytes) binary += String.fromCharCode(b);
      setFile(btoa(binary));
    } catch (e) {
      setError(e.message);
      setFile("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Card
        title="Excel import"
        subtitle="1. Faylni tanlang → 2. Ustunlarni moslang → 3. Preview → 4. Tasdiqlang"
      >
        <div className="info-box">
          Xato yoki dublikat bo‘lsa hech bir qator yozilmaydi. Guvohnoma
          biriktirishda o‘quvchining ID raqamidan foydalaning; yetakchi nollarni
          saqlash uchun katakni matn formatida yozing.
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Import turi</span>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {Object.entries({
                groups: "Guruhlar",
                students: "O‘quvchilar",
                teachers: "O‘qituvchilar va xodimlar",
                certificates: "Guvohnomalarni biriktirish",
              })
                .filter(([k]) => permitted(k))
                .map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            <span>XLSX fayl (1000 qatorgacha)</span>
            <input
              key={type + branch}
              type="file"
              accept=".xlsx"
              aria-label="Excel fayl"
              onChange={(e) => readFile(e.target.files[0])}
            />
          </label>
          <div className="form-action">
            <button
              disabled={busy}
              onClick={async () => {
                const { default: ExcelJS } = await import("exceljs"),
                  wb = new ExcelJS.Workbook(),
                  ws = wb.addWorksheet(type);
                ws.addRow(fields[type]);
                ws.columns.forEach((c) => {
                  c.width = 24;
                  c.numFmt = "@";
                });
                const url = URL.createObjectURL(
                  new Blob([await wb.xlsx.writeBuffer()]),
                );
                const a = document.createElement("a");
                a.href = url;
                a.download = type + ".xlsx";
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Shablonni yuklash
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className="negative">
            {error}
          </p>
        )}
        {headers.length > 0 && (
          <>
            <div className="mapping-grid">
              {fields[type].map((field) => (
                <label className="field" key={field}>
                  <span>{field}</span>
                  <select
                    aria-label={"Ustun " + field}
                    value={mapping[field] || ""}
                    onChange={(e) => {
                      setMapping({ ...mapping, [field]: e.target.value });
                      setPreview(null);
                    }}
                  >
                    <option value="">O‘tkazib yuborish</option>
                    {headers.map((h) => (
                      <option key={h}>{h}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <button
              className="primary"
              disabled={busy || !file || !hasBranch || !permitted(type)}
              onClick={async () => {
                setBusy(true);
                try {
                  const p = await run("imports/preview", {
                    type,
                    file,
                    mapping,
                  });
                  if (p) setPreview(p);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Tekshirilmoqda…" : "Previewni tekshirish"}
            </button>
          </>
        )}
      </Card>
      {preview && (
        <Card
          title="Import preview"
          subtitle={`${preview.rows.length} tayyor qator · ${preview.errors.length} xato · ${preview.duplicates.length} dublikat`}
        >
          <Table
            headers={["Qator", "Natija"]}
            rows={[...preview.errors, ...preview.duplicates].map((e) => [
              e.row,
              e.message,
            ])}
            empty="Xato va dublikat aniqlanmadi"
          />
          <Table
            headers={fields[type]}
            rows={preview.rows
              .slice(0, 20)
              .map((r) => fields[type].map((k) => r[k]))}
          />
          <p>
            Dastlabki 20 qator ko‘rsatilgan. Tasdiqlashda barcha qatorlar
            serverda yana tekshiriladi.
          </p>
          <button
            className="primary"
            disabled={
              busy ||
              preview.errors.length > 0 ||
              preview.duplicates.length > 0 ||
              preview.state === "committed"
            }
            onClick={async () => {
              setBusy(true);
              try {
                const result = await run("imports/" + preview._id + "/commit");
                if (result) setPreview({ ...preview, state: "committed" });
              } finally {
                setBusy(false);
              }
            }}
          >
            {preview.state === "committed"
              ? "Import yakunlandi"
              : "Importni tasdiqlash"}
          </button>
        </Card>
      )}
    </>
  );
}

function PaymentPanel({ branch, data, run, can, hasBranch, onReceipt }) {
  const [student, setStudent] = useState(""),
    [selected, setSelected] = useState({}),
    [tenders, setTenders] = useState([
      { account: "", method: "Naqd", amount: "" },
    ]),
    [busy, setBusy] = useState(false),
    [advanceOnly, setAdvanceOnly] = useState(false);
  useEffect(() => {
    setStudent("");
    setSelected({});
    setTenders([{ account: "", method: "Naqd", amount: "" }]);
  }, [branch]);
  const bills = (data.bills || []).filter(
      (b) => b.student === student && b.paid < b.amount,
    ),
    total = Object.values(selected).reduce((a, b) => a + Number(b), 0),
    payer = (data.students || []).find((s) => s._id === student);
  return (
    <Card
      title="To‘lov qabul qilish"
      subtitle="Bir nechta hisob · bitta kvitansiya · aralash to‘lov · avans"
    >
      <div className="form-grid">
        <label className="field">
          <span>O‘quvchi</span>
          <select
            aria-label="To‘lovchi o‘quvchi"
            value={student}
            onChange={(e) => {
              setStudent(e.target.value);
              setSelected({});
            }}
          >
            <option value="">Tanlang</option>
            {(data.students || []).map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} · {s.grade}
              </option>
            ))}
          </select>
        </label>
        <div className="balance-note">
          Mavjud avans<strong>{money(payer?.advance)}</strong>
        </div>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          try {
            const result = await run(
              advanceOnly ? "advance/apply" : "pay",
              {
                student,
                items: Object.entries(selected).map(([id, amount]) => ({
                  id,
                  amount: Number(amount),
                })),
                ...(advanceOnly
                  ? {}
                  : {
                      tenders: tenders.map((t) => ({
                        ...t,
                        amount: Number(t.amount),
                      })),
                    }),
                effectiveDate: new FormData(e.currentTarget).get(
                  "effectiveDate",
                ),
              },
              "POST",
              true,
            );
            if (result) {
              setSelected({});
              setTenders([{ account: "", method: "Naqd", amount: "" }]);
              if (result.id && !advanceOnly) onReceipt(result.id);
            }
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="invoice-options">
          {bills.length ? (
            bills.map((b) => (
              <label className="invoice-option" key={b._id}>
                <input
                  type="checkbox"
                  checked={b._id in selected}
                  onChange={(e) =>
                    setSelected((old) => {
                      const n = { ...old };
                      if (e.target.checked) n[b._id] = b.amount - b.paid;
                      else delete n[b._id];
                      return n;
                    })
                  }
                />
                <span>
                  <strong>{b.category}</strong>
                  <small>
                    {b.month} · Qoldiq {money(b.amount - b.paid)}
                  </small>
                </span>
                {b._id in selected && (
                  <input
                    aria-label={b.category + " to‘lov summasi"}
                    type="number"
                    min="1"
                    max={b.amount - b.paid}
                    required
                    value={selected[b._id]}
                    onChange={(e) =>
                      setSelected({ ...selected, [b._id]: e.target.value })
                    }
                  />
                )}
              </label>
            ))
          ) : (
            <div className="empty">
              O‘quvchini tanlang. Hisobsiz kirim avansga yoziladi.
            </div>
          )}
        </div>
        <div className="payment-total">
          <span>Tanlangan hisoblar jami</span>
          <strong data-testid="payment-total">{money(total)}</strong>
        </div>
        <label className="inline-check">
          <input
            type="checkbox"
            checked={advanceOnly}
            onChange={(e) => setAdvanceOnly(e.target.checked)}
          />{" "}
          Mavjud avansdan yopish (yangi kirim yaratilmaydi)
        </label>
        {!advanceOnly && (
          <div className="tender-list">
            {tenders.map((t, i) => (
              <div className="tender-row" key={i}>
                <label className="field">
                  <span>Kassa / bank</span>
                  <select
                    aria-label={"To‘lov kassasi " + (i + 1)}
                    required
                    value={t.account}
                    onChange={(e) =>
                      setTenders(
                        tenders.map((v, j) =>
                          j === i ? { ...v, account: e.target.value } : v,
                        ),
                      )
                    }
                  >
                    <option value="">Tanlang</option>
                    {(data.accounts || []).map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Usul</span>
                  <select
                    value={t.method}
                    onChange={(e) =>
                      setTenders(
                        tenders.map((v, j) =>
                          j === i ? { ...v, method: e.target.value } : v,
                        ),
                      )
                    }
                  >
                    {[
                      "Naqd",
                      "Bank",
                      "Karta",
                      "Terminal",
                      "Click",
                      "Payme",
                      "Uzum",
                    ].map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Qabul qilinadigan summa</span>
                  <input
                    aria-label={"Qabul summasi " + (i + 1)}
                    required
                    type="number"
                    min="1"
                    value={t.amount}
                    onChange={(e) =>
                      setTenders(
                        tenders.map((v, j) =>
                          j === i ? { ...v, amount: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                {tenders.length > 1 && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Usulni o‘chirish"
                    onClick={() =>
                      setTenders(tenders.filter((_, j) => i !== j))
                    }
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              disabled={tenders.length >= 10}
              onClick={() =>
                setTenders([
                  ...tenders,
                  { account: "", method: "Bank", amount: "" },
                ])
              }
            >
              + To‘lov usuli qo‘shish
            </button>
            <p>
              Ortiqcha summa avans:{" "}
              <strong>
                {money(
                  Math.max(
                    0,
                    tenders.reduce((a, t) => a + Number(t.amount), 0) - total,
                  ),
                )}
              </strong>
            </p>
          </div>
        )}
        <div className="form-grid">
          <Field
            name="effectiveDate"
            label="To‘lov sanasi"
            type="date"
            value={today()}
          />
          <div className="form-action">
            <button
              className="primary"
              disabled={
                busy ||
                !student ||
                !hasBranch ||
                !can("payments.create") ||
                (advanceOnly && !total)
              }
            >
              {busy
                ? "Saqlanmoqda…"
                : advanceOnly
                  ? "Avansdan yopish"
                  : "To‘lovni saqlash"}
            </button>
          </div>
        </div>
      </form>
    </Card>
  );
}

function PayrollPanel({
  rows,
  opts,
  name,
  numeric,
  disabled,
  run,
  dateField,
  accountField,
}) {
  const [parts, setParts] = useState([]),
    [editing, setEditing] = useState(null);
  const teacherFields = (t) => (
    <>
      <Field name="name" label="F.I.Sh." value={t?.name} />
      <Field
        name="externalId"
        label="Tashqi ID"
        value={t?.externalId}
        required={false}
      />
      <Field
        name="position"
        label="Lavozim"
        value={t?.position}
        required={false}
      />
      <Field
        name="qualification"
        label="Malaka toifasi"
        value={t?.qualification}
        required={false}
      />
      {numeric("base", "Bazaviy stavka", t?.base)}
      {numeric("hours", "Dars soatlari", t?.hours)}
      {numeric("norm", "Me’yor soati", t?.norm || 1)}
      {numeric("days", "Ish kunlari", t?.days)}
      {numeric("bonus", "Ustama / bonus", t?.bonus)}
      {numeric("deduction", "Ushlanma", t?.deduction)}
      <Field
        name="rule"
        label="Formula versiyasi (bo‘sh = demo tarif)"
        required={false}
        value={t?.rule}
        options={rows("payroll-rules").map((r) => ({
          value: r._id,
          label: r.name + " · v" + r.version,
        }))}
      />
    </>
  );
  return (
    <>
      <div className="info-box">
        Davlat stavkalari va soliq me’yorlari kiritilmagan. Barcha formulalar
        sozlanadigan demo parametrlar; hisoblash natijasida versiya va
        parametrlar snapshoti saqlanadi.
      </div>
      <Card title="O‘qituvchilar va xodimlar">
        <Table
          headers={[
            "F.I.Sh.",
            "Lavozim",
            "Malaka",
            "Stavka",
            "Soat / me’yor",
            "Amal",
          ]}
          rows={rows("teachers").map((t) => [
            t.name,
            t.position,
            t.qualification,
            money(t.base),
            `${t.hours} / ${t.norm}`,
            <button onClick={() => setEditing(t)}>Tahrirlash</button>,
          ])}
        />
        <h3>
          {editing ? "Xodim parametrlarini tahrirlash" : "Xodim qo‘shish"}
        </h3>
        <Form
          key={editing?._id || "new"}
          disabled={disabled(editing ? "teachers.update" : "teachers.create")}
          onSubmit={async (v) => {
            const result = await run(
              editing ? "teachers/" + editing._id : "teachers",
              v,
              editing ? "PATCH" : "POST",
            );
            if (result) setEditing(null);
            return result;
          }}
        >
          {teacherFields(editing)}
        </Form>
        {editing && (
          <button onClick={() => setEditing(null)}>Bekor qilish</button>
        )}
      </Card>
      <Card
        title="Maosh formula konstruktori"
        subtitle="Qat’iy, soatlik, kunlik yoki stavka × yuklama / me’yor; qo‘shimchalar bazaga nisbatan hisoblanadi."
      >
        <Form
          disabled={disabled("payroll-rules.create")}
          onSubmit={(v) =>
            run("payroll-rules", {
              ...v,
              additions: parts
                .filter((p) => p.direction === "add")
                .map(({ direction, ...p }) => p),
              deductions: parts
                .filter((p) => p.direction === "deduct")
                .map(({ direction, ...p }) => p),
            })
          }
        >
          <Field name="name" label="Formula nomi" />
          <Field
            name="mode"
            label="Bazani hisoblash"
            options={[
              { value: "tariff", label: "Stavka × soat / me’yor" },
              { value: "fixed", label: "Qat’iy stavka" },
              { value: "hourly", label: "Soat × narx" },
              { value: "daily", label: "Kun × narx" },
            ]}
          />
          <Field
            name="start"
            label="Amal boshlanishi"
            type="month"
            value={month}
          />
          <div className="full-width">
            {parts.map((part, i) => (
              <div className="formula-part" key={i}>
                <input
                  aria-label="Formula bandi nomi"
                  required
                  placeholder="Band nomi"
                  value={part.name}
                  onChange={(e) =>
                    setParts(
                      parts.map((p, j) =>
                        j === i ? { ...p, name: e.target.value } : p,
                      ),
                    )
                  }
                />
                <select
                  value={part.direction}
                  onChange={(e) =>
                    setParts(
                      parts.map((p, j) =>
                        j === i ? { ...p, direction: e.target.value } : p,
                      ),
                    )
                  }
                >
                  <option value="add">Qo‘shish</option>
                  <option value="deduct">Ushlash</option>
                </select>
                <select
                  value={part.kind}
                  onChange={(e) =>
                    setParts(
                      parts.map((p, j) =>
                        j === i ? { ...p, kind: e.target.value } : p,
                      ),
                    )
                  }
                >
                  <option value="amount">So‘m</option>
                  <option value="percent">Basis point (100=1%)</option>
                </select>
                <input
                  type="number"
                  min="0"
                  required
                  value={part.value}
                  onChange={(e) =>
                    setParts(
                      parts.map((p, j) =>
                        j === i ? { ...p, value: Number(e.target.value) } : p,
                      ),
                    )
                  }
                />
                <button
                  type="button"
                  aria-label="Bandni o‘chirish"
                  onClick={() => setParts(parts.filter((_, j) => i !== j))}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setParts([
                  ...parts,
                  { name: "", direction: "add", kind: "amount", value: 0 },
                ])
              }
            >
              + Formula bandi
            </button>
          </div>
        </Form>
        <Table
          headers={["Formula", "Versiya", "Model", "Amal", "Holat"]}
          rows={rows("payroll-rules").map((r) => [
            r.name,
            "v" + r.version,
            r.mode,
            r.start,
            "Demo",
          ])}
        />
      </Card>
      <Card
        title="Oylik maosh hisoblash"
        subtitle="Hisob avval qoralama bo‘ladi. Alohida Bosh admin tasdiqlagandan keyin majburiyat ledgerga yoziladi va to‘lash mumkin."
      >
        <Form
          disabled={disabled("salaries.create")}
          onSubmit={(v) => run("salaries", v)}
          title="Maosh hisoblash"
        >
          <Field name="month" label="Hisob oyi" type="month" value={month} />
        </Form>
        <Table
          headers={[
            "Xodim",
            "Oy",
            "Hisoblandi",
            "To‘landi",
            "Qoldiq",
            "Holat",
            "Amal",
          ]}
          rows={rows("salaries").map((s) => [
            name("teachers", s.teacher),
            s.month,
            money(s.amount),
            money(s.paid),
            money(s.amount - s.paid),
            {
              draft: "Qoralama",
              submitted: "Bosh admin tasdig‘i kutilmoqda",
              approved: "Tasdiqlangan",
              part_paid: "Qisman to‘langan",
              paid: "To‘langan",
            }[s.state] || "Eski hisob — migratsiya kerak",
            s.state === "draft" && (
              <button
                disabled={disabled("salaries.create")}
                onClick={() => run("salaries/" + s._id + "/submit")}
              >
                Tasdiqqa yuborish
              </button>
            ),
          ])}
        />
      </Card>
      <Card title="Maosh to‘lash">
        <Form
          disabled={disabled("salaries.approve")}
          onSubmit={(v) => run("salary-pay", v, "POST", true)}
        >
          <Field
            name="id"
            label="Maosh hisobi"
            options={rows("salaries")
              .filter(
                (s) =>
                  ["approved", "part_paid"].includes(s.state) &&
                  s.paid < s.amount,
              )
              .map((s) => ({
                value: s._id,
                label:
                  name("teachers", s.teacher) +
                  " / " +
                  s.month +
                  " / " +
                  money(s.amount - s.paid),
              }))}
          />
          {accountField()}
          {numeric("amount", "To‘lov summasi")}
          {dateField}
        </Form>
      </Card>
    </>
  );
}

function CashPanel({
  branch,
  rows,
  name,
  numeric,
  disabled,
  run,
  dateField,
  accountField,
  can,
  onError,
}) {
  const [reconciliation, setReconciliation] = useState(null);
  useEffect(() => {
    setReconciliation(null);
  }, [branch]);
  return (
    <>
      <Card
        title="Kassa va bank hisoblari"
        subtitle="Manfiy qoldiq bloklanadi. Har bir pul harakati ikki tomonlama ledgerga yoziladi."
        action={
          <button
            onClick={async () => {
              try {
                setReconciliation(await api("reconcile?branch=" + branch));
              } catch (e) {
                onError(e);
              }
            }}
          >
            Ledger bilan solishtirish
          </button>
        }
      >
        <Table
          headers={["Hisob", "Turi", "Qoldiq"]}
          rows={rows("accounts").map((a) => [
            a.name,
            a.kind === "cash" ? "Naqd kassa" : "Bank",
            money(a.balance),
          ])}
        />
        {reconciliation && (
          <div
            className={
              "notice " + (reconciliation.balanced ? "success" : "error")
            }
          >
            {reconciliation.balanced
              ? "Kassa va ledger mos"
              : "Tafovut aniqlandi"}{" "}
            · {reconciliation.journals} jurnal
          </div>
        )}
        <Form
          disabled={disabled("accounts.create")}
          onSubmit={(v) => run("accounts", v, "POST", true)}
        >
          <Field name="name" label="Hisob nomi" />
          <Field
            name="kind"
            label="Hisob turi"
            options={[
              { value: "cash", label: "Naqd kassa" },
              { value: "bank", label: "Bank hisobi" },
            ]}
          />
          {numeric("opening", "Boshlang‘ich qoldiq")}
          {dateField}
        </Form>
      </Card>
      <div className="two-columns">
        <Card title="Boshqa kirim">
          <Form
            disabled={disabled("entries.create")}
            onSubmit={(v) =>
              run("entries", { ...v, kind: "income" }, "POST", true)
            }
          >
            <Field name="category" label="Kategoriya" />
            {accountField()}
            {numeric("amount", "Summa")}
            {dateField}
            <Field name="note" label="Izoh" required={false} />
          </Form>
        </Card>
        <Card
          title="Kassalar orasida o‘tkazma"
          subtitle="Tanlangan filialning kassalari orasida"
        >
          <Form
            disabled={disabled("transfers.create")}
            onSubmit={(v) => run("transfers", v, "POST", true)}
          >
            {accountField("from", "Manba hisobi")}
            {accountField("to", "Qabul hisobi")}
            {numeric("amount", "Summa")}
            {dateField}
          </Form>
        </Card>
      </div>
      <Card
        title="Xarajat tasdiqlash"
        subtitle="Xarajatni yaratuvchi o‘z so‘rovini tasdiqlay olmaydi."
      >
        <Form
          disabled={disabled("expenses.create")}
          onSubmit={(v) => run("expenses", v)}
        >
          <Field name="category" label="Xarajat turi" />
          {accountField()}
          {numeric("amount", "Summa")}
          {dateField}
          <Field name="note" label="Izoh" required={false} />
        </Form>
        <Table
          headers={["Kategoriya", "Sana", "Summa", "Holat", "Amal"]}
          rows={rows("expenses").map((e) => [
            e.category,
            e.effectiveDate,
            money(e.amount),
            {
              submitted: "Tasdiq kutilmoqda",
              approved: "Tasdiqlangan",
              posted: "Chiqim qilingan",
              rejected: "Rad etilgan",
            }[e.state],
            can("expenses.approve") && (
              <div className="actions">
                {e.state === "submitted" && (
                  <button onClick={() => run("expenses/" + e._id + "/approve")}>
                    Tasdiqlash
                  </button>
                )}
                {e.state === "approved" && (
                  <button
                    onClick={() =>
                      run(
                        "expenses/" + e._id + "/post",
                        { effectiveDate: e.effectiveDate },
                        "POST",
                        true,
                      )
                    }
                  >
                    Chiqim qilish
                  </button>
                )}
              </div>
            ),
          ])}
        />
      </Card>
      <div className="two-columns">
        <Card
          title="Kunlik kassa sanog‘i"
          subtitle="Sanoq tafovuti qoldiqni avtomatik o‘zgartirmaydi."
        >
          <Form
            disabled={disabled("accounts.approve")}
            onSubmit={(v) => run("cash-closures", v, "POST", true)}
          >
            {accountField()}
            {numeric("counted", "Sanab chiqilgan summa")}
            {dateField}
            <Field name="reason" label="Tafovut sababi" required={false} />
          </Form>
        </Card>
        <Card title="Moliyaviy davrni yopish">
          <Form
            disabled={disabled("periods.approve")}
            onSubmit={(v) => run("periods/close", v)}
          >
            <Field
              name="month"
              label="Yopiladigan oy"
              type="month"
              value={month}
            />
          </Form>
          <Table
            headers={["Oy", "Holat"]}
            rows={rows("periods").map((p) => [
              p.month,
              p.closed ? "Yopilgan" : "Ochiq",
            ])}
          />
        </Card>
      </div>
    </>
  );
}

function ReportsPanel({ branch, can, onError, superAdmin }) {
  const [consolidated, setConsolidated] = useState(false);
  const [from, setFrom] = useState(month + "-01"),
    [to, setTo] = useState(today()),
    [summary, setSummary] = useState(null),
    [busy, setBusy] = useState(false);
  const query = `${consolidated ? "" : "branch=" + branch + "&"}from=${from}&to=${to}`;
  async function load() {
    if (!branch) return;
    setBusy(true);
    try {
      setSummary(await api("reports/summary?" + query));
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    setSummary(null);
    load();
  }, [branch, consolidated]);
  return (
    <>
      <Card
        title="Moliyaviy hisobot"
        subtitle="Sana oralig‘i kirim-chiqimga tegishli. Qarz, avans va kassa — joriy qoldiq."
      >
        <form
          className="report-filters"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <label className="field">
            <span>Boshlanish</span>
            <input
              type="date"
              required
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Tugash</span>
            <input
              type="date"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            Hisobotni ko‘rsatish
          </button>
          {can("reports.export") &&
            ["xlsx", "pdf"].map((format) => (
              <a
                className="button"
                key={format}
                href={apiUrl("reports/export?" + query + "&format=" + format)}
                download={"hisobot." + format}
              >
                <Download size={15} />
                {format.toUpperCase()}
              </a>
            ))}
        </form>
        <div className="period-shortcuts">
          {superAdmin && (
            <label className="inline-check">
              <input
                type="checkbox"
                checked={consolidated}
                onChange={(e) => setConsolidated(e.target.checked)}
              />
              Barcha filiallar
            </label>
          )}
          {[
            ["Bugun", today()],
            ["Shu oy", month + "-01"],
            ["Shu yil", month.slice(0, 4) + "-01-01"],
          ].map(([label, date]) => (
            <button
              key={label}
              onClick={() => {
                setFrom(date);
                setTo(today());
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>
      {summary && (
        <>
          <div className="metrics">
            {[
              ["Kirim", summary.income],
              ["Chiqim", summary.expense],
              ["Joriy qarz", summary.debt],
              ["Joriy avans", summary.advance],
            ].map(([label, value]) => (
              <div className="metric" key={label}>
                <div className="metric-label">{label}</div>
                <strong>{money(value)}</strong>
              </div>
            ))}
          </div>
          <Card title="Daromad va xarajat (hisoblash usuli)">
            <div className="metrics">
              {[
                ["Tan olingan daromad", summary.revenue],
                ["Hisoblangan xarajat", summary.cost],
                ["Natija", summary.profit],
              ].map(([label, value]) => (
                <div className="metric" key={label}>
                  <div className="metric-label">{label}</div>
                  <strong>{money(value)}</strong>
                </div>
              ))}
            </div>
            <Table
              headers={["Filial", "Kirim", "Chiqim"]}
              rows={summary.byBranch.map((b) => [
                b.name,
                money(b.income),
                money(b.expense),
              ])}
            />
          </Card>
          <Card title="Operatsiyalar">
            <Table
              headers={["Sana", "Turi", "Kategoriya", "Summa"]}
              rows={summary.entries.map((e) => [
                e.effectiveDate,
                e.kind === "income" ? "Kirim" : "Chiqim",
                e.category,
                money(e.amount),
              ])}
            />
          </Card>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
