import { type BuyerIntentLevel, getBuyerIntentTier } from "@sellsquad/ai";
import {
  campaigns,
  getDb,
  leadReplyDrafts,
  socialLeads,
  socialPostsRaw,
  workspaces,
} from "@sellsquad/db";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { CampaignFenceError } from "./campaign-service";
import { isPlanPaidActive } from "./member-session";

export type LeadStatusFilter =
  | "all"
  | "new"
  | "opened"
  | "replied"
  | "ignored";

export type LeadSortOption = "intent_desc" | "newest";

export interface LeadInboxItem {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignDefaultTone: "user_review" | "expert_guru" | "polite_admin";
  platform: string;
  postUrl: string;
  authorName: string | null;
  groupOrSourceName: string | null;
  contentText: string;
  intentScore: number;
  intentLevel: BuyerIntentLevel;
  intentLabelTh: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  intentSummary: string;
  buyerStage: string;
  status: "new" | "notified" | "opened" | "replied" | "ignored";
  repliedAt: string | null;
  lineNotifiedAt: string | null;
  createdAt: string;
  drafts: {
    user_review: string;
    expert_guru: string;
    polite_admin: string;
  };
}

export interface LeadStatusCounts {
  all: number;
  new: number;
  opened: number;
  replied: number;
  ignored: number;
}

export const UpdateLeadStatusSchema = z.object({
  status: z.enum(["new", "opened", "replied", "ignored"]),
});

export async function listLeadsForWorkspace(params: {
  workspaceId: string;
  campaignId?: string;
  status?: LeadStatusFilter;
  sortBy?: LeadSortOption;
}): Promise<{
  leads: LeadInboxItem[];
  statusCounts: LeadStatusCounts;
  campaigns: Array<{
    id: string;
    productName: string;
    category: string;
    defaultTone: "user_review" | "expert_guru" | "polite_admin";
    radarEnabled: boolean;
    lastPolledAt: string | null;
  }>;
}> {
  const db = getDb();

  const workspaceCampaigns = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.workspaceId, params.workspaceId))
    .orderBy(desc(campaigns.createdAt));

  // Query all leads for this workspace (with optional campaign filter) so status tab badges stay accurate
  const baseWhere = params.campaignId
    ? and(
        eq(socialLeads.workspaceId, params.workspaceId),
        eq(socialLeads.campaignId, params.campaignId),
        ne(socialPostsRaw.platform, "pantip"),
      )
    : and(
        eq(socialLeads.workspaceId, params.workspaceId),
        ne(socialPostsRaw.platform, "pantip"),
      );

  const orderClauses =
    params.sortBy === "newest"
      ? [desc(socialLeads.createdAt), desc(socialLeads.intentScore)]
      : [desc(socialLeads.intentScore), desc(socialLeads.createdAt)];

  const joinedRows = await db
    .select({
      lead: socialLeads,
      rawPost: socialPostsRaw,
      campaignName: campaigns.productName,
      campaignDefaultTone: campaigns.defaultTone,
    })
    .from(socialLeads)
    .innerJoin(
      socialPostsRaw,
      eq(socialLeads.externalPostHash, socialPostsRaw.externalPostHash),
    )
    .innerJoin(campaigns, eq(socialLeads.campaignId, campaigns.id))
    .where(baseWhere)
    .orderBy(...orderClauses)
    .limit(200);

  const statusCounts: LeadStatusCounts = {
    all: joinedRows.length,
    new: 0,
    opened: 0,
    replied: 0,
    ignored: 0,
  };

  for (const row of joinedRows) {
    const st = row.lead.status;
    if (st === "new" || st === "notified") {
      statusCounts.new++;
    } else if (st === "opened") {
      statusCounts.opened++;
    } else if (st === "replied") {
      statusCounts.replied++;
    } else if (st === "ignored") {
      statusCounts.ignored++;
    }
  }

  const filterStatus = params.status ?? "all";
  const filteredRows = joinedRows.filter((row) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "new") {
      return row.lead.status === "new" || row.lead.status === "notified";
    }
    return row.lead.status === filterStatus;
  });

  const leadIds = filteredRows.map((r) => r.lead.id);
  const draftsByLeadId = new Map<
    string,
    { user_review: string; expert_guru: string; polite_admin: string }
  >();

  if (leadIds.length > 0) {
    const draftRows = await db
      .select()
      .from(leadReplyDrafts)
      .where(inArray(leadReplyDrafts.leadId, leadIds));

    for (const d of draftRows) {
      const bucket = draftsByLeadId.get(d.leadId) ?? {
        user_review: "",
        expert_guru: "",
        polite_admin: "",
      };
      bucket[d.tone] = d.replyText;
      draftsByLeadId.set(d.leadId, bucket);
    }
  }

  const leads: LeadInboxItem[] = filteredRows.map((row) => {
    const drafts = draftsByLeadId.get(row.lead.id) ?? {
      user_review: "",
      expert_guru: "",
      polite_admin: "",
    };

    const tier = getBuyerIntentTier(row.lead.intentScore);

    return {
      id: row.lead.id,
      campaignId: row.lead.campaignId,
      campaignName: row.lead.productNameSnapshot ?? row.campaignName,
      campaignDefaultTone: row.campaignDefaultTone,
      platform: row.rawPost.platform,
      postUrl: row.rawPost.postUrl,
      authorName: row.rawPost.authorName,
      groupOrSourceName: row.rawPost.groupOrSourceName,
      contentText: row.rawPost.contentText,
      intentScore: row.lead.intentScore,
      intentLevel: tier.level,
      intentLabelTh: tier.labelTh,
      intentSummary: row.lead.intentSummary,
      buyerStage: row.lead.buyerStage,
      status: row.lead.status,
      repliedAt: row.lead.repliedAt ? row.lead.repliedAt.toISOString() : null,
      lineNotifiedAt: row.lead.lineNotifiedAt
        ? row.lead.lineNotifiedAt.toISOString()
        : null,
      createdAt: row.lead.createdAt.toISOString(),
      drafts,
    };
  });

  return {
    leads,
    statusCounts,
    campaigns: workspaceCampaigns.map((c) => ({
      id: c.id,
      productName: c.productName,
      category: c.category,
      defaultTone: c.defaultTone,
      radarEnabled: c.radarEnabled,
      lastPolledAt: c.lastPolledAt ? c.lastPolledAt.toISOString() : null,
    })),
  };
}

