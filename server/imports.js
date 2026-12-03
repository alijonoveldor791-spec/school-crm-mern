import ExcelJS from "exceljs";
import { Group, Student, Teacher, ImportBatch } from "./models.js";
import { integer } from "./finance.js";
import { demand, text, objectId, transaction } from "./core.js";
export const importFields = {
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
export function studentData(x) {
  const data = {
    name: text(x.name),
    grade: text(x.grade),
    residence: x.residence || "commuter",
    birth: x.birth || "",
    certificate: String(x.certificate || "").trim(),
    externalId: String(x.externalId || "").trim(),
  };
  demand(
    ["commuter", "boarding"].includes(data.residence),
    "Yashash turi noto‘g‘ri",
  );
  if (data.birth)
    demand(
      /^\d{4}-\d\d-\d\d$/.test(data.birth) &&
        !isNaN(Date.parse(data.birth)) &&
        new Date(data.birth).toISOString().slice(0, 10) === data.birth,
      "Tug‘ilgan sana YYYY-MM-DD formatida bo‘lsin",
    );
  if (x.tariff !== undefined && x.tariff !== "")
    data.tariff = integer(x.tariff);
  return data;
}
export function teacherData(x) {
  return {
    name: text(x.name),
    externalId: String(x.externalId || "").trim(),
    position: String(x.position || ""),
    qualification: String(x.qualification || ""),
    base: integer(x.base || 0),
    hours: integer(x.hours || 0),
    norm: integer(x.norm === "" || x.norm === undefined ? 1 : x.norm, 1),
    days: integer(x.days || 0),
    bonus: integer(x.bonus || 0),
    deduction: integer(x.deduction || 0),
  };
}
async function parseFile(file, mapping, type) {
  demand(
    typeof file === "string" && file.length < 4_000_000,
    "XLSX hajmi 3 MB dan oshmasin",
  );
  const buffer = Buffer.from(file, "base64");
  demand(
    buffer.length > 4 && buffer.readUInt32LE(0) === 0x04034b50,
    "Faqat XLSX fayl",
  );
  let size = 0,
    entries = 0;
  for (let i = 0; i < buffer.length - 46; i++) {
    if (buffer.readUInt32LE(i) !== 0x02014b50) continue;
    size += buffer.readUInt32LE(i + 24);
    entries++;
  }
  demand(
    entries > 0 && entries < 200 && size < 20_000_000,
    "XLSX arxivi juda katta",
  );
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  demand(
    ws && ws.rowCount > 1 && ws.rowCount <= 1001 && ws.columnCount <= 30,
    "1–1000 qator va 30 tagacha ustun",
  );
  const headers = ws
    .getRow(1)
    .values.slice(1)
    .map((v) => String(v || "").trim());
  demand(
    new Set(headers).size === headers.length && headers.every(Boolean),
    "Ustun sarlavhalari takrorlanmasin",
  );
  const pairs = Object.entries(
    mapping || Object.fromEntries(importFields[type].map((k) => [k, k])),
  ).filter(([, v]) => v);
  for (const [field, column] of pairs)
    demand(
      importFields[type].includes(field) && headers.includes(column),
      "Ustun mapping noto‘g‘ri",
    );
  const rows = [];
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const data = {};
    for (const [field, column] of pairs) {
      const cell = row.getCell(headers.indexOf(column) + 1);
      demand(
        !cell.formula &&
          !(
            cell.value &&
            typeof cell.value === "object" &&
            "hyperlink" in cell.value
          ),
        "Formula va havolalar qabul qilinmaydi",
      );
      data[field] =
        cell.value instanceof Date
          ? cell.value.toISOString().slice(0, 10)
          : cell.text.trim();
    }
    rows.push(data);
  });
  return rows;
}
async function validateRows(branch, type, rows, session) {
  const errors = [],
    duplicates = [],
    normalized = [],
    seen = new Set();
  for (const [i, x] of rows.entries()) {
    try {
      let data, match, Model;
      if (type === "groups") {
        Model = Group;
        data = {
          name: text(x.name),
          language: x.language || "uz",
          capacity: integer(x.capacity || 0),
        };
        match = { name: data.name };
      }
      if (type === "students") {
        Model = Student;
        data = studentData(x);
        demand(
          await Group.exists({ branch, name: data.grade }).session(
            session || null,
          ),
          "Guruh topilmadi: " + data.grade,
        );
        const alternatives = [{ name: data.name, birth: data.birth }];
        if (data.externalId) alternatives.push({ externalId: data.externalId });
        if (data.certificate)
          alternatives.push({ certificate: data.certificate });
        match = { $or: alternatives };
      }
      if (type === "teachers") {
        Model = Teacher;
        data = teacherData(x);
        match = {
          $or: [
            { name: data.name },
            ...(data.externalId ? [{ externalId: data.externalId }] : []),
          ],
        };
      }
      if (type === "certificates") {
        objectId(x.studentId);
        data = {
          studentId: x.studentId,
          certificate: text(
            typeof x.certificate === "string" ? x.certificate : "",
            80,
          ),
        };
        demand(
          await Student.exists({ _id: data.studentId, branch }).session(
            session || null,
          ),
          "O‘quvchi bu filialda topilmadi",
        );
        demand(
          !(await Student.exists({
            branch,
            _id: { $ne: data.studentId },
            certificate: data.certificate,
          }).session(session || null)),
          "Guvohnoma boshqa o‘quvchiga biriktirilgan",
        );
      }
      const keys =
        type === "certificates"
          ? ["id:" + data.studentId, "cert:" + data.certificate]
          : type === "groups"
            ? [data.name]
            : [
                "name:" + data.name + ":" + (data.birth || ""),
                ...(data.externalId ? ["ext:" + data.externalId] : []),
                ...(data.certificate ? ["cert:" + data.certificate] : []),
              ];
      demand(!keys.some((k) => seen.has(k)), "Faylda takroriy qator");
      keys.forEach((k) => seen.add(k));
      if (
        Model &&
        (await Model.exists({ branch, ...match }).session(session || null))
      )
        duplicates.push({
          row: i + 2,
          message: "Mavjud yoki o‘xshash yozuv; avtomatik birlashtirilmaydi",
        });
      normalized.push(data);
    } catch (e) {
      errors.push({ row: i + 2, message: e.message });
    }
  }
  return { rows: normalized, errors, duplicates };
}
export async function previewImport(req, branch) {
  const { type } = req.body;
  demand(Object.hasOwn(importFields, type), "Import turi noto‘g‘ri");
  const rows = req.body.file
    ? await parseFile(req.body.file, req.body.mapping, type)
    : req.body.rows;
  demand(
    Array.isArray(rows) && rows.length > 0 && rows.length <= 1000,
    "1–1000 qator kerak",
  );
  const result = await validateRows(branch, type, rows);
  const batch = await ImportBatch.create({
    branch,
    actor: req.user._id,
    type,
    rows: result.rows,
    rowErrors: result.errors,
    duplicates: result.duplicates,
  });
  return { ...batch.toObject(), errors: batch.rowErrors };
}
export async function commitImport(req, branch) {
  return transaction(
    branch,
    req.user._id,
    "imports.commit",
    async (session) => {
      const batch = await ImportBatch.findOne({
        _id: req.params.id,
        branch,
        actor: req.user._id,
      }).session(session);
      demand(batch, "Import topilmadi", 404);
      return commitBatch(batch, branch, req.user._id, session);
    },
  );
}
export async function commitBatch(batch, branch, actor, session) {
  if (batch.state === "committed") return batch.result;
  demand(
    !batch.rowErrors.length && !batch.duplicates.length,
    "Avval preview xatolari va dublikatlarni tuzating",
    409,
  );
  const checked = await validateRows(branch, batch.type, batch.rows, session);
  demand(
    !checked.errors.length && !checked.duplicates.length,
    "Ma’lumotlar o‘zgargan; previewni qaytadan yarating",
    409,
  );
  for (const row of checked.rows) {
    const data = { ...row, branch, actor };
    if (batch.type === "certificates")
      await Student.updateOne(
        { _id: row.studentId, branch },
        {
          $set: { certificate: row.certificate, actor },
          $inc: { version: 1 },
        },
        { session, runValidators: true },
      );
    else
      await { groups: Group, students: Student, teachers: Teacher }[
        batch.type
      ].create([data], { session });
  }
  batch.state = "committed";
  batch.result = { id: batch._id, count: checked.rows.length };
  await batch.save({ session });
  return batch.result;
}
