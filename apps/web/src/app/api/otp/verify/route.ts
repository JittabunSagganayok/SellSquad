import { verifyThaiPhoneOtpAndClaimTrial } from "@sellsquad/auth";
import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      phone?: string;
      otp?: string;
      userId?: string;
      workspaceId?: string;
    };

    if (!body.phone || !body.otp) {
      return NextResponse.json(
        { error: "กรุณากรอกเบอร์โทรศัพท์และรหัส OTP ให้ครบถ้วน" },
        { status: 400 },
      );
    }

    if (!isDatabaseConfigured()) {
      if (body.otp.trim() !== "884219") {
        return NextResponse.json(
          { error: "รหัส OTP ไม่ถูกต้อง (โหมดทดสอบใช้ 884219)" },
          { status: 400 },
        );
      }
      return NextResponse.json({ ok: true, verified: true, balanceAfter: 1 });
    }

    const result = await verifyThaiPhoneOtpAndClaimTrial({
      userId: body.userId ?? "demo-user",
      workspaceId: body.workspaceId ?? "00000000-0000-0000-0000-000000000000",
      rawPhone: body.phone,
      otpCode: body.otp,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ยืนยัน OTP ไม่สำเร็จ" },
      { status: 400 },
    );
  }
}
