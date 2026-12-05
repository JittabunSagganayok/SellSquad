import { execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const plainEnv = resolve(root, ".env");
const encryptedEnv = resolve(root, ".env.encrypted");
const keysFile = resolve(root, ".env.keys");

console.log("⬇️ Pulling latest changes from GitHub (origin main)...");
execSync("git pull --rebase origin main", { cwd: root, stdio: "inherit" });

if (existsSync(encryptedEnv) && existsSync(keysFile)) {
  console.log("🔓 Decrypting .env.encrypted -> .env via dotenvx...");
  copyFileSync(encryptedEnv, plainEnv);
  execSync("npx --yes @dotenvx/dotenvx decrypt -f .env", {
    cwd: root,
    stdio: "inherit",
  });
} else if (existsSync(encryptedEnv) && !existsSync(keysFile)) {
  console.log(
    "⚠️ Found .env.encrypted, but .env.keys is not on this machine yet. Copy .env.keys once to auto-decrypt secrets.",
  );
}

console.log("📦 Ensuring dependencies & OpenSERP binary are up to date...");
execSync("npx --yes pnpm@10 install", { cwd: root, stdio: "inherit" });
execSync("node scripts/setup-machine.mjs", { cwd: root, stdio: "inherit" });

console.log("✅ Sync Load complete! Ready to code on this machine.");
