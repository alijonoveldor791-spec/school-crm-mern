import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const cwd = new URL("../", import.meta.url);
function database(value) {
  if (!/^etirof_[a-zA-Z0-9_]+$/.test(value))
    throw Error("Faqat etirof_ prefiksli baza");
  return value;
}
function keyBuffer(key) {
  if (!/^[a-f0-9]{64}$/i.test(key || ""))
    throw Error("BACKUP_KEY 32 bayt hex bo‘lsin");
  return Buffer.from(key, "hex");
}
function docker(args, input) {
  return execFileSync("docker", ["compose", "exec", "-T", "mongo", ...args], {
    cwd,
    input,
    maxBuffer: 128 * 1024 * 1024,
    stdio: ["pipe", "pipe", "pipe"],
  });
}
export function backup(db, file, key) {
  const archive = docker([
    "mongodump",
    "--db",
    database(db),
    "--archive",
    "--gzip",
  ]);
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", keyBuffer(key), iv),
    encrypted = Buffer.concat([cipher.update(archive), cipher.final()]);
  writeFileSync(
    file,
    Buffer.concat([Buffer.from("ETRF1"), iv, cipher.getAuthTag(), encrypted]),
  );
}
export function restore(file, source, target, key) {
  if (!/^etirof_restore_[a-zA-Z0-9_]+$/.test(target))
    throw Error("Tiklash faqat yangi etirof_restore_ bazaga ruxsat");
  const buffer = readFileSync(file);
  if (buffer.subarray(0, 5).toString() !== "ETRF1")
    throw Error("Backup formati noto‘g‘ri");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyBuffer(key),
    buffer.subarray(5, 17),
  );
  decipher.setAuthTag(buffer.subarray(17, 33));
  const archive = Buffer.concat([
    decipher.update(buffer.subarray(33)),
    decipher.final(),
  ]);
  const collections = docker([
    "mongosh",
    "--quiet",
    "--eval",
    `db.getSiblingDB('${database(target)}').getCollectionNames().length`,
  ])
    .toString()
    .trim();
  if (collections !== "0")
    throw Error("Tiklash manzili bo‘sh baza bo‘lishi kerak");
  docker(
    [
      "mongorestore",
      "--archive",
      "--gzip",
      "--stopOnError",
      "--nsInclude",
      database(source) + ".*",
      "--nsFrom",
      source + ".*",
      "--nsTo",
      database(target) + ".*",
    ],
    archive,
  );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { default: dotenv } = await import("dotenv");
  dotenv.config({
    path: fileURLToPath(new URL("../server/.env", import.meta.url)),
  });
  const [action, source, target] = process.argv.slice(2);
  if (action === "backup") {
    mkdirSync("backups", { recursive: true });
    const file = resolve(
      "backups",
      database(source) + "-" + Date.now() + ".enc",
    );
    backup(source, file, process.env.BACKUP_KEY);
    console.log("Shifrlangan backup:", file);
  } else if (action === "restore") {
    restore(process.argv[5], source, target, process.env.BACKUP_KEY);
    console.log("Tiklandi:", target);
  } else
    throw Error(
      "backup <db> yoki restore <source-db> <etirof_restore_db> <file>",
    );
}
