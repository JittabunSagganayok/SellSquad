import {
  FREE_TRIAL_PLAN,
  SEARCH_WINDOW_HOURS,
  SELLSQUAD_PLANS,
  STARTER_SEARCHES_PER_WINDOW,
} from "@sellsquad/billing/plans";
import { campaigns, getDb, workspaces } from "@sellsquad/db";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import {
  consumeWorkspaceFreeScan,
  isPlanPaidActive,
  MAX_FREE_SCANS,
} from "./member-session";

export const PERSONAL_MAX_PRODUCT_SWITCHES = 3;

export type EffectivePlanTier = "free_trial" | "personal" | "pro" | "agency";

export interface CampaignPlanLimits {
  effectiveTier: EffectivePlanTier;
  rawPlanTier: string;
  passExpired: boolean;
  planLabelTh: string;
  planLabelEn: string;
  canEnableAutoRadar: boolean;
  canLineAlert: boolean;
  canDraftReplies: boolean;
  maxCampaigns: number;
  campaignsUsed: number;
  campaignsRemaining: number;
  maxDeepGroups: number;
  pollIntervalMinutes: number;
  searchLimitPerWindow: number | null;
  searchWindowHours: number;
  windowSearchesUsed: number;
  windowSearchesRemaining: number | null;
  windowResetAt: string | null;
  maxProductSwitches: number | null;
  productSwitchesUsed: number;
  productSwitchesRemaining: number | null;
}

export class CampaignFenceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "CampaignFenceError";
    this.status = status;
    this.code = code;
  }
}

