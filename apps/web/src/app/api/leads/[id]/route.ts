import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import { CampaignFenceError } from "@/lib/campaign-service";
import { updateLeadStatusForWorkspace } from "@/lib/lead-service";
import { getCurrentMemberSession } from "@/lib/member-session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    if (!isDatabaseConfigured()) {
      throw new CampaignFenceError(
        503,
        "DB_NOT_CONFIGURED",
        "ยังไม่ได้เชื่อมต่อฐานข้อมูลหลัก",
      );
    }

    const session = await getCurrentMemberSession();
    if (!session.member || !session.workspace) {
      throw new CampaignFenceError(
        401,
        "UNAUTHORIZED",
        "กรุณาเข้าสู่ระบบก่อนอัปเดตสถานะลูกค้า",
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const updated = await updateLeadStatusForWorkspace({
      workspaceId: session.workspace.id,
      leadId: id,
      rawInput: body,
    });

    return NextResponse.json({
      ok: true,
      lead: updated,
    });
  } catch (err) {
    if (err instanceof CampaignFenceError) {
      return NextResponse.json(
        { ok: false, code: err.code, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถอัปเดตสถานะลูกค้าได้",
      },
      { status: 400 },
    );
  }
}
