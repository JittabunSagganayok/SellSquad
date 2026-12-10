"use client";

import { useLocale } from "@/components/LocaleProvider";
import { trackEvent } from "@/lib/analytics";
import {
  CREDIT_TOPUP_PACKS,
  FREE_TRIAL_PLAN,
  SELLSQUAD_PLANS,
} from "@sellsquad/billing/plans";
import { Check, QrCode, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function BillingPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [notice, setNotice] = useState<string | null>(null);

  // Stripe redirects back with ?paid=1 (top-up) or ?subscribed=1 (plan)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const kind = params.get("subscribed")
      ? "subscription"
      : params.get("paid")
        ? "topup"
        : null;
    if (!kind) return;
    const key = `sellscout_purchase_tracked_${kind}_${new Date().toDateString()}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    trackEvent("purchase", { kind, currency: isEn ? "USD" : "THB" });
  }, [isEn]);

  async function startCheckout(payload: {
    kind: "subscription" | "topup";
    tier?: "personal" | "pro" | "agency";
    packId?: "pack_10" | "pack_30";
  }) {
    setNotice(null);
    trackEvent("begin_checkout", {
      kind: payload.kind,
      tier: payload.tier ?? payload.packId,
      currency: isEn ? "USD" : "THB",
    });
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, locale }),
    });
    const data = (await res.json()) as { checkoutUrl?: string; error?: string };
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    } else {
      setNotice(
        data.error ??
          (isEn
            ? "Please configure STRIPE_SECRET_KEY in .env.local to enable live Stripe checkout."
            : "กรุณาตั้งค่า STRIPE_SECRET_KEY ในไฟล์ .env เพื่อเปิดหน้าสแกนจ่าย QR PromptPay / บัตรเครดิตจริงของ Stripe Thailand"),
      );
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          {isEn
            ? "Plans & Billing"
            : "เลือกแพ็กเกจ SellScout & การชำระเงิน"}
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          {isEn
            ? "Start with on-demand buyer search ($6 / 30 days with 10 searches per 5h reset) or upgrade to Pro Radar ($19/month) for 24/7 watching, instant alerts, AI reply drafts, and public group monitoring."
            : "เริ่มต้นจากแพ็กเกจกดค้นหาโพสต์คนซื้อเอง (Starter ฿199 / 30 วัน รีเซ็ตโควตาทุก 5 ชม.) หรืออัปเกรดเป็น Pro Radar (฿590/เดือน) เพื่อให้ระบบเฝ้ารอโพสต์ แจ้งเตือนทาง LINE ร่างตอบคอมเมนต์ และเฝ้ากลุ่มเปิด Facebook ให้อัตโนมัติ"}
        </p>
      </div>

      {notice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {notice}
        </div>
      )}

      {/* Free Member Trial Banner */}
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
            {isEn ? "Free Tier · $0" : "สมาชิกเริ่มต้น · ฿0"}
          </span>
          <h2 className="mt-1.5 text-base font-bold text-slate-900">
            {isEn ? FREE_TRIAL_PLAN.nameEn : FREE_TRIAL_PLAN.nameTh}
          </h2>
          <p className="font-body text-xs text-slate-500">
            {isEn
              ? FREE_TRIAL_PLAN.taglineEn
              : `${FREE_TRIAL_PLAN.taglineTh} (ดูเต็ม 2 โพสต์แรก/ครั้ง สูงสุด 3 ครั้ง)`}
          </p>
        </div>
        <Link
          href="/#try-scan"
          className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
        >
          {isEn ? "Try Free Live Search →" : "ไปหน้าทดลองสแกนฟรี →"}
        </Link>
      </div>

      {/* 3 Core Plans */}
      <div className="grid gap-5 lg:grid-cols-3">
        {Object.values(SELLSQUAD_PLANS).map((plan) => (
          <div
            key={plan.tier}
            className={`flex flex-col justify-between rounded-3xl bg-white p-6 ${
              plan.popular
                ? "border-2 border-sky-400 shadow-lg shadow-sky-500/10"
                : "border border-slate-200/80 shadow-xs"
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {isEn ? plan.segmentBadgeEn : plan.segmentBadgeTh}
                </span>
                {plan.popular && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                    <Sparkles className="h-3 w-3" />{" "}
                    {isEn ? "Popular" : "ขายดีสุด"}
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-lg font-bold text-slate-900">
                {isEn ? plan.nameEn : plan.nameTh}
              </h2>
              <p className="font-body mt-1 text-xs leading-relaxed text-slate-500">
                {isEn ? plan.taglineEn : plan.taglineTh}
              </p>

              <p className="mt-4 text-3xl font-extrabold text-slate-900">
                {isEn
                  ? `$${plan.priceUsd.toLocaleString()}`
                  : `฿${plan.priceThb.toLocaleString()}`}
                <span className="text-xs font-normal text-slate-500">
                  {" "}
                  {isEn ? plan.periodLabelEn : plan.periodLabelTh}
                </span>
              </p>
              <p className="mt-1 text-[11px] font-semibold text-teal-700">
                {isEn ? plan.billingSubnoteEn : plan.billingSubnoteTh}
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                {(isEn ? plan.featuresEn : plan.featuresTh).map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() =>
                startCheckout({ kind: "subscription", tier: plan.tier })
              }
              className={`mt-6 w-full cursor-pointer rounded-xl py-3 text-xs font-bold transition ${
                plan.popular
                  ? "bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-xs hover:brightness-105"
                  : plan.billingMode === "one_time_30d"
                    ? "bg-slate-900 text-white hover:bg-slate-800"
                    : "border border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100"
              }`}
            >
              {isEn ? plan.ctaLabelEn : plan.ctaLabelTh}
            </button>
          </div>
        ))}
      </div>

      {/* Top-up Packs (MVP 2 Video Credits) */}
      <div className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-indigo-50/70 p-6 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
            <QrCode className="h-4 w-4" />
            {isEn
              ? "AI Video Studio Credit Packs (Credits Never Expire)"
              : "แพ็กเติมเครดิตสร้างคลิปรีวิว AI (สแกน QR PromptPay · เครดิตไม่มีวันหมดอายุ)"}
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
            {isEn ? "Coming Soon (MVP 2)" : "เร็วๆ นี้ (MVP 2)"}
          </span>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {Object.values(CREDIT_TOPUP_PACKS).map((pack) => (
            <div
              key={pack.id}
              className="flex items-center justify-between rounded-2xl border border-white bg-white p-5 shadow-xs"
            >
              <div>
                <p className="text-base font-bold text-slate-900">
                  {isEn ? pack.nameEn : pack.nameTh}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isEn
                    ? `$${pack.perCreditUsd}/credit · Never expires`
                    : `เฉลี่ยเครดิตละ ฿${pack.perCreditThb} · เครดิตไม่มีวันหมดอายุ`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  startCheckout({ kind: "topup", packId: pack.id })
                }
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                {isEn
                  ? `Buy $${pack.priceUsd.toLocaleString()}`
                  : `สแกนจ่าย ฿${pack.priceThb.toLocaleString()}`}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