function normalizeStringArray(items: string[] | undefined): string[] {
  if (!items) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

/**
 * Validates that every configured group URL is a Facebook Group URL (`facebook.com/groups/<idOrSlug>`)
 * for Public Facebook Group monitoring (*เฉพาะกลุ่มเปิดสาธารณะ).
 */
export function extractFacebookGroupSlug(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith("facebook.com")) return null;

    const match = parsed.pathname.match(/^\/groups\/([^/?#]+)/i);
    if (!match?.[1]) return null;
    return match[1];
  } catch {
    return null;
  }
}

function normalizeAndValidateGroupUrls(urls: string[] | undefined): string[] {
  const cleaned = normalizeStringArray(urls);
  const normalized: string[] = [];
  const seenSlugs = new Set<string>();

  for (const rawUrl of cleaned) {
    const slug = extractFacebookGroupSlug(rawUrl);
    if (!slug) {
      throw new CampaignFenceError(
        400,
        "VALIDATION_ERROR",
        `ลิงก์กลุ่มไม่ถูกต้อง: "${rawUrl}" — กรุณาระบุลิงก์กลุ่ม Facebook ในรูปแบบ https://www.facebook.com/groups/... (*เฉพาะกลุ่มเปิดสาธารณะ)`,
      );
    }
    const lowerSlug = slug.toLowerCase();
    if (!seenSlugs.has(lowerSlug)) {
      seenSlugs.add(lowerSlug);
      normalized.push(`https://www.facebook.com/groups/${slug}`);
    }
  }

  return normalized;
}

export const CreateCampaignInputSchema = z.object({
  productName: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อสินค้าหรือบริการ")
    .max(160, "ชื่อสินค้าต้องไม่เกิน 160 ตัวอักษร"),
  category: z
    .string()
    .trim()
    .min(1, "กรุณาระบุหมวดหมู่")
    .max(80, "หมวดหมู่ต้องไม่เกิน 80 ตัวอักษร"),
  uspHighlights: z
    .string()
    .trim()
    .min(1, "กรุณาระบุรายละเอียดหรือจุดเด่นสินค้า")
    .max(2000, "รายละเอียดยาวเกินกำหนด"),
  icpPersona: z
    .string()
    .trim()
    .min(1, "กรุณาระบุลักษณะลูกค้าเป้าหมาย")
    .max(2000, "ข้อมูลกลุ่มลูกค้าเป้าหมายยาวเกินกำหนด"),
  competitors: z.array(z.string()).default([]),
  keywords: z
    .array(z.string().trim().min(1))
    .min(1, "กรุณาระบุคำค้นหาอย่างน้อย 1 คำ"),
  negativeKeywords: z.array(z.string()).default([]),
  targetGroupUrls: z.array(z.string()).default([]),
  defaultTone: z
    .enum(["user_review", "expert_guru", "polite_admin"])
    .default("user_review"),
  politeParticle: z.string().trim().min(1).max(24).default("ค่ะ"),
  contactCtaText: z.string().trim().max(500).optional().nullable(),
  minAlertScore: z.number().int().min(10).max(100).default(70),
  maxPostAgeDays: z.number().int().min(1).max(3650).default(30),
  radarEnabled: z.boolean().optional(),
});

export const UpdateCampaignInputSchema = CreateCampaignInputSchema.partial();

export function computeCampaignPlanLimits(
  workspace: {
    planTier: string;
    passExpiresAt: Date | null;
    campaignSwitchesUsed?: number | null;
    windowSearchesUsed?: number | null;
    windowResetAt?: Date | null;
  },
  campaignsUsed = 0,
  now: Date = new Date(),
): CampaignPlanLimits {
  const paidActive = isPlanPaidActive(workspace);
  const passExpired = workspace.planTier === "personal" && !paidActive;
  const switchesUsed = workspace.campaignSwitchesUsed ?? 0;

  let effectiveTier: EffectivePlanTier = "free_trial";
  if (workspace.planTier === "pro") {
    effectiveTier = "pro";
  } else if (workspace.planTier === "agency") {
    effectiveTier = "agency";
  } else if (workspace.planTier === "personal" && paidActive) {
    effectiveTier = "personal";
  }

  if (effectiveTier === "free_trial") {
    const maxCampaigns = 1;
    return {
      effectiveTier: "free_trial",
      rawPlanTier: workspace.planTier,
      passExpired,
      planLabelTh: passExpired
        ? "Starter Search (ตั๋ว 30 วันหมดอายุแล้ว)"
        : FREE_TRIAL_PLAN.nameTh,
      planLabelEn: passExpired
        ? "Starter Search (30-Day Pass Expired)"
        : FREE_TRIAL_PLAN.nameEn,
      canEnableAutoRadar: false,
      canLineAlert: false,
      canDraftReplies: false,
      maxCampaigns,
      campaignsUsed,
      campaignsRemaining: Math.max(0, maxCampaigns - campaignsUsed),
      maxDeepGroups: 0,
      pollIntervalMinutes: 180,
      searchLimitPerWindow: null,
      searchWindowHours: SEARCH_WINDOW_HOURS,
      windowSearchesUsed: 0,
      windowSearchesRemaining: null,
      windowResetAt: null,
      maxProductSwitches: 0,
      productSwitchesUsed: switchesUsed,
      productSwitchesRemaining: 0,
    };
  }

  const spec = SELLSQUAD_PLANS[effectiveTier];
  const isPersonal = effectiveTier === "personal";

  // Check if current 5-hour search window has already expired -> effective used is 0
  const resetDate = workspace.windowResetAt ?? null;
  const windowActive =
    resetDate !== null && resetDate.getTime() > now.getTime();
  const effectiveWindowUsed = windowActive
    ? (workspace.windowSearchesUsed ?? 0)
    : 0;

  return {
    effectiveTier,
    rawPlanTier: workspace.planTier,
    passExpired: false,
    planLabelTh: spec.nameTh,
    planLabelEn: spec.nameEn,
    canEnableAutoRadar: spec.canEnableAutoRadar,
    canLineAlert: spec.canLineAlert,
    canDraftReplies: spec.canDraftReplies,
    maxCampaigns: spec.maxCampaigns,
    campaignsUsed,
    campaignsRemaining: Math.max(0, spec.maxCampaigns - campaignsUsed),
    maxDeepGroups: spec.maxDeepGroups,
    pollIntervalMinutes: spec.pollIntervalMinutes,
    searchLimitPerWindow: spec.searchLimitPerWindow,
    searchWindowHours: spec.searchWindowHours,
    windowSearchesUsed: effectiveWindowUsed,
    windowSearchesRemaining:
      spec.searchLimitPerWindow !== null
        ? Math.max(0, spec.searchLimitPerWindow - effectiveWindowUsed)
        : null,
    windowResetAt: windowActive && resetDate ? resetDate.toISOString() : null,
    maxProductSwitches: isPersonal ? PERSONAL_MAX_PRODUCT_SWITCHES : null,
    productSwitchesUsed: switchesUsed,
    productSwitchesRemaining: isPersonal
      ? Math.max(0, PERSONAL_MAX_PRODUCT_SWITCHES - switchesUsed)
      : null,
  };
}

function formatRemainingWindowDuration(resetAt: Date, now: Date): string {
  const diffMs = Math.max(60_000, resetAt.getTime() - now.getTime());
  const totalMins = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0 && mins > 0) return `${hours} ชม. ${mins} นาที`;
  if (hours > 0) return `${hours} ชั่วโมง`;
  return `${mins} นาที`;
}

/**
 * Enforces manual search quota across tiers:
 * - `free_trial`: 3 lifetime trial searches (`402 QUOTA_EXHAUSTED`)
 * - `personal` (Starter Search ฿199): `STARTER_SEARCHES_PER_WINDOW` (10) searches per 5-hour window,
 *   automatically resetting to 0 once `window_reset_at <= now` (`429 SEARCH_WINDOW_LIMIT_REACHED`)
 * - `pro` / `agency`: Unlimited manual & scheduled searches
 */
export async function consumeWorkspaceSearchQuota(params: {
  workspaceId: string;
  now?: Date;
}): Promise<{
  effectiveTier: EffectivePlanTier;
  canDraftReplies: boolean;
  scansRemaining: number;
  windowSearchesRemaining: number | null;
  windowResetAt: string | null;
}> {
  const db = getDb();
  const now = params.now ?? new Date();

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, params.workspaceId))
    .limit(1);

  if (!ws) {
    throw new CampaignFenceError(
      404,
      "WORKSPACE_NOT_FOUND",
      "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
    );
  }

  const limits = computeCampaignPlanLimits(ws, 0, now);

  // 1. Free Trial: 3 lifetime free searches
  if (limits.effectiveTier === "free_trial") {
    const quota = await consumeWorkspaceFreeScan({
      memberId: ws.id,
      workspaceId: ws.id,
      isPaidPlan: false,
    });
    if (!quota.allowed) {
      throw new CampaignFenceError(
        402,
        "QUOTA_EXHAUSTED",
        `คุณใช้สิทธิ์ทดลองค้นหาฟรีครบ ${MAX_FREE_SCANS} ครั้งแล้ว กรุณาอัปเกรดเป็น Starter Search (฿199) หรือ Pro Radar (฿590) เพื่อใช้งานต่อ`,
      );
    }
    return {
      effectiveTier: "free_trial",
      canDraftReplies: false,
      scansRemaining: quota.scansRemaining,
      windowSearchesRemaining: null,
      windowResetAt: null,
    };
  }

  // 2. Starter Search (`personal`): 10 searches per 5-hour auto-resetting window
  if (
    limits.effectiveTier === "personal" &&
    limits.searchLimitPerWindow !== null
  ) {
    const maxPerWindow = limits.searchLimitPerWindow;
    const windowMs = limits.searchWindowHours * 60 * 60 * 1000;

    return db.transaction(async (tx) => {
      const [freshWs] = await tx
        .select()
        .from(workspaces)
        .where(eq(workspaces.id, params.workspaceId))
        .limit(1);

      if (!freshWs) {
        throw new CampaignFenceError(
          404,
          "WORKSPACE_NOT_FOUND",
          "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
        );
      }

      const currentReset = freshWs.windowResetAt;
      const windowExpired =
        !currentReset || currentReset.getTime() <= now.getTime();

      if (windowExpired) {
        const nextResetAt = new Date(now.getTime() + windowMs);
        await tx
          .update(workspaces)
          .set({
            windowSearchesUsed: 1,
            windowResetAt: nextResetAt,
            updatedAt: now,
          })
          .where(eq(workspaces.id, params.workspaceId));

        return {
          effectiveTier: "personal" as const,
          canDraftReplies: limits.canDraftReplies,
          scansRemaining: maxPerWindow - 1,
          windowSearchesRemaining: maxPerWindow - 1,
          windowResetAt: nextResetAt.toISOString(),
        };
      }

      if (freshWs.windowSearchesUsed >= maxPerWindow) {
        const waitText = formatRemainingWindowDuration(currentReset, now);
        throw new CampaignFenceError(
          429,
          "SEARCH_WINDOW_LIMIT_REACHED",
          `คุณใช้โควตากดค้นหาครบ ${maxPerWindow}/${maxPerWindow} ครั้งในรอบ ${limits.searchWindowHours} ชั่วโมงนี้แล้ว โควตาจะรีเซ็ตใหม่อัตโนมัติในอีก ${waitText} (หรืออัปเกรดเป็น Pro Radar ฿590 เพื่อค้นหาไม่จำกัดและเปิดบอทเฝ้าโพสต์ 24 ชม.)`,
        );
      }

      const [updatedWs] = await tx
        .update(workspaces)
        .set({
          windowSearchesUsed: sql`${workspaces.windowSearchesUsed} + 1`,
          updatedAt: now,
        })
        .where(
          and(
            eq(workspaces.id, params.workspaceId),
            lt(workspaces.windowSearchesUsed, maxPerWindow),
          ),
        )
        .returning({
          windowSearchesUsed: workspaces.windowSearchesUsed,
          windowResetAt: workspaces.windowResetAt,
        });

      if (!updatedWs) {
        const waitText = formatRemainingWindowDuration(currentReset, now);
        throw new CampaignFenceError(
          429,
          "SEARCH_WINDOW_LIMIT_REACHED",
          `โควตากดค้นหารอบนี้เต็มแล้ว จะรีเซ็ตใหม่ในอีก ${waitText}`,
        );
      }

      const rem = Math.max(0, maxPerWindow - updatedWs.windowSearchesUsed);
      return {
        effectiveTier: "personal" as const,
        canDraftReplies: limits.canDraftReplies,
        scansRemaining: rem,
        windowSearchesRemaining: rem,
        windowResetAt: (updatedWs.windowResetAt ?? currentReset).toISOString(),
      };
    });
  }

  // 3. Pro Radar & Page/Business (`pro` / `agency`): Unlimited searches + AI replies
  return {
    effectiveTier: limits.effectiveTier,
    canDraftReplies: limits.canDraftReplies,
    scansRemaining: 999,
    windowSearchesRemaining: null,
    windowResetAt: null,
  };
}

