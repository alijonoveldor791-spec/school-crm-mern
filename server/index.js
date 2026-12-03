import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { integer, payroll, net } from './finance.js';
import { createMemoryModel } from './memory-store.js';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
dotenv.config({ override: true });

const { MONGO_URI } = process.env;
const rawJwt = process.env.JWT_SECRET;
const JWT_SECRET =
  rawJwt && rawJwt.length >= 32 && !rawJwt.startsWith('replace-')
    ? rawJwt
    : crypto.randomBytes(48).toString('hex');

const ADMIN_LOGIN = (process.env.ADMIN_LOGIN || '').trim() || 'admin';
const rawAdminPw = process.env.ADMIN_PASSWORD;
const ADMIN_PASSWORD =
  rawAdminPw && rawAdminPw.trim().length > 0 && !rawAdminPw.startsWith('replace-')
    ? rawAdminPw
    : 'etirof-admin-1234';

if (!rawJwt || !rawAdminPw) {
  console.warn(`[AI Studio] Using ephemeral runtime JWT secret / default preview admin credentials (login: ${ADMIN_LOGIN}).`);
}

mongoose.set('bufferCommands', false);
let dbConnected = false;
if (MONGO_URI) {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 3000 });
    dbConnected = true;
  } catch (err) {
    console.warn('[AI Studio] MongoDB connection failed, falling back to in-memory store:', err.message);
  }
} else {
  console.warn('[AI Studio] MONGO_URI not set — using in-memory store for preview.');
}

const schema = (fields) => new mongoose.Schema(fields, { timestamps: true });
const id = mongoose.Schema.Types.ObjectId;
const str = { type: String, required: true, trim: true };
const money = { type: Number, required: true, min: 0, validate: Number.isSafeInteger };

let Branch, User, Student, Bill, Entry, Group, Charge, Teacher, Salary;

if (dbConnected) {
  Branch = mongoose.model('Branch', schema({ name: str }));
  User = mongoose.model('User', schema({ login: { ...str, unique: true }, hash: str, role: { type: String, enum: ['super', 'branch'], required: true }, branch: id }));
  Student = mongoose.model('Student', schema({ branch: { type: id, required: true }, name: str, grade: str, tariff: money, birth: String, certificate: String, residence: { type: String, enum: ['commuter', 'boarding'], default: 'commuter' } }));
  Bill = mongoose.model('Bill', schema({ branch: id, student: id, month: str, amount: money, category: { type: String, default: 'Kontrakt' }, charge: id, paid: { type: Number, default: 0 } }));
  Bill.schema.index({ student: 1, month: 1, category: 1 }, { unique: true });
  Entry = mongoose.model('Entry', schema({ branch: { type: id, required: true }, bill: id, kind: { type: String, enum: ['income', 'expense'], required: true }, category: str, amount: money, method: str, note: String, actor: id, receipt: String, payroll: id }));
  Group = mongoose.model('Group', schema({ branch: id, name: str }));
  Group.schema.index({ branch: 1, name: 1 }, { unique: true });
  Charge = mongoose.model('Charge', schema({ branch: id, student: id, category: str, amount: money, discount: money, start: str, end: String, recurring: Boolean }));
  Charge.schema.index({ branch: 1, student: 1, category: 1 }, { unique: true });
  Teacher = mongoose.model('Teacher', schema({ branch: id, name: str, base: money, hours: money, norm: { ...money, min: 1 }, bonus: money, deduction: money }));
  Salary = mongoose.model('Salary', schema({ branch: id, teacher: id, month: str, amount: money, paid: { type: Number, default: 0 } }));
  Salary.schema.index({ teacher: 1, month: 1 }, { unique: true });
  await Promise.all([Bill.init(), Group.init(), Charge.init(), Salary.init()]);
  await User.init();
} else {
  Branch = createMemoryModel();
  User = createMemoryModel();
  Student = createMemoryModel({ residence: 'commuter' });
  Bill = createMemoryModel({ category: 'Kontrakt', paid: 0 });
  Entry = createMemoryModel();
  Group = createMemoryModel();
  Charge = createMemoryModel();
  Teacher = createMemoryModel();
  Salary = createMemoryModel({ paid: 0 });
}

const startSession = async () => {
  if (dbConnected) return mongoose.startSession();
  return {
    async withTransaction(fn) {
      return await fn();
    },
    async endSession() {}
  };
};

