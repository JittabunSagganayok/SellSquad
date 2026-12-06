import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { FREE_TRIAL_PLAN } from "@sellsquad/billing/plans";

export const MEMBER_COOKIE_NAME = "sellscout_member";
export const MAX_FREE_SCANS = FREE_TRIAL_PLAN.freeLiveScansTotal; // 3

export interface MemberSessionPayload {
  memberId: string;
  name: string;
  contact: string;
  provider: "line" | "google" | "phone";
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

export async function getCurrentMemberSession(): Promise<{
  member: MemberSessionPayload | null;
  scansUsed: number;
  scansRemaining: number;
}> {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  const raw = jar.get(MEMBER_COOKIE_NAME)?.value;
  const member = decodeMemberCookie(raw);
  if (!member) {
    return {
      member: null,
      scansUsed: 0,
      scansRemaining: MAX_FREE_SCANS,
    };
  }

  const used = scansUsedStore.get(member.memberId) ?? 0;
  return {
    member,
    scansUsed: used,
    scansRemaining: Math.max(0, MAX_FREE_SCANS - used),
  };
}

export function createNewMemberPayload(params: {
  name?: string;
  contact?: string;
  provider?: "line" | "google" | "phone";
}): MemberSessionPayload {
  const provider = params.provider ?? "line";
  const cleanContact = params.contact?.trim() || "LINE Verified Member";
  const cleanName =
    params.name?.trim() ||
    (provider === "line" ? "สมาชิก LINE" : "สมาชิก SellScout");
  // Deterministic ID per contact so signing out & signing back in with the same account preserves quota!
  const deterministicKey = `${provider}:${cleanContact.toLowerCase()}:${cleanName.toLowerCase()}`;
  const memberId =
    params.contact?.trim() || params.name?.trim()
      ? createHmac("sha256", getSigningSecret())
          .update(deterministicKey)
          .digest("hex")
          .slice(0, 24)
      : randomUUID();

  return {
    memberId,
    name: cleanName,
    contact: cleanContact,
    provider,
    createdAt: Date.now(),
  };
}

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