async function getWorkspaceOrThrow(workspaceId: string) {
  const db = getDb();
  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  if (!ws) {
    throw new CampaignFenceError(
      404,
      "WORKSPACE_NOT_FOUND",
      "ไม่พบบัญชีพื้นที่ทำงาน (Workspace) ของคุณ",
    );
  }
  return ws;
}

function assertDeepGroupsAllowed(
  targetGroupUrls: string[],
  limits: CampaignPlanLimits,
) {
  if (targetGroupUrls.length === 0) return;

  if (limits.maxDeepGroups === 0) {
    throw new CampaignFenceError(
      403,
      "DEEP_GROUPS_NOT_ALLOWED",
      "การใส่ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอ (*เฉพาะกลุ่มเปิด) เปิดให้ในแพ็กเกจ Pro Radar (฿590) และ Page & Business (฿1,990) เท่านั้น",
    );
  }

  if (targetGroupUrls.length > limits.maxDeepGroups) {
    throw new CampaignFenceError(
      403,
      "DEEP_GROUPS_LIMIT_EXCEEDED",
      `แพ็กเกจ ${limits.planLabelTh} ใส่ลิงก์เฝ้ากลุ่มเปิด Facebook ได้สูงสุด ${limits.maxDeepGroups} กลุ่ม (คุณระบุ ${targetGroupUrls.length} กลุ่ม)`,
    );
  }
}

