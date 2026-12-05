import { createHash, randomBytes, randomInt } from "node:crypto";
import {
  accounts,
  getDb,
  grantTrialCreditsIfEligible,
  hashIdentityWithPepper,
  phoneOtpChallenges,
  sessions,
  users,
  verifications,
} from "@sellsquad/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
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

/**
 * Lazily initializes Better Auth with Google + LINE Login (bot_prompt=aggressive
 * so users are prompted to add the SellSquad LINE OA during login).
 */
export function createSellSquadAuth() {
  const db = getDb();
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
    baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    secret:
      process.env.BETTER_AUTH_SECRET ??
      "sellsquad-dev-only-secret-change-in-production-32b",
    emailAndPassword: {
      enabled: true,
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
              {
                providerId: "line",
                clientId: process.env.LINE_LOGIN_CHANNEL_ID,
                clientSecret: process.env.LINE_LOGIN_CHANNEL_SECRET ?? "",
                authorizationUrl:
                  "https://access.line.me/oauth2/v2.1/authorize",
                tokenUrl: "https://api.line.me/oauth2/v2.1/token",
                userInfoUrl: "https://api.line.me/v2/profile",
                scopes: ["profile", "openid", "email"],
                authorizationUrlParams: {
                  bot_prompt: "aggressive",
                },
              },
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
 * Verifies the 6-digit OTP and atomically grants the 1-video watermarked Free Trial
 * credit if both LINE ID and Thai phone number have never claimed a trial before.
 */
export async function verifyThaiPhoneOtpAndClaimTrial(params: {
  userId: string;
  workspaceId: string;
  rawPhone: string;
  otpCode: string;
}): Promise<{ verified: true; balanceAfter: number }> {
  const db = getDb();
  const phoneE164 = normalizeThaiPhoneToE164(params.rawPhone);
  const pepper = process.env.OTP_HASH_PEPPER ?? "sellsquad-dev-pepper";
  const expectedHash = hashIdentityWithPepper(
    `${phoneE164}:${params.otpCode.trim()}`,
    pepper,
  );

  const [challenge] = await db
    .select()
    .from(phoneOtpChallenges)
    .where(
      and(
        eq(phoneOtpChallenges.userId, params.userId),
        eq(phoneOtpChallenges.phoneE164, phoneE164),
        isNull(phoneOtpChallenges.consumedAt),
        gt(phoneOtpChallenges.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(phoneOtpChallenges.createdAt))
    .limit(1);

  if (!challenge || challenge.attempts >= 5) {
    throw new Error("รหัส OTP หมดอายุหรือกรอกผิดเกินจำนวนครั้ง กรุณาขอรหัสใหม่");
  }

  if (challenge.codeHash !== expectedHash) {
    await db
      .update(phoneOtpChallenges)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(phoneOtpChallenges.id, challenge.id));
    throw new Error("รหัส OTP ไม่ถูกต้อง");
  }

  await db
    .update(phoneOtpChallenges)
    .set({ consumedAt: new Date() })
    .where(eq(phoneOtpChallenges.id, challenge.id));

  const [userRecord] = await db
    .select({ lineUserId: users.lineUserId })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!userRecord?.lineUserId) {
    throw new Error(
      "กรุณาเชื่อมต่อบัญชี LINE Login ก่อนรับเครดิตสร้างคลิปรีวิวทดลองฟรี",
    );
  }

  await db
    .update(users)
    .set({
      phoneE164,
      phoneVerifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, params.userId));

  const { balanceAfter } = await grantTrialCreditsIfEligible(db, {
    workspaceId: params.workspaceId,
    lineUserId: userRecord.lineUserId,
    phoneE164,
    pepper,
  });

  return { verified: true, balanceAfter };
}
