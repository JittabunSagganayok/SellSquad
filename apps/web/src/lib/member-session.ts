import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  createSellSquadAuth,
  ensureDefaultWorkspaceForUser,
  getMemberBySessionToken,
} from "@sellsquad/auth";
import { FREE_TRIAL_PLAN } from "@sellsquad/billing/plans";
import {
  getDb,
  isDatabaseConfigured,
  sessions,
  users,
  workspaces,
} from "@sellsquad/db";
import { and, eq, lt, sql } from "drizzle-orm";

export const MEMBER_COOKIE_NAME = "sellscout_member";
export const MAX_FREE_SCANS = FREE_TRIAL_PLAN.freeLiveScansTotal; // 3

export interface MemberSessionPayload {
  memberId: string;
  userId?: string;
  workspaceId?: string;
  sessionToken?: string;
  name: string;
  contact: string;
  image?: string | null;
  provider: "line" | "google" | "phone" | "email";
  createdAt: number;
}

const globalForQuota = globalThis as unknown as {
  __sellscoutFreeScansUsed?: Map<string, number>;
};

const scansUsedStore =
  globalForQuota.__sellscoutFreeScansUsed ?? new Map<string, number>();
globalForQuota.__sellscoutFreeScansUsed = scansUsedStore;

function getSigningSecret(): string {
  return (
    process.env.BETTER_AUTH_SECRET ??
    process.env.OTP_HASH_PEPPER ??
    "sellscout-local-member-hmac-secret-32chars"
  );
}

function signPayload(b64Payload: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(b64Payload)
    .digest("base64url");
}

export function encodeMemberCookie(payload: MemberSessionPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const sig = signPayload(b64);
  return `${b64}.${sig}`;
}

export function decodeMemberCookie(
  rawCookie: string | undefined,
): MemberSessionPayload | null {
  if (!rawCookie) return null;
  const dotIdx = rawCookie.indexOf(".");
  if (dotIdx <= 0) return null;

  const b64 = rawCookie.slice(0, dotIdx);
  const providedSig = rawCookie.slice(dotIdx + 1);
  const expectedSig = signPayload(b64);

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(b64, "base64url").toString("utf8"),
    ) as MemberSessionPayload;
    if (!parsed?.memberId || !parsed?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isPlanPaidActive(workspace: {
  planTier: string;
  passExpiresAt: Date | null;
}): boolean {
  if (workspace.planTier === "pro" || workspace.planTier === "agency") {
    return true;
  }
  if (workspace.planTier === "personal") {
    if (!workspace.passExpiresAt) return true;
    return workspace.passExpiresAt.getTime() > Date.now();
  }
  return false;
}

export async function getCurrentMemberSession(): Promise<{
  member: MemberSessionPayload | null;
  workspace: {
    id: string;
    name: string;
    planTier: string;
    freeScansUsed: number;
    campaignSwitchesUsed: number;
    creditBalance: number;
    passExpiresAt: Date | null;
  } | null;
  isPaidPlan: boolean;
  scansUsed: number;
  scansRemaining: number;
}> {
  const { cookies, headers } = await import("next/headers");
  const jar = await cookies();
  const raw = jar.get(MEMBER_COOKIE_NAME)?.value;
  const decoded = decodeMemberCookie(raw);

  // 1. Check DB-backed session token from signed cookie on Neon PostgreSQL
  if (decoded?.sessionToken && isDatabaseConfigured()) {
    const dbMember = await getMemberBySessionToken(decoded.sessionToken);
    if (dbMember) {
      const ws = dbMember.workspace;
      const paid = isPlanPaidActive(ws);
      const used = ws.freeScansUsed;
      return {
        member: {
          ...decoded,
          userId: dbMember.user.id,
          workspaceId: ws.id,
          name: dbMember.user.name,
          contact: dbMember.user.email,
          image: dbMember.user.image ?? null,
        },
        workspace: {
          id: ws.id,
          name: ws.name,
          planTier: ws.planTier,
          freeScansUsed: ws.freeScansUsed,
          campaignSwitchesUsed: ws.campaignSwitchesUsed ?? 0,
          creditBalance: ws.creditBalance,
          passExpiresAt: ws.passExpiresAt,
        },
        isPaidPlan: paid,
        scansUsed: used,
        scansRemaining: paid ? 999 : Math.max(0, MAX_FREE_SCANS - used),
      };
    }
  }

  // 2. Also support native Better Auth session cookies (from LINE Login / Google OAuth / Email)
  if (isDatabaseConfigured()) {
    try {
      const reqHeaders = await headers();
      const auth = createSellSquadAuth();
      const baSession = await auth.api.getSession({ headers: reqHeaders });
      if (baSession?.user) {
        const pendingEmail = jar.get("sellscout_pending_email")?.value?.trim();
        let resolvedEmail = baSession.user.email;
        if (pendingEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pendingEmail)) {
          try {
            const db = getDb();
            await db
              .update(users)
              .set({ email: pendingEmail, updatedAt: new Date() })
              .where(eq(users.id, baSession.user.id));
            resolvedEmail = pendingEmail;
          } catch {
            // Ignore if duplicate email
          }
        }
        const { workspace: ws } = await ensureDefaultWorkspaceForUser({
          userId: baSession.user.id,
          name: baSession.user.name || "SellScout Member",
        });
        const paid = isPlanPaidActive(ws);
        const used = ws.freeScansUsed;
        return {
          member: {
            memberId: baSession.user.id,
            userId: baSession.user.id,
            workspaceId: ws.id,
            name: baSession.user.name || "SellScout Member",
            contact: resolvedEmail,
            image: baSession.user.image ?? null,
            provider: "line",
            createdAt: Date.now(),
          },
          workspace: {
            id: ws.id,
            name: ws.name,
            planTier: ws.planTier,
            freeScansUsed: ws.freeScansUsed,
            campaignSwitchesUsed: ws.campaignSwitchesUsed ?? 0,
            creditBalance: ws.creditBalance,
            passExpiresAt: ws.passExpiresAt,
          },
          isPaidPlan: paid,
          scansUsed: used,
          scansRemaining: paid ? 999 : Math.max(0, MAX_FREE_SCANS - used),
        };
      }
    } catch {
      // Fall through if no Better Auth session cookie
    }
  }

  // 3. Fallback when running offline without PostgreSQL
  if (!decoded) {
    return {
      member: null,
      workspace: null,
      isPaidPlan: false,
      scansUsed: 0,
      scansRemaining: MAX_FREE_SCANS,
    };
  }

  const used = scansUsedStore.get(decoded.memberId) ?? 0;
  return {
    member: decoded,
    workspace: null,
    isPaidPlan: false,
    scansUsed: used,
    scansRemaining: Math.max(0, MAX_FREE_SCANS - used),
  };
}

