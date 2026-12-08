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
  await db.execute(
    sql.raw(
      `ALTER TABLE "social_leads" ADD COLUMN IF NOT EXISTS "product_name_snapshot" varchar(160);`,
    ),
  );
  await db.execute(
    sql.raw(
      `ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "max_post_age_days" integer NOT NULL DEFAULT 30;`,
    ),
  );
  await db.execute(
    sql.raw(
      `ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "window_searches_used" integer NOT NULL DEFAULT 0;`,
    ),
  );
  await db.execute(
    sql.raw(
      `ALTER TABLE "workspaces" ADD COLUMN IF NOT EXISTS "window_reset_at" timestamptz;`,
    ),
  );

  console.log(
    "✅ Neon PostgreSQL schema synced (campaign_switches_used, product_name_snapshot, max_post_age_days & 5h search window ready).",
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
