import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "drizzle-kit";

// Load monorepo root .env.local / .env when running drizzle-kit from packages/db
for (const rel of ["../../.env.local", ".env.local", "../../.env", ".env"]) {
  const full = resolve(process.cwd(), rel);
  if (!existsSync(full)) continue;
  for (const rawLine of readFileSync(full, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line
      .slice(eqIdx + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Per Neon Postgres skill: prefer direct (non-pooled) connection for schema migrations
    url:
      process.env.DATABASE_URL_UNPOOLED ??
      process.env.DATABASE_URL ??
      "postgresql://sellsquad:sellsquad_dev@localhost:5432/sellsquad",
  },
  strict: true,
  verbose: true,
});
