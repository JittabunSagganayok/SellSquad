"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const LIVE_BUYER_SIGNALS = [
  {
    source: "Facebook Group · รีวิวสกินแคร์",
    match: "96%",
    quote: "มีใครแนะนำเซรั่มลดรอยสิวผิวแพ้ง่าย งบไม่เกินพันบ้างไหมคะ",
    status: "แจ้งเตือนเข้า LINE OA แล้ว",
  },
  {
    source: "Pantip · โต๊ะเครื่องแป้ง",
    match: "94%",
    quote: "คลินิกเลเซอร์หลุมสิวแถวสยามที่ไหนเห็นผลจริง ไม่ยัดคอร์สครับ",
    status: "ร่างคำตอบ 3 โทนพร้อมส่ง",
  },
  {
    source: "Facebook Page · คอมเมนต์ลูกค้า",
    match: "98%",
    quote: "สนใจเซ็ตคู่ 2 ขวดค่ะ ผิวแพ้ง่ายใช้ได้ไหม ขอเลขบัญชีได้เลยค่ะ",
    status: "ส่ง Inbox ปิดการขายอัตโนมัติ",
  },
];

/**
 * Clean, Minimalist Geometric SaaS Brand Mark (Radar Signal + Search Loupe)
 * Zero clip-art clutter — crisp at 16px to 64px.
 */
export function DetectiveLogoIcon({
  className = "h-5 w-5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Outer Radar Arc */}
      <path
        d="M11 3.2A7.8 7.8 0 0 1 18.8 11"
        stroke="#7DD3FC"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Main Magnifying Loupe */}
      <circle
        cx="10.5"
        cy="10.5"
        r="5.5"
        stroke="#FFFFFF"
        strokeWidth="2.3"
      />
      {/* Detected Target Dot inside Loupe */}
      <circle cx="10.5" cy="10.5" r="2" fill="#38BDF8" />
      {/* Loupe Handle */}
      <path
        d="M14.8 14.8L19.5 19.5"
        stroke="#FFFFFF"
        strokeWidth="2.5"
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
 * Live Buyer Signal UI card — zero stacked pills, zero sparkle/emoji clutter.
 */
export function DetectiveHeroMascot() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (hovered) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % LIVE_BUYER_SIGNALS.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [hovered]);

  const signal = LIVE_BUYER_SIGNALS[index]!;

  return (
    <div className="mx-auto mb-8 flex max-w-xl flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
      {/* Studio Shiba Scout Character */}
      <button
        type="button"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => setIndex((prev) => (prev + 1) % LIVE_BUYER_SIGNALS.length)}
        title="คลิกดูตัวอย่างโพสต์ถัดไปที่ SellScout จับได้"
        className="animate-mascot-float relative shrink-0 cursor-pointer focus:outline-none"
      >
        <CuteDetectiveSvg
          excited={hovered}
          className="h-28 w-auto -scale-x-100 sm:h-32"
        />
      </button>

      {/* Single Crisp Product-Grade Live Signal Card (No emoji/sparkle slop) */}
      <div
        key={index}
        onClick={() => setIndex((prev) => (prev + 1) % LIVE_BUYER_SIGNALS.length)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="animate-signal-swap relative w-full max-w-sm cursor-pointer rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3 text-left shadow-[0_8px_30px_rgb(15,23,42,0.06)] backdrop-blur-md transition hover:border-sky-300/90"
      >
        {/* Subtle speech pointer toward the mascot's magnifying glass on desktop */}
        <span
          aria-hidden="true"
          className=" absolute top-1/2 -left-1.5 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-slate-200/90 bg-white sm:block"
        />

        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {signal.source}
          </span>
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 ring-1 ring-emerald-200/70">
            โอกาสซื้อ {signal.match}
          </span>
        </div>

        <p className="font-body mt-1.5 line-clamp-2 text-[13px] leading-snug font-medium text-slate-800">
          &ldquo;{signal.quote}&rdquo;
        </p>

        <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px]">
          <span className="font-semibold text-sky-600">{signal.status}</span>
          <span className="text-slate-400">
            {index + 1}/{LIVE_BUYER_SIGNALS.length} · คลิกดูถัดไป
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
            SellScout กำลังส่องโพสต์
          </p>
          <p className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 transition group-hover:text-sky-600">
            เปิดถาดลูกค้าพร้อมซื้อ
            <ArrowUpRight className="h-3 w-3" />
          </p>
        </div>
      </Link>
    </div>
  );
}
