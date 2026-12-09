import {
  createPlanSubscriptionCheckout,
  createPromptPayTopupCheckout,
} from "@sellsquad/billing";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);

    const body = (await request.json()) as {
      kind: "subscription" | "topup";
      workspaceId?: string;
      tier?: "personal" | "pro" | "agency";
      packId?: "pack_10" | "pack_30";
      locale?: "th" | "en";
    };

    const resolvedLocale = body.locale ?? locale;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3005";
    const workspaceId =
      body.workspaceId ?? "00000000-0000-0000-0000-000000000000";

    if (body.kind === "topup") {
      const result = await createPromptPayTopupCheckout({
        workspaceId,
        packId: body.packId ?? "pack_10",
        locale: resolvedLocale,
        successUrl: `${appUrl}/dashboard/billing?paid=1`,
        cancelUrl: `${appUrl}/dashboard/billing`,
      });
      return NextResponse.json(result);
    }

    const result = await createPlanSubscriptionCheckout({
      workspaceId,
      tier: body.tier ?? "pro",
      locale: resolvedLocale,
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
            : "Unable to initialize Stripe Checkout session",
      },
      { status: 400 },
    );
  }
}
