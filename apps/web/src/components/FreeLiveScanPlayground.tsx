"use client";

import { CuteDetectiveSvg } from "@/components/DetectiveMascot";
import { useLocale } from "@/components/LocaleProvider";
import { GoogleLogo, LineLogo } from "@/components/SocialLogos";
import { trackEvent } from "@/lib/analytics";
import { formatIntentTierLabel } from "@/lib/i18n";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  QrCode,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

interface UnlockedLeadItem {
  id: string;
  platform: string;
  sourceLabel: string;
  intentScore: number;
  intentLabelTh?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  contentText: string;
  postUrl: string;
  isFallbackSearch?: boolean;
  suggestedReply: string | null;
}

interface LockedLeadItem {
  id: string;
  platform: string;
  sourceLabel: string;
  intentScore: number;
  intentLabelTh?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  teaserText: string;
}

function getIntentLabelFromScore(
  score: number,
  provided?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ",
): { label: string; badgeClass: string } {
  const label =
    provided ?? (score >= 85 ? "สูงมาก" : score >= 70 ? "สูง" : "กลาง");
  if (label === "สูงมาก") {
    return {
      label: "สูงมาก",
      badgeClass:
        "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    };
  }
  if (label === "สูง") {
    return {
      label: "สูง",
      badgeClass: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/80",
    };
  }
  return {
    label: "กลาง",
    badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80",
  };
}

interface MemberInfo {
  name: string;
  contact: string;
  provider: string;
}

const PRESET_EXAMPLES_TH = [
  { label: "Rolex Submariner มือสอง", tag: "นาฬิกา/แบรนด์เนม" },
  { label: "Honda Civic FE", tag: "รถยนต์มือสอง" },
  { label: "กระเป๋า Celine มือสอง", tag: "ส่งต่อของสะสม" },
  { label: "เซรั่มลดรอยสิวผิวแพ้ง่าย", tag: "ร้านค้า/แบรนด์" },
];

const PRESET_EXAMPLES_EN = [
  { label: "Rolex Submariner", tag: "Luxury Watch" },
  { label: "Honda Civic", tag: "Used Car" },
  { label: "Leica Q2 Camera", tag: "Gear / Resale" },
  { label: "Sensitive skin serum", tag: "Brand / Shop" },
];

export function FreeLiveScanPlayground() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const presets = isEn ? PRESET_EXAMPLES_EN : PRESET_EXAMPLES_TH;

  const [query, setQuery] = useState(
    isEn ? "Rolex Submariner" : "Rolex Submariner มือสอง",
  );
  const [member, setMember] = useState<MemberInfo | null>(null);
  const [oauthLineEnabled, setOauthLineEnabled] = useState(false);
  const [oauthGoogleEnabled, setOauthGoogleEnabled] = useState(false);
  const [scansRemaining, setScansRemaining] = useState<number>(3);
  const [scansMax, setScansMax] = useState<number>(3);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quotaExhausted, setQuotaExhausted] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{
    query: string;
    totalFound: number;
    unlockedLeads: UnlockedLeadItem[];
    lockedLeads: LockedLeadItem[];
  } | null>(null);

  useEffect(() => {
    setQuery((prev) => {
      if (isEn && prev === "Rolex Submariner มือสอง") return "Rolex Submariner";
      if (!isEn && prev === "Rolex Submariner") return "Rolex Submariner มือสอง";
      return prev;
    });
  }, [isEn]);

  useEffect(() => {
    // Sync pending newsletter email if user just returned from LINE Login
    fetch("/api/member/email").catch(() => {});

    fetch("/api/member/session")
      .then((r) => r.json())
      .then(
        (data: {
          authenticated?: boolean;
          oauthConfigured?: { line?: boolean; google?: boolean };
          member?: MemberInfo;
          scansRemaining?: number;
          scansMax?: number;
        }) => {
          if (data.oauthConfigured?.line) {
            setOauthLineEnabled(true);
          }
          if (data.oauthConfigured?.google) {
            setOauthGoogleEnabled(true);
          }
          if (data.authenticated && data.member) {
            setMember(data.member);
          }
          if (typeof data.scansRemaining === "number") {
            setScansRemaining(data.scansRemaining);
          }
          if (typeof data.scansMax === "number") {
            setScansMax(data.scansMax);
          }
        },
      )
      .catch(() => {});
  }, []);

  async function executeLiveScan(targetQuery: string) {
    setErrorMsg(null);
    setQuotaExhausted(false);
    setScanning(true);

    try {
      const res = await fetch("/api/trial-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: targetQuery, locale }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        query?: string;
        totalFound?: number;
        unlockedLeads?: UnlockedLeadItem[];
        lockedLeads?: LockedLeadItem[];
        scansRemaining?: number;
      };

      if (res.status === 401 || data.code === "AUTH_REQUIRED") {
        setScanning(false);
        setShowAuthModal(true);
        return;
      }

      if (
        res.status === 402 ||
        res.status === 429 ||
        data.code === "QUOTA_EXHAUSTED" ||
        data.code === "SEARCH_WINDOW_LIMIT_REACHED"
      ) {
        setScanning(false);
        if (data.code === "QUOTA_EXHAUSTED") {
          setScansRemaining(0);
        }
        setQuotaExhausted(true);
        trackEvent("trial_quota_exhausted", { locale });
        setErrorMsg(
          data.error ??
            (isEn
              ? "You have used all 3 free live trial searches."
              : "คุณใช้สิทธิ์ทดลองค้นหาฟรีครบ 3 ครั้งแล้ว"),
        );
        return;
      }

      if (!res.ok || !data.ok) {
        setScanning(false);
        setErrorMsg(
          data.error ??
            (isEn
              ? "Unable to run live search right now."
              : "ไม่สามารถสแกนได้ในขณะนี้"),
        );
        return;
      }

      if (typeof data.scansRemaining === "number") {
        setScansRemaining(data.scansRemaining);
      }

      setScanResult({
        query: data.query ?? targetQuery,
        totalFound: data.totalFound ?? 0,
        unlockedLeads: data.unlockedLeads ?? [],
        lockedLeads: data.lockedLeads ?? [],
      });
      trackEvent("trial_scan", {
        search_term: data.query ?? targetQuery,
        results: data.totalFound ?? 0,
        locale,
      });
    } catch {
      setErrorMsg(
        isEn
          ? "Connection error — please try again."
          : "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์",
      );
    } finally {
      setScanning(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    if (!member) {
      setShowAuthModal(true);
      return;
    }
    void executeLiveScan(query.trim());
  }

  async function handleQuickMemberSignIn(provider: "line" | "google") {
    setAuthErrorMsg(null);
    const cleanEmail = signupEmail.trim().toLowerCase();
    if (provider === "line" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthErrorMsg(
        isEn
          ? "Please enter a valid email address before continuing."
          : "กรุณากรอกอีเมลให้ถูกต้องก่อนเข้าสู่ระบบด้วย LINE",
      );
      return;
    }

    setAuthSubmitting(true);
    try {
      if (cleanEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        await fetch("/api/member/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: cleanEmail }),
        });
      }

      // Redirect to real LINE / Google OAuth when configured
      if (
        (provider === "line" && oauthLineEnabled) ||
        (provider === "google" && oauthGoogleEnabled)
      ) {
        const oauthRes = await fetch("/api/auth/sign-in/social", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            callbackURL: "/#try-scan",
          }),
        });
        const oauthData = (await oauthRes.json()) as { url?: string };
        if (oauthData.url) {
          trackEvent("sign_up_start", { method: provider, source: "trial_modal" });
          window.location.href = oauthData.url;
          return;
        }
      }

      const res = await fetch("/api/member/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          name: cleanEmail.split("@")[0] || "สมาชิก SellScout",
          contact: cleanEmail,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        member?: MemberInfo;
      };
      if (data.ok && data.member) {
        trackEvent("sign_up", { method: provider, source: "trial_modal" });
        setMember(data.member);
        setShowAuthModal(false);
        // Refresh session quota & immediately run the pending scan!
        const sessRes = await fetch("/api/member/session");
        const sessData = (await sessRes.json()) as { scansRemaining?: number };
        if (typeof sessData.scansRemaining === "number") {
          setScansRemaining(sessData.scansRemaining);
        }
        if (query.trim()) {
          void executeLiveScan(query.trim());
        }
      }
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/member/session", { method: "DELETE" });
    setMember(null);
    setScanResult(null);
  }

  function handleCopyReply(id: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <section id="try-scan" className="mx-auto max-w-4xl px-4 pb-16">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)] md:p-8">
        {/* Top Bar: Title + Member Quota Pill */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {isEn
                ? "Free Live Web Trial (Members Only)"
                : "ทดลองใช้ฟรีบนหน้าเว็บ (สำหรับสมาชิก)"}
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 md:text-2xl">
              {isEn
                ? "Search for people actively looking to buy your item right now"
                : "ลองสแกนหาคนที่กำลังประกาศซื้อของชิ้นเดียวกับคุณตอนนี้"}
            </h2>
          </div>

          {member ? (
            <div className="flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 sm:self-auto">
              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {member.name} · {isEn ? "Free left" : "ฟรีเหลือ"}{" "}
                <strong className="tabular-nums">
                  {scansRemaining}/{scansMax}
                </strong>{" "}
                {isEn ? "left" : "ครั้ง"}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="ml-1 text-[11px] font-normal text-slate-400 underline hover:text-slate-600"
              >
                {isEn ? "Switch" : "สลับบัญชี"}
              </button>
            </div>
          ) : (
            <span className="self-start rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-600 sm:self-auto">
              {isEn
                ? `Free sign-up · ${scansMax} live searches included`
                : `สมัครสมาชิกฟรี · สแกนสดได้ ${scansMax} ครั้ง`}
            </span>
          )}
        </div>

        {/* Search Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? "Enter item to sell, e.g. Rolex Submariner, Honda Civic, Leica Q2..."
                  : "พิมพ์ของที่อยากขาย เช่น Rolex Submariner, ขาย Civic FE, เซรั่มลดรอยสิว..."
              }
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 py-3.5 pr-4 pl-11 text-sm font-medium text-slate-900 outline-none transition focus:border-sky-400 focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isEn ? "Searching Facebook..." : "กำลังส่องโพสต์สด..."}
              </>
            ) : (
              <>
                {isEn
                  ? "Search Live Buyers Free"
                  : "ทดลองสแกนหาคนซื้อฟรี"}
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick Preset Chips (C2C + B2B Examples) */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">
            {isEn ? "Popular examples:" : "ตัวอย่างยอดฮิต:"}
          </span>
          {presets.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setQuery(item.label)}
              className={`cursor-pointer rounded-full border px-3 py-1 font-medium transition ${
                query === item.label
                  ? "border-sky-300 bg-sky-50 text-sky-700"
                  : "border-slate-200/80 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {item.label}{" "}
              <span className="text-[10px] text-slate-400">({item.tag})</span>
            </button>
          ))}
        </div>

        {/* Error or Quota Exhausted Banner */}
        {errorMsg && (
          <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 sm:flex-row sm:items-center">
            <p className="text-xs font-semibold text-amber-900">{errorMsg}</p>
            {quotaExhausted && (
              <a
                href="#pricing"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                {isEn
                  ? "View Starter ($6) / Pro Radar ($19)"
                  : "ดูแพ็กเกจเริ่มต้น ฿199 / Pro Radar ฿590"}
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {/* Member Sign-Up / Login Gate Modal (Shown when Guest clicks Scan) */}
        {showAuthModal && (
          <div className="mt-6 rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50/70 via-white to-indigo-50/60 p-5 shadow-sm md:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <CuteDetectiveSvg className="h-14 w-14 shrink-0" />
                <div>
                  <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                    {isEn
                      ? "Members Only · 100% Free"
                      : "สำหรับสมาชิกเท่านั้น · ไม่มีค่าใช้จ่าย"}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900 md:text-lg">
                    {isEn ? (
                      <>
                        Sign up free to view buyer results for &ldquo;{query}
                        &rdquo;
                      </>
                    ) : (
                      <>สมัครสมาชิกฟรีเพื่อดูผลสแกน &ldquo;{query}&rdquo;</>
                    )}
                  </h3>
                  <p className="font-body text-xs text-slate-500">
                    {isEn
                      ? "Includes 3 free live buyer searches directly on the web (no credit card required)."
                      : "รับสิทธิ์กดสแกนหาคนซื้อสดบนหน้าเว็บฟรี 3 ครั้ง (ไม่ต้องผูกบัตรเครดิต)"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700">
                  {isEn
                    ? "Email Address"
                    : "อีเมลสำหรับติดตามข่าวสารและอัปเดต"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-sky-400"
                />
              </div>

              {authErrorMsg && (
                <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700">
                  {authErrorMsg}
                </p>
              )}

              <div className="flex flex-col gap-2.5 sm:flex-row">
                {(oauthGoogleEnabled || isEn) && (
                  <button
                    type="button"
                    disabled={authSubmitting}
                    onClick={() => handleQuickMemberSignIn("google")}
                    className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs transition disabled:opacity-60 ${
                      isEn
                        ? "flex-1 bg-slate-900 font-bold text-white shadow-xs hover:bg-slate-800"
                        : "border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <GoogleLogo className="h-4 w-4 shrink-0" />
                    {isEn
                      ? "Continue with Google & View Results"
                      : "เข้าสู่ระบบด้วย Google"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={authSubmitting}
                  onClick={() => handleQuickMemberSignIn("line")}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#06C755] px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60 ${
                    isEn ? "" : "flex-1"
                  }`}
                >
                  <LineLogo className="h-4 w-4 rounded-sm ring-1 ring-white/40" />
                  {isEn
                    ? "Continue with LINE"
                    : "เข้าสู่ระบบด้วย LINE แล้วดูผลสแกนทันที"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Scan Results (2 Unlocked + Server-Redacted Blurred Paywall) */}
        {scanResult && (
          <div className="mt-6 space-y-4 border-t border-slate-100 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900">
                {isEn ? (
                  <>
                    Found{" "}
                    <span className="text-sky-600">
                      {scanResult.totalFound} buyer posts
                    </span>{" "}
                    for &ldquo;{scanResult.query}&rdquo;{" "}
                    <span className="text-xs font-normal text-slate-500">
                      (Free trial unlocks the top 2 results)
                    </span>
                  </>
                ) : (
                  <>
                    พบโพสต์ที่เกี่ยวข้องกับ &ldquo;{scanResult.query}&rdquo; จำนวน{" "}
                    <span className="text-sky-600">
                      {scanResult.totalFound} รายการ
                    </span>{" "}
                    <span className="text-xs font-normal text-slate-500">
                      (โหมดทดลองฟรีเปิดดูเต็ม 2 รายการแรก)
                    </span>
                  </>
                )}
              </p>
              <span className="text-xs font-medium text-slate-500">
                {isEn
                  ? `Free searches left: ${scansRemaining}/${scansMax}`
                  : `เหลือโควตาสแกนฟรี ${scansRemaining}/${scansMax} ครั้ง`}
              </span>
            </div>

            {/* 2 Unlocked Buyer Posts */}
            <div className="grid gap-3.5 md:grid-cols-2">
              {scanResult.unlockedLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/50 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-600">
                        {lead.sourceLabel}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          getIntentLabelFromScore(
                            lead.intentScore,
                            lead.intentLabelTh,
                          ).badgeClass
                        }`}
                      >
                        {isEn ? "Buyer Intent:" : "โอกาสซื้อ:"}{" "}
                        {formatIntentTierLabel(
                          lead.intentScore,
                          locale,
                          lead.intentLabelTh,
                        )}
                      </span>
                    </div>
                    <p className="font-body mt-2 text-xs leading-relaxed font-medium text-slate-900">
                      &ldquo;{lead.contentText}&rdquo;
                    </p>

                    {lead.suggestedReply ? (
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-white p-3">
                        <p className="text-[11px] font-bold text-sky-700">
                          {isEn
                            ? "AI Suggested Comment Reply:"
                            : "ข้อความตอบคอมเมนต์ที่ AI ร่างให้:"}
                        </p>
                        <p className="font-body mt-1 text-xs leading-relaxed text-slate-700">
                          {lead.suggestedReply}
                        </p>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-[11px] text-slate-500">
                        <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                        <span>
                          {isEn ? (
                            <>
                              AI Reply Drafting &amp; 24/7 Alerts available on{" "}
                              <strong className="text-sky-700">
                                Pro Radar ($19/mo)
                              </strong>
                            </>
                          ) : (
                            <>
                              AI ร่างตอบคอมเมนต์ + แจ้งเตือน LINE เปิดให้ใน{" "}
                              <strong className="text-sky-700">
                                Pro Radar (฿590)
                              </strong>
                            </>
                          )}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2">
                    {lead.suggestedReply && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyReply(lead.id, lead.suggestedReply ?? "")
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedId === lead.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            {isEn ? "Copied" : "คัดลอกแล้ว"}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            {isEn ? "Copy Reply" : "คัดลอกคำตอบ"}
                          </>
                        )}
                      </button>
                    )}
                    <a
                      href={lead.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white ${
                        lead.isFallbackSearch
                          ? "bg-amber-600 hover:bg-amber-700"
                          : "bg-sky-600 hover:bg-sky-700"
                      }`}
                    >
                      {lead.isFallbackSearch
                        ? isEn
                          ? "Search on Facebook"
                          : "ค้นหาบน Facebook"
                        : isEn
                          ? "Open Post"
                          : "เปิดโพสต์"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Locked / Blurred Remaining Posts + Starter 199฿ / Pro Radar 590฿ Upgrade Hook */}
            {scanResult.lockedLeads.length > 0 && (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-5">
                {/* Blurred Preview Rows */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none space-y-2.5 opacity-55 blur-[3.5px] select-none"
                >
                  {scanResult.lockedLeads.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs"
                    >
                      <span>
                        <strong>{item.sourceLabel}:</strong> {item.teaserText}{" "}
                        {isEn
                          ? "ready to buy, please DM photos and pricing details"
                          : "พร้อมซื้อนัดรับได้รบกวนทักแชทแจ้งรายละเอียด"}
                      </span>
                      <span className="font-bold text-emerald-700">
                        {isEn ? "Buyer Intent:" : "โอกาสซื้อ:"}{" "}
                        {formatIntentTierLabel(
                          item.intentScore,
                          locale,
                          item.intentLabelTh,
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Crisp Upgrade Overlay Card */}
                <div className="relative mt-2 flex flex-col items-center justify-between gap-4 rounded-2xl border border-sky-200/90 bg-white/95 p-4 text-center shadow-md sm:flex-row sm:text-left">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                      <Lock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {isEn
                          ? `Unlock ${scanResult.lockedLeads.length} more buyer posts or enable 24/7 automated group watching`
                          : `ปลดล็อกอีก ${scanResult.lockedLeads.length} โพสต์ หรือเปิดระบบเฝ้าโพสต์ + แจ้งเตือนทาง LINE อัตโนมัติ`}
                      </p>
                      <p className="font-body mt-0.5 text-xs text-slate-500">
                        {isEn ? (
                          <>
                            Search on demand with{" "}
                            <strong className="text-slate-800">
                              Starter Search ($6 / 30 days)
                            </strong>{" "}
                            (10 searches per 5h reset), or unlock 24/7 watching
                            + AI reply drafting with{" "}
                            <strong className="text-sky-700">
                              Pro Radar ($19/month)
                            </strong>
                          </>
                        ) : (
                          <>
                            กดค้นหาโพสต์คนซื้อเองเลือก{" "}
                            <strong className="text-slate-800">
                              Starter Search ฿199 / 30 วัน
                            </strong>{" "}
                            (รีเซ็ตโควตาทุก 5 ชม.) หรือให้เฝ้ารอโพสต์ + แจ้งเตือน LINE + AI ร่างตอบคอมเมนต์เลือก{" "}
                            <strong className="text-sky-700">
                              Pro Radar ฿590/เดือน
                            </strong>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      href="/dashboard/billing"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-105"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      {isEn ? "Unlock $6 / $19" : "เริ่มใช้งาน ฿199 / ฿590"}
                    </Link>
                    <a
                      href="#pricing"
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {isEn ? "Compare Plans" : "เทียบแพ็กเกจ"}
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
