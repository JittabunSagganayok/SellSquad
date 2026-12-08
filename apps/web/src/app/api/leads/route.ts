import { isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import { CampaignFenceError } from "@/lib/campaign-service";
import {
  type LeadSortOption,
  type LeadStatusFilter,
  listLeadsForWorkspace,
} from "@/lib/lead-service";
import { getCurrentMemberSession } from "@/lib/member-session";

const VALID_STATUS_FILTERS = new Set<LeadStatusFilter>([
  "all",
  "new",
  "opened",
  "replied",
  "ignored",
]);

export async function GET(request: Request) {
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
        "กรุณาเข้าสู่ระบบเพื่อเปิดดูถาดลูกค้าพร้อมซื้อ",
      );
    }

    const url = new URL(request.url);
    const campaignIdParam = url.searchParams.get("campaignId")?.trim() || undefined;
    const rawStatus = (url.searchParams.get("status")?.trim() ??
      "all") as LeadStatusFilter;
    const status: LeadStatusFilter = VALID_STATUS_FILTERS.has(rawStatus)
      ? rawStatus
      : "all";
    const sortBy: LeadSortOption =
      url.searchParams.get("sort") === "newest" ? "newest" : "intent_desc";

    const result = await listLeadsForWorkspace({
      workspaceId: session.workspace.id,
      campaignId: campaignIdParam,
      status,
      sortBy,
    });

    return NextResponse.json({
      ok: true,
      ...result,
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
            : "เกิดข้อผิดพลาดในการโหลดถาดลูกค้า",
      },
      { status: 500 },
    );
  }
}
