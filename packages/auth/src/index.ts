import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import {
  accounts,
  getDb,
  grantTrialCreditsIfEligible,
  hashIdentityWithPepper,
  phoneOtpChallenges,
  sessions,
  users,
  verifications,
  workspaceMembers,
  workspaces,
} from "@sellsquad/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { line as lineOAuthProvider } from "better-auth/plugins/generic-oauth";
import { and, desc, eq, gt, isNull } from "drizzle-orm";

/**
 * Normalizes a Thai mobile number (e.g. "081-234-5678", "0812345678", "+66812345678")
 * into canonical E.164 format ("+66812345678").
 */
export function normalizeThaiPhoneToE164(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d+]/g, "");
  if (/^0[689]\d{8}$/.test(digits)) {
    return `+66${digits.slice(1)}`;
  }
  if (/^\+66[689]\d{8}$/.test(digits)) {
    return digits;
  }
  if (/^66[689]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }
  throw new Error(
    "กรุณากรอกเบอร์โทรศัพท์มือถือไทย 10 หลักให้ถูกต้อง (เช่น 0812345678)",
  );
}

export function generateExtensionApiToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = `ssq_ext_${randomBytes(24).toString("hex")}`;
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  return { rawToken, tokenHash };
}

export function hashExtensionApiToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

function buildWorkspaceSlug(name: string, userId: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = createHash("sha256")
    .update(`${userId}:${Date.now()}:${randomBytes(4).toString("hex")}`)
    .digest("hex")
    .slice(0, 8);
  return `${ascii || "ws"}-${suffix}`;
}

/**
 * Idempotently provisions a default `free_trial` workspace (`freeScansUsed = 0`)
 * and `owner` membership row in Neon PostgreSQL the first time a user signs up or logs in.
 */
export async function ensureDefaultWorkspaceForUser(params: {
  userId: string;
  name: string;
}) {
  const db = getDb();

  const existing = await db
    .select({
      workspace: workspaces,
      role: workspaceMembers.role,
    })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, params.userId))
    .limit(1);

  if (existing[0]) {
    return { workspace: existing[0].workspace, isNew: false };
  }

  const { tokenHash } = generateExtensionApiToken();
  const cleanName = params.name.trim() || "SellScout Member";
  const slug = buildWorkspaceSlug(cleanName, params.userId);

  const created = await db.transaction(async (tx) => {
    const [ws] = await tx
      .insert(workspaces)
      .values({
        name: `${cleanName} Workspace`,
        slug,
        planTier: "free_trial",
        creditBalance: 0,
        freeScansUsed: 0,
        freeCopilotUsed: 0,
        extensionApiTokenHash: tokenHash,
      })
      .returning();

    if (!ws) {
      throw new Error("ไม่สามารถสร้าง Workspace เริ่มต้นได้");
    }

    await tx.insert(workspaceMembers).values({
      workspaceId: ws.id,
      userId: params.userId,
      role: "owner",
    });

    return ws;
  });

  return { workspace: created, isNew: true };
}

/**
 * Persists or retrieves a real User + Session + Default Workspace directly in Neon PostgreSQL.
 * Used both by local/social member sign-in and synced seamlessly with Better Auth tables.
 */
