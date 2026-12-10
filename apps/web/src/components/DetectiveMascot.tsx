"use client";

import { useLocale } from "@/components/LocaleProvider";
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const LIVE_BUYER_SIGNALS_TH = [
  {
    source: "Facebook Group · รีวิวสกินแคร์",
    match: "สูงมาก",
    quote: "มีใครแนะนำเซรั่มลดรอยสิวผิวแพ้ง่าย งบไม่เกินพันบ้างไหมคะ",
    status: "แจ้งเตือนเข้า LINE OA แล้ว",
  },
  {
    source: "Facebook Group · ซื้อขายรถยนต์บ้าน",
    match: "สูงมาก",
    quote: "ตามหา Honda Civic FE รถบ้านเจ้าของขายเอง งบพร้อมจบสดใน กทม. ครับ",
    status: "ร่างคำตอบ 3 โทนพร้อมส่ง",
  },
  {
    source: "Facebook Page · คอมเมนต์ลูกค้า",
    match: "สูงมาก",
    quote: "สนใจเซ็ตคู่ 2 ขวดค่ะ ผิวแพ้ง่ายใช้ได้ไหม ขอเลขบัญชีได้เลยค่ะ",
    status: "ส่ง Inbox ปิดการขายอัตโนมัติ",
  },
];

const LIVE_BUYER_SIGNALS_EN = [
  {
    source: "Facebook Group · Watch Collectors",
    match: "Very High",
    quote:
      "WTB Rolex Submariner 126610LN full set, cash ready for local meetup this week.",
    status: "Instant Lead Alert Sent",
  },
  {
    source: "Facebook Group · Used Cars Direct",
    match: "Very High",
    quote:
      "Looking to buy a clean 2022+ Honda Civic from a private owner. Budget ready!",
    status: "3 AI Reply Tones Ready",
  },
  {
    source: "Facebook Group · Skincare Advice",
    match: "High",
    quote:
      "Can anyone recommend a fragrance-free serum for post-acne dark spots under $40?",
    status: "High-Intent Buyer Matched",
  },
];

/**
 * Crisp Brand Mark Icon (Detective Hat + Magnifying Lens) for Navbar, Sidebar, Login & Footer
 */
export function DetectiveLogoIcon({
  className = "h-7 w-7",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Detective Deerstalker Hat Crown */}
      <path
        d="M8 16C8 10.2 12.4 6 18 6C23.6 6 28 10.2 28 16H8Z"
        fill="#FBBF24"
      />
      {/* Hat Ribbon */}
      <rect x="8" y="14" width="20" height="2.6" rx="1.3" fill="#92400E" />
      {/* Hat Brim */}
      <path
        d="M4.5 16.5C9 14.8 27 14.8 31.5 16.5C32.4 16.8 32.2 18.2 31.1 18.4C24.5 19.4 11.5 19.4 4.9 18.4C3.8 18.2 3.6 16.8 4.5 16.5Z"
        fill="#F59E0B"
      />
      {/* Cute Detective Glasses / Magnifier Rim */}
      <circle
        cx="14.5"
        cy="24.5"
        r="4.8"
        fill="#E0F2FE"
        stroke="#FFFFFF"
        strokeWidth="2.2"
      />
      <circle
        cx="23.5"
        cy="24.5"
        r="5.5"
        fill="#38BDF8"
        stroke="#FFFFFF"
        strokeWidth="2.4"
      />
      {/* Lens Specular Highlight */}
      <circle cx="21.8" cy="22.8" r="1.6" fill="#FFFFFF" />
      {/* Magnifier Handle */}
      <path
        d="M27.6 28.6L31.5 32.5"
        stroke="#FDE68A"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Studio 2D Illustrated Shiba Scout Mascot (Transparent PNG, crisp Retina rendering)
 */
export function CuteDetectiveSvg({
  excited = false,
  className = "h-28 w-28",
}: {
  excited?: boolean;
  className?: string;
}) {
  return (
    <Image
      src="/images/sellscout-mascot.png"
      alt="SellScout Mascot"
      width={280}
      height={325}
      priority
      className={`object-contain select-none drop-shadow-[0_8px_16px_rgba(15,23,42,0.08)] transition-transform duration-300 ${
        excited ? "-rotate-3 scale-105" : ""
      } ${className}`}
    />
  );
}

/**
 * Editorial, Anti-Slop Hero Lockup:
 * Pairs the studio Shiba Scout mascot directly beside a single crisp, authentic
 * Live Buyer Signal UI card — localized cleanly for TH and EN.
 */
export function DetectiveHeroMascot() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const signals = isEn ? LIVE_BUYER_SIGNALS_EN : LIVE_BUYER_SIGNALS_TH;

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (hovered) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % signals.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [hovered, signals.length]);

  const signal = signals[index % signals.length]!;

  return (
    <div className="mx-auto mb-8 flex max-w-xl flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
      {/* Studio Shiba Scout Character */}
      <button
        type="button"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => setIndex((prev) => (prev + 1) % signals.length)}
        title={
          isEn
            ? "Click to preview next buyer signal"
            : "คลิกดูตัวอย่างโพสต์ถัดไปที่ SellScout จับได้"
        }
        className="animate-mascot-float relative shrink-0 cursor-pointer focus:outline-none"
      >
        <CuteDetectiveSvg
          excited={hovered}
          className="h-28 w-auto -scale-x-100 sm:h-32"
        />
      </button>

      {/* Single Crisp Product-Grade Live Signal Card */}
      <div
        key={`${locale}-${index}`}
        onClick={() => setIndex((prev) => (prev + 1) % signals.length)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="animate-signal-swap relative w-full max-w-sm cursor-pointer rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3 text-left shadow-[0_8px_30px_rgb(15,23,42,0.06)] backdrop-blur-md transition hover:border-sky-300/90"
      >
        {/* Subtle speech pointer toward the mascot's magnifying glass on desktop */}
        <span
          aria-hidden="true"
          className="absolute top-1/2 -left-1.5 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-slate-200/90 bg-white sm:block"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {signal.source}
          </span>
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200/70">
            {isEn ? `Intent: ${signal.match}` : `โอกาสซื้อ: ${signal.match}`}
          </span>
        </div>

        <p className="font-body mt-1.5 line-clamp-2 text-[13px] leading-snug font-medium text-slate-800">
          &ldquo;{signal.quote}&rdquo;
        </p>

        <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px]">
          <span className="font-semibold text-sky-600">{signal.status}</span>
          <span className="text-slate-400">
            {index + 1}/{signals.length} · {isEn ? "Click for next" : "คลิกดูถัดไป"}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Clean, Minimalist Bottom-Right Companion Dock
 */
export function DetectiveFloatingCompanion() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [hovered, setHovered] = useState(false);

  return (
    <div className="fixed right-5 bottom-5 z-40 hidden md:block">
      <Link
        href="/dashboard/leads"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 py-2 pr-4 pl-2.5 shadow-[0_10px_30px_rgba(15,23,42,0.1)] backdrop-blur-md transition hover:-translate-y-0.5 hover:border-slate-300"
      >
        <CuteDetectiveSvg excited={hovered} className="h-11 w-11 shrink-0" />
        <div className="text-left">
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {isEn ? "SellScout Radar Active" : "SellScout กำลังส่องโพสต์"}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 transition group-hover:text-sky-600">
            {isEn ? "Open Buyer Lead Inbox" : "เปิดถาดลูกค้าพร้อมซื้อ"}
            <ArrowUpRight className="h-3 w-3" />
          </p>
        </div>
      </Link>
    </div>
  );
}