export function createNewMemberPayload(params: {
  name?: string;
  contact?: string;
  provider?: "line" | "google" | "phone" | "email";
  userId?: string;
  workspaceId?: string;
  sessionToken?: string;
}): MemberSessionPayload {
  const provider = params.provider ?? "line";
  const cleanContact = params.contact?.trim() || "LINE Verified Member";
  const cleanName =
    params.name?.trim() ||
    (provider === "line" ? "สมาชิก LINE" : "สมาชิก SellScout");
  const deterministicKey = `${provider}:${cleanContact.toLowerCase()}:${cleanName.toLowerCase()}`;
  const memberId =
    params.userId ??
    (params.contact?.trim() || params.name?.trim()
      ? createHmac("sha256", getSigningSecret())
          .update(deterministicKey)
          .digest("hex")
          .slice(0, 24)
      : randomUUID());

  return {
    memberId,
    userId: params.userId,
    workspaceId: params.workspaceId,
    sessionToken: params.sessionToken,
    name: cleanName,
    contact: cleanContact,
    provider,
    createdAt: Date.now(),
  };
}

/**
 * Synchronous in-memory quota consumer (kept for standalone unit tests).
 */
export function consumeOneFreeScan(memberId: string): {
  allowed: boolean;
  scansUsed: number;
  scansRemaining: number;
} {
  const current = scansUsedStore.get(memberId) ?? 0;
  if (current >= MAX_FREE_SCANS) {
    return {
      allowed: false,
      scansUsed: current,
      scansRemaining: 0,
    };
  }
  const next = current + 1;
  scansUsedStore.set(memberId, next);
  return {
    allowed: true,
    scansUsed: next,
    scansRemaining: Math.max(0, MAX_FREE_SCANS - next),
  };
}

/**
 * Atomic PostgreSQL quota consumer on `workspaces.free_scans_used` (with offline fallback).
 */
export async function consumeWorkspaceFreeScan(params: {
  memberId: string;
  workspaceId?: string;
  isPaidPlan?: boolean;
}): Promise<{
  allowed: boolean;
  scansUsed: number;
  scansRemaining: number;
}> {
  if (params.isPaidPlan) {
    return { allowed: true, scansUsed: 0, scansRemaining: 999 };
  }

  if (params.workspaceId && isDatabaseConfigured()) {
    const db = getDb();
    const [updated] = await db
      .update(workspaces)
      .set({
        freeScansUsed: sql`${workspaces.freeScansUsed} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(workspaces.id, params.workspaceId),
          lt(workspaces.freeScansUsed, MAX_FREE_SCANS),
        ),
      )
      .returning({ freeScansUsed: workspaces.freeScansUsed });

    if (!updated) {
      return {
        allowed: false,
        scansUsed: MAX_FREE_SCANS,
        scansRemaining: 0,
      };
    }

    return {
      allowed: true,
      scansUsed: updated.freeScansUsed,
      scansRemaining: Math.max(0, MAX_FREE_SCANS - updated.freeScansUsed),
    };
  }

  return consumeOneFreeScan(params.memberId);
}

export async function revokeMemberSessionToken(sessionToken?: string) {
  if (!sessionToken || !isDatabaseConfigured()) return;
  try {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.token, sessionToken));
  } catch {
    // Ignore cleanup errors
  }
}
