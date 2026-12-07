import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import {
  CampaignFenceError,
  createCampaignForWorkspace,
  deleteCampaignForWorkspace,
  listCampaignsForWorkspace,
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
      "กรุณาเข้าสู่ระบบก่อนสร้างหรือจัดการแคมเปญสินค้า",
    );
  }

  return session.workspace.id;
}

export async function GET() {
  try {
    const workspaceId = await requireWorkspaceId();
    const result = await listCampaignsForWorkspace(workspaceId);
    return NextResponse.json({
      ok: true,
      campaigns: result.campaigns,
      planLimits: result.planLimits,
    });
  } catch (err) {
    return handleCampaignApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const workspaceId = await requireWorkspaceId();
    const body = (await request.json()) as Record<string, unknown>;
    const result = await createCampaignForWorkspace(workspaceId, body);

    const message = result.campaign.radarEnabled
      ? `บันทึกแคมเปญ "${result.campaign.productName}" และเปิดบอทเรดาร์เฝ้า 24 ชม. (สแกนทุก ${result.campaign.pollIntervalMinutes} นาที) เรียบร้อยแล้ว!`
      : `บันทึกแคมเปญ "${result.campaign.productName}" เรียบร้อยแล้ว (โหมดแคมเปญร่าง — อัปเกรดแพ็กเกจเพื่อเปิดบอทเฝ้าอัตโนมัติ 24 ชม.)`;

    return NextResponse.json({
      ok: true,
      campaign: result.campaign,
      planLimits: result.planLimits,
      message,
    });
  } catch (err) {
    return handleCampaignApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const workspaceId = await requireWorkspaceId();
    const body = (await request.json()) as Record<string, unknown>;
    const campaignId = typeof body.id === "string" ? body.id.trim() : "";
    if (!campaignId) {
      throw new CampaignFenceError(
        400,
        "VALIDATION_ERROR",
        "กรุณาระบุรหัสแคมเปญ (id) ที่ต้องการแก้ไข",
      );
    }

    const { id: _ignored, ...patch } = body;
    const result = await updateCampaignForWorkspace(
      workspaceId,
      campaignId,
      patch,
    );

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

export async function DELETE(request: Request) {
  try {
    const workspaceId = await requireWorkspaceId();
    const url = new URL(request.url);
    let campaignId = url.searchParams.get("id")?.trim() ?? "";

    if (!campaignId) {
      const body = (await request.json().catch(() => ({}))) as {
        id?: unknown;
      };
      if (typeof body.id === "string") {
        campaignId = body.id.trim();
      }
    }

    if (!campaignId) {
      throw new CampaignFenceError(
        400,
        "VALIDATION_ERROR",
        "กรุณาระบุรหัสแคมเปญ (id) ที่ต้องการลบ",
      );
    }

    const result = await deleteCampaignForWorkspace(workspaceId, campaignId);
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
