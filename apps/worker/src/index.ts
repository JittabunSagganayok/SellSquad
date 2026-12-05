import { createHash } from "node:crypto";
import {
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import {
  campaigns,
  getDb,
  leadReplyDrafts,
  refundVideoJobCredits,
  socialLeads,
  socialPostsRaw,
  videoJobs,
} from "@sellsquad/db";
import { Queue, Worker } from "bullmq";
import { eq } from "drizzle-orm";
import IORedis from "ioredis";
import { pushLineHotLeadFlexAlert } from "./line-flex.js";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

export const QUEUE_NAMES = {
  SOCIAL_RADAR: "sellsquad-social-radar",
  LEAD_SCORER: "sellsquad-lead-scorer",
  LINE_NOTIFIER: "sellsquad-line-notifier",
  VIDEO_RENDER: "sellsquad-video-render",
} as const;

export interface LeadScorerJobData {
  campaignId: string;
  platform: "facebook" | "x" | "linkedin" | "reddit" | "pantip";
  postUrl: string;
  authorName?: string;
  groupOrSourceName?: string;
  contentText: string;
  notifyLineUserId?: string;
}

export interface VideoRenderJobData {
  videoJobId: string;
  workspaceId: string;
  creditsCharged: number;
}

async function startSellSquadWorkers() {
  const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });

  const lineNotifierQueue = new Queue<
    Parameters<typeof pushLineHotLeadFlexAlert>[0]
  >(QUEUE_NAMES.LINE_NOTIFIER, { connection });

  // 1. Lead Scorer Worker (2-Stage Thai Noise Filter -> Gemini 2.5 Flash -> Save Lead + Enqueue LINE Alert)
  const leadScorerWorker = new Worker<LeadScorerJobData>(
    QUEUE_NAMES.LEAD_SCORER,
    async (job) => {
      const db = getDb();
      const [campaign] = await db
        .select()
        .from(campaigns)
        .where(eq(campaigns.id, job.data.campaignId))
        .limit(1);

      if (!campaign || !campaign.radarEnabled) return { skipped: "inactive" };

      const stage1 = passesStageOneFilter(job.data.contentText, {
        keywords: campaign.keywords,
        negativeKeywords: campaign.negativeKeywords,
      });

      if (!stage1.passed) {
        return { skipped: stage1.reason };
      }

      const externalPostHash = createHash("sha256")
        .update(job.data.postUrl.trim().toLowerCase())
        .digest("hex");

      await db
        .insert(socialPostsRaw)
        .values({
          externalPostHash,
          platform: job.data.platform,
          postUrl: job.data.postUrl,
          authorName: job.data.authorName,
          groupOrSourceName: job.data.groupOrSourceName,
          contentText: job.data.contentText,
        })
        .onConflictDoNothing();

      const scored = await scoreSocialPostAndDraftReplies(
        job.data.contentText,
        {
          productName: campaign.productName,
          category: campaign.category,
          uspHighlights: campaign.uspHighlights,
          icpPersona: campaign.icpPersona,
          competitors: campaign.competitors,
          keywords: campaign.keywords,
          negativeKeywords: campaign.negativeKeywords,
          politeParticle: campaign.politeParticle,
          contactCtaText: campaign.contactCtaText,
        },
      );

      const [lead] = await db
        .insert(socialLeads)
        .values({
          workspaceId: campaign.workspaceId,
          campaignId: campaign.id,
          externalPostHash,
          intentScore: scored.intentScore,
          intentSummary: scored.intentSummary,
          buyerStage: scored.buyerStage,
          status: "new",
        })
        .onConflictDoNothing()
        .returning();

      if (!lead) return { skipped: "duplicate_lead" };

      await db.insert(leadReplyDrafts).values([
        {
          leadId: lead.id,
          tone: "user_review",
          replyText: scored.drafts.user_review,
        },
        {
          leadId: lead.id,
          tone: "expert_guru",
          replyText: scored.drafts.expert_guru,
        },
        {
          leadId: lead.id,
          tone: "polite_admin",
          replyText: scored.drafts.polite_admin,
        },
      ]);

      if (
        scored.intentScore >= campaign.minAlertScore &&
        job.data.notifyLineUserId
      ) {
        await lineNotifierQueue.add("line-push", {
          lineUserId: job.data.notifyLineUserId,
          productName: campaign.productName,
          platform: job.data.platform.toUpperCase(),
          intentScore: scored.intentScore,
          postSnippet: job.data.contentText,
          suggestedReply: scored.drafts[campaign.defaultTone],
          postUrl: job.data.postUrl,
        });
      }

      return { leadId: lead.id, intentScore: scored.intentScore };
    },
    { connection, concurrency: 5 },
  );

  // 2. LINE OA Flex Alert Worker
  const lineWorker = new Worker(
    QUEUE_NAMES.LINE_NOTIFIER,
    async (job) => pushLineHotLeadFlexAlert(job.data),
    { connection, concurrency: 10 },
  );

  // 3. AI UGC Video Render Worker (with automatic Credit Refund guarantee on failure!)
  const videoWorker = new Worker<VideoRenderJobData>(
    QUEUE_NAMES.VIDEO_RENDER,
    async (job) => {
      const db = getDb();
      try {
        await db
          .update(videoJobs)
          .set({ status: "generating_audio" })
          .where(eq(videoJobs.id, job.data.videoJobId));

        // Sprint 4 hooks external Thai TTS + LipSync / Product-in-Hand + FFmpeg watermark compositor here
        await db
          .update(videoJobs)
          .set({
            status: "completed",
            completedAt: new Date(),
          })
          .where(eq(videoJobs.id, job.data.videoJobId));

        return { completed: true };
      } catch (err) {
        await db
          .update(videoJobs)
          .set({
            status: "failed",
            errorMessage: err instanceof Error ? err.message : "Render failed",
          })
          .where(eq(videoJobs.id, job.data.videoJobId));

        await refundVideoJobCredits(db, {
          workspaceId: job.data.workspaceId,
          videoJobId: job.data.videoJobId,
          creditsToRefund: job.data.creditsCharged,
        });

        throw err;
      }
    },
    { connection, concurrency: 2 },
  );

  console.log("⚡ SellSquad Workers online (Lead Scorer, LINE Notifier, Video Studio)");

  const shutdown = async () => {
    await Promise.all([
      leadScorerWorker.close(),
      lineWorker.close(),
      videoWorker.close(),
      lineNotifierQueue.close(),
      connection.quit(),
    ]);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

if (process.env.NODE_ENV !== "test") {
  startSellSquadWorkers().catch((err) => {
    console.error("[SellSquad Worker] Startup failed:", err);
    process.exit(1);
  });
}
