import { execFileSync } from "node:child_process";
const cwd = new URL("../", import.meta.url),
  run = (args) =>
    execFileSync("docker", ["compose", ...args], { cwd, stdio: "inherit" });
run(["up", "-d"]);
run([
  "exec",
  "-T",
  "mongo",
  "mongosh",
  "--quiet",
  "--eval",
  "try { rs.status(); } catch { rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]}); }",
]);
let primary = false;
for (let attempt = 0; attempt < 60; attempt++) {
  try {
    const result = execFileSync(
      "docker",
      [
        "compose",
        "exec",
        "-T",
        "mongo",
        "mongosh",
        "--quiet",
        "--eval",
        "db.hello().isWritablePrimary",
      ],
      { cwd, encoding: "utf8" },
    );
    if (result.trim() === "true") {
      primary = true;
      break;
    }
  } catch {}
  await new Promise((resolve) => setTimeout(resolve, 500));
}
if (!primary) throw Error("MongoDB PRIMARY holatiga kelmadi");
console.log("MongoDB rs0 PRIMARY tayyor.");
