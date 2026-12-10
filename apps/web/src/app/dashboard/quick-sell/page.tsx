"use client";

import { useLocale } from "@/components/LocaleProvider";
import { formatIntentTierLabel } from "@/lib/i18n";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  Lock,
  Power,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Tag,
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
  keywords: string[];
  negativeKeywords?: string[];
  targetGroupUrls?: string[];
  politeParticle: string;
  contactCtaText: string | null;
  radarEnabled: boolean;
  pollIntervalMinutes: number;
  maxPostAgeDays?: number;
  lastPolledAt: string | null;
}

interface PlanLimitsInfo {
  effectiveTier: "free_trial" | "personal" | "pro" | "agency";
  planLabelTh: string;
  planLabelEn?: string;
  canEnableAutoRadar: boolean;
  canLineAlert?: boolean;
  canDraftReplies?: boolean;
  maxCampaigns: number;
  maxDeepGroups?: number;
  pollIntervalMinutes: number;
  searchLimitPerWindow?: number | null;
  searchWindowHours?: number;
  windowSearchesRemaining?: number | null;
  windowResetAt?: string | null;
  maxProductSwitches: number | null;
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

function getQuickSellIntentBadge(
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

interface CampaignScanReport {
  campaignId: string;
  productName: string;
  canDraftReplies?: boolean;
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
  windowSearchesRemaining?: number | null;
  windowResetAt?: string | null;
}

const ITEM_TYPES = [
  "ของมือสองทั่วไป",
  "นาฬิกา",
  "รถยนต์ / มอเตอร์ไซค์",
  "กระเป๋าแบรนด์เนม",
  "มือถือ / กล้อง",
  "คอนโด / บ้าน",
] as const;

const ITEM_TYPE_LABELS_EN: Record<(typeof ITEM_TYPES)[number], string> = {
  ของมือสองทั่วไป: "General Pre-Owned",
  นาฬิกา: "Luxury Watches",
  "รถยนต์ / มอเตอร์ไซค์": "Cars / Motorcycles",
  กระเป๋าแบรนด์เนม: "Designer Bags",
  "มือถือ / กล้อง": "Phones / Cameras",
  "คอนโด / บ้าน": "Real Estate",
};

const DEFAULT_NEGATIVE_KEYWORDS = "รับตัวแทน, ผ่อนไปใช้ไป, รับจำนำ";
const DEFAULT_NEGATIVE_KEYWORDS_EN = "replica, stolen, for parts";

const UPGRADE_ERROR_CODES = new Set([
  "UPGRADE_REQUIRED",
  "QUOTA_EXHAUSTED",
  "SEARCH_WINDOW_LIMIT_REACHED",
  "DEEP_GROUPS_NOT_ALLOWED",
  "DEEP_GROUPS_LIMIT_EXCEEDED",
  "MAX_CAMPAIGNS_REACHED",
  "PRODUCT_SWITCH_LIMIT_REACHED",
]);

/**
 * Automatically builds high-recall buyer keywords from a plain item name
 * so individual sellers can search immediately, while still allowing optional extra filter keywords.
 */
function buildQuickSellKeywords(rawItemName: string): string[] {
  const parts = rawItemName
    .split(",")
    .map((s) =>
      s
        .trim()
        .replace(/^(?:ขาย|ปล่อยต่อ|ปล่อย|ส่งต่อ|sell|selling)\s+/i, "")
        .trim(),
    )
    .filter(Boolean);

  const keywords = new Set<string>();
  for (const part of parts) {
    keywords.add(part);
    const tokens = part
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !/^\d{4}$/.test(t) && !/^(มือหนึ่ง|มือสอง)$/i.test(t));
    if (tokens.length >= 2) {
      // Keep multi-word brand+model bigram (e.g. "Honda Civic", "iPhone 15", "Rolex Submariner")
      // instead of exploding to bare "Honda" which matches motorcycles & other models
      keywords.add(tokens.slice(0, 2).join(" "));
    } else if (tokens.length === 1 && tokens[0]!.length >= 3) {
      keywords.add(tokens[0]!);
    }
  }

  return Array.from(keywords).slice(0, 5);
}

function formatLocalizedTime(
  iso: string | null | undefined,
  isEn: boolean,
): string {
  if (!iso) return isEn ? "Never searched" : "ยังไม่เคยค้นหา";
  try {
    return new Date(iso).toLocaleString(isEn ? "en-US" : "th-TH", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return isEn ? "Just now" : "เพิ่งค้นหา";
  }
}

function formatResetClock(
  iso: string | null | undefined,
  isEn: boolean,
): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleTimeString(isEn ? "en-US" : "th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return null;
  }
}

export default function QuickSellPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";
  const formRef = useRef<HTMLFormElement | null>(null);

