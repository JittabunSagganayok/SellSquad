import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import {
  CampaignFenceError,
  deleteCampaignForWorkspace,
  updateCampaignForWorkspace,
} from "@/lib/campaign-service";
import { getCurrentMemberSession } from "@/lib/member-session";

function handleCampaignApiError(err: unknown) {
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
      code: "INTERNAL_ERROR",
      error:
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดในการจัดการแคมเปญสินค้า",
    },
    { status: 400 },
  );
}

async function requireWorkspaceId(): Promise<string> {
  if (!isDatabaseConfigured()) {
    throw new CampaignFenceError(
      503,
      "DB_NOT_CONFIGURED",
      "ยังไม่ได้เชื่อมต่อฐานข้อมูลหลัก กรุณาตรวจสอบการตั้งค่าระบบ",
    );
  }

  const session = await getCurrentMemberSession();
  if (!session.member || !session.workspace) {
    throw new CampaignFenceError(
      401,
      "UNAUTHORIZED",
      "กรุณาเข้าสู่ระบบก่อนจัดการแคมเปญสินค้า",
    );
  }

  return session.workspace.id;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const workspaceId = await requireWorkspaceId();
    const { id } = await context.params;
    const patch = (await request.json()) as Record<string, unknown>;

    const result = await updateCampaignForWorkspace(workspaceId, id, patch);
    return NextResponse.json({
      ok: true,
      campaign: result.campaign,
      productSwitched: result.productSwitched,
      planLimits: result.planLimits,
      message: `อัปเดตแคมเปญ "${result.campaign.productName}" เรียบร้อยแล้ว`,
    });
  } catch (err) {
    return handleCampaignApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const workspaceId = await requireWorkspaceId();
    const { id } = await context.params;

    const result = await deleteCampaignForWorkspace(workspaceId, id);
    return NextResponse.json({
      ok: true,
      deletedId: result.deletedId,
      planLimits: result.planLimits,
      message: `ลบแคมเปญ "${result.deletedProductName}" เรียบร้อยแล้ว`,
    });
  } catch (err) {
    return handleCampaignApiError(err);
  }
}
