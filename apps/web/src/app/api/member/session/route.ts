import {
  createNewMemberPayload,
  encodeMemberCookie,
  getCurrentMemberSession,
  MAX_FREE_SCANS,
  MEMBER_COOKIE_NAME,
} from "@/lib/member-session";
import { NextResponse } from "next/server";

export async function GET() {
  const { member, scansUsed, scansRemaining } = await getCurrentMemberSession();
  return NextResponse.json({
    authenticated: Boolean(member),
    member,
    scansUsed,
    scansRemaining,
    scansMax: MAX_FREE_SCANS,
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    contact?: string;
    provider?: "line" | "google" | "phone";
  };

  const payload = createNewMemberPayload({
    name: body.name,
    contact: body.contact,
    provider: body.provider ?? "line",
  });

  const cookieVal = encodeMemberCookie(payload);
  const res = NextResponse.json({
    ok: true,
    authenticated: true,
    member: payload,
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

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.delete(MEMBER_COOKIE_NAME);
  return res;
}
