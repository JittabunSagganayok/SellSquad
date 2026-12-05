import { normalizeThaiPhoneToE164, sendThaiPhoneOtp } from "@sellsquad/auth";
import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { phone?: string; userId?: string };
    if (!body.phone) {
      return NextResponse.json(
        { error: "กรุณากรอกเบอร์โทรศัพท์มือถือ" },
        { status: 400 },
      );
    }

    if (!isDatabaseConfigured()) {
      const phoneE164 = normalizeThaiPhoneToE164(body.phone);
      return NextResponse.json({
        ok: true,
        phoneE164,
        devPreviewOtp: "884219",
      });
    }

    const result = await sendThaiPhoneOtp({
      userId: body.userId ?? "demo-user",
      rawPhone: body.phone,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ส่ง OTP ไม่สำเร็จ" },
      { status: 400 },
    );
  }
}
