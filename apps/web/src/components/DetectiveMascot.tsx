"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

const DETECTIVE_CLUES = [
  {
    badge: "กำลังสแกนโพสต์ใหม่",
    text: "🔍 ส่องกลุ่มรีวิวสกินแคร์ & Pantip...",
    accent: "border-sky-200 bg-sky-50/95 text-sky-800",
  },
  {
    badge: "โอกาสซื้อ 96% 🔥",
    text: "🎯 เจอคนโพสต์ถามหาสินค้าคุณแล้ว!",
    accent: "border-amber-200 bg-amber-50/95 text-amber-900",
  },
  {
    badge: "LINE OA Alert",
    text: "💚 เด้งแจ้งเตือน + ร่างคำตอบให้แล้วคับ!",
    accent: "border-emerald-200 bg-emerald-50/95 text-emerald-800",
  },
  {
    badge: "Auto-Inbox 24 ชม.",
    text: "💬 ทักแชทส่งโปรปิดการขายเรียบร้อย!",
    accent: "border-indigo-200 bg-indigo-50/95 text-indigo-800",
  },
];

/**
 * Crisp Brand Mark Icon (Detective Hat + Magnifying Lens) for Navbar, Sidebar, Login & Footer
 */
export function DetectiveLogoIcon({
  className = "h-5 w-5",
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
 * Core Cute Animated Chibi Detective SVG Character ("น้องนักสืบโซเชียล")
 */
export function CuteDetectiveSvg({
  excited = false,
  className = "h-44 w-44",
}: {
  excited?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 220"
      fill="none"
      role="img"
      aria-label="Mascot นักสืบ Social Detective"
      className={className}
    >
      <defs>
        <radialGradient id="mascotGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="coatGrad" x1="60" y1="138" x2="160" y2="205" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="hatGrad" x1="55" y1="36" x2="165" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <linearGradient id="lensGrad" x1="132" y1="112" x2="188" y2="168" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      {/* Soft Ambient Aura */}
      <circle cx="110" cy="118" r="92" fill="url(#mascotGlow)" />

      {/* Ground Soft Shadow */}
      <ellipse cx="110" cy="204" rx="52" ry="8" fill="#0F172A" fillOpacity="0.09" />

      {/* AI Radar Antenna Waves on Top of Hat */}
      <g>
        <circle
          cx="110"
          cy="24"
          r="10"
          stroke="#0EA5E9"
          strokeWidth="2"
          className="animate-mascot-radar"
        />
        <circle
          cx="110"
          cy="24"
          r="10"
          stroke="#6366F1"
          strokeWidth="1.6"
          className="animate-mascot-radar"
          style={{ animationDelay: "1.1s" }}
        />
        <line
          x1="110"
          y1="42"
          x2="110"
          y2="27"
          stroke="#78350F"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="110" cy="24" r="5.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2" />
      </g>

      {/* Trench Coat Body */}
      <path
        d="M66 154C66 138 84 130 110 130C136 130 154 138 154 154L161 194C161.8 198.2 158.5 202 154.2 202H65.8C61.5 202 58.2 198.2 59 194L66 154Z"
        fill="url(#coatGrad)"
        stroke="#78350F"
        strokeWidth="3.2"
      />
      {/* White Shirt V-Neck */}
      <path d="M95 134L110 158L125 134H95Z" fill="#FFFFFF" />
      {/* Coat Lapels */}
      <path
        d="M92 133L78 156L99 162L110 152L92 133Z"
        fill="#FBBF24"
        stroke="#78350F"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M128 133L142 156L121 162L110 152L128 133Z"
        fill="#FBBF24"
        stroke="#78350F"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Cute Red Detective Bowtie */}
      <path
        d="M99 145L110 150L99 155V145ZM121 145L110 150L121 155V145Z"
        fill="#EF4444"
        stroke="#991B1B"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="110" cy="150" r="3.6" fill="#FCA5A5" stroke="#991B1B" strokeWidth="1.8" />

      {/* Coat Buttons */}
      <circle cx="110" cy="171" r="2.8" fill="#78350F" />
      <circle cx="110" cy="184" r="2.8" fill="#78350F" />

      {/* Left Waving Paw/Hand */}
      <path
        d="M64 156C52 159 46 168 50 176C54 183 64 180 69 172"
        fill="#FDE68A"
        stroke="#78350F"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Chubby Cute Head */}
      <rect
        x="62"
        y="72"
        width="96"
        height="72"
        rx="36"
        fill="#FFFBEB"
        stroke="#78350F"
        strokeWidth="3.2"
      />

      {/* Rosy Cheeks */}
      <ellipse cx="79" cy="118" rx="8.5" ry="5" fill="#FDA4AF" fillOpacity="0.72" />
      <ellipse cx="141" cy="118" rx="8.5" ry="5" fill="#FDA4AF" fillOpacity="0.72" />

      {/* Expressive Eyes (Blink + Glance) */}
      <g className="animate-mascot-look">
        {excited ? (
          <>
            {/* Happy ^ ^ Eyes when clicked/hovered */}
            <path
              d="M84 108C87 102 95 102 98 108"
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M122 108C125 102 133 102 136 108"
              stroke="#1E293B"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
          </>
        ) : (
          <g className="animate-mascot-blink">
            {/* Left Glossy Eye */}
            <circle cx="91" cy="107" r="8.2" fill="#0F172A" />
            <circle cx="88.5" cy="104.2" r="3" fill="#FFFFFF" />
            <circle cx="94" cy="110" r="1.4" fill="#38BDF8" />

            {/* Right Glossy Eye */}
            <circle cx="129" cy="107" r="8.2" fill="#0F172A" />
            <circle cx="126.5" cy="104.2" r="3" fill="#FFFFFF" />
            <circle cx="132" cy="110" r="1.4" fill="#38BDF8" />
          </g>
        )}

        {/* Cute Eyebrows */}
        <path
          d="M83 94C87 91.5 93 91.5 97 93.5"
          stroke="#78350F"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M123 93.5C127 91.5 133 91.5 137 94"
          stroke="#78350F"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </g>

      {/* Cute Cat/Puppy Detective Smile (:3 / Happy grin) */}
      {excited ? (
        <path
          d="M101 120C104 128 116 128 119 120Z"
          fill="#FB7185"
          stroke="#78350F"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M103 121C105.5 124.5 109 124.5 110 121.5C111 124.5 114.5 124.5 117 121"
          stroke="#78350F"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Detective Deerstalker Hat (with subtle wiggle) */}
      <g className="animate-mascot-hat-wiggle">
        {/* Back/Front Visor Brim */}
        <path
          d="M46 82C64 72 156 72 174 82C177 83.6 176 88 172 88.5C136 92.5 84 92.5 48 88.5C44 88 43 83.6 46 82Z"
          fill="#D97706"
          stroke="#78350F"
          strokeWidth="3"
        />
        {/* Hat Dome */}
        <path
          d="M62 80C62 51 82 38 110 38C138 38 158 51 158 80H62Z"
          fill="url(#hatGrad)"
          stroke="#78350F"
          strokeWidth="3.2"
        />
        {/* Hat Center Seam */}
        <path d="M110 38V74" stroke="#92400E" strokeWidth="2.2" strokeDasharray="4 3" />
        {/* Plaid Hat Band */}
        <rect
          x="62"
          y="71"
          width="96"
          height="9.5"
          rx="4"
          fill="#78350F"
        />
        {/* Glowing AI Detective Badge on Hat */}
        <circle cx="110" cy="61" r="8" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2.2" />
        <circle cx="108" cy="59" r="2.2" fill="#FFFFFF" />
      </g>

      {/* Sweeping Oversized Magnifying Glass */}
      <g className="animate-mascot-magnifier">
        {/* Handle */}
        <path
          d="M142 158L130 176"
          stroke="#78350F"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M142 158L130 176"
          stroke="#F59E0B"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {/* Right Hand Holding Handle */}
        <circle cx="136" cy="167" r="7.5" fill="#FFFBEB" stroke="#78350F" strokeWidth="2.8" />

        {/* Glowing Magnifier Rim & Glass */}
        <circle
          cx="162"
          cy="134"
          r="25"
          fill="url(#lensGrad)"
          stroke="#0284C7"
          strokeWidth="5.5"
        />
        <circle
          cx="162"
          cy="134"
          r="21"
          stroke="#FFFFFF"
          strokeOpacity="0.8"
          strokeWidth="2"
        />
        {/* Shimmering Glass Reflections */}
        <path
          d="M149 123C152 118 158 116 163 117"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="171" cy="143" r="2.5" fill="#FFFFFF" fillOpacity="0.85" />
      </g>

      {/* Excited Sparkles */}
      {excited && (
        <g>
          <path
            d="M36 62L39 69L46 72L39 75L36 82L33 75L26 72L33 69L36 62Z"
            fill="#FBBF24"
          />
          <path
            d="M186 56L188.5 62L194.5 64.5L188.5 67L186 73L183.5 67L177.5 64.5L183.5 62L186 56Z"
            fill="#38BDF8"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Interactive Hero Mascot Showcase with Live Cycling Thai Clue Speech Bubble
 */
export function DetectiveHeroMascot() {
  const [clueIndex, setClueIndex] = useState(0);
  const [excited, setExcited] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setClueIndex((prev) => (prev + 1) % DETECTIVE_CLUES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const activeClue = DETECTIVE_CLUES[clueIndex]!;

  return (
    <div className="relative mx-auto mb-5 flex flex-col items-center justify-center">
      {/* Live Speech Bubble */}
      <div
        className={`mb-1 inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-semibold shadow-md backdrop-blur-xs transition-all duration-500 ${activeClue.accent}`}
      >
        <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-extrabold shadow-2xs">
          {activeClue.badge}
        </span>
        <span>{activeClue.text}</span>
      </div>

      {/* Interactive Floating Detective Character */}
      <button
        type="button"
        onMouseEnter={() => setExcited(true)}
        onMouseLeave={() => setExcited(false)}
        onClick={() => {
          setExcited(true);
          setClueIndex((prev) => (prev + 1) % DETECTIVE_CLUES.length);
        }}
        title="คลิกทักทายน้องนักสืบ Social Detective!"
        className="group relative cursor-pointer focus:outline-none"
      >
        <div className="animate-mascot-float transition-transform duration-300 group-hover:scale-105">
          <CuteDetectiveSvg excited={excited} className="h-44 w-44 md:h-50 md:w-50" />
        </div>

        {/* Floating Mini Badge */}
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white/95 px-3 py-0.5 text-[11px] font-bold text-amber-800 shadow-sm whitespace-nowrap">
          <Sparkles className="h-3 w-3 text-amber-500" />
          น้องโฮล์ม AI · นักสืบหาลูกค้า 24 ชม.
        </span>
      </button>
    </div>
  );
}

/**
 * Sticky Bottom-Right Mini Detective Companion on Landing Page
 */
export function DetectiveFloatingCompanion() {
  const [hovered, setHovered] = useState(false);

  return (
    <div className="fixed right-4 bottom-4 z-40 hidden sm:block">
      <Link
        href="/dashboard"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="group flex items-center gap-2.5 rounded-full border border-amber-200/90 bg-white/95 py-1.5 pr-4 pl-2 shadow-xl shadow-slate-900/10 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-sky-300"
      >
        <div className="h-11 w-11 shrink-0 overflow-visible">
          <CuteDetectiveSvg excited={hovered} className="h-11 w-11" />
        </div>
        <div className="text-left">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-900">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Social Detective กำลังส่องโพสต์
          </p>
          <p className="text-[11px] font-medium text-sky-600 group-hover:underline">
            เปิดดูถาดลูกค้าพร้อมซื้อ →
          </p>
        </div>
      </Link>
    </div>
  );
}
