import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import { computeCampaignPlanLimits } from "@/lib/campaign-service";
import {
  findLineRecipientsForWorkspace,
  getLineOaAddUrl,
  isLineMessagingConfigured,
  sendTestLineAlertForWorkspace,
} from "@/lib/line-notifier";
import { getCurrentMemberSession } from "@/lib/member-session";

export const runtime = "nodejs";

export async function GET() {
  const session = await getCurrentMemberSession();
  if (!session.member || !session.workspace) {
    return NextResponse.json(
      { ok: false, error: "กรุณาเข้าสู่ระบบก่อนตรวจสอบการแจ้งเตือน LINE" },
      { status: 401 },
    );
  }

  const limits = computeCampaignPlanLimits(session.workspace);
  const recipients = isDatabaseConfigured()
    ? await findLineRecipientsForWorkspace(session.workspace.id)
    : [];

  return NextResponse.json({
    ok: true,
    lineMessagingConfigured: isLineMessagingConfigured(),
    canLineAlert: limits.canLineAlert,
    recipientCount: recipients.length,
    hasLineRecipient: recipients.length > 0,
    lineOaAddUrl: getLineOaAddUrl(),
  });
}

export async function POST(request: Request) {
  const session = await getCurrentMemberSession();
  if (!session.member || !session.workspace) {
    return NextResponse.json(
      { ok: false, error: "กรุณาเข้าสู่ระบบก่อนทดสอบส่งแจ้งเตือน LINE" },
      { status: 401 },
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "ยังไม่ได้เชื่อมต่อฐานข้อมูล" },
      { status: 503 },
    );
  }

  let productName: string | undefined;
  try {
    const body = (await request.json()) as { productName?: string };
    productName = body.productName;
  } catch {
    // Optional JSON body
  }

  const result = await sendTestLineAlertForWorkspace({
    workspaceId: session.workspace.id,
    productName,
  });

  if (result.sentCount > 0) {
    return NextResponse.json({
      ok: true,
      result,
      message: `ส่งการ์ดแจ้งเตือน LINE Flex Message ทดสอบเข้าบัญชี LINE ของคุณแล้ว (${result.recipientCount} บัญชี)`,
    });
  }

  if (result.skippedReason === "PLAN_NOT_ELIGIBLE") {
    return NextResponse.json(
      {
        ok: false,
        code: "UPGRADE_REQUIRED",
        result,
        error:
          "การแจ้งเตือนทาง LINE อัตโนมัติเปิดให้ใช้งานตั้งแต่แพ็กเกจ Pro Radar (฿590/เดือน) ขึ้นไป",
      },
      { status: 402 },
    );
  }

  if (result.skippedReason === "TOKEN_NOT_CONFIGURED") {
    return NextResponse.json(
      {
        ok: false,
        code: "LINE_TOKEN_MISSING",
        result,
        error:
          "ยังไม่ได้ตั้งค่า LINE_MESSAGING_CHANNEL_ACCESS_TOKEN ในไฟล์ .env.local ของระบบ",
      },
      { status: 400 },
    );
  }

  if (result.skippedReason === "NO_LINE_RECIPIENT") {
    return NextResponse.json(
      {
        ok: false,
        code: "NO_LINE_RECIPIENT",
        result,
        error:
          "ไม่พบรหัสผู้ใช้ LINE ในบัญชีนี้ กรุณาเข้าสู่ระบบด้วย LINE Login และเพิ่มเพื่อน LINE OA ของ SellScout ก่อนทดสอบ",
      },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      code: "LINE_PUSH_FAILED",
      result,
      error: `ส่งข้อความเข้า LINE ไม่สำเร็จ (${result.errorDetail ?? "โปรดตรวจสอบ Channel Access Token และการเพิ่มเพื่อน LINE OA"})`,
    },
    { status: 502 },
  );
}
