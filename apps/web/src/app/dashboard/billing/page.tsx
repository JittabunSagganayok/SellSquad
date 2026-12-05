"use client";

import { CREDIT_TOPUP_PACKS, SELLSQUAD_PLANS } from "@sellsquad/billing/plans";
import { Check, QrCode, Sparkles } from "lucide-react";
import { useState } from "react";

export default function BillingPage() {
  const [notice, setNotice] = useState<string | null>(null);

  async function startCheckout(payload: {
    kind: "subscription" | "topup";
    tier?: "starter" | "pro" | "agency";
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
          "กรุณาตั้งค่า STRIPE_SECRET_KEY ในไฟล์ .env.local เพื่อเปิดหน้าชำระเงินจริงของ Stripe Thailand",
      );
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          จัดการแพ็กเกจรายเดือน & เติมเครดิตทำคลิป AI
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          รองรับบัตรเครดิต/เดบิตสำหรับแพ็กเกจรายเดือน และสแกน QR PromptPay เงินเข้าเติมเครดิตอัตโนมัติผ่าน Stripe Thailand
        </p>
      </div>

      {notice && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          {notice}
        </div>
      )}

      {/* PromptPay Top-up Packs */}
      <div className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-indigo-50/70 p-6 md:p-7">
        <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
          <QrCode className="h-4 w-4" />
          เติมเครดิตสร้างคลิปรีวิวเพิ่มทันที (สแกน QR PromptPay ได้ทุกธนาคาร)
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
                className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                สแกนจ่าย ฿{pack.priceThb.toLocaleString()}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Monthly Plans */}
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
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {plan.nameTh}
                </h2>
                {plan.popular && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                    <Sparkles className="h-3 w-3" /> แนะนำ
                  </span>
                )}
              </div>
              <p className="mt-4 text-3xl font-extrabold text-slate-900">
                ฿{plan.priceThbMonthly.toLocaleString()}
                <span className="text-xs font-normal text-slate-500">
                  {" "}
                  / เดือน
                </span>
              </p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-700">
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
              className="mt-6 w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 py-3 text-xs font-bold text-white shadow-xs hover:brightness-105"
            >
              สมัครแพ็กเกจ {plan.tier.toUpperCase()}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
