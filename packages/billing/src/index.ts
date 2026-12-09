import {
  getDb,
  grantCreditsFromBilling,
  subscriptions,
  webhookEvents,
  workspaces,
} from "@sellsquad/db";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import {
  CREDIT_TOPUP_PACKS,
  type CreditTopupPack,
  SELLSQUAD_PLANS,
  type SellSquadPlanSpec,
} from "./plans";

export * from "./plans";

export function getStripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY ยังไม่ได้ตั้งค่าในไฟล์ .env");
  }
  return new Stripe(key);
}

/**
 * Creates a Stripe Thailand Checkout Session for one-time Credit Top-ups
 * supporting instant Thai QR PromptPay + Credit/Debit Cards.
 */
export async function createPromptPayTopupCheckout(params: {
  workspaceId: string;
  customerEmail?: string;
  packId: CreditTopupPack["id"];
  locale?: "th" | "en";
  successUrl: string;
  cancelUrl: string;
}): Promise<{ checkoutUrl: string }> {
  const stripe = getStripeClient();
  const pack = CREDIT_TOPUP_PACKS[params.packId];
  const isEn = params.locale === "en";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: isEn ? ["card"] : ["promptpay", "card"],
    customer_email: params.customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: isEn ? "usd" : "thb",
          unit_amount: (isEn ? pack.priceUsd : pack.priceThb) * 100,
          product_data: {
            name: isEn ? `SellScout — ${pack.nameEn}` : `SellScout — ${pack.nameTh}`,
            description: isEn
              ? `Top up ${pack.credits} AI video studio credits (never expire)`
              : `เติมเครดิตสร้างคลิปรีวิวสินค้า AI จำนวน ${pack.credits} เครดิต (เครดิตไม่มีวันหมดอายุ)`,
          },
        },
      },
    ],
    metadata: {
      checkoutKind: "credit_topup",
      workspaceId: params.workspaceId,
      packId: pack.id,
      credits: String(pack.credits),
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
  });

  if (!session.url) {
    throw new Error("ไม่สามารถสร้างลิงก์ชำระเงิน Stripe ได้");
  }

  return { checkoutUrl: session.url };
}

/**
 * Creates a Stripe Thailand Checkout Session for SellScout Plans:
 * - `personal` (199 THB): One-time 30-day pass via QR PromptPay / Card (NO auto-renewal!)
 * - `pro` (990 THB) & `agency` (2,490 THB): Monthly subscription
 */
export async function createPlanSubscriptionCheckout(params: {
  workspaceId: string;
  customerEmail?: string;
  tier: SellSquadPlanSpec["tier"];
  locale?: "th" | "en";
  successUrl: string;
  cancelUrl: string;
}): Promise<{ checkoutUrl: string }> {
  const stripe = getStripeClient();
  const plan = SELLSQUAD_PLANS[params.tier];
  const isEn = params.locale === "en";
  const currency = isEn ? "usd" : "thb";
  const unitAmount = (isEn ? plan.priceUsd : plan.priceThb) * 100;

  if (plan.billingMode === "one_time_30d") {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: isEn ? ["card"] : ["promptpay", "card"],
      customer_email: params.customerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: unitAmount,
            product_data: {
              name: isEn
                ? `SellScout — ${plan.nameEn} (30-Day Pass)`
                : `SellScout — ${plan.nameTh} (ตั๋ว 30 วัน)`,
              description: isEn
                ? `${plan.taglineEn} · Cancel anytime`
                : `${plan.taglineTh} · ยกเลิกได้เสมอ`,
            },
          },
        },
      ],
      metadata: {
        checkoutKind: "personal_pass_30d",
        workspaceId: params.workspaceId,
        tier: plan.tier,
      },
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
    });

    if (!session.url) {
      throw new Error(
        isEn
          ? "Unable to create Stripe checkout session"
          : "ไม่สามารถสร้างลิงก์สแกน QR PromptPay ได้",
      );
    }
    return { checkoutUrl: session.url };
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    customer_email: params.customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency,
          recurring: { interval: "month" },
          unit_amount: unitAmount,
          product_data: {
            name: isEn
              ? `SellScout — ${plan.nameEn}`
              : `SellScout — แพ็กเกจ ${plan.nameTh}`,
            description: isEn ? plan.taglineEn : plan.taglineTh,
          },
        },
      },
    ],
    metadata: {
      checkoutKind: "plan_subscription",
      workspaceId: params.workspaceId,
      tier: plan.tier,
      includedCredits: String(plan.includedMonthlyCredits),
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
  });

  if (!session.url) {
    throw new Error("ไม่สามารถสร้างลิงก์สมัครแพ็กเกจ Stripe ได้");
  }

  return { checkoutUrl: session.url };
}