  const [items, setItems] = useState<CampaignRecord[]>([]);
  const [planLimits, setPlanLimits] = useState<PlanLimitsInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemType, setItemType] = useState<string>(ITEM_TYPES[0]);
  const [itemName, setItemName] = useState("");
  const [itemConditionAndPrice, setItemConditionAndPrice] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [politeParticle, setPoliteParticle] = useState("ครับ");
  const [maxPostAgeDays, setMaxPostAgeDays] = useState<number>(30);

  // Optional search filtering fields for individual sellers
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [extraKeywords, setExtraKeywords] = useState("");
  const [negativeKeywordsText, setNegativeKeywordsText] = useState(
    isEn ? DEFAULT_NEGATIVE_KEYWORDS_EN : DEFAULT_NEGATIVE_KEYWORDS,
  );

  useEffect(() => {
    setNegativeKeywordsText((prev) => {
      if (isEn && prev === DEFAULT_NEGATIVE_KEYWORDS) {
        return DEFAULT_NEGATIVE_KEYWORDS_EN;
      }
      if (!isEn && prev === DEFAULT_NEGATIVE_KEYWORDS_EN) {
        return DEFAULT_NEGATIVE_KEYWORDS;
      }
      return prev;
    });
  }, [isEn]);
  const [targetGroupUrlsText, setTargetGroupUrlsText] = useState("");

  const [submittingAndScanning, setSubmittingAndScanning] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);

  const [scanReport, setScanReport] = useState<CampaignScanReport | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    message: string;
    needsUpgrade: boolean;
  } | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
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
          message: data.error ?? "ไม่สามารถโหลดข้อมูลรายการขายได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
      } else {
        setItems(data.campaigns ?? []);
        setPlanLimits(data.planLimits ?? null);
      }
    } catch {
      setErrorState({
        message: "เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  function resetForm() {
    setEditingId(null);
    setItemType(ITEM_TYPES[0]);
    setItemName("");
    setItemConditionAndPrice("");
    setContactInfo("");
    setPoliteParticle("ครับ");
    setMaxPostAgeDays(30);
    setExtraKeywords("");
    setNegativeKeywordsText(DEFAULT_NEGATIVE_KEYWORDS);
    setTargetGroupUrlsText("");
    setShowAdvancedFilters(false);
    setErrorState(null);
  }

  function startSwitchOrEdit(record: CampaignRecord) {
    setEditingId(record.id);
    setStatusMessage(null);
    setErrorState(null);

    const matchedType = ITEM_TYPES.find((t) => record.category.includes(t));
    setItemType(matchedType ?? ITEM_TYPES[0]);
    setItemName(record.productName);
    setItemConditionAndPrice(record.uspHighlights);
    setContactInfo(record.contactCtaText ?? "");
    setPoliteParticle(record.politeParticle || "ครับ");
    setMaxPostAgeDays(record.maxPostAgeDays ?? 30);

    const autoSet = new Set(
      buildQuickSellKeywords(record.productName).map((k) => k.toLowerCase()),
    );
    const customKws = (record.keywords ?? []).filter(
      (k) => !autoSet.has(k.toLowerCase()),
    );
    setExtraKeywords(customKws.join(", "));

    const negJoined = (record.negativeKeywords ?? []).join(", ");
    setNegativeKeywordsText(negJoined || DEFAULT_NEGATIVE_KEYWORDS);

    const groupsJoined = (record.targetGroupUrls ?? []).join("\n");
    setTargetGroupUrlsText(groupsJoined);

    if (
      customKws.length > 0 ||
      groupsJoined.length > 0 ||
      (negJoined && negJoined !== DEFAULT_NEGATIVE_KEYWORDS)
    ) {
      setShowAdvancedFilters(true);
    }

    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function runScanForCampaign(campaignId: string, labelName: string) {
    setScanningId(campaignId);
    try {
      const scanRes = await fetch(`/api/campaigns/${campaignId}/scan`, {
        method: "POST",
      });
      const scanData = (await scanRes.json()) as {
        ok?: boolean;
        report?: CampaignScanReport;
        message?: string;
        error?: string;
        code?: string;
      };

      if (!scanRes.ok || !scanData.ok || !scanData.report) {
        setErrorState({
          message:
            scanData.error ??
            `บันทึกรายการ "${labelName}" แล้ว แต่ยังค้นหาโพสต์ไม่ได้ในขณะนี้`,
          needsUpgrade: UPGRADE_ERROR_CODES.has(scanData.code ?? ""),
        });
        await loadItems();
        return;
      }

      setScanReport(scanData.report);
      const hasReplies = Boolean(scanData.report.canDraftReplies);
      setStatusMessage(
        scanData.report.newLeadsSavedCount > 0
          ? hasReplies
            ? `พบโพสต์คนกำลังตามหา "${labelName}" ใหม่ ${scanData.report.newLeadsSavedCount} รายการ! กดคัดลอกข้อความด้านล่างไปตอบคอมเมนต์ได้เลย`
            : `พบโพสต์คนกำลังตามหา "${labelName}" ใหม่ ${scanData.report.newLeadsSavedCount} รายการ! กดปุ่มเปิดโพสต์ด้านล่างเพื่อไปคอมเมนต์หรือทักคนซื้อได้ทันที`
          : `ค้นหาโพสต์ "${labelName}" เรียบร้อยแล้ว (ตรวจสอบโพสต์จริง ${scanData.report.fetchedCount} รายการ · ยังไม่มีโพสต์ใหม่เพิ่มจากรอบก่อน)`,
      );
      await loadItems();
    } finally {
      setScanningId(null);
    }
  }

  async function handleSaveAndScan(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = itemName.trim();
    const cleanDetails = itemConditionAndPrice.trim();
    if (!cleanName || !cleanDetails) return;

    setSubmittingAndScanning(true);
    setStatusMessage(null);
    setErrorState(null);

    const autoKeywords = buildQuickSellKeywords(cleanName);
    const parsedExtraKeywords = extraKeywords
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const mergedKeywords = Array.from(
      new Set([
        ...(autoKeywords.length > 0 ? autoKeywords : [cleanName]),
        ...parsedExtraKeywords,
      ]),
    );

    const parsedNegativeKeywords = negativeKeywordsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedGroupUrls = targetGroupUrlsText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      productName: cleanName,
      category: `ขายในนามบุคคล · ${itemType}`,
      uspHighlights: cleanDetails,
      icpPersona: `ผู้ที่กำลังโพสต์ตามหา ตั้งรับ หรือขอคำแนะนำซื้อ ${cleanName}`,
      competitors: [],
      keywords: mergedKeywords,
      negativeKeywords: parsedNegativeKeywords,
      targetGroupUrls: parsedGroupUrls,
      defaultTone: "polite_admin" as const,
      politeParticle,
      contactCtaText: contactInfo.trim(),
      minAlertScore: 70,
      maxPostAgeDays,
      ...(editingId
        ? {}
        : { radarEnabled: Boolean(planLimits?.canEnableAutoRadar) }),
    };

    try {
      const endpoint = editingId
        ? `/api/campaigns/${editingId}`
        : "/api/campaigns";
      const method = editingId ? "PATCH" : "POST";

      const saveRes = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const saveData = (await saveRes.json()) as {
        ok?: boolean;
        campaign?: CampaignRecord;
        planLimits?: PlanLimitsInfo;
        error?: string;
        code?: string;
      };

      if (!saveRes.ok || !saveData.ok || !saveData.campaign) {
        setErrorState({
          message: saveData.error ?? "ไม่สามารถบันทึกรายการสินค้าได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(saveData.code ?? ""),
        });
        return;
      }

      if (saveData.planLimits) {
        setPlanLimits(saveData.planLimits);
      }

      const targetId = saveData.campaign.id;
      const savedName = saveData.campaign.productName;
      resetForm();
      await loadItems();

      // Immediately search live social posts right after saving!
      await runScanForCampaign(targetId, savedName);
    } catch {
      setErrorState({
        message: "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
        needsUpgrade: false,
      });
    } finally {
      setSubmittingAndScanning(false);
    }
  }

  async function handleToggleAutoBot(record: CampaignRecord) {
    setBusyId(record.id);
    setStatusMessage(null);
    setErrorState(null);

    try {
      const res = await fetch(`/api/campaigns/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ radarEnabled: !record.radarEnabled }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message:
            data.error ?? "ไม่สามารถเปลี่ยนสถานะระบบเฝ้ารอโพสต์อัตโนมัติได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      setStatusMessage(
        !record.radarEnabled
          ? `เปิดระบบเฝ้ารอโพสต์ "${record.productName}" ทุก ${record.pollIntervalMinutes} นาที พร้อมแจ้งเตือนทาง LINE แล้ว`
          : `พักระบบเฝ้ารอโพสต์อัตโนมัติของ "${record.productName}" ชั่วคราวแล้ว`,
      );
      await loadItems();
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(record: CampaignRecord) {
    const note =
      planLimits?.effectiveTier === "personal"
        ? "\n(การลบในแพ็กเกจ Starter Search จะนับเป็นการใช้สิทธิ์สลับเปลี่ยนสินค้า 1 ครั้ง)"
        : "";
    if (!window.confirm(`ลบรายการ "${record.productName}" หรือไม่?${note}`)) {
      return;
    }

    setBusyId(record.id);
    setStatusMessage(null);
    setErrorState(null);

    try {
      const res = await fetch(`/api/campaigns/${record.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.ok) {
        setErrorState({
          message: data.error ?? "ไม่สามารถลบรายการได้",
          needsUpgrade: UPGRADE_ERROR_CODES.has(data.code ?? ""),
        });
        return;
      }

      if (editingId === record.id) resetForm();
      setStatusMessage(`ลบรายการ "${record.productName}" เรียบร้อยแล้ว`);
      await loadItems();
    } finally {
      setBusyId(null);
    }
  }

  function handleCopyReply(leadId: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopiedLeadId(leadId);
    setTimeout(() => setCopiedLeadId(null), 2000);
  }

  const deepGroupsLocked = (planLimits?.maxDeepGroups ?? 0) === 0;
  const quotaFullForNew =
    !editingId && planLimits !== null && items.length >= planLimits.maxCampaigns;
  const resetClockLabel = formatResetClock(planLimits?.windowResetAt, isEn);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header tailored for Selling as an Individual */}
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
          <Tag className="h-3.5 w-3.5" />
          {isEn
            ? "Sell as Individual · Personal Account / Broker / Direct Owner"
            : "ขายในนามบุคคล · เฟซบุ๊กส่วนตัว / นายหน้า / เจ้าของขายเอง"}
        </div>
        <h1 className="mt-2 text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          {isEn
            ? "Sell as Individual — Find & Watch Active Buyers"
            : "ขายในนามบุคคล — ค้นหาและเฝ้าโพสต์คนต้องการซื้อ"}
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          {isEn
            ? "Fill in 3 quick fields to search for active buyers immediately, or expand optional filters for custom keywords, negative keywords, and public Facebook group URLs."
            : "กรอกข้อมูลสินค้าหลักเพียง 3 ช่องเพื่อค้นหาโพสต์คนตามหาซื้อทันที และสามารถเปิดระบุคำกรองค้นหาเพิ่มเติมหรือลิงก์กลุ่ม Facebook (*เฉพาะกลุ่มเปิด) ได้ตามต้องการ"}
        </p>
      </div>

      {/* Compact Quota & Package Status Bar */}
      {planLimits && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs shadow-2xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-teal-50 px-2.5 py-1 font-bold text-teal-800">
              {isEn
                ? (planLimits.planLabelEn ?? planLimits.planLabelTh)
                : planLimits.planLabelTh}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              {isEn
                ? `Saved items: ${items.length} / ${planLimits.maxCampaigns}`
                : `สินค้าที่ติดตาม: ${items.length} / ${planLimits.maxCampaigns} ชิ้น`}
            </span>

            {planLimits.searchLimitPerWindow != null && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
                <Clock className="h-3.5 w-3.5 text-sky-600" />
                {isEn
                  ? `${planLimits.searchWindowHours ?? 5}h search quota:`
                  : `โควตาค้นหารอบ ${planLimits.searchWindowHours ?? 5} ชม.: เหลือ`}{" "}
                <strong>
                  {planLimits.windowSearchesRemaining ??
                    planLimits.searchLimitPerWindow}
                </strong>{" "}
                / {planLimits.searchLimitPerWindow}{" "}
                {isEn ? "left" : "ครั้ง"}
                {resetClockLabel
                  ? isEn
                    ? ` (resets ${resetClockLabel})`
                    : ` (รีเซ็ต ${resetClockLabel} น.)`
                  : ""}
              </span>
            )}

            {planLimits.effectiveTier === "personal" &&
              planLimits.maxProductSwitches !== null && (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                  {isEn
                    ? `Switches left: ${planLimits.productSwitchesRemaining} / ${planLimits.maxProductSwitches}`
                    : `สลับสินค้าได้อีก ${planLimits.productSwitchesRemaining} / ${planLimits.maxProductSwitches} ครั้ง`}
                </span>
              )}
          </div>

          {!planLimits.canEnableAutoRadar && (
            <Link
              href="/dashboard/billing"
              className="inline-flex items-center gap-1 font-bold text-teal-700 hover:text-teal-800"
            >
              {isEn
                ? "Upgrade to Pro Radar ($19/mo) for 24/7 Watch + AI Replies"
                : planLimits.effectiveTier === "personal"
                  ? "อัปเกรด Pro Radar (฿590) เฝ้าโพสต์ + แจ้งเตือน LINE + AI ร่างตอบ"
                  : "ดูแพ็กเกจเริ่มต้น (฿199) / Pro Radar (฿590)"}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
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

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {statusMessage}
        </div>
      )}

      {(submittingAndScanning || scanningId !== null) && (
        <div className="flex items-center gap-3 rounded-2xl border border-teal-200 bg-teal-50/90 px-4 py-3.5 text-sm text-teal-900 shadow-2xs">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-teal-600" />
          <div>
            <p className="font-bold">
              {isEn
                ? "Searching Facebook groups and filtering ready-to-buy posts..."
                : "กำลังค้นหากลุ่ม Facebook และคัดกรองโพสต์ผู้ที่ต้องการซื้อ..."}
            </p>
            <p className="text-xs text-teal-700">
              {isEn
                ? "Please wait 5–10 seconds — do not close this tab."
                : "กรุณารอสักครู่ (ประมาณ 5–10 วินาที) อย่าเพิ่งปิดหน้านี้ครับ"}
            </p>
          </div>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-6 text-sm font-medium text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
          {isEn
            ? "Loading your saved items..."
            : "กำลังโหลดรายการสินค้าของคุณ..."}
        </div>
      )}

      {/* Active Item(s) Currently Saved */}
      {!loading && items.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800">
            {isEn
              ? `Your Saved Items (${items.length})`
              : `รายการสินค้าของคุณ (${items.length})`}
          </h2>

          <div className="grid gap-3">
            {items.map((item) => {
              const isScanning = scanningId === item.id;
              const isBusy =
                busyId === item.id ||
                scanningId !== null ||
                submittingAndScanning;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border bg-white p-5 shadow-2xs transition ${
                    editingId === item.id
                      ? "border-teal-500 ring-2 ring-teal-100"
                      : "border-slate-200/90"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {item.productName}
                        </h3>
                        {item.radarEnabled ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {isEn
                              ? `Watching every ${item.pollIntervalMinutes}m + Alerts`
                              : `เฝ้ารอโพสต์ทุก ${item.pollIntervalMinutes} นาที + แจ้งเตือน LINE`}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            {isEn ? "Manual Search Mode" : "โหมดกดค้นหาเอง"}
                          </span>
                        )}
                        {(item.targetGroupUrls?.length ?? 0) > 0 && (
                          <span className="rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                            {isEn
                              ? `Watching ${item.targetGroupUrls?.length} Public FB Groups`
                              : `เฝ้า ${item.targetGroupUrls?.length} กลุ่มเปิด FB`}
                          </span>
                        )}
                      </div>
                      <p className="font-body text-xs text-slate-600">
                        {item.uspHighlights}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {isEn ? "Last searched:" : "ค้นหาล่าสุด:"}{" "}
                        {formatLocalizedTime(item.lastPolledAt, isEn)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void runScanForCampaign(item.id, item.productName)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-teal-700 disabled:opacity-60"
                      >
                        {isScanning ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            {isEn ? "Searching..." : "กำลังค้นหาโพสต์..."}
                          </>
                        ) : (
                          <>
                            <Search className="h-3.5 w-3.5" />
                            {isEn ? "Search Buyers Now" : "กดค้นหาคนซื้อตอนนี้"}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startSwitchOrEdit(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {planLimits?.maxCampaigns === 1 ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5" />
                            {isEn ? "Edit / Switch Item" : "แก้ไข / สลับสินค้า"}
                          </>
                        ) : (
                          <>
                            <Edit3 className="h-3.5 w-3.5" />
                            {isEn ? "Edit / Filters" : "แก้ไข / ตัวกรอง"}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleAutoBot(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {busyId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : !planLimits?.canEnableAutoRadar &&
                          !item.radarEnabled ? (
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                        ) : (
                          <Power className="h-3.5 w-3.5" />
                        )}
                        {item.radarEnabled
                          ? isEn
                            ? "Pause Watch"
                            : "พักการเฝ้าโพสต์"
                          : isEn
                            ? "24/7 Watch + Alerts"
                            : "เฝ้าโพสต์ + แจ้งเตือน LINE"}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title={
                          isEn ? "Sold / Delete item" : "ขายออกแล้ว / ลบรายการ"
                        }
                      >
                        {busyId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Instant Discovered Buyers on the same page */}
      {scanReport && (
        <section className="space-y-3 rounded-3xl border border-teal-200 bg-teal-50/50 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {isEn ? (
                  <>
                    Active Buyer Posts for &ldquo;{scanReport.productName}
                    &rdquo;
                  </>
                ) : (
                  <>
                    โพสต์ผู้ที่กำลังต้องการซื้อ &ldquo;{scanReport.productName}
                    &rdquo;
                  </>
                )}
              </h2>
              <p className="text-xs text-slate-600">
                {isEn
                  ? `Checked ${scanReport.fetchedCount} posts · New qualified buyers: `
                  : `ตรวจพบโพสต์ที่เกี่ยวข้อง ${scanReport.fetchedCount} รายการ · คัดผู้ซื้อรายใหม่ `}
                <strong className="text-teal-800">
                  {isEn
                    ? `${scanReport.newLeadsSavedCount} leads`
                    : `${scanReport.newLeadsSavedCount} รายการ`}
                </strong>
                {scanReport.lineAlertReport &&
                  scanReport.lineAlertReport.sentCount > 0 && (
                    <span className="ml-2 font-bold text-emerald-700">
                      {isEn
                        ? `· Sent ${scanReport.lineAlertReport.sentCount} instant alerts`
                        : `· แจ้งเตือนเข้า LINE แล้ว ${scanReport.lineAlertReport.sentCount} รายการ`}
                    </span>
                  )}
              </p>
            </div>
            <Link
              href="/dashboard/leads"
              className="text-xs font-bold text-teal-700 hover:underline"
            >
              {isEn
                ? "View full history in Buyer Leads →"
                : "ดูประวัติทั้งหมดในรายชื่อคนอยากซื้อ →"}
            </Link>
          </div>

          {scanReport.newLeads.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs text-slate-600">
              {isEn ? (
                <>
                  No brand-new buyer posts since your last check. View
                  previously saved buyer posts anytime in{" "}
                  <Link
                    href="/dashboard/leads"
                    className="font-bold text-teal-700 underline"
                  >
                    Buyer Leads
                  </Link>
                  .
                </>
              ) : (
                <>
                  รอบนี้ยังไม่มีโพสต์ใหม่เพิ่มจากที่เคยบันทึกไว้แล้ว สามารถเปิดดูโพสต์ที่พบก่อนหน้าได้ที่หน้า{" "}
                  <Link
                    href="/dashboard/leads"
                    className="font-bold text-teal-700 underline"
                  >
                    รายชื่อคนอยากซื้อ
                  </Link>{" "}
                  ได้เลยครับ
                </>
              )}
            </div>
          ) : (
            <div className="grid gap-3">
              {scanReport.newLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-700">
                      {lead.platform.toUpperCase()} ·{" "}
                      {lead.groupOrSourceName ??
                        (isEn ? "Public Group" : "โพสต์สาธารณะ")}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-bold ${
                        getQuickSellIntentBadge(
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

                  <p className="font-body text-sm leading-relaxed text-slate-900">
                    &ldquo;{lead.contentText}&rdquo;
                  </p>

                  {lead.defaultReply ? (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                      <p className="text-[11px] font-bold text-slate-500">
                        {isEn
                          ? "AI Drafted Comment Reply:"
                          : "ข้อความตอบคอมเมนต์ที่ AI ร่างให้:"}
                      </p>
                      <p className="font-body mt-1 text-xs leading-relaxed text-slate-800">
                        {lead.defaultReply}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyReply(lead.id, lead.defaultReply ?? "")
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          {copiedLeadId === lead.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              {isEn ? "Copied!" : "คัดลอกแล้ว!"}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {isEn ? "Copy Reply" : "คัดลอกข้อความตอบคอมเมนต์"}
                            </>
                          )}
                        </button>

                        <a
                          href={lead.postUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          {isEn ? "Open Post to Reply" : "เปิดโพสต์ไปทักคนซื้อ"}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
                      <Link
                        href="/dashboard/billing"
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-teal-700"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          {isEn ? (
                            <>
                              Unlock AI reply drafting + 24/7 group watching on{" "}
                              <strong className="text-teal-700">
                                Pro Radar ($19/month)
                              </strong>
                            </>
                          ) : (
                            <>
                              ปลดล็อก AI ร่างตอบคอมเมนต์ + เฝ้ารอโพสต์แจ้งเตือนทาง LINE ในแพ็กเกจ{" "}
                              <strong className="text-teal-700">
                                Pro Radar (฿590/เดือน)
                              </strong>
                            </>
                          )}
                        </span>
                      </Link>

                      <a
                        href={lead.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        {isEn ? "Open Post to Reply" : "เปิดโพสต์ไปทักคนซื้อ"}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Individual Seller Form: 3 Fast Fields + Optional Search Filter Drawer */}
      <form
        ref={formRef}
        onSubmit={(e) => void handleSaveAndScan(e)}
        className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEn
                ? editingId
                  ? "Edit Item / Customize Search Filters"
                  : "Product Details (Individual Seller)"
                : editingId
                  ? "แก้ไขรายละเอียด / ปรับตัวกรองการค้นหา"
                  : "ข้อมูลสินค้าที่ต้องการขายในนามบุคคล"}
            </h2>
            <p className="text-xs text-slate-500">
              {quotaFullForNew
                ? isEn
                  ? `You have reached your ${planLimits?.maxCampaigns}-item limit on your current plan. Click "Edit / Switch Item" above to swap products.`
                  : `คุณบันทึกรายการครบ ${planLimits?.maxCampaigns} ชิ้นตามสิทธิ์ปัจจุบันแล้ว กดปุ่ม "แก้ไข / สลับสินค้า" ด้านบนเพื่อเปลี่ยนของที่จะขายได้เลย`
                : isEn
                  ? "Buyer-intent keywords are generated automatically, or expand Optional Search Filters below."
                  : "ระบบสร้างคำค้นหาคนตั้งรับซื้อให้อัตโนมัติ หรือกดเปิดตั้งค่าตัวกรองค้นหาเพิ่มเติมด้านล่างได้"}
            </p>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
              {isEn ? "Cancel" : "ยกเลิก"}
            </button>
          )}
        </div>

        {/* Optional Quick Category Chips */}
        <div>
          <span className="block text-xs font-semibold text-slate-500">
            {isEn ? "Item Category:" : "หมวดหมู่สินค้า:"}
          </span>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ITEM_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setItemType(type)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  itemType === type
                    ? "bg-teal-600 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {isEn ? ITEM_TYPE_LABELS_EN[type] : type}
              </button>
            ))}
          </div>
        </div>

        {/* Field 1 */}
        <div>
          <label className="block text-sm font-bold text-slate-800">
            {isEn
              ? "1. Item You Want to Sell (Brand / Model) *"
              : "1. ชื่อสินค้าที่ต้องการขาย (ยี่ห้อ / รุ่น) *"}
          </label>
          <input
            required
            disabled={quotaFullForNew}
            placeholder={
              isEn
                ? "e.g. Rolex Submariner, Honda Civic, Celine Ava Bag, iPhone 16 Pro"
                : "เช่น Rolex Submariner, Honda Civic FE, กระเป๋า Celine Ava, iPhone 16 Pro"
            }
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
          />
        </div>

        {/* Field 2 */}
        <div>
          <label className="block text-sm font-bold text-slate-800">
            {isEn
              ? "2. Condition, Price & Key Highlights *"
              : "2. สภาพสินค้า ราคา และรายละเอียดสำคัญ *"}
          </label>
          <textarea
            required
            rows={2}
            disabled={quotaFullForNew}
            placeholder={
              isEn
                ? "e.g. Mint 98% condition, full box & papers, local meetup or insured shipping, asking $9,800 OBO"
                : "เช่น สภาพสวย 98% อุปกรณ์ครบ นัดรับได้ใน กทม. ราคา 38,500 บาท ต่อรองได้"
            }
            value={itemConditionAndPrice}
            onChange={(e) => setItemConditionAndPrice(e.target.value)}
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
          />
        </div>

        {/* Field 3 + Post Age Range */}
        <div
          className={`grid gap-4 ${isEn ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}
        >
          <div className="sm:col-span-2">
            <label className="block text-sm font-bold text-slate-800">
              {isEn
                ? "3. How Buyers Can Reach You (Optional)"
                : "3. ช่องทางติดต่อกลับ (เว้นว่างได้)"}
            </label>
            <input
              disabled={quotaFullForNew}
              placeholder={
                isEn
                  ? "e.g. Feel free to DM me on Facebook Messenger"
                  : "เช่น ทักแชทเฟซได้เลย หรือ LINE ID: myline"
              }
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
            />
          </div>

          {!isEn && (
            <div>
              <label className="block text-sm font-bold text-slate-800">
                คำลงท้าย
              </label>
              <select
                disabled={quotaFullForNew}
                value={politeParticle}
                onChange={(e) => setPoliteParticle(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
              >
                <option value="ครับ">ครับ</option>
                <option value="ค่ะ">ค่ะ</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-800">
              {isEn ? "Max Post Age" : "ช่วงเวลาของโพสต์"}
            </label>
            <select
              disabled={quotaFullForNew}
              value={maxPostAgeDays}
              onChange={(e) => setMaxPostAgeDays(Number(e.target.value) || 30)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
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

        {/* Collapsible Optional Search Filtering for Individual Sellers */}
        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
          <button
            type="button"
            onClick={() => setShowAdvancedFilters((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
              <SlidersHorizontal className="h-4 w-4 text-teal-600" />
              {isEn
                ? "Optional Search Filters (Extra Keywords · Negative Keywords · Public Facebook Groups)"
                : "ตัวเลือกกรองการค้นหาเพิ่มเติม (คำค้นหาเสริม · คำที่ต้องการตัดออก · ลิงก์กลุ่มเปิด Facebook)"}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
              {showAdvancedFilters ? (
                <>
                  {isEn ? "Hide Filters" : "ซ่อนตัวกรอง"}{" "}
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  {isEn ? "Customize" : "ตั้งค่าเพิ่ม"}{" "}
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </span>
          </button>

          {showAdvancedFilters && (
            <div className="mt-4 space-y-4 border-t border-slate-200/80 pt-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {isEn
                      ? "Extra Search Keywords (Comma-separated — Optional)"
                      : "คำค้นหาเสริมที่ต้องการเน้น (คั่นด้วยลูกน้ำ — เว้นว่างได้)"}
                  </label>
                  <input
                    disabled={quotaFullForNew}
                    placeholder={
                      isEn
                        ? "e.g. WTB submariner, looking to buy civic, private owner"
                        : "เช่น ตั้งรับ sub, ตามหา civic สีขาว, เจ้าของขายเอง"
                    }
                    value={extraKeywords}
                    onChange={(e) => setExtraKeywords(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {isEn
                      ? "Negative Keywords to Exclude (Comma-separated)"
                      : "คำที่ต้องการตัดออก (Negative Keywords — คั่นด้วยลูกน้ำ)"}
                  </label>
                  <input
                    disabled={quotaFullForNew}
                    placeholder={
                      isEn
                        ? "e.g. replica, stolen, for parts"
                        : "เช่น รับตัวแทน, ผ่อนไปใช้ไป, รับจำนำ"
                    }
                    value={negativeKeywordsText}
                    onChange={(e) => setNegativeKeywordsText(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-700">
                    {isEn
                      ? "Target Facebook Group URLs to Watch (*Public groups only)"
                      : "ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอเป็นพิเศษ (*เฉพาะกลุ่มเปิดสาธารณะเท่านั้น)"}
                  </label>
                  {deepGroupsLocked ? (
                    <Link
                      href="/dashboard/billing"
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <Lock className="h-3 w-3" />
                      {isEn
                        ? "Unlock on Pro Radar ($19/mo)"
                        : "ปลดล็อกใน Pro Radar (฿590/ด.)"}
                    </Link>
                  ) : (
                    <span className="text-[11px] font-semibold text-teal-700">
                      {isEn
                        ? `Up to ${planLimits?.maxDeepGroups} public groups`
                        : `ใส่ได้สูงสุด ${planLimits?.maxDeepGroups} กลุ่มเปิด`}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {isEn
                    ? "*Supports Public Facebook Groups only (where posts are visible without joining)."
                    : "*รองรับเฉพาะกลุ่มเปิดสาธารณะ (Public Group) ที่สามารถดูโพสต์ได้โดยไม่ต้องขอเข้ากลุ่ม"}
                </p>
                <textarea
                  rows={2}
                  disabled={
                    quotaFullForNew ||
                    (deepGroupsLocked && targetGroupUrlsText.trim() === "")
                  }
                  placeholder={
                    deepGroupsLocked
                      ? isEn
                        ? "Target public Facebook group monitoring is available on Pro Radar ($19/mo) and Page & Business ($59/mo)"
                        : "ฟีเจอร์ใส่ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอ (*เฉพาะกลุ่มเปิด) เปิดให้ตั้งแต่แพ็กเกจ Pro Radar (฿590/เดือน)"
                      : isEn
                        ? "e.g. https://www.facebook.com/groups/watchcollectors (1 URL per line)"
                        : "เช่น https://www.facebook.com/groups/rolexmarketthailand (บรรทัดละ 1 ลิงก์)"
                  }
                  value={targetGroupUrlsText}
                  onChange={(e) => setTargetGroupUrlsText(e.target.value)}
                  className="font-body mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-teal-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            {isEn
              ? "Selling as an official brand, shop, or multi-product team? "
              : "ต้องการตั้งค่าขายในนามเพจแบรนด์ ร้านค้า หรือคลินิก? "}
            <Link
              href="/dashboard/campaigns/new"
              className="font-bold text-sky-600 hover:underline"
            >
              {isEn
                ? "Switch to Page / Shop Mode →"
                : "ไปหน้าขายในนามเพจ / ร้านค้า →"}
            </Link>
          </p>

          <button
            type="submit"
            disabled={submittingAndScanning || quotaFullForNew}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submittingAndScanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isEn
                  ? "Saving & Searching Buyers..."
                  : "กำลังบันทึกและค้นหาคนซื้อ..."}
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                {isEn
                  ? editingId
                    ? "Save Changes & Search Now"
                    : "Save & Search Buyers Now"
                  : editingId
                    ? "บันทึกการแก้ไขและค้นหาคนซื้อทันที"
                    : "บันทึกและค้นหาคนซื้อทันที"}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