export async function upsertMemberInDatabase(params: {
  name?: string;
  contact?: string;
  provider: "line" | "google" | "phone" | "email";
  ipAddress?: string;
  userAgent?: string;
}) {
  const db = getDb();
  const provider = params.provider;
  const rawContact = (params.contact ?? "").trim();
  const cleanName =
    (params.name ?? "").trim() ||
    (provider === "line"
      ? "สมาชิก LINE"
      : provider === "google"
        ? "สมาชิก Google"
        : "สมาชิก SellScout");

  // Build canonical deterministic email / lineUserId so returning users resolve to their exact DB row
  const normalizedIdentity = (rawContact || cleanName)
    .toLowerCase()
    .replace(/\s+/g, "");
  const identitySlug = createHash("sha256")
    .update(`${provider}:${normalizedIdentity}`)
    .digest("hex")
    .slice(0, 16);

  const email = rawContact.includes("@")
    ? rawContact.toLowerCase()
    : `${provider}.${identitySlug}@member.sellscout.local`;
  const lineUserId =
    provider === "line" ? `line_${identitySlug}` : null;

  let [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!existingUser && lineUserId) {
    [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.lineUserId, lineUserId))
      .limit(1);
  }

  if (!existingUser) {
    const newUserId = `usr_${randomUUID().replace(/-/g, "")}`;
    const [inserted] = await db
      .insert(users)
      .values({
        id: newUserId,
        name: cleanName,
        email,
        emailVerified: true,
        lineUserId,
      })
      .returning();

    if (!inserted) {
      throw new Error("ไม่สามารถสร้างบัญชีผู้ใช้ในฐานข้อมูลได้");
    }

    await db
      .insert(accounts)
      .values({
        id: `acc_${randomUUID().replace(/-/g, "")}`,
        accountId: lineUserId ?? email,
        providerId: provider,
        userId: inserted.id,
      })
      .onConflictDoNothing();

    existingUser = inserted;
  }

  const { workspace, isNew: isNewWorkspace } =
    await ensureDefaultWorkspaceForUser({
      userId: existingUser.id,
      name: existingUser.name,
    });

  const sessionToken = `ssq_sess_${randomBytes(24).toString("hex")}`;
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await db.insert(sessions).values({
    id: `ses_${randomUUID().replace(/-/g, "")}`,
    userId: existingUser.id,
    token: sessionToken,
    expiresAt,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent ?? null,
  });

  return {
    user: existingUser,
    workspace,
    sessionToken,
    isNewWorkspace,
  };
}

/**
 * Looks up an active DB session token and returns its User + Workspace from Neon PostgreSQL.
 */
export async function getMemberBySessionToken(sessionToken: string) {
  const db = getDb();
  const now = new Date();

  const [sessionRow] = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, sessionToken), gt(sessions.expiresAt, now)))
    .limit(1);

  if (!sessionRow) return null;

  const { workspace } = await ensureDefaultWorkspaceForUser({
    userId: sessionRow.user.id,
    name: sessionRow.user.name,
  });

  return {
    user: sessionRow.user,
    workspace,
    session: sessionRow.session,
  };
}

/**
 * Lazily initializes Better Auth with Google + LINE Login (bot_prompt=aggressive)
 * + automatic workspace creation hook (`databaseHooks.user.create.after`).
 */
export function createSellSquadAuth() {
  const db = getDb();
  const baseURL =
    process.env.BETTER_AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3005";

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
      },
    }),
    baseURL,
    trustedOrigins: [
      "http://localhost:3000",
      "http://localhost:3005",
      baseURL,
    ],
    secret:
      process.env.BETTER_AUTH_SECRET ??
      "sellsquad-dev-only-secret-change-in-production-32b",
    emailAndPassword: {
      enabled: true,
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "line"],
        requireLocalEmailVerified: false,
      },
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await ensureDefaultWorkspaceForUser({
              userId: user.id,
              name: user.name || "SellScout Member",
            });
          },
        },
      },
    },
    socialProviders: process.env.GOOGLE_CLIENT_ID
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
          },
        }
      : {},
    plugins: [
      genericOAuth({
        config: process.env.LINE_LOGIN_CHANNEL_ID
          ? [
              (() => {
                const baseLine = lineOAuthProvider({
                  providerId: "line",
                  clientId: process.env.LINE_LOGIN_CHANNEL_ID,
                  clientSecret: process.env.LINE_LOGIN_CHANNEL_SECRET ?? "",
                  scopes: ["openid", "profile", "email"],
                });
                return {
                  ...baseLine,
                  authorizationUrlParams: {
                    bot_prompt: "aggressive",
                  },
                  getUserInfo: async (tokens) => {
                    const info = await baseLine.getUserInfo?.(tokens);
                    if (!info) return null;
                    const sub = String(
                      (info as { sub?: string; id?: string }).sub ??
                        (info as { id?: string }).id ??
                        "",
                    );
                    if (!sub) return null;
                    return {
                      ...info,
                      id: sub,
                      sub,
                      name: info.name || "สมาชิก LINE",
                      email: info.email || `line.${sub}@member.sellscout.local`,
                    };
                  },
                };
              })(),
            ]
          : [],
      }),
    ],
  });
}

