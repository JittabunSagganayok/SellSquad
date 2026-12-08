import { NextResponse } from "next/server";
import {
  ensureAutoRadarSchedulerStarted,
  runDueScheduledCampaignScans,
} from "@/lib/campaign-scanner";

export const runtime = "nodejs";

function isAuthorizedCronRequest(request: Request): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    // Local dev mode without CRON_SECRET allows local scheduler ticks
    return process.env.NODE_ENV !== "production";
  }

  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${configuredSecret}`;
}

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized cron trigger" },
      { status: 401 },
    );
  }

  ensureAutoRadarSchedulerStarted();
  const result = await runDueScheduledCampaignScans();
  return NextResponse.json({
    ok: true,
    ...result,
    triggeredAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  return GET(request);
}
