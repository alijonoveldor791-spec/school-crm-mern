import mongoose from "mongoose";
export default async function teardown() {
  const db = process.env.ETIROF_E2E_DB;
  if (!/^etirof_e2e_\d{13}$/.test(db || ""))
    throw Error("Test bazasi nomi noto‘g‘ri");
  await mongoose.connect(
    `mongodb://127.0.0.1:27017/${db}?replicaSet=rs0&directConnection=true`,
  );
  try {
    if (mongoose.connection.name !== db) throw Error("Test bazasi mos emas");
    await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
  }
}
