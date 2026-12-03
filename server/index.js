import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createApp } from "./app.js";
import { initModels, User, Branch } from "./models.js";
import { transaction, today } from "./core.js";
import { generateBills } from "./billing.js";
const { MONGO_URI, JWT_SECRET, ADMIN_PASSWORD } = process.env;
if (
  !MONGO_URI ||
  !JWT_SECRET ||
  JWT_SECRET.length < 32 ||
  JWT_SECRET.startsWith("replace-")
)
  throw Error(".env ichida MONGO_URI va JWT_SECRET ni sozlang");
if (process.env.NODE_ENV === "production")
  throw Error(
    "P0 qabul testlari va OPEN_DECISIONS tasdiqlanmaguncha production bloklangan",
  );
await mongoose.connect(MONGO_URI);
const hello = await mongoose.connection.db.admin().command({ hello: 1 });
if (!hello.setName) throw Error("MongoDB replica set kerak");
await initModels();
if (!(await User.exists({ role: "super" }))) {
  if (
    !ADMIN_PASSWORD ||
    ADMIN_PASSWORD.length < 12 ||
    ADMIN_PASSWORD.startsWith("replace-")
  )
    throw Error("ADMIN_PASSWORD kamida 12 belgi bo‘lsin");
  await User.create({
    login: process.env.ADMIN_LOGIN || "admin",
    hash: await bcrypt.hash(ADMIN_PASSWORD, 12),
    role: "super",
  });
}
const server = createApp({
  jwtSecret: JWT_SECRET,
  webOrigin: process.env.APP_URL,
}).listen(Number(process.env.PORT || 4000), "127.0.0.1", () =>
  console.log("API ready: http://127.0.0.1:" + (process.env.PORT || 4000)),
);
let running = false;
async function monthlyBilling() {
  if (running) return;
  running = true;
  try {
    const month = today().slice(0, 7),
      actor = (await User.findOne({ role: "super", active: true }))?._id;
    if (!actor) return;
    for (const b of await Branch.find({
      blocked: false,
      billingEnabled: true,
      deletedAt: null,
    })) {
      try {
        await transaction(
          b._id,
          actor,
          "bills.automatic",
          (s) => generateBills(b._id, actor, month, s),
          month + "-01",
        );
      } catch (e) {
        console.error("Avtomatik hisob bajarilmadi:", String(b._id), e.message);
      }
    }
  } finally {
    running = false;
  }
}
const timer = setInterval(
  () => monthlyBilling().catch((e) => console.error(e.message)),
  60_000,
);
await monthlyBilling();
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => mongoose.disconnect().then(() => process.exit(0)));
  });
