import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import {
  ensureAutoRadarSchedulerStarted,
  scanCampaignNow,
} from "@/lib/campaign-scanner";
import { CampaignFenceError } from "@/lib/campaign-service";
import { getCurrentMemberSession } from "@/lib/member-session";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!isDatabaseConfigured()) {
      throw new CampaignFenceError(
        503,
        "DB_NOT_CONFIGURED",
        "ยังไม่ได้เชื่อมต่อฐานข้อมูลหลัก กรุณาตรวจสอบการตั้งค่าระบบ",
      );
    }

    ensureAutoRadarSchedulerStarted();

    const session = await getCurrentMemberSession();
    if (!session.member || !session.workspace) {
      throw new CampaignFenceError(
        401,
        "UNAUTHORIZED",
        "กรุณาเข้าสู่ระบบก่อนกดสแกนหาลูกค้า",
      );
    }

    const { id } = await context.params;
    const report = await scanCampaignNow({
      workspaceId: session.workspace.id,
      campaignId: id,
      trigger: "manual",
    });

    const summaryParts = [
      `ดึงโพสต์จริง ${report.fetchedCount} รายการ`,
      `บันทึกลูกค้าใหม่ลงถาด ${report.newLeadsSavedCount} รายการ`,
    ];
    if (report.duplicateSkippedCount > 0) {
      summaryParts.push(`ข้ามโพสต์เดิมซ้ำ ${report.duplicateSkippedCount} รายการ`);
    }
    if (report.filteredNoiseCount > 0) {
      summaryParts.push(`กรองโพสต์ขายของ/ไม่ตรงออก ${report.filteredNoiseCount} รายการ`);
    }

    return NextResponse.json({
      ok: true,
      report,
      message: `สแกนแคมเปญ "${report.productName}" เสร็จสิ้น (${summaryParts.join(" · ")})`,
    });
  } catch (err) {
    if (err instanceof CampaignFenceError) {
      return NextResponse.json(
        {
          ok: false,
          code: err.code,
          error: err.message,
        },
        { status: err.status },
      );
    }

    return NextResponse.json(
      {
        ok: false,
        code: "SCAN_FAILED",
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดระหว่างสแกนหาโพสต์ลูกค้า",
      },
      { status: 500 },
    );
  }
}
