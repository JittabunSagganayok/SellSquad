import {
  encodeMemberCookie,
  createNewMemberPayload,
  getCurrentMemberSession,
  MEMBER_COOKIE_NAME,
} from "@/lib/member-session";
import {
  normalizeThaiPhoneToE164,
  sendThaiPhoneOtp,
  upsertMemberInDatabase,
} from "@sellsquad/auth";
import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { phone?: string };
    if (!body.phone) {
      return NextResponse.json(
        { error: "กรุณากรอกเบอร์โทรศัพท์มือถือ" },
        { status: 400 },
      );
    }

    const phoneE164 = normalizeThaiPhoneToE164(body.phone);

    if (!isDatabaseConfigured()) {
      return NextResponse.json({
        ok: true,
        phoneE164,
        devPreviewOtp: "884219",
      });
    }

    let { member } = await getCurrentMemberSession();
    let newCookieToSet: string | null = null;

    // If visitor requests OTP before signing in, provision a real user + workspace row first
    if (!member?.userId) {
      const provisioned = await upsertMemberInDatabase({
        name: `สมาชิก ${phoneE164.slice(-4)}`,
        contact: phoneE164,
        provider: "phone",
      });
      const payload = createNewMemberPayload({
        name: provisioned.user.name,
        contact: phoneE164,
        provider: "phone",
        userId: provisioned.user.id,
        workspaceId: provisioned.workspace.id,
        sessionToken: provisioned.sessionToken,
      });
      member = payload;
      newCookieToSet = encodeMemberCookie(payload);
    }

    const result = await sendThaiPhoneOtp({
      userId: member.userId!,
      rawPhone: body.phone,
    });

    const res = NextResponse.json({ ok: true, ...result });
    if (newCookieToSet) {
      res.cookies.set(MEMBER_COOKIE_NAME, newCookieToSet, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ส่ง OTP ไม่สำเร็จ" },
      { status: 400 },
    );
  }
}
