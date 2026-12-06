import {
  createNewMemberPayload,
  decodeMemberCookie,
  encodeMemberCookie,
  getCurrentMemberSession,
  MAX_FREE_SCANS,
  MEMBER_COOKIE_NAME,
  revokeMemberSessionToken,
} from "@/lib/member-session";
import { createSellSquadAuth, upsertMemberInDatabase } from "@sellsquad/auth";
import { isDatabaseConfigured } from "@sellsquad/db";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const { member, workspace, isPaidPlan, scansUsed, scansRemaining } =
    await getCurrentMemberSession();

  return NextResponse.json({
    authenticated: Boolean(member),
    dbConnected: isDatabaseConfigured(),
    oauthConfigured: {
      line: Boolean(process.env.LINE_LOGIN_CHANNEL_ID?.trim()),
      google: Boolean(process.env.GOOGLE_CLIENT_ID?.trim()),
    },
    member,
    workspace,
    isPaidPlan,
    scansUsed,
    scansRemaining,
    scansMax: MAX_FREE_SCANS,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    contact?: string;
    provider?: "line" | "google" | "phone" | "email";
  };

  const provider = body.provider ?? "line";
  const ipAddress =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined;
  const userAgent = request.headers.get("user-agent") ?? undefined;

  if (isDatabaseConfigured()) {
    const { user, workspace, sessionToken, isNewWorkspace } =
      await upsertMemberInDatabase({
        name: body.name,
        contact: body.contact,
        provider,
        ipAddress,
        userAgent,
      });

    const payload = createNewMemberPayload({
      name: user.name,
      contact: user.email,
      provider,
      userId: user.id,
      workspaceId: workspace.id,
      sessionToken,
    });

    const cookieVal = encodeMemberCookie(payload);
    const res = NextResponse.json({
      ok: true,
      authenticated: true,
      dbPersisted: true,
      isNewWorkspace,
      member: payload,
      workspace: {
        id: workspace.id,
        name: workspace.name,
        planTier: workspace.planTier,
        freeScansUsed: workspace.freeScansUsed,
        creditBalance: workspace.creditBalance,
        passExpiresAt: workspace.passExpiresAt,
      },
      scansUsed: workspace.freeScansUsed,
      scansRemaining: Math.max(0, MAX_FREE_SCANS - workspace.freeScansUsed),
      scansMax: MAX_FREE_SCANS,
    });

    res.cookies.set(MEMBER_COOKIE_NAME, cookieVal, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    return res;
  }

  // Offline fallback if DATABASE_URL is absent
  const payload = createNewMemberPayload({
    name: body.name,
    contact: body.contact,
    provider,
  });

  const cookieVal = encodeMemberCookie(payload);
  const res = NextResponse.json({
    ok: true,
    authenticated: true,
    dbPersisted: false,
    member: payload,
    scansMax: MAX_FREE_SCANS,
  });

  res.cookies.set(MEMBER_COOKIE_NAME, cookieVal, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  return res;
}

export async function DELETE() {
  const jar = await cookies();
  const decoded = decodeMemberCookie(jar.get(MEMBER_COOKIE_NAME)?.value);
  if (decoded?.sessionToken) {
    await revokeMemberSessionToken(decoded.sessionToken);
  }

  // Also revoke Better Auth DB session (LINE / Google OAuth) if active
  if (isDatabaseConfigured()) {
    try {
      const reqHeaders = await headers();
      const auth = createSellSquadAuth();
      await auth.api.signOut({ headers: reqHeaders });
    } catch {
      // Ignore if no Better Auth session was active
    }
  }

  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.delete(MEMBER_COOKIE_NAME);
  res.cookies.delete("sellscout_pending_email");
  res.cookies.delete("better-auth.session_token");
  res.cookies.delete("__Secure-better-auth.session_token");
  return res;
}
