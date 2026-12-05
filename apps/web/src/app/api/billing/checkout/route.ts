import {
  createPlanSubscriptionCheckout,
  createPromptPayTopupCheckout,
} from "@sellsquad/billing";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      kind: "subscription" | "topup";
      workspaceId?: string;
      tier?: "personal" | "pro" | "agency";
      packId?: "pack_10" | "pack_30";
    };

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3005";
    const workspaceId =
      body.workspaceId ?? "00000000-0000-0000-0000-000000000000";

    if (body.kind === "topup") {
      const result = await createPromptPayTopupCheckout({
        workspaceId,
        packId: body.packId ?? "pack_10",
        successUrl: `${appUrl}/dashboard/billing?paid=1`,
        cancelUrl: `${appUrl}/dashboard/billing`,
      });
      return NextResponse.json(result);
    }

    const result = await createPlanSubscriptionCheckout({
      workspaceId,
      tier: body.tier ?? "pro",
      successUrl: `${appUrl}/dashboard/billing?subscribed=1`,
      cancelUrl: `${appUrl}/dashboard/billing`,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถเชื่อมต่อ Stripe Thailand ได้",
      },
      { status: 400 },
    );
  }
}
