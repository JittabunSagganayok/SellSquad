"use client";

import { useLocale } from "@/components/LocaleProvider";
import { formatIntentTierLabel } from "@/lib/i18n";
import {
  AlertCircle,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Inbox,
  Loader2,
  Lock,
  Plus,
  Power,
  Radar,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface CampaignRecord {
  id: string;
  productName: string;
  category: string;
  uspHighlights: string;
  icpPersona: string;
  competitors: string[];
  keywords: string[];
  negativeKeywords: string[];
  targetGroupUrls: string[];
  defaultTone: "user_review" | "expert_guru" | "polite_admin";
  politeParticle: string;
  contactCtaText: string | null;
  radarEnabled: boolean;
  pollIntervalMinutes: number;
  minAlertScore: number;
  maxPostAgeDays?: number;
  lastPolledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PlanLimitsInfo {
  effectiveTier: "free_trial" | "personal" | "pro" | "agency";
  rawPlanTier: string;
  passExpired: boolean;
  planLabelTh: string;
  planLabelEn?: string;
  canEnableAutoRadar: boolean;
  canLineAlert?: boolean;
  canDraftReplies?: boolean;
  maxCampaigns: number;
  campaignsUsed: number;
  campaignsRemaining: number;
  maxDeepGroups: number;
  pollIntervalMinutes: number;
  searchLimitPerWindow?: number | null;
  searchWindowHours?: number;
  windowSearchesRemaining?: number | null;
  windowResetAt?: string | null;
  maxProductSwitches: number | null;
  productSwitchesUsed: number;
  productSwitchesRemaining: number | null;
}

interface SavedLeadPreview {
  id: string;
  platform: string;
  postUrl: string;
  groupOrSourceName: string | null;
  contentText: string;
  intentScore: number;
  intentLabelTh?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  intentSummary: string;
  defaultReply: string | null;
}

function getIntentBadgeMeta(
  score: number,
  provided?: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ",
): { label: string; className: string } {
  const label =
    provided ?? (score >= 85 ? "สูงมาก" : score >= 70 ? "สูง" : "กลาง");
  if (label === "สูงมาก") {
    return {
      label: "สูงมาก",
      className: "border border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (label === "สูง") {
    return {
      label: "สูง",
      className: "border border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  return {
    label: "กลาง",
    className: "border border-amber-200 bg-amber-50 text-amber-800",
  };
}

function formatAlertTierLabel(minScore: number, isEn: boolean): string {
  if (minScore >= 85) return isEn ? "Very High" : "สูงมาก";
  if (minScore >= 70) return isEn ? "High & above" : "สูงขึ้นไป";
  return isEn ? "Medium & above" : "กลางขึ้นไป";
}

interface CampaignScanReport {
  campaignId: string;
  productName: string;
  polledAt: string;
  canDraftReplies?: boolean;
  aiEngine:
    | "gemini-2.5-flash"
    | "thai_smart_fallback"
    | "intent_only_no_reply";
  enginesUsed: string[];
  crawleeNote?: string;
  fetchedCount: number;
  duplicateSkippedCount: number;
  filteredNoiseCount: number;
  newLeadsSavedCount: number;
  newLeads: SavedLeadPreview[];
  lineAlertReport?: {
    qualifiedCount: number;
    sentCount: number;
    recipientCount: number;
    skippedReason?: string;
  };
  scansRemaining: number;
}

const DEFAULT_FORM_TH = {
  productName: "",
  category: "สกินแคร์ / ความงาม",
  uspHighlights: "",
  icpPersona: "",
  competitors: "",
  keywords: "",
  negativeKeywords: "มือสอง, ส่งต่อ, รับตัวแทน, พร้อมส่ง",
  targetGroupUrls: "",
  defaultTone: "user_review" as
    | "user_review"
    | "expert_guru"
    | "polite_admin",
  politeParticle: "ค่ะ",
  contactCtaText: "",
  minAlertScore: 70,
  maxPostAgeDays: 30,
};

const DEFAULT_FORM_EN = {
  ...DEFAULT_FORM_TH,
  category: "Skincare & Beauty",
  negativeKeywords: "used, reseller, wholesale, replica",
  politeParticle: "ครับ",
};

const UPGRADE_ERROR_CODES = new Set([
  "UPGRADE_REQUIRED",
  "QUOTA_EXHAUSTED",
  "SEARCH_WINDOW_LIMIT_REACHED",
  "DEEP_GROUPS_NOT_ALLOWED",
  "DEEP_GROUPS_LIMIT_EXCEEDED",
  "MAX_CAMPAIGNS_REACHED",
  "PRODUCT_SWITCH_LIMIT_REACHED",
]);

function formatLocalizedTimestamp(
  iso: string | null,
  isEn: boolean,
): string {
  if (!iso) return isEn ? "Never scanned" : "ยังไม่เคยสแกน";
  try {
    return new Date(iso).toLocaleString(isEn ? "en-US" : "th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isEn ? "Just now" : "เพิ่งสแกน";
  }
}

export default function CampaignManagementPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const formRef = useRef<HTMLFormElement | null>(null);

  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [planLimits, setPlanLimits] = useState<PlanLimitsInfo | null>(null);
  const [loadingList, setLoadingList] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [testingLineAlert, setTestingLineAlert] = useState(false);
  const [busyCampaignId, setBusyCampaignId] = useState<string | null>(null);
  const [scanningCampaignId, setScanningCampaignId] = useState<string | null>(
    null,
  );
  const [latestScanReport, setLatestScanReport] =
    useState<CampaignScanReport | null>(null);

  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    message: string;
    needsUpgrade: boolean;
  } | null>(null);

  const [form, setForm] = useState(isEn ? DEFAULT_FORM_EN : DEFAULT_FORM_TH);

  useEffect(() => {
    if (editingId) return;
    setForm((prev) => {
      if (
        isEn &&
        prev.category === DEFAULT_FORM_TH.category &&
        prev.negativeKeywords === DEFAULT_FORM_TH.negativeKeywords
      ) {
        return {
          ...prev,
          category: DEFAULT_FORM_EN.category,
          negativeKeywords: DEFAULT_FORM_EN.negativeKeywords,
        };
      }
      if (
        !isEn &&
        prev.category === DEFAULT_FORM_EN.category &&
        prev.negativeKeywords === DEFAULT_FORM_EN.negativeKeywords
      ) {
        return {
          ...prev,
          category: DEFAULT_FORM_TH.category,
          negativeKeywords: DEFAULT_FORM_TH.negativeKeywords,
        };
      }
      return prev;
    });
  }, [isEn, editingId]);

  const loadCampaigns = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch("/api/campaigns", { cache: "no-store" });
      const data = (await res.json()) as {
        ok?: boolean;
        campaigns?: CampaignRecord[];
        planLimits?: PlanLimitsInfo;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message: data.error ?? "ไม่สามารถโหลดรายการแคมเปญได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
      } else {
        setCampaigns(data.campaigns ?? []);
        setPlanLimits(data.planLimits ?? null);
      }
    } catch {
      setErrorState({
        message: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadCampaigns();
  }, [loadCampaigns]);

  function resetFormToNew() {
    setEditingId(null);
    setForm(isEn ? DEFAULT_FORM_EN : DEFAULT_FORM_TH);
    setErrorState(null);
  }

  function startEditing(item: CampaignRecord) {
    setEditingId(item.id);
    setSavedMessage(null);
    setErrorState(null);
    setForm({
      productName: item.productName,
      category: item.category,
      uspHighlights: item.uspHighlights,
      icpPersona: item.icpPersona,
      competitors: item.competitors.join(", "),
      keywords: item.keywords.join(", "),
      negativeKeywords: item.negativeKeywords.join(", "),
      targetGroupUrls: item.targetGroupUrls.join("\n"),
      defaultTone: item.defaultTone,
      politeParticle: item.politeParticle,
      contactCtaText: item.contactCtaText ?? "",
      minAlertScore: item.minAlertScore,
      maxPostAgeDays: item.maxPostAgeDays ?? 30,
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleTestLineAlert() {
    setTestingLineAlert(true);
    setSavedMessage(null);
    setErrorState(null);

    try {
      const res = await fetch("/api/notifications/line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName:
            campaigns[0]?.productName || form.productName.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message: data.error ?? "ไม่สามารถส่งทดสอบแจ้งเตือนเข้า LINE ได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      setSavedMessage(
        data.message ?? "ส่งการ์ดแจ้งเตือนทดสอบเข้า LINE ของคุณเรียบร้อยแล้ว",
      );
    } catch {
      setErrorState({
        message: "เชื่อมต่อระบบแจ้งเตือน LINE ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setTestingLineAlert(false);
    }
  }

  async function handleScanNow(item: CampaignRecord) {
    setScanningCampaignId(item.id);
    setSavedMessage(null);
    setErrorState(null);

    try {
      const res = await fetch(`/api/campaigns/${item.id}/scan`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        report?: CampaignScanReport;
        message?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok || !data.report) {
        setErrorState({
          message: data.error ?? "ไม่สามารถสแกนหาโพสต์ลูกค้าได้ในขณะนี้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      setLatestScanReport(data.report);
      setSavedMessage(
        data.message ?? `สแกนแคมเปญ "${item.productName}" เรียบร้อยแล้ว`,
      );
      await loadCampaigns();
    } catch {
      setErrorState({
        message: "เชื่อมต่อระบบเรดาร์สแกนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setScanningCampaignId(null);
    }
  }

  async function submitCampaign(
    e: React.FormEvent,
    overrideRadarEnabled?: boolean,
  ) {
    e.preventDefault();
    setSubmitting(true);
    setSavedMessage(null);
    setErrorState(null);

    const parsedGroupUrls = form.targetGroupUrls
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      productName: form.productName.trim(),
      category: form.category.trim(),
      uspHighlights: form.uspHighlights.trim(),
      icpPersona: form.icpPersona.trim(),
      competitors: form.competitors
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      keywords: form.keywords
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      negativeKeywords: form.negativeKeywords
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      targetGroupUrls: parsedGroupUrls,
      defaultTone: form.defaultTone,
      politeParticle: form.politeParticle,
      contactCtaText: form.contactCtaText.trim(),
      minAlertScore: Number(form.minAlertScore) || 75,
      maxPostAgeDays: Number(form.maxPostAgeDays) || 30,
      ...(overrideRadarEnabled !== undefined
        ? { radarEnabled: overrideRadarEnabled }
        : editingId
          ? {}
          : { radarEnabled: Boolean(planLimits?.canEnableAutoRadar) }),
    };

    try {
      const endpoint = editingId
        ? `/api/campaigns/${editingId}`
        : "/api/campaigns";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        campaign?: CampaignRecord;
        planLimits?: PlanLimitsInfo;
        message?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message: data.error ?? "ไม่สามารถบันทึกแคมเปญได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      setSavedMessage(
        data.message ?? "บันทึกข้อมูลแคมเปญสินค้าเรียบร้อยแล้ว",
      );
      if (data.planLimits) {
        setPlanLimits(data.planLimits);
      }
      resetFormToNew();
      await loadCampaigns();
    } catch {
      setErrorState({
        message: "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleRadar(item: CampaignRecord) {
    setBusyCampaignId(item.id);
    setSavedMessage(null);
    setErrorState(null);

    try {
      const res = await fetch(`/api/campaigns/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ radarEnabled: !item.radarEnabled }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        planLimits?: PlanLimitsInfo;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message:
            data.error ?? "ไม่สามารถเปลี่ยนสถานะบอทเฝ้าแคมเปญอัตโนมัติได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      setSavedMessage(
        !item.radarEnabled
          ? `เปิดบอทเรดาร์เฝ้าแคมเปญ "${item.productName}" อัตโนมัติ 24 ชม. แล้ว`
          : `พักการทำงานบอทเรดาร์ของ "${item.productName}" ชั่วคราวแล้ว`,
      );
      await loadCampaigns();
    } finally {
      setBusyCampaignId(null);
    }
  }

  async function handleDeleteCampaign(item: CampaignRecord) {
    const switchNotice =
      planLimits?.effectiveTier === "personal"
        ? "\n(หมายเหตุ: การลบแคมเปญในแพ็กเกจ Starter Search จะนับเป็นการใช้สิทธิ์สลับเปลี่ยนสินค้า 1 ครั้ง)"
        : "";

    const confirmed = window.confirm(
      `ยืนยันการลบแคมเปญ "${item.productName}" หรือไม่?${switchNotice}`,
    );
    if (!confirmed) return;

    setBusyCampaignId(item.id);
    setSavedMessage(null);
    setErrorState(null);

    try {
      const res = await fetch(`/api/campaigns/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message: data.error ?? "ไม่สามารถลบแคมเปญได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      if (editingId === item.id) {
        resetFormToNew();
      }
      setSavedMessage(data.message ?? `ลบแคมเปญ "${item.productName}" แล้ว`);
      await loadCampaigns();
    } finally {
      setBusyCampaignId(null);
    }
  }

  const deepGroupsLocked = (planLimits?.maxDeepGroups ?? 0) === 0;
  const reachedMaxCampaigns =
    !editingId &&
    planLimits !== null &&
    campaigns.length >= planLimits.maxCampaigns;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">
            <Radar className="h-3.5 w-3.5" />
            {isEn
              ? "Sell as Page / Shop · Brands · Clinics · Teams"
              : "ขายในนามเพจ / ร้านค้า · แบรนด์ · คลินิก · ทีมแอดมิน"}
          </div>
          <h1 className="mt-2 text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
            {isEn
              ? "Page / Shop Campaign Setup"
              : "ตั้งค่าการขายในนามเพจ / ร้านค้า"}
          </h1>
          <p className="font-body mt-1 text-sm text-slate-500">
            {isEn
              ? "Configure your product USPs, buyer persona, brand reply tone, and public Facebook group links for 24/7 watching and AI reply drafting."
              : "กำหนดข้อมูลสินค้า จุดขายของเพจ โทนแอดมิน และลิงก์กลุ่มเปิด Facebook เพื่อให้ระบบเฝ้ารอโพสต์ แจ้งเตือนทาง LINE และร่างคอมเมนต์ตอบลูกค้าได้อย่างเป็นมืออาชีพ"}
          </p>
        </div>

        {editingId && (
          <button
            type="button"
            onClick={resetFormToNew}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {isEn ? "Switch to Create New" : "สลับกลับโหมดสร้างใหม่"}
          </button>
        )}
      </div>

      {/* Plan Quota & Feature Fence Summary Bar */}
      {planLimits && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-bold text-sky-700">
                {isEn
                  ? `Plan: ${planLimits.planLabelEn ?? planLimits.planLabelTh}`
                  : `แพ็กเกจ: ${planLimits.planLabelTh}`}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                {isEn
                  ? `Campaigns: ${campaigns.length} / ${planLimits.maxCampaigns}`
                  : `โควตาแคมเปญ: ${campaigns.length} / ${planLimits.maxCampaigns}`}
              </span>
              {planLimits.searchLimitPerWindow != null && (
                <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
                  {isEn
                    ? `${planLimits.searchWindowHours ?? 5}h Search Quota: ${planLimits.windowSearchesRemaining ?? planLimits.searchLimitPerWindow} / ${planLimits.searchLimitPerWindow} left`
                    : `โควตากดค้นหารอบ ${planLimits.searchWindowHours ?? 5} ชม.: เหลือ ${planLimits.windowSearchesRemaining ?? planLimits.searchLimitPerWindow} / ${planLimits.searchLimitPerWindow} ครั้ง`}
                </span>
              )}
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                {planLimits.canEnableAutoRadar
                  ? isEn
                    ? `24/7 Watch: Every ${planLimits.pollIntervalMinutes}m`
                    : `เฝ้ารอโพสต์ + LINE: ทุก ${planLimits.pollIntervalMinutes} นาที`
                  : isEn
                    ? "24/7 Watch: Off (Pro Radar $19+)"
                    : "เฝ้ารอโพสต์ + LINE: ปิดอยู่ (เฉพาะ Pro Radar ฿590+)"}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                {isEn ? "Public FB Groups: " : "เฝ้ากลุ่มเปิด FB: "}
                {planLimits.maxDeepGroups > 0
                  ? isEn
                    ? `Up to ${planLimits.maxDeepGroups} groups`
                    : `สูงสุด ${planLimits.maxDeepGroups} กลุ่ม`
                  : isEn
                    ? "Pro Radar $19+"
                    : "เฉพาะ Pro Radar ฿590+"}
              </span>
              {planLimits.maxProductSwitches !== null &&
                planLimits.effectiveTier === "personal" && (
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                    {isEn
                      ? `Switches left: ${planLimits.productSwitchesRemaining} / ${planLimits.maxProductSwitches}`
                      : `สิทธิ์สลับเปลี่ยนสินค้าคงเหลือ: ${planLimits.productSwitchesRemaining} / ${planLimits.maxProductSwitches} ครั้ง`}
                  </span>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {planLimits.canLineAlert && (
                <button
                  type="button"
                  disabled={testingLineAlert}
                  onClick={() => void handleTestLineAlert()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
                >
                  {testingLineAlert ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <BellRing className="h-3.5 w-3.5" />
                  )}
                  {isEn ? "Test Alert" : "ทดสอบแจ้งเตือน LINE"}
                </button>
              )}

              {planLimits.effectiveTier !== "agency" && (
                <Link
                  href="/dashboard/billing"
                  className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700"
                >
                  {isEn ? "Upgrade Plan" : "อัปเกรดขยายโควตา"}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {errorState && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span className="font-medium">{errorState.message}</span>
          </div>
          {errorState.needsUpgrade && (
            <Link
              href="/dashboard/billing"
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
            >
              {isEn ? "View Upgrade Plans" : "ดูแพ็กเกจอัปเกรด"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}

      {savedMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {savedMessage}
        </div>
      )}

      {scanningCampaignId !== null && (
        <div className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50/90 px-4 py-3.5 text-sm text-sky-900 shadow-2xs">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-sky-600" />
          <div>
            <p className="font-bold">
              {isEn
                ? "Searching Facebook groups and filtering ready-to-buy posts..."
                : "กำลังสแกนหากลุ่ม Facebook และคัดกรองโพสต์ลูกค้าพร้อมซื้อ..."}
            </p>
            <p className="text-xs text-sky-700">
              {isEn
                ? "Please wait 5–10 seconds — do not close this tab."
                : "กรุณารอสักครู่ (ประมาณ 5–10 วินาที) อย่าเพิ่งปิดหน้านี้ครับ"}
            </p>
          </div>
        </div>
      )}

      {/* Live Scan Results Panel */}
      {latestScanReport && (
        <div className="space-y-4 rounded-2xl border border-sky-200 bg-sky-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-sky-700">
                {isEn ? (
                  <>
                    Latest Live Scan · Campaign &ldquo;
                    {latestScanReport.productName}&rdquo;
                  </>
                ) : (
                  <>
                    ผลสแกนเรดาร์สดล่าสุด · แคมเปญ &ldquo;
                    {latestScanReport.productName}&rdquo;
                  </>
                )}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>
                  {isEn
                    ? `Checked ${latestScanReport.fetchedCount} posts`
                    : `ดึงโพสต์จริง ${latestScanReport.fetchedCount} รายการ`}
                </span>
                <span>·</span>
                <strong className="text-emerald-700">
                  {isEn
                    ? `Saved ${latestScanReport.newLeadsSavedCount} new buyers`
                    : `บันทึกลูกค้าใหม่ ${latestScanReport.newLeadsSavedCount} รายการ`}
                </strong>
                <span>·</span>
                <span>
                  {isEn
                    ? `Skipped ${latestScanReport.duplicateSkippedCount} duplicates`
                    : `ข้ามโพสต์ซ้ำ ${latestScanReport.duplicateSkippedCount} รายการ`}
                </span>
                <span>·</span>
                <span>
                  {isEn
                    ? `Filtered ${latestScanReport.filteredNoiseCount} noise posts`
                    : `กรองสแปม/ไม่ตรงออก ${latestScanReport.filteredNoiseCount} รายการ`}
                </span>
                {latestScanReport.lineAlertReport &&
                  latestScanReport.lineAlertReport.sentCount > 0 && (
                    <>
                      <span>·</span>
                      <strong className="text-sky-700">
                        {isEn
                          ? `Sent ${latestScanReport.lineAlertReport.sentCount} alerts`
                          : `ส่งเข้า LINE แล้ว ${latestScanReport.lineAlertReport.sentCount} รายการ`}
                      </strong>
                    </>
                  )}
              </div>
              {latestScanReport.crawleeNote && (
                <p className="mt-1 text-[11px] text-amber-800">
                  {latestScanReport.crawleeNote}
                </p>
              )}
            </div>

            <Link
              href="/dashboard/leads"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Inbox className="h-3.5 w-3.5" />
              {isEn ? "Open Buyer Leads" : "เปิดถาดลูกค้าพร้อมซื้อ"}
            </Link>
          </div>

          {latestScanReport.newLeads.length > 0 && (
            <div className="grid gap-2.5">
              {latestScanReport.newLeads.slice(0, 4).map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-xl border border-slate-200/90 bg-white p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-700">
                      {lead.platform.toUpperCase()} ·{" "}
                      {lead.groupOrSourceName ??
                        (isEn ? "Public Group" : "โพสต์สาธารณะ")}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        getIntentBadgeMeta(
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
                  <p className="font-body mt-1.5 line-clamp-2 text-xs text-slate-800">
                    {lead.contentText}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px]">
                    <span className="line-clamp-1 text-slate-500">
                      {isEn ? "AI Summary:" : "AI สรุป:"} {lead.intentSummary}
                    </span>
                    <a
                      href={lead.postUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-bold text-sky-600 hover:underline"
                    >
                      {isEn ? "View Post" : "ดูโพสต์จริง"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Existing Saved Campaigns Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            {isEn
              ? `Your Saved Campaigns (${campaigns.length})`
              : `รายการแคมเปญของคุณ (${campaigns.length})`}
          </h2>
        </div>

        {loadingList ? (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-6 text-sm font-medium text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
            {isEn ? "Loading campaigns..." : "กำลังโหลดรายการแคมเปญ..."}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/70 p-6 text-center text-sm text-slate-500">
            {isEn
              ? "No campaigns saved yet — fill out the form below to create your first Page / Shop campaign."
              : "ยังไม่มีแคมเปญที่บันทึกไว้ กรอกฟอร์มด้านล่างเพื่อสร้างแคมเปญสินค้าแรกของคุณได้เลย"}
          </div>
        ) : (
          <div className="grid gap-3">
            {campaigns.map((item) => {
              const isScanning = scanningCampaignId === item.id;
              const isBusy =
                busyCampaignId === item.id || scanningCampaignId !== null;
              const isEditingThis = editingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white p-5 transition ${
                    isEditingThis
                      ? "border-sky-400 ring-2 ring-sky-100"
                      : "border-slate-200/90"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {item.productName}
                        </h3>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {item.category}
                        </span>
                        {item.radarEnabled ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {isEn
                              ? `24/7 Watch (Every ${item.pollIntervalMinutes}m)`
                              : `บอทเฝ้า 24 ชม. (ทุก ${item.pollIntervalMinutes} นาที)`}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            {isEn
                              ? "Manual Mode / Auto-Watch Off"
                              : "แคมเปญร่าง / ปิดบอทอัตโนมัติ"}
                          </span>
                        )}
                      </div>

                      <p className="font-body line-clamp-2 text-xs text-slate-600">
                        <strong className="text-slate-700">
                          {isEn ? "Key USPs:" : "จุดขาย:"}
                        </strong>{" "}
                        {item.uspHighlights}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.keywords.map((kw) => (
                          <span
                            key={kw}
                            className="rounded-md border border-sky-100 bg-sky-50/70 px-2 py-0.5 text-[11px] font-medium text-sky-800"
                          >
                            {kw}
                          </span>
                        ))}
                        {item.targetGroupUrls.length > 0 && (
                          <span className="rounded-md border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {isEn
                              ? `Watching ${item.targetGroupUrls.length} FB Groups`
                              : `เจาะลึก ${item.targetGroupUrls.length} กลุ่ม FB`}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          · {isEn ? "Alert tier:" : "แจ้งเตือนระดับ"}{" "}
                          {formatAlertTierLabel(item.minAlertScore, isEn)} ·{" "}
                          {isEn ? "Last scanned:" : "สแกนล่าสุด:"}{" "}
                          {formatLocalizedTimestamp(item.lastPolledAt, isEn)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleScanNow(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105 disabled:opacity-60"
                      >
                        {isScanning ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            {isEn ? "Searching..." : "กำลังสแกนโซเชียล..."}
                          </>
                        ) : (
                          <>
                            <Search className="h-3.5 w-3.5" />
                            {isEn ? "Search Now" : "สแกนหาลูกค้าทันที"}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleRadar(item)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                          item.radarEnabled
                            ? "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        {busyCampaignId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                        {item.radarEnabled
                          ? isEn
                            ? "Pause 24/7 Watch"
                            : "พักบอท 24 ชม."
                          : isEn
                            ? "Enable 24/7 Watch"
                            : "เปิดบอท 24 ชม."}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditing(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isEn ? "Edit" : "แก้ไข"}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteCampaign(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {busyCampaignId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        {isEn ? "Delete" : "ลบ"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Create / Edit Form */}
      <form
        ref={formRef}
        onSubmit={(e) => void submitCampaign(e)}
        className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEn
                ? editingId
                  ? "Edit Campaign Details"
                  : "Create New Page / Shop Campaign"
                : editingId
                  ? "แก้ไขข้อมูลแคมเปญสินค้า"
                  : "สร้างแคมเปญสินค้าใหม่"}
            </h2>
            <p className="text-xs text-slate-500">
              {editingId
                ? isEn
                  ? "Update keywords, USPs, or default reply tone for this campaign."
                  : "ปรับปรุงคำค้นหา จุดขาย หรือโทนข้อความของแคมเปญที่เลือก"
                : reachedMaxCampaigns
                  ? isEn
                    ? `You have used ${planLimits?.maxCampaigns}/${planLimits?.maxCampaigns} campaigns on your current plan. Edit an existing campaign above or upgrade to add more.`
                    : `คุณใช้โควตาแคมเปญครบ ${planLimits?.maxCampaigns}/${planLimits?.maxCampaigns} แคมเปญแล้ว สามารถกด "แก้ไข" แคมเปญด้านบน หรืออัปเกรดแพ็กเกจเพื่อเพิ่มแคมเปญ`
                  : isEn
                    ? "Fill in your product details so AI can accurately score buyer intent and draft tailored replies."
                    : "กรอกรายละเอียดแต่ละช่องเพื่อให้ AI วิเคราะห์เจตนาคนซื้อได้แม่นยำที่สุด"}
            </p>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetFormToNew}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
              {isEn ? "Cancel Edit" : "ยกเลิกการแก้ไข"}
            </button>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "1. Product / Brand Name *" : "1. ชื่อสินค้า / แบรนด์ *"}
            </label>
            <input
              required
              placeholder={
                isEn
                  ? "e.g. ClearSkin Dark-Spot Serum"
                  : "เช่น เซรั่มลดรอยสิว ClearSkin"
              }
              value={form.productName}
              onChange={(e) =>
                setForm({ ...form, productName: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "2. Business Category *" : "2. หมวดหมู่ธุรกิจ *"}
            </label>
            <input
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            {isEn
              ? "3. Key Selling Points & Pricing (USP Highlights) *"
              : "3. จุดขายหลักที่เหนือกว่าคู่แข่ง (USP Highlights) *"}
          </label>
          <textarea
            required
            rows={3}
            placeholder={
              isEn
                ? "e.g. 100% fragrance-free & alcohol-free, gentle on reactive skin, fades dark marks in 14 days, $28 per bottle"
                : "เช่น ไม่มีน้ำหอมและแอลกอฮอล์ ผิวแพ้ง่ายใช้ได้ไม่แสบ รอยดำจางใน 14 วัน ราคาขวดละ 490 บาท"
            }
            value={form.uspHighlights}
            onChange={(e) =>
              setForm({ ...form, uspHighlights: e.target.value })
            }
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            {isEn
              ? "4. Ideal Customer Persona & Common Questions (ICP) *"
              : "4. ลักษณะกลุ่มลูกค้าเป้าหมาย & ปัญหาที่เขามักโพสต์ถาม (ICP Persona) *"}
          </label>
          <textarea
            required
            rows={3}
            placeholder={
              isEn
                ? "e.g. Adults with sensitive acne-prone skin asking for gentle dark-spot serums that don't sting or cause breakouts"
                : "เช่น วัยรุ่นและวัยทำงานที่เป็นสิวซ้ำซาก ผิวระคายเคืองง่าย กำลังหาสกินแคร์กู้ผิวหรือบ่นว่าใช้ตัวอื่นแล้วแพ้"
            }
            value={form.icpPersona}
            onChange={(e) => setForm({ ...form, icpPersona: e.target.value })}
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn
                ? "5. Buyer Search Keywords (Comma-separated) *"
                : "5. คำค้นหาดักจับลูกค้า (Keywords — คั่นด้วยลูกน้ำ) *"}
            </label>
            <input
              required
              placeholder={
                isEn
                  ? "dark spot serum, sensitive skin serum, post acne redness"
                  : "แนะนำเซรั่ม, ลดรอยสิว, ผิวแพ้ง่ายใช้อะไรดี"
              }
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn
                ? "6. Negative Keywords to Exclude Noise"
                : "6. คำต้องห้ามเพื่อตัดโพสต์ขยะ (Negative Keywords)"}
            </label>
            <input
              value={form.negativeKeywords}
              onChange={(e) =>
                setForm({ ...form, negativeKeywords: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div
          className={`grid gap-5 ${isEn ? "md:grid-cols-2" : "md:grid-cols-3"}`}
        >
          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "7. Market Competitors" : "7. รายชื่อคู่แข่งในตลาด"}
            </label>
            <input
              placeholder={isEn ? "Brand A, Brand B" : "แบรนด์ A, แบรนด์ B"}
              value={form.competitors}
              onChange={(e) =>
                setForm({ ...form, competitors: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "8. Default AI Reply Tone" : "8. โทนคำตอบหลักของ AI"}
            </label>
            <select
              value={form.defaultTone}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultTone: e.target.value as
                    | "user_review"
                    | "expert_guru"
                    | "polite_admin",
                })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            >
              <option value="user_review">
                {isEn
                  ? "Natural Peer Review (Recommended)"
                  : "รีวิวผู้ใช้จริงเนียนๆ (แนะนำ)"}
              </option>
              <option value="expert_guru">
                {isEn
                  ? "Helpful Domain Expert"
                  : "กูรูผู้เชี่ยวชาญให้ความรู้"}
              </option>
              <option value="polite_admin">
                {isEn
                  ? "Friendly Brand / Shop Admin"
                  : "แอดมินร้านแนะนำสุภาพ"}
              </option>
            </select>
          </div>

          {!isEn && (
            <div>
              <label className="block text-sm font-bold text-slate-800">
                9. คำลงท้ายประจำแบรนด์
              </label>
              <select
                value={form.politeParticle}
                onChange={(e) =>
                  setForm({ ...form, politeParticle: e.target.value })
                }
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
              >
                <option value="ค่ะ">ค่ะ</option>
                <option value="ครับ">ครับ</option>
                <option value="นะค้า">นะค้า</option>
              </select>
            </div>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-sm font-bold text-slate-800">
              {isEn
                ? "9. Target Facebook Group URLs to Watch (*Public groups only)"
                : "10. ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอ (*เฉพาะกลุ่มเปิดสาธารณะเท่านั้น)"}
            </label>
            {deepGroupsLocked ? (
              <Link
                href="/dashboard/billing"
                className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                <Lock className="h-3 w-3" />
                {isEn
                  ? "Unlock on Pro Radar ($19/month)"
                  : "ปลดล็อกในแพ็กเกจ Pro Radar (฿590/เดือน)"}
              </Link>
            ) : (
              <span className="text-xs font-semibold text-sky-700">
                {isEn
                  ? `Up to ${planLimits?.maxDeepGroups} public groups`
                  : `ใส่ได้สูงสุด ${planLimits?.maxDeepGroups} กลุ่มเปิด`}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEn
              ? "By default, SellScout searches public Facebook communities automatically. Add specific group URLs here to monitor them directly (*Public Facebook Groups only)."
              : "ค่าเริ่มต้นระบบจะค้นหาโพสต์สาธารณะทั่ว Facebook ให้อัตโนมัติ และหากระบุลิงก์กลุ่ม ระบบจะเฝ้ารอโพสต์ใหม่ในกลุ่มนั้นโดยตรง (*รองรับเฉพาะกลุ่มเปิดสาธารณะ Public Group เท่านั้น)"}
          </p>
          <textarea
            rows={2}
            disabled={deepGroupsLocked && form.targetGroupUrls.trim() === ""}
            placeholder={
              deepGroupsLocked
                ? isEn
                  ? "Target public Facebook group monitoring is available on Pro Radar ($19/mo) and Page & Business ($59/mo)"
                  : "ฟีเจอร์ใส่ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอ (*เฉพาะกลุ่มเปิด) เปิดให้ในแพ็กเกจ Pro Radar (฿590) และ Page & Business (฿1,990)"
                : isEn
                  ? "e.g. https://www.facebook.com/groups/skincarecommunity (1 URL per line)"
                  : "เช่น https://www.facebook.com/groups/skincarethailand (บรรทัดละ 1 ลิงก์)"
            }
            value={form.targetGroupUrls}
            onChange={(e) =>
              setForm({ ...form, targetGroupUrls: e.target.value })
            }
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
          />
        </div>

        <div className="grid gap-5 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-slate-800">
              {isEn
                ? "10. Contact CTA Appended to Replies (Optional)"
                : "11. ช่องทางติดต่อท้ายข้อความ (เลือกใส่หรือไม่ใส่ก็ได้)"}
            </label>
            <input
              placeholder={
                isEn
                  ? "e.g. DM ClearSkin Official or visit clearskin.example"
                  : "เช่น พิกัดเพจ ClearSkin Official หรือ LINE @clearskin"
              }
              value={form.contactCtaText}
              onChange={(e) =>
                setForm({ ...form, contactCtaText: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "11. Instant Alert Threshold" : "12. แจ้งเตือนเข้า LINE"}
            </label>
            <select
              value={
                form.minAlertScore >= 85
                  ? 85
                  : form.minAlertScore >= 70
                    ? 70
                    : 55
              }
              onChange={(e) =>
                setForm({
                  ...form,
                  minAlertScore: Number(e.target.value) || 70,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            >
              <option value={85}>
                {isEn ? '"Very High" only' : 'เฉพาะ "สูงมาก"'}
              </option>
              <option value={70}>
                {isEn ? '"High" & above' : 'ระดับ "สูง" ขึ้นไป'}
              </option>
              <option value={55}>
                {isEn ? '"Medium" & above' : 'ระดับ "กลาง" ขึ้นไป'}
              </option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "12. Max Post Age" : "13. ช่วงเวลาของโพสต์"}
            </label>
            <select
              value={form.maxPostAgeDays}
              onChange={(e) =>
                setForm({
                  ...form,
                  maxPostAgeDays: Number(e.target.value) || 30,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            >
              <option value={7}>
                {isEn ? "Within 7 days" : "ไม่เกิน 7 วัน"}
              </option>
              <option value={14}>
                {isEn ? "Within 14 days" : "ไม่เกิน 14 วัน"}
              </option>
              <option value={30}>
                {isEn
                  ? "Within 1 month (Recommended)"
                  : "ไม่เกิน 1 เดือน (แนะนำ)"}
              </option>
              <option value={90}>
                {isEn ? "Within 3 months" : "ไม่เกิน 3 เดือน"}
              </option>
              <option value={3650}>
                {isEn ? "Any time" : "ไม่จำกัดเวลา"}
              </option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            {isEn ? (
              <>
                Sends instant alerts when buyer intent is{" "}
                <strong>{formatAlertTierLabel(form.minAlertScore, true)}</strong>
              </>
            ) : (
              <>
                แจ้งเตือนเข้า LINE ทันทีเมื่อพบโพสต์ที่มีโอกาสซื้อระดับ{" "}
                <strong>{formatAlertTierLabel(form.minAlertScore, false)}</strong>
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            {!editingId && planLimits && !planLimits.canEnableAutoRadar && (
              <button
                type="button"
                disabled={submitting}
                onClick={(e) =>
                  void submitCampaign(e as unknown as React.FormEvent, true)
                }
                className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                {isEn
                  ? "Enable 24/7 Watch (Upgrade)"
                  : "เปิดบอทเฝ้า 24 ชม. (ต้องอัปเกรด)"}
              </button>
            )}

            <button
              type="submit"
              disabled={submitting || reachedMaxCampaigns}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {submitting
                ? isEn
                  ? "Saving..."
                  : "กำลังบันทึก..."
                : editingId
                  ? isEn
                    ? "Save Campaign Changes"
                    : "บันทึกการแก้ไขแคมเปญ"
                  : planLimits?.canEnableAutoRadar
                    ? isEn
                      ? "Save & Start 24/7 Watch"
                      : "บันทึกและเปิดเรดาร์เฝ้า 24 ชม."
                    : isEn
                      ? "Save Campaign (Manual Search)"
                      : "บันทึกข้อมูลแคมเปญ (โหมดร่าง)"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
