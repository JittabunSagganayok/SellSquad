import {
  boolean,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { workspaces } from "./core";
import { creditReasonEnum, subscriptionStatusEnum } from "./enums";

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  stripeCustomerId: varchar("stripe_customer_id", { length: 128 }).notNull(),
  stripeSubscriptionId: varchar("stripe_subscription_id", {
    length: 128,
  }).unique(),
  stripePriceId: varchar("stripe_price_id", { length: 128 }),
  status: subscriptionStatusEnum("status").notNull().default("incomplete"),
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * Append-only double-checked credit ledger.
 * Every credit addition, hold, or refund MUST insert an immutable row here
 * inside the same DB transaction that updates workspaces.credit_balance.
 */
export const creditLedger = pgTable(
  "credit_ledger",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    delta: integer("delta").notNull(),
    reason: creditReasonEnum("reason").notNull(),
    referenceId: varchar("reference_id", { length: 160 }).notNull(),
    balanceAfter: integer("balance_after").notNull(),
    note: varchar("note", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("credit_ledger_idempotency_idx").on(
      t.workspaceId,
      t.reason,
      t.referenceId,
    ),
    index("credit_ledger_workspace_created_idx").on(
      t.workspaceId,
      t.createdAt,
    ),
  ],
);

export const webhookEvents = pgTable("webhook_events", {
  eventId: varchar("event_id", { length: 160 }).primaryKey(),
  provider: varchar("provider", { length: 32 }).notNull(), // "stripe" | "line" | "apify"
  processedAt: timestamp("processed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