export async function listCampaignsForWorkspace(workspaceId: string) {
  const db = getDb();
  const ws = await getWorkspaceOrThrow(workspaceId);
  const rows = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.workspaceId, workspaceId))
    .orderBy(desc(campaigns.createdAt));

  return {
    campaigns: rows,
    planLimits: computeCampaignPlanLimits(ws, rows.length),
  };
}

export async function createCampaignForWorkspace(
  workspaceId: string,
  rawInput: unknown,
) {
  const parsedResult = CreateCampaignInputSchema.safeParse(rawInput);
  if (!parsedResult.success) {
    const firstIssue = parsedResult.error.issues[0];
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "ข้อมูลสินค้าหรือแคมเปญไม่ครบถ้วน",
    );
  }
  const parsed = parsedResult.data;
  const targetGroupUrls = normalizeAndValidateGroupUrls(parsed.targetGroupUrls);
  const keywords = normalizeStringArray(parsed.keywords);
  if (keywords.length === 0) {
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      "กรุณาระบุคำค้นหาอย่างน้อย 1 คำ",
    );
  }

  const db = getDb();

  return db.transaction(async (tx) => {
    const [ws] = await tx
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    if (!ws) {
      throw new CampaignFenceError(
        404,
        "WORKSPACE_NOT_FOUND",
        "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
      );
    }

    const existingRows = await tx
      .select({ id: campaigns.id })
      .from(campaigns)
      .where(eq(campaigns.workspaceId, workspaceId));

    const limits = computeCampaignPlanLimits(ws, existingRows.length);

    // 1. Feature Fence: Auto-watch radar + LINE alert requires Pro Radar (590฿) or Page & Business (1,990฿)
    // Default radarEnabled to true ONLY when plan supports auto-radar (`pro` / `agency`), false on `personal` (Starter Search)
    const wantedRadar =
      parsed.radarEnabled !== undefined
        ? parsed.radarEnabled
        : limits.canEnableAutoRadar;

    if (wantedRadar && !limits.canEnableAutoRadar) {
      throw new CampaignFenceError(
        402,
        "UPGRADE_REQUIRED",
        limits.effectiveTier === "personal"
          ? "แพ็กเกจ Starter Search (฿199) เป็นโหมดกดค้นหาด้วยตนเอง ยังไม่รวมบอทเฝ้ารอโพสต์และแจ้งเตือน LINE กรุณาอัปเกรดเป็น Pro Radar (฿590/เดือน)"
          : limits.passExpired
            ? "ตั๋ว 30 วันของคุณหมดอายุแล้ว กรุณาต่ออายุหรืออัปเกรดเป็น Pro Radar เพื่อเปิดระบบเฝ้ารอโพสต์อัตโนมัติ"
            : "บัญชี Free Member ยังไม่สามารถเปิดระบบเฝ้ารอโพสต์และแจ้งเตือนทาง LINE อัตโนมัติได้ กรุณาอัปเกรดเป็น Pro Radar (฿590/เดือน)",
      );
    }

    // 2. Feature Fence: Public Facebook Group URLs limit
    assertDeepGroupsAllowed(targetGroupUrls, limits);

    // 3. Feature Fence: Max campaigns per tier
    if (existingRows.length >= limits.maxCampaigns) {
      throw new CampaignFenceError(
        403,
        "MAX_CAMPAIGNS_REACHED",
        `แพ็กเกจ ${limits.planLabelTh} บันทึกรายการสินค้าได้สูงสุด ${limits.maxCampaigns} รายการ (ปัจจุบันมี ${existingRows.length}/${limits.maxCampaigns} รายการ)`,
      );
    }

    const [created] = await tx
      .insert(campaigns)
      .values({
        workspaceId,
        productName: parsed.productName,
        category: parsed.category,
        uspHighlights: parsed.uspHighlights,
        icpPersona: parsed.icpPersona,
        competitors: normalizeStringArray(parsed.competitors),
        keywords,
        negativeKeywords: normalizeStringArray(parsed.negativeKeywords),
        targetGroupUrls,
        defaultTone: parsed.defaultTone,
        politeParticle: parsed.politeParticle,
        contactCtaText: parsed.contactCtaText?.trim() || null,
        minAlertScore: parsed.minAlertScore,
        maxPostAgeDays: parsed.maxPostAgeDays,
        radarEnabled: wantedRadar,
        pollIntervalMinutes: limits.pollIntervalMinutes,
      })
      .returning();

    if (!created) {
      throw new CampaignFenceError(
        500,
        "INSERT_FAILED",
        "ไม่สามารถบันทึกข้อมูลลงฐานข้อมูลได้",
      );
    }

    return {
      campaign: created,
      planLimits: computeCampaignPlanLimits(ws, existingRows.length + 1),
    };
  });
}

