"use client";

import { LanguageToggle, useLocale } from "@/components/LocaleProvider";
import {
  Coins,
  CreditCard,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  Tag,
  Video,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export interface SidebarWorkspaceSummary {
  id: string;
  name: string;
  planTier: string;
  freeScansUsed: number;
  creditBalance: number;
  passExpiresAt: string | null;
}

export interface SidebarMemberSummary {
  name: string;
  contact: string;
  image?: string | null;
}

interface NavItemSpec {
  href: string;
  labelTh: string;
  labelEn: string;
  shortLabelTh: string;
  shortLabelEn: string;
  icon: typeof LayoutDashboard;
  tagTh?: string;
  tagEn?: string;
  tagClass?: string;
  comingSoon?: boolean;
}

const NAV_SECTIONS: Array<{
  titleTh?: string;
  titleEn?: string;
  items: NavItemSpec[];
}> = [
  {
    items: [
      {
        href: "/dashboard",
        labelTh: "หน้าหลัก",
        labelEn: "Overview",
        shortLabelTh: "หน้าหลัก",
        shortLabelEn: "Home",
        icon: LayoutDashboard,
      },
    ],
  },
  {
    titleTh: "ขั้นที่ 1 · เลือกรูปแบบการขาย",
    titleEn: "Step 1 · Choose Seller Mode",
    items: [
      {
        href: "/dashboard/quick-sell",
        labelTh: "ขายในนามบุคคล",
        labelEn: "Sell as Individual",
        shortLabelTh: "ขายในนามบุคคล",
        shortLabelEn: "Individual",
        icon: Tag,
        tagTh: "บุคคล",
        tagEn: "Personal",
        tagClass: "border-teal-200 bg-teal-50 text-teal-700",
      },
      {
        href: "/dashboard/campaigns/new",
        labelTh: "ขายในนามเพจ / ร้านค้า",
        labelEn: "Sell as Page / Shop",
        shortLabelTh: "ขายในนามเพจ",
        shortLabelEn: "Page / Shop",
        icon: FolderKanban,
        tagTh: "เพจร้าน",
        tagEn: "Page",
        tagClass: "border-sky-200 bg-sky-50 text-sky-700",
      },
    ],
  },
  {
    titleTh: "ขั้นที่ 2 · ดูคนอยากซื้อและทักขาย",
    titleEn: "Step 2 · Buyer Leads & Replies",
    items: [
      {
        href: "/dashboard/leads",
        labelTh: "รายชื่อคนอยากซื้อ",
        labelEn: "Buyer Leads",
        shortLabelTh: "คนอยากซื้อ",
        shortLabelEn: "Leads",
        icon: Inbox,
      },
      {
        href: "/dashboard/video-studio",
        labelTh: "สตูดิโอคลิป AI",
        labelEn: "AI Video Studio",
        shortLabelTh: "คลิป AI",
        shortLabelEn: "Video AI",
        icon: Video,
        comingSoon: true,
      },
    ],
  },
  {
    titleTh: "บัญชีและแพ็กเกจ",
    titleEn: "Account & Plans",
    items: [
      {
        href: "/dashboard/billing",
        labelTh: "แพ็กเกจ & การชำระเงิน",
        labelEn: "Plans & Billing",
        shortLabelTh: "แพ็กเกจ",
        shortLabelEn: "Billing",
        icon: CreditCard,
      },
    ],
  },
];

const MOBILE_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items).filter(
  (i) => !i.comingSoon,
);

