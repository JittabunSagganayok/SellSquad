import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let envChecked = false;

/**
 * Loads root or local `.env.local` / `.env` files in the monorepo if DATABASE_URL
 * has not yet been populated in `process.env` (never overwrites existing env vars,
 * and never prints connection strings).
 */
export function ensureMonorepoEnvLoaded(): void {
  if (envChecked || process.env.DATABASE_URL?.trim()) {
    envChecked = true;
    return;
  }
  envChecked = true;

  const candidates = [
    resolve(process.cwd(), ".env.local"),
    resolve(process.cwd(), "../../.env.local"),
    resolve(process.cwd(), ".env"),
    resolve(process.cwd(), "../../.env"),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const content = readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (key && process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable env file
    }
  }
}

const globalForDb = globalThis as unknown as {
  __sellscoutDb?: Database;
};

export function isDatabaseConfigured(): boolean {
  ensureMonorepoEnvLoaded();
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): Database {
  ensureMonorepoEnvLoaded();
  if (globalForDb.__sellscoutDb) return globalForDb.__sellscoutDb;

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Run `neon deploy` or configure .env.local.",
    );
  }

  // Uses pooled connection string (-pooler) with prepare: false per Neon Postgres best practices
  const client = postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    prepare: false,
  });

  const db = drizzle(client, { schema });
  globalForDb.__sellscoutDb = db;
  return db;
}

export * from "./schema";
export * from "./ledger";
