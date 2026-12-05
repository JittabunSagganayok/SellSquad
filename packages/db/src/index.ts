import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let cachedDb: Database | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): Database {
  if (cachedDb) return cachedDb;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and configure PostgreSQL.",
    );
  }

  const client = postgres(connectionString, {
    max: 10,
    idle_timeout: 20,
    prepare: false, // Compatible with Supabase / Neon connection poolers (PgBouncer)
  });

  cachedDb = drizzle(client, { schema });
  return cachedDb;
}

export * from "./schema";
export * from "./ledger";