if (!(await User.exists({ login: ADMIN_LOGIN }))) {
  await User.create({ login: ADMIN_LOGIN, hash: await bcrypt.hash(ADMIN_PASSWORD, 10), role: 'super' });
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, frameguard: false }));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const wrap = (f) => (q, s, n) => Promise.resolve(f(q, s, n)).catch(n);
const fail = (s, m, c = 400) => s.status(c).json({ error: m });
const cookieOpts = (q) => {
  const isHttps = q.secure || q.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: 28800000
  };
};

app.post(
  '/api/login',
  rateLimit({ windowMs: 900000, limit: 20 }),
  wrap(async (q, s) => {
    const u = await User.findOne({ login: String(q.body.login) });
    if (!u || !(await bcrypt.compare(String(q.body.password), u.hash))) {
      return fail(s, 'Login yoki parol xato', 401);
    }
    s.cookie('session', jwt.sign({ sub: String(u._id) }, JWT_SECRET, { expiresIn: '8h' }), cookieOpts(q)).json({ ok: true });
  })
);

app.use(
  '/api',
  wrap(async (q, s, n) => {
    try {
      q.user = await User.findById(jwt.verify(q.cookies.session, JWT_SECRET).sub);
      if (!q.user) throw Error();
    } catch {
      return fail(s, 'Kirish talab qilinadi', 401);
    }
    n();
  })
);

app.post('/api/logout', (q, s) => s.clearCookie('session', cookieOpts(q)).json({ ok: true }));
app.get('/api/me', (q, s) => s.json({ role: q.user.role, login: q.user.login, branch: q.user.branch }));

const scope = (q) => (q.user.role === 'super' ? {} : { branch: q.user.branch });
const superOnly = (q, s, n) => (q.user.role === 'super' ? n() : fail(s, 'Ruxsat yo‘q', 403));

async function branch(q) {
  const b = q.user.role === 'super' ? q.body.branch : q.user.branch;
  if (!mongoose.isValidObjectId(b) || !(await Branch.exists({ _id: b }))) throw Error('Filial tanlang');
  return b;
}

app.get('/api/branches', wrap(async (q, s) => s.json(await Branch.find(q.user.role === 'super' ? {} : { _id: q.user.branch }))));
app.post('/api/branches', superOnly, wrap(async (q, s) => s.json(await Branch.create({ name: q.body.name }))));
app.post(
  '/api/users',
  superOnly,
  wrap(async (q, s) => {
    if (String(q.body.password).length < 12) return fail(s, 'Parol kamida 12 belgi');
    const b = await branch(q);
    const u = await User.create({ login: q.body.login, hash: await bcrypt.hash(q.body.password, 12), role: 'branch', branch: b });
    s.json({ login: u.login });
  })
);

app.get('/api/students', wrap(async (q, s) => s.json(await Student.find(scope(q)))));
app.post(
  '/api/students',
  wrap(async (q, s) =>
    s.json(
      await Student.create({
        branch: await branch(q),
        name: q.body.name,
        grade: q.body.grade,
        tariff: integer(q.body.tariff),
        birth: q.body.birth,
        certificate: q.body.certificate,
        residence: q.body.residence
      })
    )
  )
);

app.patch(
  '/api/students/:id',
  wrap(async (q, s) => {
    const filter = { _id: q.params.id, ...scope(q) };
    const patch = {
      name: q.body.name,
      grade: q.body.grade,
      tariff: integer(q.body.tariff),
      birth: q.body.birth || '',
      certificate: q.body.certificate || '',
      residence: q.body.residence === 'boarding' ? 'boarding' : 'commuter'
    };
    const updated = await Student.findOneAndUpdate(filter, { $set: patch }, { new: true, runValidators: true });
    if (!updated) return fail(s, 'O‘quvchi topilmadi', 404);
    s.json(updated);
  })
);

app.delete(
  '/api/students/:id',
  wrap(async (q, s) => {
    const removed = await Student.findOneAndDelete({ _id: q.params.id, ...scope(q) });
    if (!removed) return fail(s, 'O‘quvchi topilmadi', 404);
    s.json({ ok: true });
  })
);

const monthOf = (v) => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw Error('Oy noto‘g‘ri');
  return v;
};

const list = (p, Model) => app.get('/api/' + p, wrap(async (q, s) => s.json(await Model.find(scope(q)).lean())));
list('groups', Group);
list('charges', Charge);
list('teachers', Teacher);
list('salaries', Salary);
list('bills', Bill);

app.post('/api/groups', wrap(async (q, s) => s.json(await Group.create({ branch: await branch(q), name: q.body.name }))));

