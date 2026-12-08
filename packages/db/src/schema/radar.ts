import {
  boolean,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users, workspaces } from "./core";
import {
  buyerStageEnum,
  leadStatusEnum,
  replyToneEnum,
  socialPlatformEnum,
} from "./enums";

/**
 * Detailed Campaign Configuration (filled manually per-field for maximum Thai accuracy)
 */
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    productName: varchar("product_name", { length: 160 }).notNull(),
    category: varchar("category", { length: 80 }).notNull(),
    productImages: text("product_images").array().notNull().default([]),
    uspHighlights: text("usp_highlights").notNull(),
    icpPersona: text("icp_persona").notNull(),
    competitors: text("competitors").array().notNull().default([]),
    keywords: text("keywords").array().notNull(),
    negativeKeywords: text("negative_keywords").array().notNull().default([]),
    targetPlatforms: text("target_platforms")
      .array()
      .notNull()
      .default(["facebook"]),
    targetGroupUrls: text("target_group_urls").array().notNull().default([]),
    defaultTone: replyToneEnum("default_tone")
      .notNull()
      .default("user_review"),
    politeParticle: varchar("polite_particle", { length: 24 })
      .notNull()
      .default("ครับ"),
    contactCtaText: text("contact_cta_text"),
    radarEnabled: boolean("radar_enabled").notNull().default(false),
    pollIntervalMinutes: integer("poll_interval_minutes").notNull().default(60),
    minAlertScore: smallint("min_alert_score").notNull().default(75),
    maxPostAgeDays: integer("max_post_age_days").notNull().default(30),
    lastPolledAt: timestamp("last_polled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("campaigns_workspace_idx").on(t.workspaceId, t.radarEnabled)],
);

/**
 * Global deduplicated cache of scraped public social posts across workspaces
 */
export const socialPostsRaw = pgTable(
  "social_posts_raw",
  {
    externalPostHash: varchar("external_post_hash", {
      length: 64,
    }).primaryKey(),
    platform: socialPlatformEnum("platform").notNull(),
    postUrl: text("post_url").notNull(),
    authorName: varchar("author_name", { length: 160 }),
    groupOrSourceName: varchar("group_or_source_name", { length: 200 }),
    contentText: text("content_text").notNull(),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    scrapedAt: timestamp("scraped_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("social_posts_platform_scraped_idx").on(t.platform, t.scrapedAt)],
);

export const socialLeads = pgTable(
  "social_leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    externalPostHash: varchar("external_post_hash", { length: 64 })
      .notNull()
      .references(() => socialPostsRaw.externalPostHash, {
        onDelete: "cascade",
      }),
    productNameSnapshot: varchar("product_name_snapshot", { length: 160 }),
    intentScore: smallint("intent_score").notNull(),
    intentSummary: text("intent_summary").notNull(),
    buyerStage: buyerStageEnum("buyer_stage")
      .notNull()
      .default("asking_recommendation"),
    status: leadStatusEnum("status").notNull().default("new"),
    lineNotifiedAt: timestamp("line_notified_at", { withTimezone: true }),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("social_leads_campaign_post_uniq").on(
      t.campaignId,
      t.externalPostHash,
    ),
    index("social_leads_inbox_idx").on(
      t.workspaceId,
      t.status,
      t.intentScore,
    ),
  ],
);

export const leadReplyDrafts = pgTable(
  "lead_reply_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => socialLeads.id, { onDelete: "cascade" }),
    tone: replyToneEnum("tone").notNull(),
    replyText: text("reply_text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("lead_reply_drafts_lead_idx").on(t.leadId)],
);

export const copilotGenerations = pgTable(
  "copilot_generations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id").references(() => campaigns.id, {
      onDelete: "set null",
    }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: socialPlatformEnum("platform").notNull(),
    sourceUrl: text("source_url"),
    capturedPostText: text("captured_post_text").notNull(),
    selectedTone: replyToneEnum("selected_tone").notNull(),
    generatedReply: text("generated_reply").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("copilot_ws_created_idx").on(t.workspaceId, t.createdAt)],
);