/**
 * Idempotent Stripe Thailand Webhook processor.
 */
export async function handleStripeWebhookPayload(
  rawBody: string,
  signature: string,
): Promise<{ handled: boolean; eventType: string }> {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET ยังไม่ได้ตั้งค่า");
  }

  const event = stripe.webhooks.constructEvent(
    rawBody,
    signature,
    webhookSecret,
  );
  const db = getDb();

  const existing = await db
    .select({ eventId: webhookEvents.eventId })
    .from(webhookEvents)
    .where(eq(webhookEvents.eventId, event.id))
    .limit(1);

  if (existing.length > 0) {
    return { handled: false, eventType: event.type };
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const kind = session.metadata?.checkoutKind;
    const workspaceId = session.metadata?.workspaceId;

    if (
      workspaceId &&
      kind === "credit_topup" &&
      session.payment_status === "paid"
    ) {
      const credits = Number(session.metadata?.credits ?? 0);
      if (credits > 0) {
        await grantCreditsFromBilling(db, {
          workspaceId,
          stripeEventId: event.id,
          credits,
          reason: "topup_purchase",
          note: `เติมเครดิตผ่าน Stripe PromptPay/Card (+${credits} เครดิต)`,
        });
      }
    }

    if (
      workspaceId &&
      kind === "personal_pass_30d" &&
      session.payment_status === "paid"
    ) {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db
        .update(workspaces)
        .set({
          planTier: "personal",
          passExpiresAt: expiresAt,
          campaignSwitchesUsed: 0,
          windowSearchesUsed: 0,
          windowResetAt: null,
          updatedAt: new Date(),
        })
        .where(eq(workspaces.id, workspaceId));
    }

    if (workspaceId && kind === "plan_subscription") {
      const tier = (session.metadata?.tier ?? "pro") as
        | "personal"
        | "pro"
        | "agency";
      const includedCredits = Number(session.metadata?.includedCredits ?? 10);

      await db
        .update(workspaces)
        .set({ planTier: tier, updatedAt: new Date() })
        .where(eq(workspaces.id, workspaceId));

      if (typeof session.customer === "string") {
        await db
          .insert(subscriptions)
          .values({
            workspaceId,
            stripeCustomerId: session.customer,
            stripeSubscriptionId:
              typeof session.subscription === "string"
                ? session.subscription
                : null,
            status: "active",
          })
          .onConflictDoUpdate({
            target: subscriptions.workspaceId,
            set: {
              stripeCustomerId: session.customer,
              stripeSubscriptionId:
                typeof session.subscription === "string"
                  ? session.subscription
                  : null,
              status: "active",
              updatedAt: new Date(),
            },
          });
      }

      if (includedCredits > 0) {
        await grantCreditsFromBilling(db, {
          workspaceId,
          stripeEventId: event.id,
          credits: includedCredits,
          reason: "plan_monthly_grant",
          note: `เครดิตรายเดือนแพ็กเกจ ${SELLSQUAD_PLANS[tier].nameTh}`,
        });
      }
    }
  }

  await db.insert(webhookEvents).values({
    eventId: event.id,
    provider: "stripe",
  });

  return { handled: true, eventType: event.type };
}