app.patch(
  '/api/groups/:id',
  wrap(async (q, s) => {
    const updated = await Group.findOneAndUpdate(
      { _id: q.params.id, ...scope(q) },
      { $set: { name: q.body.name } },
      { new: true, runValidators: true }
    );
    if (!updated) return fail(s, 'Guruh topilmadi', 404);
    s.json(updated);
  })
);

app.delete(
  '/api/groups/:id',
  wrap(async (q, s) => {
    const removed = await Group.findOneAndDelete({ _id: q.params.id, ...scope(q) });
    if (!removed) return fail(s, 'Guruh topilmadi', 404);
    s.json({ ok: true });
  })
);

app.post(
  '/api/charges',
  wrap(async (q, s) => {
    const b = await branch(q);
    const x = q.body;
    if (!(await Student.exists({ _id: x.student, branch: b }))) throw Error('O‘quvchi noto‘g‘ri');
    if (x.category === 'Kontrakt') throw Error('Kontrakt asosiy tarifda');
    const start = monthOf(x.start);
    const end = x.end ? monthOf(x.end) : undefined;
    if (end && end < start) throw Error('Muddat noto‘g‘ri');
    s.json(
      await Charge.findOneAndUpdate(
        { branch: b, student: x.student, category: x.category },
        {
          $set: {
            amount: integer(x.amount),
            discount: integer(x.discount),
            start,
            end: end || null,
            recurring: x.recurring === true || x.recurring === 'true'
          }
        },
        { upsert: true, new: true, runValidators: true }
      )
    );
  })
);

const teacherData = (x) => ({
  name: x.name,
  base: integer(x.base),
  hours: integer(x.hours),
  norm: integer(x.norm, 1),
  bonus: integer(x.bonus || 0),
  deduction: integer(x.deduction || 0)
});

app.post('/api/teachers', wrap(async (q, s) => s.json(await Teacher.create({ branch: await branch(q), ...teacherData(q.body) }))));

app.patch(
  '/api/teachers/:id',
  wrap(async (q, s) => {
    const updated = await Teacher.findOneAndUpdate(
      { _id: q.params.id, ...scope(q) },
      { $set: teacherData(q.body) },
      { new: true, runValidators: true }
    );
    if (!updated) return fail(s, 'O‘qituvchi topilmadi', 404);
    s.json(updated);
  })
);

app.delete(
  '/api/teachers/:id',
  wrap(async (q, s) => {
    const removed = await Teacher.findOneAndDelete({ _id: q.params.id, ...scope(q) });
    if (!removed) return fail(s, 'O‘qituvchi topilmadi', 404);
    s.json({ ok: true });
  })
);

app.post(
  '/api/import',
  wrap(async (q, s) => {
    const b = await branch(q);
    const { type, rows } = q.body;
    if (!Array.isArray(rows) || !rows.length || rows.length > 1000) throw Error('1–1000 qator');
    const session = await startSession();
    try {
      await session.withTransaction(async () => {
        for (const x of rows) {
          if (!String(x.name ?? '').trim()) throw Error('Ism bo‘sh');
          if (type === 'groups') {
            await Group.updateOne({ branch: b, name: x.name }, { $setOnInsert: { branch: b, name: x.name } }, { upsert: true, session });
          } else if (type === 'students') {
            if (!(await Group.exists({ branch: b, name: x.grade }).session(session))) throw Error('Avval guruhni yuklang: ' + x.grade);
            const match = x.certificate
              ? { branch: b, certificate: String(x.certificate) }
              : { branch: b, name: x.name, grade: x.grade, birth: x.birth || '' };
            await Student.updateOne(
              match,
              {
                $setOnInsert: {
                  branch: b,
                  name: x.name,
                  grade: x.grade,
                  birth: x.birth || '',
                  certificate: x.certificate || '',
                  tariff: integer(x.tariff || 0),
                  residence: x.residence === 'boarding' ? 'boarding' : 'commuter'
                }
              },
              { upsert: true, session, runValidators: true }
            );
          } else if (type === 'teachers') {
            const t = teacherData(x);
            await Teacher.updateOne({ branch: b, name: t.name }, { $setOnInsert: { branch: b, ...t } }, { upsert: true, session, runValidators: true });
          } else {
            throw Error('Import turi');
          }
        }
      });
      s.json({ ok: true, rows: rows.length });
    } finally {
      await session.endSession();
    }
  })
);

