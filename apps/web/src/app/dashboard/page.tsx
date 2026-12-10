import { isDatabaseConfigured } from "@sellsquad/db";
import {
  ArrowRight,
  BellRing,
  ExternalLink,
  MessageSquareHeart,
  Plus,
  Radar,
  Sparkles,
  Tag,
  Video,
} from "lucide-react";
import Link from "next/link";
import { CuteDetectiveSvg } from "@/components/DetectiveMascot";
import { LOCALE_COOKIE_NAME, formatIntentTierLabel, normalizeLocale } from "@/lib/i18n";
import {
  type DashboardRealStats,
  getDashboardOverviewStats,
} from "@/lib/lead-service";
import { getCurrentMemberSession } from "@/lib/member-session";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const EMPTY_STATS: DashboardRealStats = {
  totalLeads: 0,
  todayLeads: 0,
  highIntentLeads: 0,
  unreadNewLeads: 0,
  lineNotifiedCount: 0,
  repliedCount: 0,
  openedCount: 0,
  totalCampaigns: 0,
  activeAutoRadarCampaigns: 0,
  minPollIntervalMinutes: null,
  isPaidPlan: false,
  recentTopLeads: [],
};

export default async function DashboardOverviewPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const isEn = locale === "en";

  const session = await getCurrentMemberSession();
  const stats =
    session.workspace && isDatabaseConfigured()
      ? await getDashboardOverviewStats(session.workspace.id)
      : EMPTY_STATS;

  const radarBadge =
    stats.activeAutoRadarCampaigns > 0 && stats.minPollIntervalMinutes
      ? isEn
        ? `Auto-watch every ${stats.minPollIntervalMinutes}m`
        : `บอทสแกนทุก ${stats.minPollIntervalMinutes} นาที`
      : stats.totalCampaigns > 0
        ? isEn
          ? `${stats.totalCampaigns} active (Manual Search)`
          : `มี ${stats.totalCampaigns} รายการ (โหมดสแกนเอง)`
        : isEn
          ? "No product set yet"
          : "ยังไม่ได้ตั้งรายการขาย";

  const squadStats = [
    {
      title: isEn
        ? "Ready-to-Buy Leads Found"
        : "โพสต์ลูกค้าพร้อมซื้อที่พบ",
      value: isEn ? `${stats.totalLeads} leads` : `${stats.totalLeads} รายการ`,
      sub: isEn
        ? `Today +${stats.todayLeads} · High / Very High ${stats.highIntentLeads}`
        : `พบวันนี้ +${stats.todayLeads} · โอกาสซื้อระดับสูง-สูงมาก ${stats.highIntentLeads} โพสต์`,
      icon: Radar,
      badge: radarBadge,
    },
    {
      title: isEn ? "Instant Alerts Sent" : "แจ้งเตือนเข้า LINE",
      value: isEn
        ? `${stats.lineNotifiedCount} alerts`
        : `${stats.lineNotifiedCount} ครั้ง`,
      sub:
        stats.unreadNewLeads > 0
          ? isEn
            ? `${stats.unreadNewLeads} new unread leads in inbox`
            : `รอเปิดตรวจในถาดอีก ${stats.unreadNewLeads} โพสต์ใหม่`
          : isEn
            ? "All new leads reviewed"
            : "ตรวจครบทุกโพสต์ใหม่แล้ว",
      icon: BellRing,
      badge:
        stats.totalCampaigns > 0
          ? isEn
            ? "Ready"
            : "พร้อมแจ้งเตือน"
          : isEn
            ? "Waiting"
            : "รอเพิ่มสินค้า",
    },
    {
      title: isEn ? "Replied / Contacted" : "ทักขาย / ตอบคอมเมนต์แล้ว",
      value: isEn
        ? `${stats.repliedCount} posts`
        : `${stats.repliedCount} โพสต์`,
      sub: isEn
        ? `Opened ${stats.openedCount} posts total`
        : `เปิดดูรายละเอียดแล้วรวม ${stats.openedCount} โพสต์`,
      icon: MessageSquareHeart,
      badge: isEn ? "Live account data" : "ข้อมูลจริงจากบัญชีคุณ",
    },
    {
      title: isEn ? "AI Review Video Studio" : "สตูดิโอสร้างคลิปรีวิวสินค้า AI",
      value: "Coming Soon",
      sub: isEn
        ? "Launching in upcoming MVP update"
        : "เปิดให้เรนเดอร์คลิปจริงในอัปเดตถัดไป",
      icon: Video,
      badge: isEn ? "Coming Soon" : "เร็วๆ นี้",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="animate-mascot-float hidden sm:block">
            <CuteDetectiveSvg className="h-16 w-16 shrink-0" />
          </div>
          <div>
            <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
              {isEn ? "SellScout Overview" : "ห้องบัญชาการ SellScout"}
            </h1>
            <p className="font-body mt-1 text-sm text-slate-500">
              {isEn
                ? "Track real-time buyer posts, reply status, and monitored items across Facebook groups."
                : "ติดตามจำนวนโพสต์คนอยากซื้อจริง สถานะการตอบกลับ และรายการสินค้าที่คุณตั้งเรดาร์ส่องไว้ในหน้าเดียว"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/quick-sell"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
          >
            <Tag className="h-3.5 w-3.5" />
            {isEn ? "Sell as Individual" : "ขายในนามบุคคล"}
          </Link>
          <Link
            href="/dashboard/campaigns/new"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-105"
          >
            <Plus className="h-3.5 w-3.5" />
            {isEn ? "Sell as Page / Shop" : "ขายในนามเพจ / ร้านค้า"}
          </Link>
        </div>
      </div>

      {/* Real DB Stat Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {squadStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  {stat.badge}
                </span>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-500">
                {stat.title}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stat.value}
              </p>
              <p className="font-body mt-1 text-xs text-slate-400">
                {stat.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Recent Buyer Signals from Database */}
      {stats.recentTopLeads.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEn
                  ? "Latest Ready-to-Buy Leads Discovered"
                  : "โพสต์ลูกค้าพร้อมซื้อล่าสุดที่เรดาร์จับได้จริง"}
              </h2>
              <p className="text-xs text-slate-500">
                {isEn
                  ? "Open Buyer Leads to copy 3-tone AI replies and mark posts as replied."
                  : "คลิกเข้าไปดูร่างคำตอบ 3 โทนและทำเครื่องหมายว่าตอบแล้วได้ที่หน้าถาดลูกค้า"}
              </p>
            </div>
            <Link
              href="/dashboard/leads"
              className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700"
            >
              {isEn
                ? `View all leads (${stats.totalLeads})`
                : `เปิดดูในถาดลูกค้าทั้งหมด (${stats.totalLeads})`}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {stats.recentTopLeads.map((lead) => (
              <div
                key={lead.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-700">
                      {lead.platform.toUpperCase()} · {lead.campaignName}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-bold ${
                        lead.intentLabelTh === "สูงมาก"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : lead.intentLabelTh === "สูง"
                            ? "border-sky-200 bg-sky-50 text-sky-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {isEn ? "Intent:" : "โอกาสซื้อ:"}{" "}
                      {formatIntentTierLabel(0, locale, lead.intentLabelTh)}
                    </span>
                  </div>
                  <p className="font-body mt-2 line-clamp-2 text-sm text-slate-800">
                    &ldquo;{lead.contentText}&rdquo;
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs">
                  <Link
                    href="/dashboard/leads"
                    className="font-bold text-sky-600 hover:underline"
                  >
                    {isEn ? "View AI Replies →" : "ดูคำตอบ AI →"}
                  </Link>
                  <a
                    href={lead.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800"
                  >
                    {isEn ? "Open Post" : "เปิดโพสต์จริง"}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Action Cards: Individual Seller vs Page/Shop Seller vs Lead Inbox */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-b from-teal-50/40 to-white p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700">
            <Tag className="h-4 w-4" />
            {isEn
              ? "For Independent Sellers & Brokers"
              : "สำหรับผู้ขายอิสระ · นายหน้า · เจ้าของขายเอง"}
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            {isEn ? "Sell as Individual" : "ขายในนามบุคคล"}
          </h2>
          <p className="font-body mt-1.5 text-sm leading-relaxed text-slate-500">
            {isEn
              ? "Fill 3 quick fields to immediately search buyer posts, with optional custom keywords and public Facebook group links."
              : "กรอกข้อมูลสินค้าหลักเพียง 3 ช่องเพื่อค้นหาโพสต์คนตามหาซื้อทันที พร้อมตัวเลือกปรับคำกรองค้นหาและลิงก์กลุ่มเปิด Facebook เพิ่มเติมได้ตามต้องการ"}
          </p>
          <Link
            href="/dashboard/quick-sell"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 hover:text-teal-800"
          >
            {isEn ? "Go to Individual Mode" : "ไปยังหน้าขายในนามบุคคล"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600">
            <Sparkles className="h-4 w-4" />
            {isEn
              ? "For Brand Pages · Shops · Teams"
              : "สำหรับเพจแบรนด์ · ร้านค้า · คลินิก"}
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            {isEn ? "Sell as Page / Shop" : "ขายในนามเพจ / ร้านค้า"}
          </h2>
          <p className="font-body mt-1.5 text-sm leading-relaxed text-slate-500">
            {isEn
              ? "Configure brand USPs, target buyer persona, reply tone, and public Facebook group watchers across multiple products."
              : "ตั้งค่าจุดขายของเพจ ลักษณะลูกค้า คู่แข่ง โทนแอดมิน และลิงก์เฝ้ารอโพสต์ในกลุ่มเปิด Facebook สำหรับดูแลหลายสินค้าอย่างเป็นระบบ"}
          </p>
          <Link
            href="/dashboard/campaigns/new"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-sky-600 hover:text-sky-700"
          >
            {isEn ? "Go to Page / Shop Mode" : "ไปยังหน้าขายในนามเพจ / ร้านค้า"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
            <BellRing className="h-4 w-4" />
            {isEn ? "All Discovered Buyers" : "รวมโพสต์คนอยากซื้อทั้งหมด"}
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            {isEn
              ? "Buyer Lead Inbox & Replies"
              : "เปิดถาดลูกค้า & คัดลอกคำตอบ"}
          </h2>
          <p className="font-body mt-1.5 text-sm leading-relaxed text-slate-500">
            {isEn
              ? "Review discovered posts ranked by buying intent, copy 3-tone AI replies, and jump straight to the Facebook post."
              : "ดูโพสต์ที่เรดาร์จับได้ทั้งหมด เลือกโทนคำตอบภาษาไทย (ผู้ใช้จริง / กูรู / แอดมิน) แล้วเปิดลิงก์โพสต์ไปตอบลูกค้าทันที"}
          </p>
          <Link
            href="/dashboard/leads"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 hover:text-emerald-700"
          >
            {isEn ? "Open Buyer Leads" : "เปิดถาดลูกค้า (Lead Inbox)"}{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
