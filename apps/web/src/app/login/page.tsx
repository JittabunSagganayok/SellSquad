"use client";

import { CuteDetectiveSvg, DetectiveLogoIcon } from "@/components/DetectiveMascot";
import { LineLogo } from "@/components/SocialLogos";
import { ArrowRight, CheckCircle2, Loader2, Phone, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [emailOrLineId, setEmailOrLineId] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [oauthStatus, setOauthStatus] = useState<{
    line: boolean;
    google: boolean;
  }>({ line: false, google: false });

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/member/session")
      .then((r) => r.json())
      .then(
        (data: {
          oauthConfigured?: { line: boolean; google: boolean };
        }) => {
          if (data.oauthConfigured) {
            setOauthStatus(data.oauthConfigured);
          }
        },
      )
      .catch(() => {});
  }, []);

  async function handleMemberSignIn(provider: "line" | "google" | "email") {
    setSigningIn(true);
    setStatusMessage(null);

    try {
      // If real LINE / Google OAuth client IDs are configured in .env.local, trigger real Better Auth OAuth redirect
      if (provider === "line" && oauthStatus.line) {
        const res = await fetch("/api/auth/sign-in/social", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "line",
            callbackURL: "/dashboard",
          }),
        });
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }

      if (provider === "google" && oauthStatus.google) {
        const res = await fetch("/api/auth/sign-in/social", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "google",
            callbackURL: "/dashboard",
          }),
        });
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
      }

      // Persist real User + Session + Default Workspace directly in Neon PostgreSQL
      const res = await fetch("/api/member/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          name:
            displayName.trim() ||
            (provider === "line"
              ? "สมาชิก LINE"
              : provider === "google"
                ? "สมาชิก Google"
                : "สมาชิก SellScout"),
          contact:
            emailOrLineId.trim() ||
            `${provider}.${displayName.trim() || "member"}`,
        }),
      });

      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch("/api/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      devPreviewOtp?: string;
      error?: string;
    };
    if (data.ok) {
      setOtpSent(true);
      setDevOtpHint(data.devPreviewOtp ?? null);
      setStatusMessage("ส่งรหัส OTP ไปยังเบอร์มือถือเรียบร้อยแล้ว");
    } else {
      setStatusMessage(data.error ?? "ไม่สามารถส่ง OTP ได้");
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, otp }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      balanceAfter?: number;
      error?: string;
    };
    if (data.ok) {
      setStatusMessage(
        `ยืนยันเบอร์สำเร็จ! บันทึกลงฐานข้อมูลเรียบร้อย (คงเหลือ ${data.balanceAfter ?? 1} เครดิต)`,
      );
    } else {
      setStatusMessage(data.error ?? "รหัส OTP ไม่ถูกต้อง");
    }
  }

  return (
    <div className="bg-bazzly-grid flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-sm">
              <DetectiveLogoIcon className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold text-slate-900">SellScout</span>
          </Link>
          <div className="animate-mascot-float">
            <CuteDetectiveSvg className="h-16 w-16" />
          </div>
        </div>

        <h1 className="mt-4 text-2xl leading-[1.32] font-bold text-slate-900">
          สมัครสมาชิก / เข้าสู่ระบบ
        </h1>
        <p className="font-body mt-1.5 text-sm text-slate-500">
          เข้าสู่ระบบด้วย LINE ใน 1 คลิก เพื่อสร้างพื้นที่ทำงานของคุณและรับสิทธิ์ทดลองสแกนหาคนซื้อฟรี 3 ครั้ง
        </p>

        {/* Show clean 1-click OAuth when LINE/Google is configured; only show dev inputs if no OAuth keys exist */}
        {!oauthStatus.line && !oauthStatus.google && (
          <div className="mt-5 space-y-2.5">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="ชื่อเล่น หรือชื่อร้านของคุณ (โหมดทดสอบ)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
            <input
              type="text"
              value={emailOrLineId}
              onChange={(e) => setEmailOrLineId(e.target.value)}
              placeholder="อีเมล หรือ LINE ID (โหมดทดสอบ)"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>
        )}

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            disabled={signingIn}
            onClick={() => handleMemberSignIn("line")}
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[#06C755] px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-105 disabled:opacity-60"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LineLogo className="h-5 w-5 shrink-0 rounded-md ring-1 ring-white/40" />
            )}
            เข้าสู่ระบบด้วย LINE (รับสิทธิ์สแกนฟรี 3 ครั้ง)
            <ArrowRight className="h-4 w-4" />
          </button>

          {oauthStatus.google && (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => handleMemberSignIn("google")}
              className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              ดำเนินการต่อด้วยบัญชี Google
            </button>
          )}
        </div>

        {/* Step 2: Thai Phone OTP Verification Guard */}
        <div className="mt-7 border-t border-slate-100 pt-6">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
            <Phone className="h-4 w-4" />
            ยืนยันเบอร์มือถือไทยเพิ่มเติม (ป้องกันการใช้สิทธิ์ซ้ำ)
          </div>

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="mt-3 flex gap-2">
              <input
                type="tel"
                required
                placeholder="0812345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                ขอรหัส OTP
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-3 space-y-2.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="รหัส OTP 6 หลัก"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-widest outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white"
                >
                  ยืนยันเบอร์
                </button>
              </div>
              {devOtpHint && (
                <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
                  โหมดทดสอบในเครื่อง — รหัส OTP คือ: <strong>{devOtpHint}</strong>
                </p>
              )}
            </form>
          )}

          {statusMessage && (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusMessage}
            </p>
          )}

          <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            ข้อมูลผู้ใช้และโควตาถูกบันทึกถาวรลงฐานข้อมูล PostgreSQL
          </p>
        </div>
      </div>
    </div>
  );
}
