import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { randomUUID } from "node:crypto";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { existsSync } from "node:fs";
import { refundPayment as refundService } from "./refunds.js";
import cors from "cors";
import { mountApiDocs } from "./api-docs.js";
import { submitSalary, approveSalary } from "./payroll.js";
import * as M from "./models.js";
import { integer, net, payroll, sum } from "./finance.js";
import {
  AppError,
  demand,
  text,
  objectId,
  monthOf,
  dateOf,
  today,
  allowed,
  branchFor,
  transaction,
  command,
  journal,
  moveAccount,
  reconcile,
  audit,
  permissions,
} from "./core.js";
import {
  previewImport,
  commitImport,
  commitBatch,
  importFields,
  studentData,
  teacherData,
} from "./imports.js";
import {
  generateBills,
  generateSalaries,
  receivePayment,
  applyAdvance,
  reversePayment,
  methods,
} from "./billing.js";

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const publicUser = (u) => ({
  _id: u._id,
  login: u.login,
  role: u.role,
  active: u.active,
  memberships: u.memberships,
});
const safeCell = (v) => (/^[=+@\-\t\r]/.test(String(v)) ? "'" + v : v);
export function createApp({ jwtSecret, webOrigin = "http://localhost:5173" }) {
  demand(jwtSecret?.length >= 32, "JWT secret sozlanmagan");
  const app = express();
  app.use((req, res, next) => {
    req.url = req.url.replace(/^\/api\/v1(?=\/|$)/, "/api");
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: webOrigin,
      credentials: true,
      methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Idempotency-Key"],
      exposedHeaders: ["X-Request-Id", "Content-Disposition"],
    }),
  );
  app.use(express.json({ limit: "5mb" }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set("X-Request-Id", req.requestId);
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("Origin") &&
      req.get("Origin") !== webOrigin &&
      req.get("Origin") !== `${req.protocol}://${req.get("host")}`
    )
      return next(new AppError("So‘rov manbasi rad etildi", 403));
    next();
  });
  app.get("/api/health", (req, res) =>
    res
      .status(mongoose.connection.readyState === 1 ? 200 : 503)
      .json({ ok: mongoose.connection.readyState === 1 }),
  );
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
  };
  mountApiDocs(app);
  app.post(
    "/api/login",
    rateLimit({
      windowMs: 900000,
      limit: 20,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    }),
    wrap(async (req, res) => {
      const u = await M.User.findOne({
        login: typeof req.body.login === "string" ? req.body.login : "",
        active: true,
      });
      demand(
        u && (await bcrypt.compare(String(req.body.password || ""), u.hash)),
        "Login yoki parol xato",
        401,
      );
      res
        .cookie(
          "session",
          jwt.sign({ sub: String(u._id), ver: u.sessionVersion }, jwtSecret, {
            expiresIn: "8h",
          }),
          cookie,
        )
        .json({ ok: true });
    }),
  );
  app.use(
    "/api",
    wrap(async (req, res, next) => {
      try {
        const token = jwt.verify(req.cookies.session, jwtSecret);
        req.user = await M.User.findOne({
          _id: token.sub,
          active: true,
          sessionVersion: token.ver,
        });
        demand(req.user, "Kirish talab qilinadi", 401);
      } catch {
        throw new AppError("Kirish talab qilinadi", 401, "UNAUTHENTICATED");
      }
      next();
    }),
  );
  const superOnly = (req, res, next) =>
    req.user.role === "super"
      ? next()
      : next(new AppError("Faqat Super Admin uchun", 403));
  app.post(
    "/api/logout",
    wrap(async (req, res) => {
      await M.User.updateOne(
        { _id: req.user._id },
        { $inc: { sessionVersion: 1 } },
      );
      res.clearCookie("session", cookie).json({ ok: true });
    }),
  );
  app.get(
    "/api/me",
    wrap(async (req, res) => {
      const access = {};
      for (const m of req.user.memberships) {
        const roles = await M.Role.find({ _id: { $in: m.roles } }).lean();
        access[String(m.branch)] = [
          ...new Set([...m.grants, ...roles.flatMap((r) => r.permissions)]),
        ].filter((p) => !m.denies.includes(p));
      }
      res.json({ ...publicUser(req.user), access });
    }),
  );
  app.get("/api/permissions", superOnly, (req, res) => res.json(permissions));
  async function submitApproval(req, branch, action, payload, target) {
    return transaction(
      branch,
      req.user._id,
      "approvals.submit",
      async (session) =>
        (
          await M.Approval.create(
            [{ branch, actor: req.user._id, action, payload, target }],
            { session },
          )
        )[0],
    );
  }
  app.get(
    "/api/approvals",
    wrap(async (req, res) => {
      const branch = req.query.branch;
      objectId(branch);
      demand(
        req.user.role === "super" ||
          req.user.memberships.some((m) => String(m.branch) === branch),
        "Filialga ruxsat yo‘q",
        403,
      );
      demand(
        await M.Branch.exists({ _id: branch, deletedAt: null }),
        "Filial o‘chirilgan",
        403,
      );
      res.json(
        await M.Approval.find({
          branch,
          ...(req.user.role === "super" ? {} : { actor: req.user._id }),
        })
          .sort({ createdAt: -1 })
          .lean(),
      );
    }),
  );
  app.post(
    "/api/approvals/:id/reject",
    superOnly,
    wrap(async (req, res) => {
      const b = await branchFor(req, "approvals.approve", true);
      res.json(
        await transaction(
          b,
          req.user._id,
          "approvals.reject",
          async (session) => {
            const approval = await M.Approval.findOneAndUpdate(
              {
                _id: objectId(req.params.id),
                branch: b,
                state: "submitted",
                actor: { $ne: req.user._id },
              },
              {
                $set: {
                  state: "rejected",
                  approvedBy: req.user._id,
                  reason: text(req.body.reason),
                },
              },
              { session, new: true },
            );
            demand(approval, "Ochiq so‘rov topilmadi", 409);
            if (approval.action === "salaries.approve")
              await M.Salary.updateOne(
                { _id: approval.target, branch: b, state: "submitted" },
                { $set: { state: "draft" } },
                { session },
              );
            return approval;
          },
        ),
      );
    }),
  );
  app.post(
    "/api/approvals/:id/approve",
    superOnly,
    wrap(async (req, res) => {
      const b = await branchFor(req, "approvals.approve", true);
      res.json(
        await transaction(
          b,
          req.user._id,
          "approvals.approve",
          async (session) => {
            const approval = await M.Approval.findOne({
              _id: objectId(req.params.id),
              branch: b,
            }).session(session);
            demand(approval, "So‘rov topilmadi", 404);
            if (approval.state === "approved") return approval;
            demand(
              approval.state === "submitted" &&
                String(approval.actor) !== String(req.user._id),
              "Boshqa xodimning ochiq so‘rovi tasdiqlanadi",
              409,
            );
            const requester = await M.User.findOne({
              _id: approval.actor,
              active: true,
            }).session(session);
            demand(requester, "So‘rovchi faol emas", 409);
            const p = approval.payload;
            let result;
            if (
              [
                "tariffs.create",
                "charges.create",
                "payroll-rules.create",
                "students.create",
                "teachers.create",
              ].includes(approval.action)
            ) {
              const resource = approval.action.split(".")[0];
              demand(
                await allowed(requester, b, approval.action),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              if (resource === "charges")
                demand(
                  await M.Student.exists({ _id: p.student, branch: b }).session(
                    session,
                  ),
                  "O‘quvchi topilmadi",
                  409,
                );
              const Model = {
                tariffs: M.Tariff,
                charges: M.Charge,
                "payroll-rules": M.PayrollRule,
                students: M.Student,
                teachers: M.Teacher,
              }[resource];
              if (resource === "students") {
                demand(
                  await M.Group.exists({ branch: b, name: p.grade }).session(
                    session,
                  ),
                  "Guruh topilmadi",
                  409,
                );
                if (p.certificate)
                  demand(
                    await allowed(requester, b, "documents.update"),
                    "Hujjat vakolati bekor qilingan",
                    403,
                  );
              }
              if (resource === "teachers" && p.rule)
                demand(
                  await M.PayrollRule.exists({
                    _id: p.rule,
                    branch: b,
                  }).session(session),
                  "Formula topilmadi",
                  409,
                );
              result = (
                await Model.create(
                  [{ ...p, branch: b, actor: approval.actor }],
                  { session },
                )
              )[0];
            } else if (approval.action === "salaries.approve") {
              demand(
                await allowed(requester, b, "salaries.create"),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              result = await approveSalary(approval, req.user._id, session);
            } else if (approval.action === "imports.commit") {
              const batch = await M.ImportBatch.findOne({
                _id: approval.target,
                branch: b,
                actor: approval.actor,
              }).session(session);
              demand(batch, "Import topilmadi", 404);
              demand(
                await allowed(requester, b, importPermission(batch.type)),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              if (
                batch.type === "students" &&
                batch.rows.some((r) => r.certificate)
              )
                demand(
                  await allowed(requester, b, "documents.update"),
                  "Hujjat vakolati bekor qilingan",
                  403,
                );
              result = await commitBatch(batch, b, approval.actor, session);
            } else if (approval.action === "teachers.update") {
              demand(
                await allowed(requester, b, "teachers.update"),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              result = await M.Teacher.findOneAndUpdate(
                {
                  _id: approval.target,
                  branch: b,
                  updatedAt: new Date(p.updatedAt),
                },
                { $set: p.values },
                { session, new: true, runValidators: true },
              );
              demand(
                result,
                "Xodim parametrlari o‘zgargan; qayta so‘rov yuboring",
                409,
              );
            } else if (approval.action === "students.update") {
              demand(
                await allowed(requester, b, "students.update"),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              if (p.values.certificate !== undefined)
                demand(
                  await allowed(requester, b, "documents.update"),
                  "Hujjat vakolati bekor qilingan",
                  403,
                );
              const update = { $set: p.values, $inc: { version: 1 } };
              if (p.clearTariff) update.$unset = { tariff: 1 };
              result = await M.Student.findOneAndUpdate(
                { _id: approval.target, branch: b, version: p.version },
                update,
                { session, new: true, runValidators: true },
              );
              demand(result, "Profil o‘zgargan; yangi so‘rov yuboring", 409);
            } else if (
              approval.action === "payments.reverse" ||
              approval.action === "payments.refund"
            ) {
              demand(
                await allowed(requester, b, "payments.reverse"),
                "So‘rovchi vakolati bekor qilingan",
                403,
              );
              dateOf(p.effectiveDate);
              demand(
                !(await M.Period.exists({
                  branch: b,
                  month: p.effectiveDate.slice(0, 7),
                  closed: true,
                }).session(session)),
                "Davr yopilgan",
                409,
              );
              const approvedReq = {
                body: p,
                params: { id: approval.target },
                user: req.user,
              };
              result =
                approval.action === "payments.reverse"
                  ? await reversePayment(approvedReq, b, session)
                  : await refundPayment(approvedReq, b, session);
            } else throw new AppError("So‘rov turi noma’lum");
            approval.state = "approved";
            approval.approvedBy = req.user._id;
            approval.result = JSON.parse(JSON.stringify(result));
            await approval.save({ session });
            return approval;
          },
        ),
      );
    }),
  );
  app.get(
    "/api/roles",
    superOnly,
    wrap(async (req, res) => res.json(await M.Role.find().lean())),
  );
  const validatePermissions = (values) => {
    demand(
      Array.isArray(values) && values.every((v) => permissions.includes(v)),
      "Vakolatlar noto‘g‘ri",
    );
    return values;
  };
  app.post(
    "/api/roles",
    superOnly,
    wrap(async (req, res) =>
      res.json(
        await M.Role.create({
          name: text(req.body.name),
          permissions: validatePermissions(req.body.permissions),
        }),
      ),
    ),
  );
  app.patch(
    "/api/roles/:id",
    superOnly,
    wrap(async (req, res) => {
      const role = await M.Role.findByIdAndUpdate(
        objectId(req.params.id),
        {
          name: text(req.body.name),
          permissions: validatePermissions(req.body.permissions),
        },
        { new: true, runValidators: true },
      );
      demand(role, "Rol topilmadi", 404);
      res.json(role);
    }),
  );
  app.get(
    "/api/users",
    superOnly,
    wrap(async (req, res) => res.json((await M.User.find()).map(publicUser))),
  );
  async function memberships(input) {
    demand(
      Array.isArray(input) &&
        input.length > 0 &&
        new Set(input.map((m) => m.branch)).size === input.length,
      "Filiallar takrorlanmasin",
    );
    for (const m of input) {
      demand(
        await M.Branch.exists({ _id: objectId(m.branch), deletedAt: null }),
        "Filial topilmadi",
      );
      demand(
        Array.isArray(m.roles) &&
          (await M.Role.countDocuments({ _id: { $in: m.roles } })) ===
            new Set(m.roles).size,
        "Rol topilmadi",
      );
      validatePermissions(m.grants || []);
      validatePermissions(m.denies || []);
    }
    return input.map((m) => ({
      branch: m.branch,
      roles: m.roles,
      grants: m.grants || [],
      denies: m.denies || [],
    }));
  }
  app.post(
    "/api/users",
    superOnly,
    wrap(async (req, res) => {
      demand(
        typeof req.body.password === "string" &&
          req.body.password.length >= 12 &&
          req.body.password.length <= 100,
        "Parol 12–100 belgi",
      );
      const user = await M.User.create({
        login: text(req.body.login, 80),
        hash: await bcrypt.hash(req.body.password, 12),
        memberships: await memberships(req.body.memberships),
      });
      res.json(publicUser(user));
    }),
  );
  app.patch(
    "/api/users/:id",
    superOnly,
    wrap(async (req, res) => {
      const user = await M.User.findOne({
        _id: objectId(req.params.id),
        role: "branch",
      });
      demand(user, "Filial foydalanuvchisi topilmadi", 404);
      if (req.body.memberships)
        user.memberships = await memberships(req.body.memberships);
      if (typeof req.body.active === "boolean") user.active = req.body.active;
      user.sessionVersion++;
      await user.save();
      res.json(publicUser(user));
    }),
  );
  app.get(
    "/api/branches",
    wrap(async (req, res) => {
      const includeDeleted = req.query.includeDeleted === "true";
      demand(
        !includeDeleted || req.user.role === "super",
        "Faqat Bosh admin o‘chirilgan filiallarni ko‘radi",
        403,
      );
      const match =
        req.user.role === "super"
          ? {}
          : { _id: { $in: req.user.memberships.map((m) => m.branch) } };
      if (!includeDeleted) match.deletedAt = null;
      res.json(await M.Branch.find(match).lean());
    }),
  );
  async function branchLifecycle(req, res, restore) {
    const id = objectId(req.params.id),
      session = await mongoose.startSession();
    let result;
    try {
      await session.withTransaction(async () => {
        const b = await M.Branch.findById(id).session(session);
        demand(b, "Filial topilmadi", 404);
        if (Boolean(b.deletedAt) === !restore) {
          result = b;
          return;
        }
        const before = {
          deletedAt: b.deletedAt || null,
          deletedBy: b.deletedBy || null,
        };
        const update = restore
          ? {
              $set: { deletedAt: null },
              $unset: { deletedBy: 1 },
              $inc: { lock: 1 },
            }
          : {
              $set: { deletedAt: new Date(), deletedBy: req.user._id },
              $inc: { lock: 1 },
            };
        result = await M.Branch.findByIdAndUpdate(id, update, {
          session,
          new: true,
        });
        await audit(
          id,
          req.user._id,
          restore ? "branches.restore" : "branches.delete",
          id,
          session,
          {
            before,
            after: { deletedAt: result.deletedAt, deletedBy: result.deletedBy },
          },
        );
      });
    } finally {
      await session.endSession();
    }
    res.json(result);
  }
  app.delete(
    "/api/branches/:id",
    superOnly,
    wrap((req, res) => branchLifecycle(req, res, false)),
  );
  app.post(
    "/api/branches/:id/restore",
    superOnly,
    wrap((req, res) => branchLifecycle(req, res, true)),
  );
  app.post(
    "/api/branches",
    superOnly,
    wrap(async (req, res) =>
      res.json(
        await M.Branch.create({
          name: text(req.body.name),
          code: text(req.body.code, 30),
          capacity: integer(req.body.capacity || 0),
        }),
      ),
    ),
  );
  app.patch(
    "/api/branches/:id",
    superOnly,
    wrap(async (req, res) => {
      const b = await M.Branch.findById(objectId(req.params.id));
      demand(b, "Filial topilmadi", 404);
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const values = {};
          if (req.body.name !== undefined) values.name = text(req.body.name);
          if (req.body.capacity !== undefined)
            values.capacity = integer(req.body.capacity);
          for (const k of ["blocked", "billingEnabled"])
            if (typeof req.body[k] === "boolean") values[k] = req.body[k];
          const changed = await M.Branch.updateOne(
            { _id: b._id, deletedAt: null },
            { $set: values, $inc: { lock: 1 } },
            { session },
          );
          demand(
            changed.matchedCount === 1,
            "Filial o‘chirilgan. Avval uni tiklang.",
            409,
          );
          await audit(
            b._id,
            req.user._id,
            "branches.update",
            b._id,
            session,
            values,
          );
        });
      } finally {
        await session.endSession();
      }
      res.json(await M.Branch.findById(b._id));
    }),
  );
  async function filter(req, permission) {
    if (req.query.branch) return { branch: await branchFor(req, permission) };
    if (req.user.role === "super")
      return {
        branch: {
          $in: (
            await M.Branch.find({ deletedAt: null }).select("_id").lean()
          ).map((b) => b._id),
        },
      };
    const ids = [];
    for (const m of req.user.memberships)
      if (await allowed(req.user, m.branch, permission)) ids.push(m.branch);
    demand(ids.length, "Bu amalga ruxsat yo‘q", 403);
    const active = await M.Branch.find({ _id: { $in: ids }, deletedAt: null })
      .select("_id")
      .lean();
    return { branch: { $in: active.map((b) => b._id) } };
  }
  const collections = {
    groups: M.Group,
    students: M.Student,
    teachers: M.Teacher,
    tariffs: M.Tariff,
    charges: M.Charge,
    bills: M.Bill,
    salaries: M.Salary,
    "payroll-rules": M.PayrollRule,
    accounts: M.Account,
    payments: M.Payment,
    entries: M.Entry,
    expenses: M.Expense,
    transfers: M.Transfer,
    periods: M.Period,
    audit: M.Audit,
  };
  for (const [path, Model] of Object.entries(collections)) {
    app.get(
      "/api/" + path,
      wrap(async (req, res) => {
        const query = await filter(req, path + ".read");
        if (req.query.month && ["bills", "salaries", "periods"].includes(path))
          query.month = monthOf(req.query.month);
        if (
          req.query.student &&
          ["bills", "charges", "payments"].includes(path)
        )
          query.student = objectId(req.query.student);
        const rows = await Model.find(query)
          .sort({ createdAt: -1 })
          .limit(5000)
          .lean();
        if (path === "students")
          for (const row of rows)
            if (!(await allowed(req.user, row.branch, "documents.read")))
              row.certificate = row.certificate ? "••••" : "";
        res.json(rows);
      }),
    );
  }
  const create = (path, Model, build) =>
    app.post(
      "/api/" + path,
      wrap(async (req, res) => {
        const branch = await branchFor(req, path + ".create", true);
        const data = await build(req, branch);
        if (
          req.user.role !== "super" &&
          (["tariffs", "charges", "payroll-rules", "teachers"].includes(path) ||
            (path === "students" && data.tariff !== undefined))
        )
          return res
            .status(201)
            .json(await submitApproval(req, branch, path + ".create", data));
        res
          .status(201)
          .json(
            await transaction(
              branch,
              req.user._id,
              path + ".create",
              async (session) =>
                (
                  await Model.create(
                    [{ ...data, branch, actor: req.user._id }],
                    { session },
                  )
                )[0],
            ),
          );
      }),
    );
  create("groups", M.Group, async (req) => ({
    name: text(req.body.name),
    language: req.body.language || "uz",
    capacity: integer(req.body.capacity || 0),
  }));
  create("students", M.Student, async (req, branch) => {
    const data = studentData(req.body);
    demand(
      await M.Group.exists({ branch, name: data.grade }),
      "Guruh topilmadi",
    );
    if (data.certificate)
      demand(
        await allowed(req.user, branch, "documents.update"),
        "Guvohnoma uchun vakolat kerak",
        403,
      );
    return data;
  });
  app.patch(
    "/api/students/:id",
    wrap(async (req, res) => {
      const branch = await branchFor(req, "students.update", true);
      const values = {};
      for (const k of [
        "name",
        "grade",
        "address",
        "phone",
        "guardian",
        "gender",
        "benefit",
      ])
        if (req.body[k] !== undefined)
          values[k] =
            k === "name" || k === "grade"
              ? text(req.body[k])
              : String(req.body[k]).slice(0, 300);
      if (req.body.birth !== undefined) {
        const d = String(req.body.birth);
        demand(
          !d ||
            (/^\d{4}-\d\d-\d\d$/.test(d) &&
              !isNaN(Date.parse(d)) &&
              new Date(d).toISOString().slice(0, 10) === d),
          "Sana noto‘g‘ri",
        );
        values.birth = d;
      }
      if (req.body.grade)
        demand(
          await M.Group.exists({ branch, name: req.body.grade }),
          "Guruh topilmadi",
        );
      if (req.body.certificate !== undefined) {
        demand(
          await allowed(req.user, branch, "documents.update"),
          "Guvohnoma vakolati yo‘q",
          403,
        );
        values.certificate = String(req.body.certificate).trim().slice(0, 80);
      }
      for (const k of ["tariff", "discount", "percent"])
        if (req.body[k] !== undefined && req.body[k] !== null)
          values[k] = integer(req.body[k]);
      if (values.percent !== undefined)
        demand(values.percent <= 10000, "Foiz 100% dan oshmasin");
      if (req.body.tariff === null) {
        delete values.tariff;
      }
      if (typeof req.body.tariffIncludesBoarding === "boolean")
        values.tariffIncludesBoarding = req.body.tariffIncludesBoarding;
      for (const [k, choices] of [
        ["residence", ["commuter", "boarding"]],
        ["status", ["active", "paused", "archived"]],
      ])
        if (req.body[k] !== undefined) {
          demand(choices.includes(req.body[k]), "Holat noto‘g‘ri");
          values[k] = req.body[k];
        }
      if (
        req.user.role !== "super" &&
        [
          "tariff",
          "discount",
          "percent",
          "benefit",
          "tariffIncludesBoarding",
        ].some((k) => Object.hasOwn(req.body, k))
      ) {
        const student = await M.Student.findOne({
          _id: objectId(req.params.id),
          branch,
          version: integer(req.body.version),
        });
        demand(student, "Profil topilmadi yoki tahrirlangan", 409);
        return res.json(
          await submitApproval(
            req,
            branch,
            "students.update",
            {
              values,
              version: student.version,
              clearTariff: req.body.tariff === null,
            },
            String(student._id),
          ),
        );
      }
      res.json(
        await transaction(
          branch,
          req.user._id,
          "students.update",
          async (session) => {
            const update = { $set: values, $inc: { version: 1 } };
            if (req.body.tariff === null) update.$unset = { tariff: 1 };
            const student = await M.Student.findOneAndUpdate(
              {
                _id: objectId(req.params.id),
                branch,
                version: integer(req.body.version),
              },
              update,
              { session, new: true, runValidators: true },
            );
            demand(
              student,
              "Profil topilmadi yoki boshqa operator tahrirlagan",
              409,
            );
            return student;
          },
        ),
      );
    }),
  );
  create("teachers", M.Teacher, async (req, branch) => {
    const data = teacherData(req.body);
    if (req.body.rule) {
      demand(
        await M.PayrollRule.exists({ _id: req.body.rule, branch }),
        "Formula topilmadi",
      );
      data.rule = req.body.rule;
    }
    return data;
  });
  app.patch(
    "/api/teachers/:id",
    wrap(async (req, res) => {
      const branch = await branchFor(req, "teachers.update", true);
      const values = teacherData(req.body);
      if (req.body.rule) {
        demand(
          await M.PayrollRule.exists({ _id: req.body.rule, branch }),
          "Formula topilmadi",
        );
        values.rule = req.body.rule;
      }
      if (req.user.role !== "super") {
        const teacher = await M.Teacher.findOne({
          _id: objectId(req.params.id),
          branch,
        });
        demand(teacher, "Xodim topilmadi", 404);
        return res.json(
          await submitApproval(
            req,
            branch,
            "teachers.update",
            { values, updatedAt: teacher.updatedAt },
            String(teacher._id),
          ),
        );
      }
      res.json(
        await transaction(
          branch,
          req.user._id,
          "teachers.update",
          async (session) => {
            const t = await M.Teacher.findOneAndUpdate(
              { _id: objectId(req.params.id), branch },
              { $set: values },
              { session, new: true, runValidators: true },
            );
            demand(t, "Xodim topilmadi", 404);
            return t;
          },
        ),
      );
    }),
  );
  const range = (x) => {
    const start = monthOf(x.start),
      end = x.end ? monthOf(x.end) : "";
    demand(!end || end >= start, "Muddat noto‘g‘ri");
    return { start, end };
  };
  create("tariffs", M.Tariff, async (req) => ({
    name: text(req.body.name),
    residence: req.body.residence,
    grade: req.body.grade || "",
    amount: integer(req.body.amount),
    includesBoarding: req.body.includesBoarding === true,
    ...range(req.body),
  }));
  create("charges", M.Charge, async (req, branch) => {
    demand(
      await M.Student.exists({ _id: req.body.student, branch }),
      "O‘quvchi topilmadi",
      404,
    );
    const category = text(req.body.category);
    demand(category.toLowerCase() !== "kontrakt", "Kontrakt asosiy tarifda");
    const data = {
      student: req.body.student,
      category,
      amount: integer(req.body.amount),
      discount: integer(req.body.discount || 0),
      percent: integer(req.body.percent || 0),
      benefit: String(req.body.benefit || ""),
      recurring: req.body.recurring === true,
      ...range(req.body),
    };
    net(data.amount, data.discount, data.percent);
    return data;
  });
  create("payroll-rules", M.PayrollRule, async (req, branch) => {
    const { name, mode, start, additions = [], deductions = [] } = req.body;
    for (const items of [additions, deductions]) {
      demand(Array.isArray(items) && items.length <= 20, "Formula juda katta");
      for (const item of items) {
        text(item.name);
        demand(["percent", "amount"].includes(item.kind), "Operator noto‘g‘ri");
        integer(item.value);
      }
    }
    payroll(
      { base: 100, hours: 1, norm: 1, days: 1 },
      { mode, additions, deductions },
    );
    const previous = await M.PayrollRule.findOne({
      branch,
      name: text(name),
    }).sort({ version: -1 });
    return {
      name: text(name),
      mode,
      start: monthOf(start),
      version: (previous?.version || 0) + 1,
      additions,
      deductions,
      demo: true,
    };
  });
  const importPermission = (type) =>
    type === "certificates"
      ? "documents.update"
      : {
          groups: "groups.create",
          students: "students.create",
          teachers: "teachers.create",
        }[type];
  app.get("/api/import-fields", (req, res) => res.json(importFields));
  app.post(
    "/api/imports/preview",
    wrap(async (req, res) => {
      const permission = importPermission(req.body.type);
      demand(permission, "Import turi noto‘g‘ri");
      const branch = await branchFor(req, permission, true);
      if (
        req.body.type === "students" &&
        JSON.stringify(req.body.mapping || req.body.rows || {}).includes(
          "certificate",
        )
      )
        demand(
          await allowed(req.user, branch, "documents.update"),
          "Guvohnoma vakolati yo‘q",
          403,
        );
      res.json(await previewImport(req, branch));
    }),
  );
  app.post(
    "/api/imports/:id/commit",
    wrap(async (req, res) => {
      const batch = await M.ImportBatch.findById(objectId(req.params.id));
      demand(batch, "Import topilmadi", 404);
      const branch = await branchFor(req, importPermission(batch.type), true);
      demand(String(batch.branch) === branch, "Boshqa filial importi", 403);
      demand(
        String(batch.actor) === String(req.user._id),
        "Faqat o‘zingizning importingiz",
        403,
      );
      if (batch.type === "students" && batch.rows.some((r) => r.certificate))
        demand(
          await allowed(req.user, branch, "documents.update"),
          "Guvohnoma vakolati yo‘q",
          403,
        );
      if (
        req.user.role !== "super" &&
        (batch.type === "teachers" ||
          (batch.type === "students" &&
            batch.rows.some((r) => r.tariff !== undefined)))
      ) {
        demand(
          !batch.rowErrors.length && !batch.duplicates.length,
          "Import xatolarini tuzating",
          409,
        );
        const existing = await M.Approval.findOne({
          branch,
          target: String(batch._id),
          action: "imports.commit",
          state: "submitted",
        });
        return res.json(
          existing ||
            (await submitApproval(
              req,
              branch,
              "imports.commit",
              { type: batch.type, count: batch.rows.length },
              String(batch._id),
            )),
        );
      }
      res.json(await commitImport(req, branch));
    }),
  );
  for (const [path, generate] of [
    ["bills", generateBills],
    ["salaries", generateSalaries],
  ])
    app.post(
      "/api/" + path,
      wrap(async (req, res) => {
        const branch = await branchFor(req, path + ".create", true),
          month = monthOf(req.body.month);
        res.json(
          await transaction(
            branch,
            req.user._id,
            path + ".generate",
            (session) => generate(branch, req.user._id, month, session),
            month + "-01",
          ),
        );
      }),
    );
  app.post(
    "/api/pay",
    wrap(async (req, res) => {
      const b = await branchFor(req, "payments.create", true);
      dateOf(req.body.effectiveDate);
      res.json(
        await command(req, b, "payments.create", (s) =>
          receivePayment(req, b, s),
        ),
      );
    }),
  );
  app.post(
    "/api/advance/apply",
    wrap(async (req, res) => {
      const b = await branchFor(req, "payments.create", true);
      dateOf(req.body.effectiveDate);
      res.json(
        await command(req, b, "advance.apply", (s) => applyAdvance(req, b, s)),
      );
    }),
  );
  app.post(
    "/api/payments/:id/reverse",
    wrap(async (req, res) => {
      const b = await branchFor(req, "payments.reverse", true);
      dateOf(req.body.effectiveDate);
      text(req.body.reason);
      objectId(req.params.id);
      demand(
        await M.Payment.exists({ _id: req.params.id, branch: b }),
        "To‘lov topilmadi",
        404,
      );
      if (req.user.role !== "super")
        return res.json(
          await submitApproval(
            req,
            b,
            "payments.reverse",
            req.body,
            req.params.id,
          ),
        );
      res.json(
        await command(req, b, "payments.reverse:" + req.params.id, (s) =>
          reversePayment(req, b, s),
        ),
      );
    }),
  );
  app.post(
    "/api/payments/:id/refund",
    wrap(async (req, res) => {
      const b = await branchFor(req, "payments.reverse", true),
        amount = integer(req.body.amount, 1),
        date = dateOf(req.body.effectiveDate);
      text(req.body.reason);
      objectId(req.params.id);
      demand(
        await M.Payment.exists({ _id: req.params.id, branch: b }),
        "To‘lov topilmadi",
        404,
      );
      if (req.user.role !== "super")
        return res.json(
          await submitApproval(
            req,
            b,
            "payments.refund",
            req.body,
            req.params.id,
          ),
        );
      res.json(
        await command(req, b, "payments.refund:" + req.params.id, (session) =>
          refundPayment(req, b, session),
        ),
      );
    }),
  );
  async function refundPayment(req, b, session) {
    return refundService(req, b, session);
  }
  app.post(
    "/api/accounts",
    wrap(async (req, res) => {
      const b = await branchFor(req, "accounts.create", true),
        opening = integer(req.body.opening || 0),
        date = dateOf(req.body.effectiveDate);
      res.json(
        await command(req, b, "accounts.create", async (session) => {
          const [account] = await M.Account.create(
            [
              {
                branch: b,
                actor: req.user._id,
                name: text(req.body.name),
                kind: req.body.kind,
                balance: opening,
              },
            ],
            { session },
          );
          await journal(
            b,
            req.user._id,
            "opening:" + account._id,
            date,
            [
              { account: String(account._id), debit: opening },
              { account: "equity", credit: opening },
            ],
            session,
          );
          return account;
        }),
      );
    }),
  );
  app.post(
    "/api/salaries/:id/submit",
    wrap(async (req, res) => {
      const branch = await branchFor(req, "salaries.create", true),
        id = objectId(req.params.id);
      res.json(
        await transaction(branch, req.user._id, "salaries.submit", (session) =>
          submitSalary(branch, req.user._id, id, session),
        ),
      );
    }),
  );
  app.post(
    "/api/salary-pay",
    wrap(async (req, res) => {
      const b = await branchFor(req, "salaries.approve", true),
        amount = integer(req.body.amount, 1),
        date = dateOf(req.body.effectiveDate);
      res.json(
        await command(req, b, "salaries.pay", async (session) => {
          const sal = await M.Salary.findOneAndUpdate(
            {
              _id: req.body.id,
              branch: b,
              state: { $in: ["approved", "part_paid"] },
              $expr: { $gte: [{ $subtract: ["$amount", "$paid"] }, amount] },
            },
            { $inc: { paid: amount } },
            { session, new: true },
          );
          demand(sal, "Maosh qoldig‘i noto‘g‘ri", 409);
          sal.state = sal.paid === sal.amount ? "paid" : "part_paid";
          await sal.save({ session });
          await moveAccount(b, req.body.account, -amount, session);
          const id = new mongoose.Types.ObjectId();
          await journal(
            b,
            req.user._id,
            "salary-payment:" + id,
            date,
            [
              { account: "payroll-payable", debit: amount },
              { account: req.body.account, credit: amount },
            ],
            session,
          );
          await M.Entry.create(
            [
              {
                branch: b,
                actor: req.user._id,
                kind: "expense",
                category: "Ish haqi",
                amount,
                account: req.body.account,
                payroll: sal._id,
                effectiveDate: date,
              },
            ],
            { session },
          );
          return { id, amount };
        }),
      );
    }),
  );
  create("expenses", M.Expense, async (req, b) => {
    demand(
      await M.Account.exists({ _id: req.body.account, branch: b }),
      "Kassa topilmadi",
    );
    return {
      category: text(req.body.category),
      amount: integer(req.body.amount, 1),
      account: req.body.account,
      note: String(req.body.note || ""),
      effectiveDate: dateOf(req.body.effectiveDate),
    };
  });
  app.post(
    "/api/expenses/:id/approve",
    superOnly,
    wrap(async (req, res) => {
      const b = await branchFor(req, "expenses.approve", true);
      res.json(
        await transaction(
          b,
          req.user._id,
          "expenses.approve",
          async (session) => {
            const e = await M.Expense.findOneAndUpdate(
              {
                _id: objectId(req.params.id),
                branch: b,
                state: "submitted",
                actor: { $ne: req.user._id },
              },
              { $set: { state: "approved", approvedBy: req.user._id } },
              { session, new: true },
            );
            demand(e, "Boshqa xodim yaratgan so‘rov tasdiqlanadi", 409);
            return e;
          },
        ),
      );
    }),
  );
  app.post(
    "/api/expenses/:id/post",
    superOnly,
    wrap(async (req, res) => {
      const b = await branchFor(req, "expenses.approve", true);
      dateOf(req.body.effectiveDate);
      res.json(
        await command(
          req,
          b,
          "expenses.post:" + objectId(req.params.id),
          async (session) => {
            const e = await M.Expense.findOneAndUpdate(
              { _id: req.params.id, branch: b, state: "approved" },
              { $set: { state: "posted" } },
              { session, new: true },
            );
            demand(e, "Tasdiqlangan xarajat topilmadi", 409);
            demand(
              e.effectiveDate === req.body.effectiveDate,
              "Xarajat sanasi bilan mos bo‘lsin",
            );
            await moveAccount(b, e.account, -e.amount, session);
            await journal(
              b,
              req.user._id,
              "expense:" + e._id,
              e.effectiveDate,
              [
                { account: "expense", debit: e.amount },
                { account: String(e.account), credit: e.amount },
              ],
              session,
            );
            await M.Entry.create(
              [
                {
                  branch: b,
                  actor: req.user._id,
                  kind: "expense",
                  category: e.category,
                  amount: e.amount,
                  account: e.account,
                  effectiveDate: e.effectiveDate,
                  note: e.note,
                },
              ],
              { session },
            );
            return e;
          },
        ),
      );
    }),
  );
  app.post(
    "/api/entries",
    wrap(async (req, res) => {
      const b = await branchFor(req, "entries.create", true),
        amount = integer(req.body.amount, 1),
        date = dateOf(req.body.effectiveDate);
      demand(
        req.body.kind === "income",
        "Chiqimni xarajat tasdiqlash orqali kiriting",
      );
      res.json(
        await command(req, b, "entries.income", async (session) => {
          const [entry] = await M.Entry.create(
            [
              {
                branch: b,
                actor: req.user._id,
                kind: "income",
                category: text(req.body.category),
                amount,
                account: req.body.account,
                note: String(req.body.note || ""),
                effectiveDate: date,
              },
            ],
            { session },
          );
          await moveAccount(b, req.body.account, amount, session);
          await journal(
            b,
            req.user._id,
            "income:" + entry._id,
            date,
            [
              { account: req.body.account, debit: amount },
              { account: "other-income", credit: amount },
            ],
            session,
          );
          return entry;
        }),
      );
    }),
  );
  app.post(
    "/api/transfers",
    wrap(async (req, res) => {
      const b = await branchFor(req, "transfers.create", true),
        amount = integer(req.body.amount, 1),
        date = dateOf(req.body.effectiveDate);
      demand(req.body.from !== req.body.to, "Turli kassalarni tanlang");
      res.json(
        await command(req, b, "transfers.create", async (session) => {
          await moveAccount(b, req.body.from, -amount, session);
          await moveAccount(b, req.body.to, amount, session);
          const [t] = await M.Transfer.create(
            [
              {
                branch: b,
                actor: req.user._id,
                from: req.body.from,
                to: req.body.to,
                amount,
                effectiveDate: date,
              },
            ],
            { session },
          );
          await journal(
            b,
            req.user._id,
            "transfer:" + t._id,
            date,
            [
              { account: req.body.to, debit: amount },
              { account: req.body.from, credit: amount },
            ],
            session,
          );
          return t;
        }),
      );
    }),
  );
  app.get(
    "/api/reconcile",
    wrap(async (req, res) => {
      const b = await branchFor(req, "accounts.read");
      res.json(await reconcile(b));
    }),
  );
  app.post(
    "/api/cash-closures",
    wrap(async (req, res) => {
      const b = await branchFor(req, "accounts.approve", true),
        counted = integer(req.body.counted),
        date = dateOf(req.body.effectiveDate);
      res.json(
        await command(req, b, "cash.close", async (session) => {
          const a = await M.Account.findOne({
            _id: req.body.account,
            branch: b,
          }).session(session);
          demand(a, "Kassa topilmadi", 404);
          const difference = counted - a.balance;
          if (difference) text(req.body.reason);
          return (
            await M.CashClosure.create(
              [
                {
                  branch: b,
                  actor: req.user._id,
                  account: a._id,
                  effectiveDate: date,
                  expected: a.balance,
                  counted,
                  difference,
                  reason: req.body.reason || "",
                },
              ],
              { session },
            )
          )[0];
        }),
      );
    }),
  );
  app.post(
    "/api/periods/close",
    wrap(async (req, res) => {
      const b = await branchFor(req, "periods.approve", true),
        month = monthOf(req.body.month);
      res.json(
        await transaction(b, req.user._id, "periods.close", async (session) => {
          demand(
            (await reconcile(b, session)).balanced,
            "Kassa va ledger mos emas",
            409,
          );
          demand(
            !(await M.Expense.exists({
              branch: b,
              state: { $in: ["submitted", "approved"] },
              effectiveDate: { $gte: month + "-01", $lte: month + "-31" },
            }).session(session)),
            "Tasdiqlanmagan xarajatlar mavjud",
            409,
          );
          demand(
            !(await M.Salary.exists({
              branch: b,
              month,
              state: { $in: ["draft", "submitted"] },
            }).session(session)),
            "Tasdiqlanmagan maosh hisoblari mavjud",
            409,
          );
          return M.Period.findOneAndUpdate(
            { branch: b, month },
            { $set: { closed: true, actor: req.user._id } },
            { session, upsert: true, new: true },
          );
        }),
      );
    }),
  );
  app.get(
    "/api/reports/summary",
    wrap(async (req, res) => res.json(await report(req))),
  );
  app.get(
    "/api/students/export",
    wrap(async (req, res) => {
      const b = await branchFor(req, "students.export"),
        documents = await allowed(req.user, b, "documents.read");
      const students = await M.Student.find({ branch: b })
        .sort({ name: 1 })
        .lean();
      const wb = new ExcelJS.Workbook(),
        sheet = wb.addWorksheet("O‘quvchilar");
      sheet.addRow(["studentId", "name", "grade", "birth", "certificate"]);
      for (const s of students)
        sheet.addRow(
          [
            String(s._id),
            s.name,
            s.grade,
            s.birth || "",
            documents ? s.certificate || "" : "••••",
          ].map(safeCell),
        );
      sheet.columns.forEach((c) => {
        c.width = 28;
        c.numFmt = "@";
      });
      res
        .type(
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        .attachment("oquvchilar.xlsx")
        .send(Buffer.from(await wb.xlsx.writeBuffer()));
    }),
  );
  async function report(req) {
    const query = await filter(req, "reports.read");
    const from = req.query.from ? dateOf(req.query.from) : "2000-01-01",
      to = req.query.to ? dateOf(req.query.to) : "2099-12-31";
    demand(from <= to, "Sana oralig‘i noto‘g‘ri");
    const entries = await M.Entry.find({
      ...query,
      effectiveDate: { $gte: from, $lte: to },
    }).lean();
    const bills = await M.Bill.find(query).lean(),
      students = await M.Student.find(query).lean(),
      accounts = await M.Account.find(query).lean();
    const journals = await M.Journal.find({
      ...query,
      effectiveDate: { $gte: from, $lte: to },
    }).lean();
    let revenue = 0n,
      cost = 0n;
    for (const j of journals)
      for (const l of j.lines) {
        if (["revenue", "other-income"].includes(l.account))
          revenue += BigInt(l.credit) - BigInt(l.debit);
        if (["expense", "payroll-expense"].includes(l.account))
          cost += BigInt(l.debit) - BigInt(l.credit);
      }
    const branchIds = [...new Set(entries.map((e) => String(e.branch)))],
      branchNames = await M.Branch.find({ _id: { $in: branchIds } }).lean();
    const byBranch = branchNames.map((b) => ({
      branch: b._id,
      name: b.name,
      income: sum(
        entries
          .filter(
            (e) => String(e.branch) === String(b._id) && e.kind === "income",
          )
          .map((e) => e.amount),
      ),
      expense: sum(
        entries
          .filter(
            (e) => String(e.branch) === String(b._id) && e.kind === "expense",
          )
          .map((e) => e.amount),
      ),
    }));
    return {
      from,
      to,
      income: sum(
        entries.filter((e) => e.kind === "income").map((e) => e.amount),
      ),
      expense: sum(
        entries.filter((e) => e.kind === "expense").map((e) => e.amount),
      ),
      debt: sum(bills.map((b) => b.amount - b.paid)),
      advance: sum(students.map((s) => s.advance)),
      cash: sum(accounts.map((a) => a.balance)),
      students: students.length,
      revenue: Number(revenue),
      cost: Number(cost),
      profit: Number(revenue - cost),
      byBranch,
      entries,
    };
  }
  app.get(
    "/api/reports/export",
    wrap(async (req, res) => {
      const b = req.query.branch
        ? await branchFor(req, "reports.export")
        : null;
      demand(
        b
          ? await allowed(req.user, b, "reports.read")
          : req.user.role === "super",
        "Hisobot o‘qish vakolati yo‘q",
        403,
      );
      const data = await report(req),
        rows = data.entries.map((e) => [
          e.effectiveDate,
          e.kind === "income" ? "Kirim" : "Chiqim",
          e.category,
          e.amount,
        ]);
      if (req.query.format === "xlsx") {
        const wb = new ExcelJS.Workbook(),
          sheet = wb.addWorksheet("Hisobot");
        sheet.addRow(["Sana", "Turi", "Kategoriya", "Summa"]);
        rows.forEach((r) => sheet.addRow(r.map(safeCell)));
        sheet.columns.forEach((c) => (c.width = 25));
        res
          .type(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          )
          .attachment("hisobot.xlsx");
        res.send(Buffer.from(await wb.xlsx.writeBuffer()));
      } else {
        demand(req.query.format === "pdf", "Format noto‘g‘ri");
        res.type("application/pdf").attachment("hisobot.pdf");
        const doc = new PDFDocument({ margin: 40 });
        const font = [
          process.env.PDF_FONT,
          "C:/Windows/Fonts/arial.ttf",
          "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ].find((p) => p && existsSync(p));
        if (font) doc.font(font);
        doc.pipe(res);
        doc.fontSize(20).text("E’tirof ERP — Hisobot");
        doc
          .fontSize(11)
          .text(`${data.from} / ${data.to}`)
          .text(`Kirim: ${data.income} UZS | Chiqim: ${data.expense} UZS`);
        rows.forEach((r) => doc.text(r.join(" | ")));
        doc.end();
      }
    }),
  );
  app.get(
    "/api/payments/:id/receipt",
    wrap(async (req, res) => {
      const b = await branchFor(req, "payments.read"),
        p = await M.Payment.findOne({
          _id: objectId(req.params.id),
          branch: b,
        }).lean();
      demand(p, "To‘lov topilmadi", 404);
      const student = await M.Student.findOne({
        _id: p.student,
        branch: b,
      }).lean();
      res.json({
        ...p,
        studentName: student?.name,
        refunds: await M.Refund.find({ branch: b, payment: p._id }).lean(),
        notice: "Ichki kvitansiya. Fiskal chek emas.",
      });
    }),
  );
  app.use("/api", (req, res) =>
    res.status(404).json({
      code: "NOT_FOUND",
      error: "Endpoint topilmadi",
      requestId: req.requestId,
    }),
  );
  app.use((e, req, res, next) => {
    const status = e.status || (e.code === 11000 ? 409 : 422);
    const message =
      e.code === 11000
        ? "Takroriy yozuv mavjud"
        : e instanceof mongoose.Error
          ? "Ma’lumot shakli noto‘g‘ri"
          : status >= 500
            ? "Server xatosi"
            : e.message;
    res.status(status).json({
      code: e.code === 11000 ? "DUPLICATE" : e.code || "VALIDATION",
      error: message,
      message,
      requestId: req.requestId,
      details: e.details,
    });
  });
  return app;
}
