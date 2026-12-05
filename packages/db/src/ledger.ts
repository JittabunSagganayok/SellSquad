import { createHash } from "node:crypto";
import { and, eq, or, sql } from "drizzle-orm";
import type { Database } from "./index";
import { creditLedger, trialFingerprints, workspaces } from "./schema";

export const VIDEO_MODE_CREDIT_COST = {
  talking_broll: 1,
  product_in_hand: 2,
} as const;

export function hashIdentityWithPepper(value: string, pepper: string): string {
  return createHash("sha256")
    .update(`${pepper}:${value.trim().toLowerCase()}`)
    .digest("hex");
}

export class InsufficientCreditsError extends Error {
  constructor(
    public readonly available: number,
    public readonly required: number,
  ) {
    super(
      `เครดิตไม่เพียงพอ (ต้องการ ${required} เครดิต แต่มีคงเหลือ ${available} เครดิต)`,
    );
    this.name = "InsufficientCreditsError";
  }
}

export class TrialAlreadyClaimedError extends Error {
  constructor() {
    super(
      "เบอร์โทรศัพท์หรือบัญชี LINE นี้เคยใช้สิทธิ์รับเครดิตทำคลิปทดลองฟรีไปแล้ว",
    );
    this.name = "TrialAlreadyClaimedError";
  }
}

/**
 * Grants the 1-time Free Trial video credit ONLY when both LINE Login ID and
 * verified Thai Phone Number (+66) have never claimed a trial before.
 */
export async function grantTrialCreditsIfEligible(
  db: Database,
  params: {
    workspaceId: string;
    lineUserId: string;
    phoneE164: string;
    pepper: string;
  },
): Promise<{ balanceAfter: number }> {
  const phoneHash = hashIdentityWithPepper(params.phoneE164, params.pepper);
  const lineIdHash = hashIdentityWithPepper(params.lineUserId, params.pepper);

  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: trialFingerprints.id })
      .from(trialFingerprints)
      .where(
        or(
          eq(trialFingerprints.phoneHash, phoneHash),
          eq(trialFingerprints.lineIdHash, lineIdHash),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      throw new TrialAlreadyClaimedError();
    }

    await tx.insert(trialFingerprints).values({
      phoneHash,
      lineIdHash,
      claimedWorkspaceId: params.workspaceId,
    });

    const [lockedWs] = await tx
      .select({ creditBalance: workspaces.creditBalance })
      .from(workspaces)
      .where(eq(workspaces.id, params.workspaceId))
      .for("update");

    if (!lockedWs) {
      throw new Error("ไม่พบ Workspace");
    }

    const balanceAfter = lockedWs.creditBalance + 1;

    await tx
      .update(workspaces)
      .set({ creditBalance: balanceAfter, updatedAt: new Date() })
      .where(eq(workspaces.id, params.workspaceId));

    await tx.insert(creditLedger).values({
      workspaceId: params.workspaceId,
      delta: 1,
      reason: "trial_grant",
      referenceId: `trial:${params.workspaceId}`,
      balanceAfter,
      note: "เครดิตทดลองสร้างคลิปรีวิวฟรี 1 คลิป (ติดลายน้ำ SellSquad)",
    });

    return { balanceAfter };
  });
}

/**
 * Atomically holds credits before enqueueing an AI UGC video render job.
 */
export async function holdCreditsForVideoJob(
  db: Database,
  params: {
    workspaceId: string;
    videoJobId: string;
    creditsRequired: number;
  },
): Promise<{ balanceAfter: number }> {
  return db.transaction(async (tx) => {
    const [lockedWs] = await tx
      .select({ creditBalance: workspaces.creditBalance })
      .from(workspaces)
      .where(eq(workspaces.id, params.workspaceId))
      .for("update");

    if (!lockedWs) {
      throw new Error("ไม่พบ Workspace");
    }

    if (lockedWs.creditBalance < params.creditsRequired) {
      throw new InsufficientCreditsError(
        lockedWs.creditBalance,
        params.creditsRequired,
      );
    }

    const balanceAfter = lockedWs.creditBalance - params.creditsRequired;

    await tx
      .update(workspaces)
      .set({ creditBalance: balanceAfter, updatedAt: new Date() })
      .where(eq(workspaces.id, params.workspaceId));

    await tx.insert(creditLedger).values({
      workspaceId: params.workspaceId,
      delta: -params.creditsRequired,
      reason: "video_render_hold",
      referenceId: params.videoJobId,
      balanceAfter,
      note: `ตัดเครดิตสร้างคลิปวิดีโอ (${params.creditsRequired} เครดิต)`,
    });

    return { balanceAfter };
  });
}

