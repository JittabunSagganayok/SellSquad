"use client";

import { CuteDetectiveSvg, DetectiveLogoIcon } from "@/components/DetectiveMascot";
import { LanguageToggle, useLocale } from "@/components/LocaleProvider";
import { GoogleLogo, LineLogo } from "@/components/SocialLogos";
import { trackEvent } from "@/lib/analytics";
import { Loader2, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function LoginPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [oauthStatus, setOauthStatus] = useState<{
    line: boolean;
    google: boolean;
  }>({ line: false, google: false });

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

  async function handleMemberSignIn(provider: "line" | "google") {
    setErrorMsg(null);
    const cleanEmail = email.trim().toLowerCase();

    // Require manual email before LINE Login (since LINE doesn't always return email);
    // Google OAuth returns the user's real verified Gmail automatically!
    if (provider === "line" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg(
        isEn
          ? "Please enter a valid email address before continuing."
          : "กรุณากรอกอีเมลให้ถูกต้องก่อนเข้าสู่ระบบด้วย LINE",
      );
      return;
    }

    setSigningIn(true);
    try {
      if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        await fetch("/api/member/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail }),
        });
      }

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
          trackEvent("sign_up_start", { method: provider, source: "login_page" });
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
          trackEvent("sign_up_start", { method: provider, source: "login_page" });
          window.location.href = data.url;
          return;
        }
      }

      // Local fallback if OAuth keys are absent
      const res = await fetch("/api/member/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          name: cleanEmail.split("@")[0] || "สมาชิก SellScout",
          contact: cleanEmail,
        }),
      });

      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        trackEvent("sign_up", { method: provider, source: "login_page" });
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="bg-bazzly-grid flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-slate-200/50">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 shadow-sm">
              <DetectiveLogoIcon className="h-7 w-7" />
            </span>
            <span className="text-xl font-bold text-slate-900">SellScout</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle compact />
            <div className="animate-mascot-float">
              <CuteDetectiveSvg className="h-14 w-14" />
            </div>
          </div>
        </div>

        <h1 className="mt-4 text-2xl leading-[1.32] font-bold text-slate-900">
          {isEn ? "Sign In / Create Account" : "สมัครสมาชิก / เข้าสู่ระบบ"}
        </h1>
        <p className="font-body mt-1.5 text-sm text-slate-500">
          {isEn
            ? "Enter your email to get started and receive 3 free live buyer searches in Facebook groups."
            : "กรอกอีเมลสำหรับรับข่าวสารอัปเดต แล้วกดเข้าสู่ระบบด้วย LINE เพื่อรับสิทธิ์ทดลองสแกนหาคนซื้อฟรี 3 ครั้ง"}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleMemberSignIn(isEn && oauthStatus.google ? "google" : "line");
          }}
          className="mt-6 space-y-4"
        >
          <div>
            <label
              htmlFor="member-email"
              className="block text-xs font-bold text-slate-700"
            >
              {isEn ? "Email Address" : "อีเมลสำหรับติดตามข่าวสารและอัปเดต"}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="member-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 py-3 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition focus:border-sky-400"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700">
              {errorMsg}
            </p>
          )}

          {(oauthStatus.google || isEn) && (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => handleMemberSignIn("google")}
              className={`flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl px-5 py-3.5 text-sm font-semibold transition disabled:opacity-60 ${
                isEn
                  ? "bg-slate-900 text-white shadow-md hover:bg-slate-800"
                  : "border border-slate-200 bg-white text-slate-700 shadow-2xs hover:bg-slate-50"
              }`}
            >
              <GoogleLogo className="h-5 w-5 shrink-0" />
              {isEn ? "Continue with Google" : "ดำเนินการต่อด้วยบัญชี Google"}
            </button>
          )}

          <button
            type="submit"
            disabled={signingIn}
            onClick={(e) => {
              e.preventDefault();
              void handleMemberSignIn("line");
            }}
            className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-[#06C755] px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-500/20 transition hover:brightness-105 disabled:opacity-60"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LineLogo className="h-5 w-5 shrink-0 rounded-md ring-1 ring-white/40" />
            )}
            {isEn ? "Continue with LINE" : "เข้าสู่ระบบด้วย LINE"}
          </button>
        </form>

        <p className="mt-5 flex items-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {isEn
            ? "Protected by industry-standard OAuth 2.0 authentication"
            : "การเข้าสู่ระบบได้รับการคุ้มครองด้วยมาตรฐานความปลอดภัยของ LINE"}
        </p>
      </div>
    </div>
  );
}
