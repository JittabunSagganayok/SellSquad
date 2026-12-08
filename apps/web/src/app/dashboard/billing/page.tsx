"use client";

import {
  CREDIT_TOPUP_PACKS,
  FREE_TRIAL_PLAN,
  SELLSQUAD_PLANS,
} from "@sellsquad/billing/plans";
import { Check, QrCode, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export default function BillingPage() {
  const [notice, setNotice] = useState<string | null>(null);

  async function startCheckout(payload: {
    kind: "subscription" | "topup";
    tier?: "personal" | "pro" | "agency";
    packId?: "pack_10" | "pack_30";
  }) {
    setNotice(null);
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { checkoutUrl?: string; error?: string };
    if (data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
    } else {
      setNotice(
        data.error ??
          "กรุณาตั้งค่า STRIPE_SECRET_KEY ในไฟล์ .env เพื่อเปิดหน้าสแกนจ่าย QR PromptPay / บัตรเครดิตจริงของ Stripe Thailand",
      );
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          เลือกแพ็กเกจ SellScout & การชำระเงิน
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          เริ่มต้นจากแพ็กเกจกดค้นหาโพสต์คนซื้อเอง (Starter ฿199 / 30 วัน รีเซ็ตโควตาทุก 5 ชม.) หรืออัปเกรดเป็น Pro Radar (฿590/เดือน) เพื่อให้ระบบเฝ้ารอโพสต์ แจ้งเตือนทาง LINE ร่างตอบคอมเมนต์ และเฝ้ากลุ่มเปิด Facebook ให้อัตโนมัติ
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
            สมาชิกเริ่มต้น · ฿0
          </span>
          <h2 className="mt-1.5 text-base font-bold text-slate-900">
            {FREE_TRIAL_PLAN.nameTh}
          </h2>
          <p className="font-body text-xs text-slate-500">
            {FREE_TRIAL_PLAN.taglineTh} (ดูเต็ม 2 โพสต์แรก/ครั้ง สูงสุด 3 ครั้ง)
          </p>
        </div>
        <Link
          href="/#try-scan"
          className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
        >
          ไปหน้าทดลองสแกนฟรี →
        </Link>
      </div>

      {/* 3 Core Plans: Starter Search 199฿ / Pro Radar 590฿ / Page & Business 1,990฿ */}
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
                  {plan.segmentBadgeTh}
                </span>
                {plan.popular && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                    <Sparkles className="h-3 w-3" /> ขายดีสุด
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-lg font-bold text-slate-900">
                {plan.nameTh}
              </h2>
              <p className="font-body mt-1 text-xs text-slate-500 leading-relaxed">
                {plan.taglineTh}
              </p>

              <p className="mt-4 text-3xl font-extrabold text-slate-900">
                ฿{plan.priceThb.toLocaleString()}
                <span className="text-xs font-normal text-slate-500">
                  {" "}
                  {plan.periodLabelTh}
                </span>
              </p>
              <p className="mt-1 text-[11px] font-semibold text-teal-700">
                {plan.billingSubnoteTh}
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                {plan.featuresTh.map((f) => (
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
              {plan.ctaLabelTh}
            </button>
          </div>
        ))}
      </div>

      {/* PromptPay Top-up Packs (MVP 2 Video Credits) */}
      <div className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-indigo-50/70 p-6 md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
            <QrCode className="h-4 w-4" />
            แพ็กเติมเครดิตสร้างคลิปรีวิว AI (สแกน QR PromptPay · เครดิตไม่มีวันหมดอายุ)
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
            เร็วๆ นี้ (MVP 2)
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
                  {pack.nameTh}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  เฉลี่ยเครดิตละ ฿{pack.perCreditThb} · เครดิตไม่มีวันหมดอายุ
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  startCheckout({ kind: "topup", packId: pack.id })
                }
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                สแกนจ่าย ฿{pack.priceThb.toLocaleString()}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