function getPlanLabel(
  tier: string | undefined,
  isEn: boolean,
): {
  badge: string;
  toneClass: string;
} {
  switch (tier) {
    case "personal":
      return {
        badge: isEn ? "Starter ($6)" : "Starter Search (฿199)",
        toneClass: "bg-teal-50 text-teal-800 border-teal-200",
      };
    case "pro":
      return {
        badge: isEn ? "Pro Radar ($19/mo)" : "Pro Radar (฿590/ด.)",
        toneClass: "bg-sky-50 text-sky-800 border-sky-200",
      };
    case "agency":
      return {
        badge: "Page & Business",
        toneClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
      };
    default:
      return {
        badge: isEn ? "Free Member ($0)" : "Free Member (฿0)",
        toneClass: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export function DashboardSidebarNav() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const pathname = usePathname();
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingHref(null);
  }, [pathname]);

  return (
    <nav className="mt-6 space-y-5">
      {NAV_SECTIONS.map((section, sIdx) => (
        <div key={section.titleTh ?? `sec-${sIdx}`} className="space-y-1">
          {section.titleTh && (
            <p className="px-3.5 pb-1 text-[11px] font-bold tracking-wide text-slate-400">
              {isEn ? section.titleEn : section.titleTh}
            </p>
          )}
          {section.items.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const isNavigating = navigatingHref === item.href && !isActive;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (!isActive) setNavigatingHref(item.href);
                }}
                className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-sky-50 font-semibold text-sky-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  {isNavigating ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-600" />
                  ) : (
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-sky-600" : "text-slate-400"
                      }`}
                    />
                  )}
                  {isEn ? item.labelEn : item.labelTh}
                </span>
                {item.tagTh && (
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      item.tagClass ??
                      "border-teal-200 bg-teal-50 text-teal-700"
                    }`}
                  >
                    {isEn ? item.tagEn : item.tagTh}
                  </span>
                )}
                {item.comingSoon && (
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    {isEn ? "Soon" : "เร็วๆ นี้"}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function DashboardMobileNav() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const pathname = usePathname();
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  useEffect(() => {
    setNavigatingHref(null);
  }, [pathname]);

  return (
    <nav className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200/80 bg-white px-4 py-2 lg:hidden">
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
        const isNavigating = navigatingHref === item.href && !isActive;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => {
              if (!isActive) setNavigatingHref(item.href);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isActive
                ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            {isNavigating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
            ) : (
              <Icon className="h-3.5 w-3.5" />
            )}
            {isEn ? item.shortLabelEn : item.shortLabelTh}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardSidebarAccount({
  member,
  workspace,
  scansRemaining,
  scansMax,
}: {
  member: SidebarMemberSummary | null;
  workspace: SidebarWorkspaceSummary | null;
  scansRemaining: number;
  scansMax: number;
}) {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const planTier = workspace?.planTier ?? "free_trial";
  const planMeta = getPlanLabel(planTier, isEn);
  const formattedExpiry = workspace?.passExpiresAt
    ? new Date(workspace.passExpiresAt).toLocaleDateString(
        isEn ? "en-US" : "th-TH",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
        },
      )
    : null;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/member/session", { method: "DELETE" });
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold text-slate-400">
          {isEn ? "Language" : "ภาษา / Language"}
        </span>
        <LanguageToggle compact />
      </div>

      {/* Live Plan & Scan Quota / Pass Expiry Card */}
      <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50/90 to-indigo-50/90 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-900">
            <ShieldCheck className="h-4 w-4 text-sky-600" />
            {isEn ? "Current Plan" : "แพ็กเกจปัจจุบัน"}
          </span>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${planMeta.toneClass}`}
          >
            {planMeta.badge}
          </span>
        </div>

        {planTier === "free_trial" ? (
          <p className="mt-2 text-xs font-medium text-slate-700">
            {isEn ? "Free trial searches left:" : "โควตาสแกนสดฟรีเหลือ"}{" "}
            <strong className="tabular-nums text-sky-700">
              {scansRemaining}/{scansMax}
            </strong>{" "}
            {isEn ? "" : "ครั้ง"}
          </p>
        ) : planTier === "personal" ? (
          <p className="mt-2 text-xs font-medium text-slate-700">
            {formattedExpiry
              ? isEn
                ? `Active until ${formattedExpiry} · 5h reset`
                : `ใช้งานได้ถึง ${formattedExpiry} · รีเซ็ตค้นหาทุก 5 ชม.`
              : isEn
                ? "30-day pass · 10 searches / 5h reset"
                : "ตั๋ว 30 วัน · ค้นหา 10 ครั้ง / รีเซ็ตทุก 5 ชม."}
          </p>
        ) : (
          <p className="mt-2 flex items-center justify-between text-xs font-medium text-slate-700">
            <span className="inline-flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-indigo-600" />
              {isEn ? "Video Credits:" : "เครดิตคลิป AI:"}
            </span>
            <strong className="tabular-nums text-indigo-700">
              {workspace?.creditBalance ?? 0} {isEn ? "cr" : "เครดิต"}
            </strong>
          </p>
        )}

        <Link
          href="/dashboard/billing"
          className="mt-3 block w-full rounded-xl bg-white py-2 text-center text-xs font-bold text-sky-700 shadow-2xs transition hover:bg-sky-50"
        >
          {planTier === "free_trial"
            ? isEn
              ? "Upgrade Plan (from $6)"
              : "อัปเกรดแพ็กเกจ (เริ่ม ฿199)"
            : isEn
              ? "Manage Plan / Billing"
              : "จัดการแพ็กเกจ / ต่ออายุ"}
        </Link>
      </div>

      {/* Live Member Profile & Sign Out */}
      {member ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            {member.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={member.image}
                alt={member.name}
                className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-bold text-white">
                {member.name.slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900">
                {member.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {member.contact}
              </p>
            </div>
          </div>

          {workspace && (
            <p className="mt-2 truncate rounded-lg bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-500">
              {isEn ? "Workspace:" : "พื้นที่ทำงาน:"} {workspace.name}
            </p>
          )}

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50/60 hover:text-rose-700 disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            {signingOut
              ? isEn
                ? "Signing out..."
                : "กำลังออกจากระบบ..."
              : isEn
                ? "Sign Out"
                : "ออกจากระบบ"}
          </button>
        </div>
      ) : (
        <Link
          href="/login"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
        >
          <LogIn className="h-4 w-4" />
          {isEn ? "Sign In" : "เข้าสู่ระบบสมาชิก"}
        </Link>
      )}
    </div>
  );
}
