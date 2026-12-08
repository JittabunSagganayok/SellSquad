import { FREE_TRIAL_PLAN, SELLSQUAD_PLANS } from "@sellsquad/billing/plans";
import { campaigns, getDb, workspaces } from "@sellsquad/db";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { isPlanPaidActive } from "./member-session";

export const PERSONAL_MAX_PRODUCT_SWITCHES = 3;

export type EffectivePlanTier = "free_trial" | "personal" | "pro" | "agency";

export interface CampaignPlanLimits {
  effectiveTier: EffectivePlanTier;
  rawPlanTier: string;
  passExpired: boolean;
  planLabelTh: string;
  canEnableAutoRadar: boolean;
  maxCampaigns: number;
  campaignsUsed: number;
  campaignsRemaining: number;
  maxDeepGroups: number;
  pollIntervalMinutes: number;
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

function normalizeAndValidateGroupUrls(urls: string[] | undefined): string[] {
  const cleaned = normalizeStringArray(urls);
  for (const rawUrl of cleaned) {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new CampaignFenceError(
        400,
        "VALIDATION_ERROR",
        `ลิงก์กลุ่มไม่ถูกต้อง: "${rawUrl}" (ต้องขึ้นต้นด้วย https://)`,
      );
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new CampaignFenceError(
        400,
        "VALIDATION_ERROR",
        `ลิงก์กลุ่มต้องเป็น http หรือ https เท่านั้น: "${rawUrl}"`,
      );
    }
  }
  return cleaned;
}

export const CreateCampaignInputSchema = z.object({
  productName: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อสินค้าหรือแบรนด์")
    .max(160, "ชื่อสินค้าต้องไม่เกิน 160 ตัวอักษร"),
  category: z
    .string()
    .trim()
    .min(1, "กรุณาระบุหมวดหมู่ธุรกิจ")
    .max(80, "หมวดหมู่ต้องไม่เกิน 80 ตัวอักษร"),
  uspHighlights: z
    .string()
    .trim()
    .min(1, "กรุณาระบุจุดขายหลัก (USP)")
    .max(2000, "จุดขายหลักยาวเกินกำหนด"),
  icpPersona: z
    .string()
    .trim()
    .min(1, "กรุณาระบุกลุ่มลูกค้าเป้าหมาย (ICP)")
    .max(2000, "ข้อมูลกลุ่มลูกค้าเป้าหมายยาวเกินกำหนด"),
  competitors: z.array(z.string()).default([]),
  keywords: z
    .array(z.string().trim().min(1))
    .min(1, "กรุณาระบุคำค้นหา (Keywords) อย่างน้อย 1 คำ"),
  negativeKeywords: z.array(z.string()).default([]),
  targetGroupUrls: z.array(z.string()).default([]),
  defaultTone: z
    .enum(["user_review", "expert_guru", "polite_admin"])
    .default("user_review"),
  politeParticle: z.string().trim().min(1).max(24).default("ค่ะ"),
  contactCtaText: z.string().trim().max(500).optional().nullable(),
  minAlertScore: z.number().int().min(10).max(100).default(75),
  maxPostAgeDays: z.number().int().min(1).max(3650).default(30),
  radarEnabled: z.boolean().optional(),
});

export const UpdateCampaignInputSchema = CreateCampaignInputSchema.partial();