/**
 * Generates a 6-digit OTP, stores its hash in PostgreSQL, and dispatches SMS
 * (via ThaiBulkSMS in production or console log in local dev).
 */
export async function sendThaiPhoneOtp(params: {
  userId: string;
  rawPhone: string;
}): Promise<{ phoneE164: string; devPreviewOtp?: string }> {
  const db = getDb();
  const phoneE164 = normalizeThaiPhoneToE164(params.rawPhone);
  const pepper = process.env.OTP_HASH_PEPPER ?? "sellsquad-dev-pepper";
  const otpCode = String(randomInt(100000, 999999));
  const codeHash = hashIdentityWithPepper(`${phoneE164}:${otpCode}`, pepper);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await db.insert(phoneOtpChallenges).values({
    userId: params.userId,
    phoneE164,
    codeHash,
    expiresAt,
  });

  const provider = process.env.SMS_PROVIDER ?? "console_dev";
  if (
    provider === "thaibulksms" &&
    process.env.THAIBULKSMS_API_KEY &&
    process.env.THAIBULKSMS_API_SECRET
  ) {
    const basicAuth = Buffer.from(
      `${process.env.THAIBULKSMS_API_KEY}:${process.env.THAIBULKSMS_API_SECRET}`,
    ).toString("base64");

    await fetch("https://api-v2.thaibulksms.com/sms", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        msisdn: `0${phoneE164.slice(3)}`,
        message: `[SellScout] รหัสยืนยัน OTP ของคุณคือ ${otpCode} (หมดอายุใน 5 นาที)`,
        sender: process.env.THAIBULKSMS_SENDER ?? "SellScout",
      }),
    });
    return { phoneE164 };
  }

  return {
    phoneE164,
    devPreviewOtp: process.env.NODE_ENV !== "production" ? otpCode : undefined,
  };
}

/**
 * Verifies the 6-digit OTP (max 5 attempts) and grants the 1-time 1 free credit
 * if neither the phone number nor the LINE account has ever claimed a trial before.
 */
export async function verifyThaiPhoneOtpAndClaimTrial(params: {
  userId: string;
  workspaceId: string;
  rawPhone: string;
  otpCode: string;
  lineUserId: string;
}): Promise<{ verified: boolean; balanceAfter: number }> {
  const db = getDb();
  const phoneE164 = normalizeThaiPhoneToE164(params.rawPhone);
  const pepper = process.env.OTP_HASH_PEPPER ?? "sellsquad-dev-pepper";
  const now = new Date();

  const [challenge] = await db
    .select()
    .from(phoneOtpChallenges)
    .where(
      and(
        eq(phoneOtpChallenges.userId, params.userId),
        eq(phoneOtpChallenges.phoneE164, phoneE164),
        isNull(phoneOtpChallenges.consumedAt),
        gt(phoneOtpChallenges.expiresAt, now),
      ),
    )
    .orderBy(desc(phoneOtpChallenges.createdAt))
    .limit(1);

  if (!challenge) {
    throw new Error("รหัส OTP หมดอายุหรือไม่พบรายการ กรุณากดขอรหัสใหม่อีกครั้ง");
  }

  if (challenge.attempts >= 5) {
    throw new Error("กรอกรหัสผิดเกิน 5 ครั้ง กรุณากดขอรหัส OTP ใหม่");
  }

  const expectedHash = hashIdentityWithPepper(
    `${phoneE164}:${params.otpCode.trim()}`,
    pepper,
  );

  if (expectedHash !== challenge.codeHash) {
    await db
      .update(phoneOtpChallenges)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(phoneOtpChallenges.id, challenge.id));
    throw new Error("รหัส OTP ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง");
  }

  await db
    .update(phoneOtpChallenges)
    .set({ consumedAt: now })
    .where(eq(phoneOtpChallenges.id, challenge.id));

  await db
    .update(users)
    .set({ phoneE164, phoneVerifiedAt: now, updatedAt: now })
    .where(eq(users.id, params.userId));

  const { balanceAfter } = await grantTrialCreditsIfEligible(db, {
    workspaceId: params.workspaceId,
    phoneE164,
    lineUserId: params.lineUserId,
    pepper,
  });

  return { verified: true, balanceAfter };
}