app.post(
  '/api/bills',
  wrap(async (q, s) => {
    const month = monthOf(q.body.month);
    const b = await branch(q);
    for (const st of await Student.find({ branch: b })) {
      const charges = await Charge.find({
        branch: b,
        student: st._id,
        start: { $lte: month },
        $or: [{ end: null }, { end: { $gte: month } }]
      });
      for (const c of [{ category: 'Kontrakt', amount: st.tariff, discount: 0, recurring: true }, ...charges]) {
        if (!c.recurring && c.start !== month) continue;
        await Bill.updateOne(
          { student: st._id, month, category: c.category },
          { $setOnInsert: { branch: b, amount: net(c.amount, c.discount), charge: c._id, paid: 0 } },
          { upsert: true }
        );
      }
    }
    s.json({ ok: true });
  })
);

app.post(
  '/api/salaries',
  wrap(async (q, s) => {
    const b = await branch(q);
    const month = monthOf(q.body.month);
    for (const t of await Teacher.find({ branch: b })) {
      await Salary.updateOne({ teacher: t._id, month }, { $setOnInsert: { branch: b, amount: payroll(t), paid: 0 } }, { upsert: true });
    }
    s.json({ ok: true });
  })
);

app.post(
  '/api/pay',
  wrap(async (q, s) => {
    const b = await branch(q);
    const { items, method, student } = q.body;
    if (!Array.isArray(items) || !items.length || items.length > 100 || new Set(items.map((x) => x.id)).size !== items.length) {
      throw Error('Hisoblar noto‘g‘ri');
    }
    if (!['Naqd', 'Bank', 'Karta', 'Terminal', 'Click', 'Payme', 'Uzum'].includes(method)) {
      throw Error('Usul noto‘g‘ri');
    }
    const session = await startSession();
    const receipt = new mongoose.Types.ObjectId().toString();
    try {
      await session.withTransaction(async () => {
        for (const x of items) {
          const amount = integer(x.amount, 1);
          const bill = await Bill.findOneAndUpdate(
            { _id: x.id, branch: b, student, $expr: { $gte: [{ $subtract: ['$amount', '$paid'] }, amount] } },
            { $inc: { paid: amount } },
            { session, new: true }
          );
          if (!bill) throw Error('Qarz yoki filial noto‘g‘ri');
          await Entry.create([{ branch: b, bill: bill._id, kind: 'income', category: bill.category, amount, method, actor: q.user._id, receipt }], { session });
        }
      });
      s.json({ receipt });
    } finally {
      await session.endSession();
    }
  })
);

app.post(
  '/api/salary-pay',
  wrap(async (q, s) => {
    const b = await branch(q);
    const amount = integer(q.body.amount, 1);
    const session = await startSession();
    try {
      await session.withTransaction(async () => {
        const sal = await Salary.findOneAndUpdate(
          { _id: q.body.id, branch: b, $expr: { $gte: [{ $subtract: ['$amount', '$paid'] }, amount] } },
          { $inc: { paid: amount } },
          { session, new: true }
        );
        if (!sal) throw Error('Maosh qoldig‘i noto‘g‘ri');
        await Entry.create([{ branch: b, payroll: sal._id, kind: 'expense', category: 'Ish haqi', amount, method: q.body.method, actor: q.user._id }], { session });
      });
      s.json({ ok: true });
    } finally {
      await session.endSession();
    }
  })
);

app.get('/api/entries', wrap(async (q, s) => s.json(await Entry.find(scope(q)).sort({ createdAt: -1 }))));
app.post(
  '/api/entries',
  wrap(async (q, s) => {
    const b = await branch(q);
    const { kind, category, method, note } = q.body;
    const amount = Number(q.body.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) return fail(s, 'Summa musbat butun son');
    if (q.body.bill) return fail(s, 'To‘lov uchun /api/pay ishlating');
    s.json(await Entry.create({ branch: b, kind, category, method, note, amount, actor: q.user._id }));
  })
);

app.delete(
  '/api/entries/:id',
  wrap(async (q, s) => {
    const removed = await Entry.findOneAndDelete({ _id: q.params.id, ...scope(q) });
    if (!removed) return fail(s, 'Yozuv topilmadi', 404);
    s.json({ ok: true });
  })
);

app.use('/api', (e, q, s, n) => {
  console.error(e.message);
  fail(s, 'Amal bajarilmadi. Ma’lumotlarni tekshiring.');
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (q, s) => s.sendFile(path.join(clientDist, 'index.html')));
}

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`API ready on http://0.0.0.0:${PORT}`));