export async function updateLeadStatusForWorkspace(params: {
  workspaceId: string;
  leadId: string;
  rawInput: unknown;
}) {
  const parsed = UpdateLeadStatusSchema.safeParse(params.rawInput);
  if (!parsed.success) {
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      "สถานะโพสต์ลูกค้าไม่ถูกต้อง",
    );
  }

  const db = getDb();
  const nextStatus = parsed.data.status;

  const [existing] = await db
    .select()
    .from(socialLeads)
    .where(
      and(
        eq(socialLeads.id, params.leadId),
        eq(socialLeads.workspaceId, params.workspaceId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new CampaignFenceError(
      404,
      "LEAD_NOT_FOUND",
      "ไม่พบรายการโพสต์ลูกค้านี้ หรือคุณไม่มีสิทธิ์แก้ไข",
    );
  }

  const [updated] = await db
    .update(socialLeads)
    .set({
      status: nextStatus,
      repliedAt:
        nextStatus === "replied"
          ? (existing.repliedAt ?? new Date())
          : nextStatus === "new"
            ? null
            : existing.repliedAt,
    })
    .where(
      and(
        eq(socialLeads.id, params.leadId),
        eq(socialLeads.workspaceId, params.workspaceId),
      ),
    )
    .returning();

  if (!updated) {
    throw new CampaignFenceError(
      404,
      "LEAD_NOT_FOUND",
      "ไม่สามารถอัปเดตสถานะโพสต์ลูกค้าได้",
    );
  }

  return updated;
}

export interface DashboardRealStats {
  totalLeads: number;
  todayLeads: number;
  highIntentLeads: number;
  unreadNewLeads: number;
  lineNotifiedCount: number;
  repliedCount: number;
  openedCount: number;
  totalCampaigns: number;
  activeAutoRadarCampaigns: number;
  minPollIntervalMinutes: number | null;
  isPaidPlan: boolean;
  recentTopLeads: Array<{
    id: string;
    campaignName: string;
    platform: string;
    postUrl: string;
    contentText: string;
    intentScore: number;
    intentLabelTh: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
    status: string;
    createdAt: string;
  }>;
}

export async function getDashboardOverviewStats(
  workspaceId: string,
): Promise<DashboardRealStats> {
  const db = getDb();

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  const paid = ws ? isPlanPaidActive(ws) : false;

  const campaignRows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.workspaceId, workspaceId));

  const activeRadarRows = campaignRows.filter((c) => c.radarEnabled && paid);
  const minPollIntervalMinutes =
    activeRadarRows.length > 0
      ? Math.min(...activeRadarRows.map((c) => c.pollIntervalMinutes))
      : null;

  const leadRows = await db
    .select({
      lead: socialLeads,
      rawPost: socialPostsRaw,
      campaignName: campaigns.productName,
    })
    .from(socialLeads)
    .innerJoin(
      socialPostsRaw,
      eq(socialLeads.externalPostHash, socialPostsRaw.externalPostHash),
    )
    .innerJoin(campaigns, eq(socialLeads.campaignId, campaigns.id))
    .where(
      and(
        eq(socialLeads.workspaceId, workspaceId),
        ne(socialPostsRaw.platform, "pantip"),
      ),
    )
    .orderBy(desc(socialLeads.createdAt), desc(socialLeads.intentScore));

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  let todayLeads = 0;
  let highIntentLeads = 0;
  let unreadNewLeads = 0;
  let lineNotifiedCount = 0;
  let repliedCount = 0;
  let openedCount = 0;

  for (const r of leadRows) {
    if (r.lead.createdAt >= startOfToday) {
      todayLeads++;
    }
    if (r.lead.intentScore >= 70) {
      highIntentLeads++;
    }
    if (r.lead.status === "new" || r.lead.status === "notified") {
      unreadNewLeads++;
    }
    if (r.lead.lineNotifiedAt) {
      lineNotifiedCount++;
    }
    if (r.lead.status === "replied") {
      repliedCount++;
    }
    if (r.lead.status === "opened" || r.lead.status === "replied") {
      openedCount++;
    }
  }

  return {
    totalLeads: leadRows.length,
    todayLeads,
    highIntentLeads,
    unreadNewLeads,
    lineNotifiedCount,
    repliedCount,
    openedCount,
    totalCampaigns: campaignRows.length,
    activeAutoRadarCampaigns: activeRadarRows.length,
    minPollIntervalMinutes,
    isPaidPlan: paid,
    recentTopLeads: leadRows.slice(0, 4).map((r) => ({
      id: r.lead.id,
      campaignName: r.lead.productNameSnapshot ?? r.campaignName,
      platform: r.rawPost.platform,
      postUrl: r.rawPost.postUrl,
      contentText: r.rawPost.contentText,
      intentScore: r.lead.intentScore,
      intentLabelTh: getBuyerIntentTier(r.lead.intentScore).labelTh,
      status: r.lead.status,
      createdAt: r.lead.createdAt.toISOString(),
    })),
  };
}
