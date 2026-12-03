import {
  existsSync,
  writeFileSync,
  readFileSync,
  appendFileSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
const file = new URL("../server/.env", import.meta.url);
if (!existsSync(file)) {
  writeFileSync(
    file,
    `MONGO_URI=mongodb://127.0.0.1:27017/etirof_dev_v2?replicaSet=rs0&directConnection=true\nJWT_SECRET=${randomBytes(48).toString("hex")}\nADMIN_PASSWORD=${randomBytes(18).toString("base64url")}\nPORT=4000\nAPP_URL=http://localhost:5173\n`,
  );
  console.log(
    "server/.env yaratildi. Lokal admin paroli shu faylda; Gitga kiritilmaydi.",
  );
} else console.log("Mavjud server/.env saqlandi.");
if (!/^BACKUP_KEY=/m.test(readFileSync(file, "utf8")))
  appendFileSync(file, `\nBACKUP_KEY=${randomBytes(32).toString("hex")}\n`);
