import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "../packages/db/src/index.ts";

async function main() {
  if (!isDatabaseConfigured()) {
    console.error("DATABASE_URL is not configured.");
    process.exit(1);
  }

  const db = getDb();
  await db.execute(
    sql.raw(
      `ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "campaign_switches_used" integer NOT NULL DEFAULT 0;`,
    ),
  );

  console.log("✅ Neon PostgreSQL schema synced (workspaces.campaign_switches_used ready).");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
