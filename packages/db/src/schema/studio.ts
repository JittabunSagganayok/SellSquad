import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { workspaces } from "./core";
import {
  actorGenderEnum,
  subtitleStyleEnum,
  videoJobStatusEnum,
  videoModeEnum,
} from "./enums";
import { campaigns } from "./radar";

/**
 * Curated Thai/Asian AI Actors library (safe, pre-approved casual phone-filmed UGC personas)
 */
export const aiActors = pgTable("ai_actors", {
  id: uuid("id").defaultRandom().primaryKey(),
  nameTh: varchar("name_th", { length: 80 }).notNull(),
  gender: actorGenderEnum("gender").notNull(),
  ageRange: varchar("age_range", { length: 24 }).notNull(),
  styleTags: text("style_tags").array().notNull().default([]),
  previewImageKey: text("preview_image_key").notNull(),
  previewVideoKey: text("preview_video_key"),
  referencePortraitKey: text("reference_portrait_key").notNull(),
  defaultVoiceId: varchar("default_voice_id", { length: 120 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export interface ProviderJobRefs {
  ttsRequestId?: string;
  audioR2Key?: string;
  sceneImageRequestId?: string;
  sceneImageR2Key?: string;
  lipsyncRequestId?: string;
  rawVideoR2Key?: string;
}

/**
 * Standalone Arcads.ai-style UGC Video Ad Render Jobs
 */
export const videoJobs = pgTable(
  "video_jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id").references(() => campaigns.id, {
      onDelete: "set null",
    }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => aiActors.id),
    mode: videoModeEnum("mode").notNull(),
    productImageKey: text("product_image_key").notNull(),
    scriptText: text("script_text").notNull(),
    aspectRatio: varchar("aspect_ratio", { length: 12 })
      .notNull()
      .default("9:16"),
    subtitleStyle: subtitleStyleEnum("subtitle_style")
      .notNull()
      .default("tiktok_pop"),
    hasWatermark: boolean("has_watermark").notNull().default(true),
    creditsCharged: integer("credits_charged").notNull(),
    status: videoJobStatusEnum("status").notNull().default("queued"),
    providerJobRefs: jsonb("provider_job_refs")
      .$type<ProviderJobRefs>()
      .notNull()
      .default({}),
    outputVideoKey: text("output_video_key"),
    durationSec: real("duration_sec"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("video_jobs_workspace_idx").on(t.workspaceId, t.createdAt)],
);
