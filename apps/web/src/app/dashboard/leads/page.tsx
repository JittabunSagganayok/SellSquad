"use client";

import { useLocale } from "@/components/LocaleProvider";
import { formatIntentTierLabel } from "@/lib/i18n";
import {
  AlertCircle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  EyeOff,
  Filter,
  Inbox,
  Loader2,
  Lock,
  MessageSquareHeart,
  RotateCcw,
  Search,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type ToneKey = "user_review" | "expert_guru" | "polite_admin";
type LeadStatusFilter = "all" | "new" | "opened" | "replied" | "ignored";
type LeadSortOption = "intent_desc" | "newest";

interface LeadInboxItem {
  id: string;
  campaignId: string;
  campaignName: string;
  campaignDefaultTone: ToneKey;
  platform: string;
  postUrl: string;
  authorName: string | null;
  groupOrSourceName: string | null;
  contentText: string;
  intentScore: number;
  intentLabelTh?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  intentSummary: string;
  buyerStage: string;
  status: "new" | "notified" | "opened" | "replied" | "ignored";
  repliedAt: string | null;
  createdAt: string;
  drafts: {
    user_review: string;
    expert_guru: string;
    polite_admin: string;
  };
}

interface LeadStatusCounts {
  all: number;
  new: number;
  opened: number;
  replied: number;
  ignored: number;
}

interface CampaignOption {
  id: string;
  productName: string;
  category: string;
  defaultTone: ToneKey;
  radarEnabled: boolean;
  lastPolledAt: string | null;
}

const STATUS_TABS: Array<{
  key: LeadStatusFilter;
  labelTh: string;
  labelEn: string;
}> = [
  { key: "all", labelTh: "ทั้งหมด", labelEn: "All" },
  { key: "new", labelTh: "มาใหม่", labelEn: "New" },
  { key: "opened", labelTh: "เปิดดูแล้ว", labelEn: "Opened" },
  { key: "replied", labelTh: "ตอบแล้ว", labelEn: "Replied" },
  { key: "ignored", labelTh: "ข้าม", labelEn: "Skipped" },
];

function getStatusBadge(
  status: LeadInboxItem["status"],
  isEn: boolean,
): {
  label: string;
  className: string;
} {
  switch (status) {
    case "replied":
      return {
        label: isEn ? "Replied" : "ตอบแล้ว",
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    case "opened":
      return {
        label: isEn ? "Opened" : "เปิดดูแล้ว",
        className: "border-slate-200 bg-slate-100 text-slate-600",
      };
    case "ignored":
      return {
        label: isEn ? "Skipped" : "ข้ามแล้ว",
        className: "border-slate-200 bg-slate-50 text-slate-400",
      };
    default:
      return {
        label: isEn ? "New" : "มาใหม่",
        className: "border-sky-200 bg-sky-50 text-sky-700",
      };
  }
}

function getIntentBadgeStyle(
  score: number,
  provided?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ",
): { label: string; className: string } {
  const label =
    provided ?? (score >= 85 ? "สูงมาก" : score >= 70 ? "สูง" : "กลาง");
  if (label === "สูงมาก") {
    return {
      label: "สูงมาก",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (label === "สูง") {
    return {
      label: "สูง",
      className: "border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  return {
    label: "กลาง",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  };
}

function getPlatformStyle(platform: string): {
  label: string;
  className: string;
} {
  const lower = platform.toLowerCase();
  if (lower.includes("facebook")) {
    return {
      label: "Facebook",
      className: "bg-sky-600 text-white",
    };
  }
  return {
    label: platform.toUpperCase(),
    className: "bg-slate-700 text-white",
  };
}

function formatLocalizedDateTime(iso: string, isEn: boolean): string {
  try {
    return new Date(iso).toLocaleString(isEn ? "en-US" : "th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function LeadInboxPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const [leads, setLeads] = useState<LeadInboxItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [counts, setCounts] = useState<LeadStatusCounts>({
    all: 0,
    new: 0,
    opened: 0,
    replied: 0,
    ignored: 0,
  });

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<LeadStatusFilter>("all");
  const [sortBy, setSortBy] = useState<LeadSortOption>("intent_desc");

  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [selectedTone, setSelectedTone] = useState<Record<string, ToneKey>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const qs = new URLSearchParams();
      if (selectedCampaignId) qs.set("campaignId", selectedCampaignId);
      qs.set("status", statusFilter);
      qs.set("sort", sortBy);

      const res = await fetch(`/api/leads?${qs.toString()}`, {
        cache: "no-store",
      });

      if (res.status === 401) {
        setUnauthenticated(true);
        setLeads([]);
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        leads?: LeadInboxItem[];
        campaigns?: CampaignOption[];
        statusCounts?: LeadStatusCounts;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMessage(data.error ?? "ไม่สามารถโหลดข้อมูลถาดลูกค้าได้");
        return;
      }

      setUnauthenticated(false);
      setLeads(data.leads ?? []);
      setCampaigns(data.campaigns ?? []);
      if (data.statusCounts) {
        setCounts(data.statusCounts);
      }
    } catch {
      setErrorMessage("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }, [selectedCampaignId, statusFilter, sortBy]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  async function patchLeadStatus(
    leadId: string,
    nextStatus: "new" | "opened" | "replied" | "ignored",
    silent = false,
  ) {
    if (!silent) {
      setUpdatingLeadId(leadId);
    }

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadInbox();
      }
    } finally {
      if (!silent) {
        setUpdatingLeadId(null);
      }
    }
  }

  function handleCopyDraft(lead: LeadInboxItem, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedId(lead.id);
    setTimeout(() => setCopiedId(null), 2000);

    if (lead.status === "new" || lead.status === "notified") {
      void patchLeadStatus(lead.id, "opened", true);
    }
  }

  function handleOpenOriginalPost(lead: LeadInboxItem) {
    if (lead.status === "new" || lead.status === "notified") {
      void patchLeadStatus(lead.id, "opened", true);
    }
  }

  async function handleQuickScan() {
    const targetCampaign =
      campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0];
    if (!targetCampaign) return;

    setScanning(true);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      const res = await fetch(`/api/campaigns/${targetCampaign.id}/scan`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorMessage(data.error ?? "สแกนหาโพสต์ใหม่ไม่สำเร็จ");
        return;
      }

      setNoticeMessage(
        data.message ??
          `สแกนหาโพสต์ใหม่ของ "${targetCampaign.productName}" เรียบร้อยแล้ว`,
      );
      await loadInbox();
    } catch {
      setErrorMessage("เชื่อมต่อระบบสแกนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setScanning(false);
    }
  }

  if (unauthenticated) {
    return (
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
        <Inbox className="mx-auto h-10 w-10 text-sky-600" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">
          {isEn
            ? "Sign in to access your Buyer Lead Inbox"
            : "เข้าสู่ระบบเพื่อเปิดดูถาดลูกค้าพร้อมซื้อของคุณ"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isEn
            ? "All discovered buyer posts are securely isolated inside your personal workspace."
            : "รายการโพสต์ลูกค้าที่เรดาร์สแกนเจอจะถูกเก็บแยกตามบัญชีของคุณอย่างปลอดภัย"}
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
        >
          {isEn ? "Sign In / Create Account" : "เข้าสู่ระบบ / สมัครสมาชิก"}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
            {isEn
              ? "Buyer Lead Inbox"
              : "ถาดลูกค้าพร้อมซื้อ (Social Lead Inbox)"}
          </h1>
          <p className="font-body mt-1 text-sm text-slate-500">
            {isEn
              ? "Real buyer posts discovered in public Facebook groups. Pick a reply tone, open the post, and track your responses."
              : "รายการโพสต์จริงที่เรดาร์จับได้ เลือกโทนคำตอบที่ชอบ กดคัดลอกไปตอบลูกค้า แล้วกดบันทึกสถานะว่าตอบแล้วได้ทันที"}
          </p>
        </div>

        {campaigns.length > 0 && (
          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleQuickScan()}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-sky-500/20 transition hover:brightness-105 disabled:opacity-60"
          >
            {scanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {isEn ? "Searching new posts..." : "กำลังสแกนหาโพสต์ใหม่..."}
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                {isEn ? "Search New Posts Now" : "สแกนหาโพสต์ใหม่ตอนนี้"}
              </>
            )}
          </button>
        )}
      </div>

      {/* Filter Bar: Status Tabs + Campaign Dropdown + Sort Order */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              const count = counts[tab.key];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  }`}
                >
                  <span>{isEn ? tab.labelEn : tab.labelTh}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Campaign & Sort Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                className="bg-transparent font-semibold text-slate-700 outline-none"
              >
                <option value="">
                  {isEn ? "All Products" : "ทุกแคมเปญ / ทุกของที่ขาย"}
                </option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.productName}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LeadSortOption)}
                className="bg-transparent font-semibold text-slate-700 outline-none"
              >
                <option value="intent_desc">
                  {isEn
                    ? "Intent: Very High → Medium"
                    : "โอกาสซื้อ: สูงมาก → กลาง"}
                </option>
                <option value="newest">
                  {isEn ? "Newest First" : "เวลาที่พบล่าสุดก่อน"}
                </option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          {errorMessage}
        </div>
      )}

      {noticeMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {noticeMessage}
        </div>
      )}

      {scanning && (
        <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/90 px-4 py-3.5 text-sm text-sky-900 shadow-2xs">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-sky-600" />
          <div>
            <p className="font-bold">
              {isEn
                ? "Searching Facebook groups for new buyer posts..."
                : "กำลังสแกนหาโพสต์คนอยากซื้อใหม่จาก Facebook..."}
            </p>
            <p className="text-xs text-sky-700">
              {isEn
                ? "Please wait 5–10 seconds while we filter out seller spam."
                : "กรุณารอสักครู่ (ประมาณ 5–10 วินาที) ระบบกำลังคัดกรองโพสต์ให้ครับ"}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-10 text-center text-sm text-slate-500">
          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-sky-600" />
          {isEn
            ? "Loading discovered buyer leads..."
            : "กำลังโหลดรายการโพสต์ลูกค้าจากฐานข้อมูล..."}
        </div>
      ) : leads.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <Inbox className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-bold text-slate-800">
            {campaigns.length === 0
              ? isEn
                ? "No product or campaign configured yet"
                : "ยังไม่มีรายการสินค้าหรือแคมเปญที่ตั้งสแกนไว้"
              : statusFilter !== "all"
                ? isEn
                  ? "No buyer posts in this status tab"
                  : "ไม่มีรายการโพสต์ในหมวดสถานะนี้"
                : isEn
                  ? "No buyer leads in your inbox yet — click Search Now to pull live posts"
                  : "ยังไม่มีโพสต์ลูกค้าในถาด กดปุ่มสแกนเพื่อเริ่มดึงโพสต์จริงได้เลย"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {campaigns.length === 0
              ? isEn
                ? "Choose your seller mode below to start finding active buyers in public Facebook groups."
                : "เลือกโหมดที่ตรงกับคุณเพื่อเริ่มส่องหาคนอยากซื้อบนกลุ่ม Facebook สาธารณะ"
              : isEn
                ? "Whenever SellScout matches active buyer posts, they will appear here automatically."
                : "เมื่อเรดาร์ตรวจพบคนโพสต์ตามหาสินค้า โพสต์และร่างคำตอบ 3 โทนจะปรากฏที่นี่ทันที"}
          </p>

          {campaigns.length === 0 ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dashboard/quick-sell"
                className="inline-flex items-center gap-1.5 rounded-2xl bg-teal-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700"
              >
                <Tag className="h-3.5 w-3.5" />
                {isEn ? "Sell as Individual" : "ขายในนามบุคคล"}
              </Link>
              <Link
                href="/dashboard/campaigns/new"
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {isEn ? "Sell as Page / Shop" : "ขายในนามเพจ / ร้านค้า"}
              </Link>
            </div>
          ) : (
            statusFilter === "all" && (
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleQuickScan()}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-60"
              >
                <Search className="h-3.5 w-3.5" />
                {isEn ? "Search Buyers Now" : "กดสแกนหาลูกค้าตอนนี้"}
              </button>
            )
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {leads.map((lead) => {
            const activeTone =
              selectedTone[lead.id] ?? lead.campaignDefaultTone ?? "user_review";
            const currentDraft =
              lead.drafts[activeTone] ||
              lead.drafts.polite_admin ||
              lead.drafts.user_review ||
              lead.drafts.expert_guru;
            const hasReplyDrafts = Boolean(currentDraft);
            const statusMeta = getStatusBadge(lead.status, isEn);
            const platformMeta = getPlatformStyle(lead.platform);
            const isUpdating = updatingLeadId === lead.id;

            return (
              <div
                key={lead.id}
                className={`rounded-3xl border bg-white p-6 shadow-xs transition ${
                  lead.status === "ignored"
                    ? "border-slate-200/60 opacity-75"
                    : lead.status === "replied"
                      ? "border-emerald-200/90"
                      : "border-slate-200/90"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`rounded-lg px-2.5 py-1 font-bold ${platformMeta.className}`}
                    >
                      {platformMeta.label}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                      {lead.campaignName}
                    </span>
                    <span className="font-medium text-slate-500">
                      {lead.groupOrSourceName ??
                        (isEn ? "Public Group" : "โพสต์สาธารณะ")}{" "}
                      · {formatLocalizedDateTime(lead.createdAt, isEn)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                      {lead.status === "replied" && lead.repliedAt
                        ? ` (${formatLocalizedDateTime(lead.repliedAt, isEn)})`
                        : ""}
                    </span>
                    <span
                      className={`rounded-full border px-3 py-0.5 text-xs font-bold ${
                        getIntentBadgeStyle(
                          lead.intentScore,
                          lead.intentLabelTh,
                        ).className
                      }`}
                    >
                      {isEn ? "Intent:" : "โอกาสซื้อ:"}{" "}
                      {formatIntentTierLabel(
                        lead.intentScore,
                        locale,
                        lead.intentLabelTh,
                      )}
                    </span>
                  </div>
                </div>

                <p className="font-body mt-4 text-base leading-relaxed font-medium text-slate-900">
                  &ldquo;{lead.contentText}&rdquo;
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  <strong className="text-slate-700">
                    {isEn ? "AI Buyer Summary:" : "AI สรุปความต้องการ:"}
                  </strong>{" "}
                  {lead.intentSummary}
                </p>

                {/* 3-Tone Reply Switcher (Pro Radar / Page & Business) or Search-Only Action Bar (Starter / Free) */}
                <div className="mt-4 rounded-2xl bg-gradient-to-br from-sky-50/80 to-indigo-50/80 p-4">
                  {hasReplyDrafts ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800">
                          <MessageSquareHeart className="h-4 w-4 text-sky-600" />
                          {isEn
                            ? "AI Reply Drafts (Choose Tone):"
                            : "ร่างคำตอบภาษาไทย (เลือกสลับโทนได้):"}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              [
                                "user_review",
                                isEn ? "Peer Review" : "ผู้ใช้จริงแนะนำ",
                              ],
                              [
                                "expert_guru",
                                isEn ? "Expert Advice" : "กูรูให้ความรู้",
                              ],
                              [
                                "polite_admin",
                                isEn ? "Seller / Admin" : "ผู้ขาย / แอดมินสุภาพ",
                              ],
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() =>
                                setSelectedTone({
                                  ...selectedTone,
                                  [lead.id]: key,
                                })
                              }
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                activeTone === key
                                  ? "bg-sky-600 text-white shadow-2xs"
                                  : "bg-white text-slate-600 hover:bg-sky-100/60"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <p className="font-body mt-3 rounded-xl bg-white/95 p-3.5 text-sm leading-relaxed text-slate-800 shadow-2xs">
                        {currentDraft}
                      </p>
                    </>
                  ) : (
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-white/90 px-3.5 py-2.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        {isEn
                          ? "AI reply drafting is not included in Starter Search."
                          : "แพ็กเกจเริ่มต้นยังไม่รวมการร่างข้อความตอบคอมเมนต์"}
                      </span>
                      <Link
                        href="/dashboard/billing"
                        className="font-bold text-sky-700 hover:underline"
                      >
                        {isEn
                          ? "Unlock 3-tone AI replies + 24/7 alerts (Pro Radar $19/mo) →"
                          : "ปลดล็อก AI ร่างตอบ 3 โทน + เฝ้าโพสต์แจ้งเตือน LINE (Pro Radar ฿590) →"}
                      </Link>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                    {/* Left: DB Status Mutation Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      {lead.status !== "replied" ? (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            void patchLeadStatus(lead.id, "replied")
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {isEn ? "Mark as Replied" : "ทำเครื่องหมายว่าตอบแล้ว"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            void patchLeadStatus(lead.id, "opened")
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          {isEn ? "Undo Replied" : "ยกเลิกสถานะตอบแล้ว"}
                        </button>
                      )}

                      {lead.status !== "ignored" ? (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            void patchLeadStatus(lead.id, "ignored")
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" />
                          )}
                          {isEn ? "Skip Post" : "ข้ามโพสต์นี้"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => void patchLeadStatus(lead.id, "new")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          {isEn ? "Restore to Inbox" : "นำกลับเข้าถาดใหม่"}
                        </button>
                      )}
                    </div>

                    {/* Right: Copy Reply (only if drafts exist) + Open Source Post */}
                    <div className="flex flex-wrap items-center gap-2">
                      {hasReplyDrafts && (
                        <button
                          type="button"
                          onClick={() => handleCopyDraft(lead, currentDraft)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {copiedId === lead.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              {isEn ? "Copied!" : "คัดลอกแล้ว!"}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {isEn ? "Copy Reply" : "คัดลอกคำตอบ"}
                            </>
                          )}
                        </button>
                      )}

                      <a
                        href={lead.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => handleOpenOriginalPost(lead)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:brightness-105"
                      >
                        {isEn ? "Open Original Post" : "เปิดดูโพสต์ต้นทาง"}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