/**
 * Automatically refunds held credits if an external AI video provider fails.
 * Idempotent: calling multiple times for the same videoJobId will only refund once.
 */
export async function refundVideoJobCredits(
  db: Database,
  params: {
    workspaceId: string;
    videoJobId: string;
    creditsToRefund: number;
  },
): Promise<{ refunded: boolean; balanceAfter: number }> {
  return db.transaction(async (tx) => {
    const existingRefund = await tx
      .select({ id: creditLedger.id })
      .from(creditLedger)
      .where(
        and(
          eq(creditLedger.workspaceId, params.workspaceId),
          eq(creditLedger.reason, "video_render_refund"),
          eq(creditLedger.referenceId, params.videoJobId),
        ),
      )
      .limit(1);

    const [lockedWs] = await tx
      .select({ creditBalance: workspaces.creditBalance })
      .from(workspaces)
      .where(eq(workspaces.id, params.workspaceId))
      .for("update");

    if (!lockedWs) {
      throw new Error("ไม่พบ Workspace");
    }

    if (existingRefund.length > 0) {
      return { refunded: false, balanceAfter: lockedWs.creditBalance };
    }

    const balanceAfter = lockedWs.creditBalance + params.creditsToRefund;

    await tx
      .update(workspaces)
      .set({ creditBalance: balanceAfter, updatedAt: new Date() })
      .where(eq(workspaces.id, params.workspaceId));

    await tx.insert(creditLedger).values({
      workspaceId: params.workspaceId,
      delta: params.creditsToRefund,
      reason: "video_render_refund",
      referenceId: params.videoJobId,
      balanceAfter,
      note: "คืนเครดิตอัตโนมัติเนื่องจากระบบเรนเดอร์วิดีโอขัดข้อง",
    });

    return { refunded: true, balanceAfter };
  });
}

/**
 * Idempotently grants credits from Stripe Thailand webhook (PromptPay Top-up or Monthly Plan renewal).
 */
export async function grantCreditsFromBilling(
  db: Database,
  params: {
    workspaceId: string;
    stripeEventId: string;
    credits: number;
    reason: "plan_monthly_grant" | "topup_purchase";
    note: string;
  },
): Promise<{ granted: boolean; balanceAfter: number }> {
  return db.transaction(async (tx) => {
    const alreadyGranted = await tx
      .select({ id: creditLedger.id })
      .from(creditLedger)
      .where(
        and(
          eq(creditLedger.workspaceId, params.workspaceId),
          eq(creditLedger.reason, params.reason),
          eq(creditLedger.referenceId, params.stripeEventId),
        ),
      )
      .limit(1);

    const [lockedWs] = await tx
      .select({ creditBalance: workspaces.creditBalance })
      .from(workspaces)
      .where(eq(workspaces.id, params.workspaceId))
      .for("update");

    if (!lockedWs) {
      throw new Error("ไม่พบ Workspace");
    }

    if (alreadyGranted.length > 0) {
      return { granted: false, balanceAfter: lockedWs.creditBalance };
    }

    const balanceAfter = lockedWs.creditBalance + params.credits;

    await tx
      .update(workspaces)
      .set({ creditBalance: balanceAfter, updatedAt: new Date() })
      .where(eq(workspaces.id, params.workspaceId));

    await tx.insert(creditLedger).values({
      workspaceId: params.workspaceId,
      delta: params.credits,
      reason: params.reason,
      referenceId: params.stripeEventId,
      balanceAfter,
      note: params.note,
    });

    return { granted: true, balanceAfter };
  });
}

export { sql };