export function computeCampaignPlanLimits(
  workspace: {
    planTier: string;
    passExpiresAt: Date | null;
    campaignSwitchesUsed?: number | null;
  },
  campaignsUsed = 0,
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
    const maxCampaigns = 1; // 1 draft campaign allowed so user can configure ICP & run manual free scans
    return {
      effectiveTier: "free_trial",
      rawPlanTier: workspace.planTier,
      passExpired,
      planLabelTh: passExpired
        ? "Personal Pass (หมดอายุ 30 วันแล้ว)"
        : FREE_TRIAL_PLAN.nameTh,
      canEnableAutoRadar: false,
      maxCampaigns,
      campaignsUsed,
      campaignsRemaining: Math.max(0, maxCampaigns - campaignsUsed),
      maxDeepGroups: 0,
      pollIntervalMinutes: 180,
      maxProductSwitches: 0,
      productSwitchesUsed: switchesUsed,
      productSwitchesRemaining: 0,
    };
  }

  const spec = SELLSQUAD_PLANS[effectiveTier];
  const isPersonal = effectiveTier === "personal";

  return {
    effectiveTier,
    rawPlanTier: workspace.planTier,
    passExpired: false,
    planLabelTh: spec.nameTh,
    canEnableAutoRadar: true,
    maxCampaigns: spec.maxCampaigns,
    campaignsUsed,
    campaignsRemaining: Math.max(0, spec.maxCampaigns - campaignsUsed),
    maxDeepGroups: spec.maxDeepGroups,
    pollIntervalMinutes: spec.pollIntervalMinutes,
    maxProductSwitches: isPersonal ? PERSONAL_MAX_PRODUCT_SWITCHES : null,
    productSwitchesUsed: switchesUsed,
    productSwitchesRemaining: isPersonal
      ? Math.max(0, PERSONAL_MAX_PRODUCT_SWITCHES - switchesUsed)
      : null,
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
      "การระบุลิงก์เจาะลึกกลุ่ม Facebook เปิดให้เฉพาะแพ็กเกจ Shop Pro (฿990) และ Business / Agency (฿2,490) เท่านั้น",
    );
  }

  if (targetGroupUrls.length > limits.maxDeepGroups) {
    throw new CampaignFenceError(
      403,
      "DEEP_GROUPS_LIMIT_EXCEEDED",
      `แพ็กเกจ ${limits.planLabelTh} ระบุลิงก์กลุ่ม Facebook เจาะลึกได้สูงสุด ${limits.maxDeepGroups} กลุ่ม (คุณระบุ ${targetGroupUrls.length} กลุ่ม)`,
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
      firstIssue?.message ?? "ข้อมูลแคมเปญไม่ครบถ้วนหรือไม่ถูกต้อง",
    );
  }
  const parsed = parsedResult.data;
  const targetGroupUrls = normalizeAndValidateGroupUrls(parsed.targetGroupUrls);
  const keywords = normalizeStringArray(parsed.keywords);
  if (keywords.length === 0) {
    throw new CampaignFenceError(
      400,
      "VALIDATION_ERROR",
      "กรุณาระบุคำค้นหา (Keywords) อย่างน้อย 1 คำ",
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

    // 1. Feature Fence: Auto-radar activation check for free_trial / expired pass
    const wantedRadar = parsed.radarEnabled ?? true;
    if (wantedRadar && !limits.canEnableAutoRadar) {
      throw new CampaignFenceError(
        402,
        "UPGRADE_REQUIRED",
        limits.passExpired
          ? "ตั๋ว Personal Pass 30 วันของคุณหมดอายุแล้ว กรุณาต่ออายุตั๋วหรืออัปเกรดแพ็กเกจเพื่อเปิดบอทเฝ้าแคมเปญอัตโนมัติ 24 ชม."
          : "บัญชี Free Member ยังไม่สามารถเปิดบอทเฝ้าแคมเปญอัตโนมัติ 24 ชม. ได้ กรุณาอัปเกรดแพ็กเกจก่อนเปิดเรดาร์อัตโนมัติ (หรือบันทึกเป็นแคมเปญร่างเพื่อกดสแกนด้วยตนเอง)",
      );
    }

    // 2. Feature Fence: Deep Facebook Group URLs limit
    assertDeepGroupsAllowed(targetGroupUrls, limits);

    // 3. Feature Fence: Max campaigns per tier
    if (existingRows.length >= limits.maxCampaigns) {
      throw new CampaignFenceError(
        403,
        "MAX_CAMPAIGNS_REACHED",
        `แพ็กเกจ ${limits.planLabelTh} สร้างได้สูงสุด ${limits.maxCampaigns} แคมเปญ (ปัจจุบันมี ${existingRows.length}/${limits.maxCampaigns} แคมเปญ)`,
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
        "ไม่สามารถบันทึกแคมเปญลงฐานข้อมูลได้",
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
      "กรุณาระบุคำค้นหา (Keywords) อย่างน้อย 1 คำ",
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
        "ไม่พบแคมเปญที่ต้องการแก้ไข หรือคุณไม่มีสิทธิ์เข้าถึงแคมเปญนี้",
      );
    }

    const limits = computeCampaignPlanLimits(ws, allRows.length);

    // 1. Feature Fence: Auto-radar activation check
    if (patch.radarEnabled === true && !limits.canEnableAutoRadar) {
      throw new CampaignFenceError(
        402,
        "UPGRADE_REQUIRED",
        "บัญชี Free Member ยังไม่สามารถเปิดบอทเฝ้าแคมเปญอัตโนมัติ 24 ชม. ได้ กรุณาอัปเกรดเป็น Personal Pass (฿199) หรือ Shop Pro (฿990)",
      );
    }

    // 2. Feature Fence: Deep Facebook Group URLs limit
    if (normalizedGroupUrls !== undefined) {
      assertDeepGroupsAllowed(normalizedGroupUrls, limits);
    } else if (existing.targetGroupUrls.length > limits.maxDeepGroups) {
      // Prevent activating radar with previously over-limit group URLs after downgrade
      if (patch.radarEnabled === true) {
        assertDeepGroupsAllowed(existing.targetGroupUrls, limits);
      }
    }

    // 3. Feature Fence: Personal Pass (199฿) max 3 product switches per 30-day pass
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
          `แพ็กเกจ Personal Pass (฿199) สลับเปลี่ยนสินค้าได้สูงสุด ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งต่อรอบตั๋ว 30 วัน (ใช้สิทธิ์ครบ ${PERSONAL_MAX_PRODUCT_SWITCHES}/${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งแล้ว)`,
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
        "ไม่พบแคมเปญที่ต้องการแก้ไข",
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
        "ไม่พบแคมเปญที่ต้องการลบ หรือคุณไม่มีสิทธิ์เข้าถึงแคมเปญนี้",
      );
    }

    const limits = computeCampaignPlanLimits(ws, allRows.length);
    let nextSwitchesUsed = ws.campaignSwitchesUsed ?? 0;

    // Prevent delete + recreate bypass on Personal Pass 3-product-switch limit
    if (limits.effectiveTier === "personal") {
      if (nextSwitchesUsed >= PERSONAL_MAX_PRODUCT_SWITCHES) {
        throw new CampaignFenceError(
          403,
          "PRODUCT_SWITCH_LIMIT_REACHED",
          `คุณใช้สิทธิ์สลับเปลี่ยนสินค้าครบ ${PERSONAL_MAX_PRODUCT_SWITCHES} ครั้งในรอบตั๋ว Personal Pass 30 วันนี้แล้ว ไม่สามารถลบแคมเปญเพื่อสร้างสินค้าใหม่เพิ่มได้`,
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
