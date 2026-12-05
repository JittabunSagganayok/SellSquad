import { execSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const plainEnv = resolve(root, ".env");
const encryptedEnv = resolve(root, ".env.encrypted");

// 0. Export latest AI chat history into .specstory/history/*.md (auto-redacted)
console.log("📝 Exporting SpecStory + Antigravity chat history to Markdown...");
execSync("node scripts/export-specstory.mjs", {
  cwd: root,
  stdio: "inherit",
});

// 1. Safely encrypt .env into .env.encrypted (plain .env and .env.keys stay git-ignored!)
if (existsSync(plainEnv)) {
  console.log("🔐 Encrypting .env -> .env.encrypted via dotenvx...");
  copyFileSync(plainEnv, encryptedEnv);
  execSync("npx --yes @dotenvx/dotenvx encrypt -f .env.encrypted", {
    cwd: root,
    stdio: "inherit",
  });
}

// 2. Stage, commit (if changes exist), and push to GitHub
execSync("git add -A", { cwd: root, stdio: "inherit" });
const status = execSync("git status --porcelain", { cwd: root }).toString().trim();

if (status) {
  const stamp = new Date().toISOString().replace("T", " ").slice(0, 16);
  const customMsg = process.argv.slice(2).join(" ").trim();
  const msg = customMsg || `chore(sync): save workspace state (${stamp} UTC)`;
  execSync(`git commit -m "${msg.replace(/"/g, "'")}"`, {
    cwd: root,
    stdio: "inherit",
  });
} else {
  console.log("ℹ️ Working tree already clean.");
}

console.log("🚀 Pushing to GitHub (origin main)...");
execSync("git push -u origin main", { cwd: root, stdio: "inherit" });
console.log("✅ Sync Save complete! Ready to switch to your other machine.");