export async function updateCampaignForWorkspace(
  workspaceId: string,
  campaignId: string,
  rawPatch: unknown,
) {
  const parsedResult = UpdateCampaignInputSchema.safeParse(rawPatch);
  if (!parsedResult.success) {
    const firstIssue = parsedResult.error.issues[0];
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "ข้อมูลที่ต้องการแก้ไขไม่ถูกต้อง",
    );
  }
  const patch = parsedResult.data;
  const normalizedGroupUrls =
    patch.targetGroupUrls !== undefined
      ? normalizeAndValidateGroupUrls(patch.targetGroupUrls)
      : undefined;

  const normalizedKeywords =
    patch.keywords !== undefined
      ? normalizeStringArray(patch.keywords)
      : undefined;
  if (normalizedKeywords !== undefined && normalizedKeywords.length === 0) {
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      "กรุณาระบุคำค้นหาอย่างน้อย 1 คำ",
    );
  }

  const db = getDb();

  return db.transaction(async (tx) => {
    const [ws] = await tx
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    if (!ws) {
      throw new CampaignFenceError(
        404,
        "WORKSPACE_NOT_FOUND",
        "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
      );
    }

    const allRows = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.workspaceId, workspaceId));

    const existing = allRows.find((r) => r.id === campaignId);
    if (!existing) {
      throw new CampaignFenceError(
        404,
        "CAMPAIGN_NOT_FOUND",
        "ไม่พบรายการที่ต้องการแก้ไข หรือคุณไม่มีสิทธิ์เข้าถึง",
      );
    }

    const limits = computeCampaignPlanLimits(ws, allRows.length);

    if (patch.radarEnabled === true && !limits.canEnableAutoRadar) {
      throw new CampaignFenceError(
        402,
        "UPGRADE_REQUIRED",
        "ระบบเฝ้ารอโพสต์อัตโนมัติและแจ้งเตือนทาง LINE เปิดให้ใช้งานตั้งแต่แพ็กเกจ Pro Radar (฿590/เดือน) ขึ้นไป",
      );
    }

    if (normalizedGroupUrls !== undefined) {
      assertDeepGroupsAllowed(normalizedGroupUrls, limits);
    } else if (existing.targetGroupUrls.length > limits.maxDeepGroups) {
      if (patch.radarEnabled === true) {
        assertDeepGroupsAllowed(existing.targetGroupUrls, limits);
      }
    }

    const isProductSwitch =
      patch.productName !== undefined &&
      patch.productName.trim().toLowerCase() !==
        existing.productName.trim().toLowerCase();

    let nextSwitchesUsed = ws.campaignSwitchesUsed ?? 0;

    if (limits.effectiveTier === "personal" && isProductSwitch) {
      if (nextSwitchesUsed >= PERSONAL_MAX_PRODUCT_SWITCHES) {
        throw new CampaignFenceError(
          403,
          "PRODUCT_SWITCH_LIMIT_REACHED",
          `แพ็กเกจ Starter Search (฿199) สลับเปลี่ยนสินค้าได้สูงสุด ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งต่อรอบตั๋ว 30 วัน`,
        );
      }

      const [updatedWs] = await tx
        .update(workspaces)
        .set({
          campaignSwitchesUsed: sql`${workspaces.campaignSwitchesUsed} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(workspaces.id, workspaceId),
            lt(workspaces.campaignSwitchesUsed, PERSONAL_MAX_PRODUCT_SWITCHES),
          ),
        )
        .returning({ campaignSwitchesUsed: workspaces.campaignSwitchesUsed });

      if (!updatedWs) {
        throw new CampaignFenceError(
          403,
          "PRODUCT_SWITCH_LIMIT_REACHED",
          `คุณใช้สิทธิ์สลับเปลี่ยนสินค้าครบ ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งในรอบตั๋วนี้แล้ว`,
        );
      }
      nextSwitchesUsed = updatedWs.campaignSwitchesUsed;
    }

    const nextRadarEnabled = !limits.canEnableAutoRadar
      ? false
      : (patch.radarEnabled ?? existing.radarEnabled);

    const [updated] = await tx
      .update(campaigns)
      .set({
        ...(patch.productName !== undefined
          ? { productName: patch.productName }
          : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.uspHighlights !== undefined
          ? { uspHighlights: patch.uspHighlights }
          : {}),
        ...(patch.icpPersona !== undefined
          ? { icpPersona: patch.icpPersona }
          : {}),
        ...(patch.competitors !== undefined
          ? { competitors: normalizeStringArray(patch.competitors) }
          : {}),
        ...(normalizedKeywords !== undefined
          ? { keywords: normalizedKeywords }
          : {}),
        ...(patch.negativeKeywords !== undefined
          ? { negativeKeywords: normalizeStringArray(patch.negativeKeywords) }
          : {}),
        ...(normalizedGroupUrls !== undefined
          ? { targetGroupUrls: normalizedGroupUrls }
          : {}),
        ...(patch.defaultTone !== undefined
          ? { defaultTone: patch.defaultTone }
          : {}),
        ...(patch.politeParticle !== undefined
          ? { politeParticle: patch.politeParticle }
          : {}),
        ...(patch.contactCtaText !== undefined
          ? { contactCtaText: patch.contactCtaText?.trim() || null }
          : {}),
        ...(patch.minAlertScore !== undefined
          ? { minAlertScore: patch.minAlertScore }
          : {}),
        ...(patch.maxPostAgeDays !== undefined
          ? { maxPostAgeDays: patch.maxPostAgeDays }
          : {}),
        radarEnabled: nextRadarEnabled,
        pollIntervalMinutes: limits.pollIntervalMinutes,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(campaigns.workspaceId, workspaceId),
        ),
      )
      .returning();

    if (!updated) {
      throw new CampaignFenceError(
        404,
        "CAMPAIGN_NOT_FOUND",
        "ไม่พบรายการที่ต้องการแก้ไข",
      );
    }

    return {
      campaign: updated,
      productSwitched: limits.effectiveTier === "personal" && isProductSwitch,
      planLimits: computeCampaignPlanLimits(
        { ...ws, campaignSwitchesUsed: nextSwitchesUsed },
        allRows.length,
      ),
    };
  });
}

export async function deleteCampaignForWorkspace(
  workspaceId: string,
  campaignId: string,
) {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [ws] = await tx
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    if (!ws) {
      throw new CampaignFenceError(
        404,
        "WORKSPACE_NOT_FOUND",
        "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
      );
    }

    const allRows = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.workspaceId, workspaceId));

    const existing = allRows.find((r) => r.id === campaignId);
    if (!existing) {
      throw new CampaignFenceError(
        404,
        "CAMPAIGN_NOT_FOUND",
        "ไม่พบรายการที่ต้องการลบ หรือคุณไม่มีสิทธิ์เข้าถึง",
      );
    }

    const limits = computeCampaignPlanLimits(ws, allRows.length);
    let nextSwitchesUsed = ws.campaignSwitchesUsed ?? 0;

    if (limits.effectiveTier === "personal") {
      if (nextSwitchesUsed >= PERSONAL_MAX_PRODUCT_SWITCHES) {
        throw new CampaignFenceError(
          403,
          "PRODUCT_SWITCH_LIMIT_REACHED",
          `คุณใช้สิทธิ์สลับเปลี่ยนสินค้าครบ ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งในรอบตั๋ว 30 วันนี้แล้ว ไม่สามารถลบเพื่อสร้างสินค้าใหม่เพิ่มได้`,
        );
      }

      const [updatedWs] = await tx
        .update(workspaces)
        .set({
          campaignSwitchesUsed: sql`${workspaces.campaignSwitchesUsed} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(workspaces.id, workspaceId),
            lt(workspaces.campaignSwitchesUsed, PERSONAL_MAX_PRODUCT_SWITCHES),
          ),
        )
        .returning({ campaignSwitchesUsed: workspaces.campaignSwitchesUsed });

      if (!updatedWs) {
        throw new CampaignFenceError(
          403,
          "PRODUCT_SWITCH_LIMIT_REACHED",
          `คุณใช้สิทธิ์สลับเปลี่ยนสินค้าครบ ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งในรอบตั๋วนี้แล้ว`,
        );
      }
      nextSwitchesUsed = updatedWs.campaignSwitchesUsed;
    }

    await tx
      .delete(campaigns)
      .where(
        and(
          eq(campaigns.id, campaignId),
          eq(campaigns.workspaceId, workspaceId),
        ),
      );

    return {
      deletedId: campaignId,
      deletedProductName: existing.productName,
      planLimits: computeCampaignPlanLimits(
        { ...ws, campaignSwitchesUsed: nextSwitchesUsed },
        Math.max(0, allRows.length - 1),
      ),
    };
  });
}
