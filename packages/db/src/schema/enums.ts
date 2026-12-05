import { pgEnum } from "drizzle-orm/pg-core";

export const planTierEnum = pgEnum("plan_tier", [
  "free_trial",
  "personal",
  "starter",
  "pro",
  "agency",
]);

export const memberRoleEnum = pgEnum("member_role", [
  "owner",
  "admin",
  "staff",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "past_due",
  "canceled",
  "incomplete",
]);

export const creditReasonEnum = pgEnum("credit_reason", [
  "trial_grant",
  "plan_monthly_grant",
  "topup_purchase",
  "video_render_hold",
  "video_render_refund",
  "admin_adjust",
]);

export const socialPlatformEnum = pgEnum("social_platform", [
  "facebook",
  "x",
  "linkedin",
  "reddit",
  "pantip",
]);

export const replyToneEnum = pgEnum("reply_tone", [
  "user_review",
  "expert_guru",
  "polite_admin",
]);

export const buyerStageEnum = pgEnum("buyer_stage", [
  "asking_recommendation",
  "comparing_competitor",
  "having_problem",
  "ready_to_buy",
]);

export const leadStatusEnum = pgEnum("lead_status", [
  "new",
  "notified",
  "opened",
  "replied",
  "ignored",
]);

export const actorGenderEnum = pgEnum("actor_gender", ["female", "male"]);

export const videoModeEnum = pgEnum("video_mode", [
  "talking_broll",
  "product_in_hand",
]);

export const subtitleStyleEnum = pgEnum("subtitle_style", [
  "tiktok_pop",
  "clean_box",
  "minimal_none",
]);

export const videoJobStatusEnum = pgEnum("video_job_status", [
  "queued",
  "generating_audio",
  "generating_scene",
  "generating_lipsync",
  "compositing",
  "completed",
  "failed",
]);
