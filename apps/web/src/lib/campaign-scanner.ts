import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import {
  type BuyerIntentLevel,
  getBuyerIntentTier,
  isGeminiConfigured,
  isVehicleKeywordContext,
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import {
  campaigns,
  getDb,
  isDatabaseConfigured,
  leadReplyDrafts,
  socialLeads,
  socialPostsRaw,
  workspaces,
} from "@sellsquad/db";
import { and, eq, inArray } from "drizzle-orm";
import {
  CampaignFenceError,
  computeCampaignPlanLimits,
  consumeWorkspaceSearchQuota,
  extractFacebookGroupSlug,
} from "./campaign-service";
import {
  type LineNotificationResult,
  notifyWorkspaceAboutNewLeads,
} from "./line-notifier";
import { isPlanPaidActive } from "./member-session";

const execFileAsync = promisify(execFile);

const TRACKING_QUERY_PARAMS = new Set([
  "fbclid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "mibextid",
  "ref",
  "__cft__[0]",
  "__tn__",
]);

export const MIN_QUALIFIED_BUYER_SCORE = 55;

export interface CandidateSocialPost {
  platform: "facebook" | "reddit" | "x" | "linkedin";
  postUrl: string;
  authorName?: string | null;
  groupOrSourceName?: string | null;
  contentText: string;
  rawTitle?: string;
  rawSnippet?: string;
  engine: "openserp" | "crawlee" | "injected";
}

export interface SavedLeadPreview {
  id: string;
  externalPostHash: string;
  platform: string;
  postUrl: string;
  groupOrSourceName: string | null;
  contentText: string;
  intentScore: number;
  intentLevel: BuyerIntentLevel;
  intentLabelTh: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  intentSummary: string;
  buyerStage: string;
  defaultReply: string | null;
}

export interface CampaignScanReport {
  campaignId: string;
  productName: string;
  trigger: "manual" | "auto_schedule";
  polledAt: string;
  maxPostAgeDays: number;
  canDraftReplies: boolean;
  aiEngine: "gemini-2.5-flash" | "thai_smart_fallback" | "intent_only_no_reply";
  enginesUsed: string[];
  crawleeStatus:
    | "used"
    | "public_groups_openserp"
    | "not_configured"
    | "skipped_missing_fb_session";
  crawleeNote?: string;
  fetchedCount: number;
  duplicateSkippedCount: number;
  filteredNoiseCount: number;
  filteredOldCount: number;
  newLeadsSavedCount: number;
  newLeads: SavedLeadPreview[];
  lineAlertReport?: LineNotificationResult;
  scansRemaining: number;
  windowSearchesRemaining: number | null;
  windowResetAt: string | null;
}

const ENG_MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const THAI_MONTHS: Record<string, number> = {
  "ม.ค.": 0,
  "มกราคม": 0,
  "ก.พ.": 1,
  "กุมภาพันธ์": 1,
  "มี.ค.": 2,
  "มีนาคม": 2,
  "เม.ย.": 3,
  "เมษายน": 3,
  "พ.ค.": 4,
  "พฤษภาคม": 4,
  "มิ.ย.": 5,
  "มิถุนายน": 5,
  "ก.ค.": 6,
  "กรกฎาคม": 6,
  "ส.ค.": 7,
  "สิงหาคม": 7,
  "ก.ย.": 8,
  "กันยายน": 8,
  "ต.ค.": 9,
  "ตุลาคม": 9,
  "พ.ย.": 10,
  "พฤศจิกายน": 10,
  "ธ.ค.": 11,
  "ธันวาคม": 11,
};

/**
 * Extracts a post timestamp from OpenSERP/DuckDuckGo/Facebook snippet prefixes
 * (e.g., "3 days ago", "Nov 7, 2026", "4y", "22 ก.ค. 66", "5 เดือนที่ผ่านมา").
 * Returns `null` when no explicit date is present in the snippet.
 */
export function extractPostDateFromText(
  text: string,
  now: Date = new Date(),
): Date | null {
  const sample = text.slice(0, 260);

  // 1. Relative English units ("3 days ago", "2 weeks ago", "1 month ago", "4y", "5h")
  const relEn = sample.match(
    /\b(\d+)\s*(min(?:ute)?s?|hrs?|hours?|days?|weeks?|wks?|mos?|months?|yrs?|years?)\s+ago\b/i,
  );
  if (relEn) {
    const val = Number(relEn[1]);
    const unit = relEn[2]!.toLowerCase();
    const msPerDay = 86_400_000;
    if (unit.startsWith("min") || unit.startsWith("h")) {
      return new Date(now.getTime() - 3_600_000);
    }
    if (unit.startsWith("d")) return new Date(now.getTime() - val * msPerDay);
    if (unit.startsWith("w"))
      return new Date(now.getTime() - val * 7 * msPerDay);
    if (unit.startsWith("m"))
      return new Date(now.getTime() - val * 30 * msPerDay);
    if (unit.startsWith("y"))
      return new Date(now.getTime() - val * 365 * msPerDay);
  }

  // Short Facebook relative token like "· 4y ·" or "· 3d ·" or "4h "
  const shortRel = sample.match(/(?:^|[\s·])(\d+)\s*(h|d|w|y)(?=[\s·]|$)/i);
  if (shortRel) {
    const val = Number(shortRel[1]);
    const unit = shortRel[2]!.toLowerCase();
    const msPerDay = 86_400_000;
    if (unit === "h") return new Date(now.getTime() - val * 3_600_000);
    if (unit === "d") return new Date(now.getTime() - val * msPerDay);
    if (unit === "w") return new Date(now.getTime() - val * 7 * msPerDay);
    if (unit === "y") return new Date(now.getTime() - val * 365 * msPerDay);
  }

  // 2. Relative Thai units ("3 วันที่ผ่านมา", "2 สัปดาห์", "4 เดือน", "2 ปี")
  const relTh = sample.match(
    /(\d+)\s*(นาที|ชั่วโมง|วัน|สัปดาห์|เดือน|ปี)(?:ที่ผ่านมา)?/,
  );
  if (relTh) {
    const val = Number(relTh[1]);
    const unit = relTh[2]!;
    const msPerDay = 86_400_000;
    if (unit === "นาที" || unit === "ชั่วโมง") {
      return new Date(now.getTime() - 3_600_000);
    }
    if (unit === "วัน") return new Date(now.getTime() - val * msPerDay);
    if (unit === "สัปดาห์") return new Date(now.getTime() - val * 7 * msPerDay);
    if (unit === "เดือน") return new Date(now.getTime() - val * 30 * msPerDay);
    if (unit === "ปี") return new Date(now.getTime() - val * 365 * msPerDay);
  }

  // 3. Absolute English date ("Nov 7, 2026" or "7 Nov 2025")
  const absEn1 = sample.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{4})\b/i,
  );
  if (absEn1) {
    const monthIdx = ENG_MONTHS[absEn1[1]!.toLowerCase()];
    const day = Number(absEn1[2]);
    const year = Number(absEn1[3]);
    if (monthIdx !== undefined && day >= 1 && day <= 31 && year >= 2000) {
      return new Date(Date.UTC(year, monthIdx, day));
    }
  }

  // 4. Absolute Thai Buddhist date ("22 ก.ค. 66" or "5 พ.ย. 2568")
  const absTh = sample.match(
    /(\d{1,2})\s+(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.|มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม)\s+(\d{2,4})/,
  );
  if (absTh) {
    const day = Number(absTh[1]);
    const monthIdx = THAI_MONTHS[absTh[2]!];
    const rawYear = Number(absTh[3]);
    const buddhistYear = rawYear < 100 ? 2500 + rawYear : rawYear;
    const ceYear = buddhistYear > 2400 ? buddhistYear - 543 : buddhistYear;
    if (monthIdx !== undefined && day >= 1 && day <= 31 && ceYear >= 2000) {
      return new Date(Date.UTC(ceYear, monthIdx, day));
    }
  }

  return null;
}

export function isPostWithinMaxAgeDays(
  text: string,
  maxPostAgeDays: number,
  now: Date = new Date(),
): { withinRange: boolean; postedAt: Date | null } {
  const postedAt = extractPostDateFromText(text, now);
  if (!postedAt) {
    return { withinRange: true, postedAt: null };
  }
  const ageDays = (now.getTime() - postedAt.getTime()) / 86_400_000;
  return {
    withinRange: ageDays <= maxPostAgeDays,
    postedAt,
  };
}

interface OpenSerpResultItem {
  type?: string;
  title?: string;
  url?: string;
  snippet?: string;
}

/**
 * Accepts ONLY individual Facebook post permalinks (rejecting dealer pages, shop profiles,
 * and generic group landing homepages like `facebook.com/groups/12345` that lack a post ID).
 */
export function isFacebookPostPermalink(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (!host.endsWith("facebook.com")) return false;

    const path = u.pathname.toLowerCase();
    if (
      path.includes("/permalink/") ||
      path.includes("/posts/") ||
      path.includes("/share/p/")
    ) {
      return true;
    }
    if (
      u.searchParams.has("story_fbid") ||
      u.searchParams.has("multi_permalinks")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Canonicalizes a social URL (unifies Facebook mobile/desktop subdomains and strips tracking params)
 * before computing a deterministic 64-char SHA-256 `external_post_hash`.
 */
export function canonicalizeSocialPostUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const u = new URL(trimmed);
    let host = u.hostname.toLowerCase();
    if (
      host === "m.facebook.com" ||
      host === "web.facebook.com" ||
      host === "business.facebook.com" ||
      host === "facebook.com"
    ) {
      host = "www.facebook.com";
    }

    const keptParams: Array<[string, string]> = [];
    u.searchParams.forEach((value, key) => {
      const lowerKey = key.toLowerCase();
      if (
        !TRACKING_QUERY_PARAMS.has(lowerKey) &&
        !lowerKey.startsWith("utm_") &&
        !lowerKey.startsWith("__cft__")
      ) {
        keptParams.push([key, value]);
      }
    });
    keptParams.sort(([a], [b]) => a.localeCompare(b));

    const cleanPath = u.pathname.replace(/\/+$/, "") || "/";
    const queryStr =
      keptParams.length > 0
        ? `?${new URLSearchParams(keptParams).toString()}`
        : "";

    return `${u.protocol.toLowerCase()}//${host}${cleanPath}${queryStr}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, "");
  }
}

export function computeExternalPostHash(postUrl: string): string {
  return createHash("sha256")
    .update(canonicalizeSocialPostUrl(postUrl))
    .digest("hex");
}

const CONSUMABLE_OR_SERVICE_REGEX =
  /เซรั่ม|ครีม|กันแดด|มาส์ก|โฟม|คลีนซิ่ง|มอยส์|คอลลาเจน|อาหารเสริม|วิตามิน|สกินแคร์|ลดสิว|ฝ้า|รอยดำ|คลินิก|ทำหน้า|โบท็อก|ฟิลเลอร์|คอร์ส|skin\s*care|serum|sunscreen|moisturizer|supplement|collagen|clinic/i;

const SELLER_COMMENT_REPLY_START_REGEX =
  /^(?:[A-Z][a-z]{2}\s+\d{1,2},\s*\d{4}\s*)?(?:ขออนุญาตฝาก|ขอฝาก|เผื่อสนใจ|มี(?:ครับ|ค่ะ|นะ)|สนใจทัก|เจ้าของปล่อยเอง|แมสได้|พร้อมส่ง|like\s*new\b|\d+\s+[^\n]{1,30}\s+[\d,]{4,})/i;

/**
 * Strips leading "ขาย " / "ปล่อย " / "Sell " if a seller accidentally types their own
 * action verb into the product keyword box (so OpenSERP searches for buyers, not sellers).
 */
export function normalizeBuyerSearchTerm(raw: string): string {
  const trimmed = raw.trim();
  const stripped = trimmed
    .replace(/^(?:ขาย|ปล่อยต่อ|ปล่อย|ส่งต่อ|sell|selling)\s+/i, "")
    .trim();
  return stripped.length >= 2 ? stripped : trimmed;
}

export function isConsumableOrServiceContext(text: string): boolean {
  return CONSUMABLE_OR_SERVICE_REGEX.test(text);
}

export function resolveCampaignSearchLocale(params: {
  locale?: "th" | "en";
  productName?: string;
  category?: string;
  uspHighlights?: string;
  icpPersona?: string;
}): "th" | "en" {
  if (params.locale === "th" || params.locale === "en") {
    return params.locale;
  }
  const combined = `${params.productName ?? ""} ${params.category ?? ""} ${params.uspHighlights ?? ""} ${params.icpPersona ?? ""}`;
  return /[\u0E00-\u0E7F]/.test(combined) ? "th" : "en";
}

/**
 * Separates Facebook Group OpenSERP `title` (Group | OP Headline) and `snippet`
 * BEFORE filtering so:
 * 1) Seller headlines are blocked even if the snippet caught "ตามหา" from an adjacent feed post.
 * 2) Genuine buyer headlines aren't discarded OR polluted when a competing seller's reply
 *    comment sits in the DuckDuckGo snippet (we strip only the competitor comment).
 */
export function prepareCandidatePostForFilter(
  post: Pick<CandidateSocialPost, "contentText" | "rawTitle" | "rawSnippet">,
  campaign: {
    productName?: string;
    category?: string;
    keywords: string[];
    negativeKeywords: string[];
  },
): { contentForScoring: string; rawTextForDateCheck: string } {
  const rawTitle = post.rawTitle?.trim() ?? "";
  const rawSnippet = post.rawSnippet?.trim() ?? "";
  if (!rawTitle) {
    return {
      contentForScoring: post.contentText,
      rawTextForDateCheck: post.contentText,
    };
  }

  const pipeIdx = rawTitle.indexOf("|");
  const groupPrefix = pipeIdx >= 0 ? rawTitle.slice(0, pipeIdx).trim() : "";
  const headline = pipeIdx >= 0 ? rawTitle.slice(pipeIdx + 1).trim() : rawTitle;

  // Reject seller luxury/product catalog headlines (e.g. "✨ Rolex ... Ref. 126000") whose snippet
  // happens to pull "ตามหา" from a neighbor comment or adjacent feed item.
  const headlineStage1 = passesStageOneFilter(headline, {
    productName: campaign.productName,
    category: campaign.category,
    keywords: campaign.keywords,
    negativeKeywords: campaign.negativeKeywords,
  });
  const looksLikeCatalogHeadline =
    /\bref\.?\s*[0-9]{4,6}[a-z]*\b/i.test(headline) ||
    /^[✨🔥👑⌚🚗📱👜]/.test(headline);

  if (
    !headlineStage1.passed &&
    (looksLikeCatalogHeadline || /\d+\s+reactions?\b|·\s*1\s+comment/i.test(rawSnippet))
  ) {
    // Strip adjacent-post footer in snippet after reactions/group-separator before passing to filter
    const cleanedAdjacent = rawSnippet
      .replace(/ตามหา(?:ค่ะ|ครับ)?\.?\s*\d+\s+reactions?.*$/i, "")
      .trim();
    return {
      contentForScoring: [rawTitle, cleanedAdjacent].filter(Boolean).join(" — "),
      rawTextForDateCheck: `${rawTitle} — ${rawSnippet}`,
    };
  }

  const titleCheck = passesStageOneFilter(rawTitle, {
    productName: campaign.productName,
    category: campaign.category,
    keywords: campaign.keywords,
    negativeKeywords: campaign.negativeKeywords,
  });

  if (titleCheck.passed && rawSnippet) {
    const snippetNoLeadDate = rawSnippet
      .replace(/^[A-Z][a-z]{2}\s+\d{1,2},\s*\d{4}\s*/i, "")
      .trim();
    const snippetLooksLikeComment =
      SELLER_COMMENT_REPLY_START_REGEX.test(snippetNoLeadDate) ||
      (!snippetNoLeadDate.toLowerCase().includes(headline.slice(0, 14).toLowerCase()) &&
        !passesStageOneFilter(snippetNoLeadDate, {
          productName: campaign.productName,
          category: campaign.category,
          keywords: [],
          negativeKeywords: campaign.negativeKeywords,
        }).passed);

    if (snippetLooksLikeComment) {
      const cleanOpText = groupPrefix ? `${groupPrefix} | ${headline}` : headline;
      return {
        contentForScoring: cleanOpText,
        rawTextForDateCheck: `${rawTitle} — ${rawSnippet}`,
      };
    }
  }

  return {
    contentForScoring: post.contentText,
    rawTextForDateCheck: post.contentText,
  };
}

/**
 * Builds high-precision, non-OR Facebook Group buyer-intent queries tailored to
 * domain (Vehicle vs Consumable/B2C vs General/Resale) and UI locale (`th` vs `en`).
 */
export function buildFacebookBuyerQueries(params: {
  keyword: string;
  productName?: string;
  category?: string;
  uspHighlights?: string;
  locale?: "th" | "en";
}): string[] {
  const clean = normalizeBuyerSearchTerm(params.keyword);
  const contextText = `${params.productName ?? ""} ${params.category ?? ""} ${params.uspHighlights ?? ""} ${clean}`;
  const effectiveLocale = resolveCampaignSearchLocale({
    locale: params.locale,
    productName: params.productName ?? clean,
    category: params.category,
    uspHighlights: params.uspHighlights,
  });

  if (effectiveLocale === "en") {
    if (isVehicleKeywordContext(contextText)) {
      return [
        `"looking to buy" "${clean}" -"for sale" -dealer`,
        `"WTB" "${clean}" -"for sale" -WTS`,
        `"should i buy" "${clean}"`,
      ];
    }
    if (isConsumableOrServiceContext(contextText)) {
      return [
        `"anyone recommend" "${clean}" -"for sale" -"shop now"`,
        `"looking for" "${clean}" "recommendations" -"for sale"`,
        `"worth buying" "${clean}"`,
      ];
    }
    return [
      `"looking to buy" "${clean}" -"for sale" -WTS`,
      `"WTB" "${clean}" -"for sale" -WTS`,
      `"anyone recommend" "${clean}" -"for sale"`,
    ];
  }

  if (isVehicleKeywordContext(contextText)) {
    return [
      `${clean} "ตามหา" -"ฟรีดาวน์" -"ใครตามหา" -"ตามหาเนื้อคู่" -"รับซื้อ"`,
      `${clean} "หาซื้อ" -"ฟรีดาวน์" -"ผ่อนเริ่มต้น" -"รับซื้อ"`,
      `${clean} "งบ" -"ฟรีดาวน์" -"ผ่อนเริ่มต้น" -"ขายด่วน"`,
    ];
  }

  if (isConsumableOrServiceContext(contextText)) {
    return [
      `"แนะนำหน่อย" "${clean}" -"พร้อมส่ง" -"ส่งฟรี" -"รับตัวแทน"`,
      `"ตัวไหนดี" "${clean}" -"พร้อมส่ง" -"รับตัวแทน"`,
      `"ใช้อะไรดี" "${clean}" -"พร้อมส่ง" -"รับตัวแทน"`,
    ];
  }

  return [
    `"หาซื้อ" "${clean}" -"พร้อมส่ง" -"ผ่อน" -"รับซื้อ"`,
    `${clean} "ตามหา" -"พร้อมส่ง" -"ใครตามหา" -"ตามหาเนื้อคู่" -"รับซื้อ"`,
    `${clean} "ตั้งรับ" -"พร้อมส่ง" -"รับซื้อ"`,
  ];
}

function resolveMonorepoRoot(): string {
  const candidates = [resolve(process.cwd(), "../.."), process.cwd()];
  for (const dir of candidates) {
    if (existsSync(resolve(dir, "packages/db"))) {
      return dir;
    }
  }
  return process.cwd();
}

function resolveOpenSerpBinary(): string | null {
  const root = resolveMonorepoRoot();
  const candidates = [
    process.env.OPENSERP_BIN_PATH,
    resolve(root, "references/bin/openserp/openserp.exe"),
    resolve(root, "references/bin/openserp/openserp"),
  ].filter((p): p is string => Boolean(p));

  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

function resolveFbSessionPath(): string | null {
  const root = resolveMonorepoRoot();
  const candidates = [
    process.env.FB_SESSION_PATH,
    resolve(root, "fb-session.json"),
    resolve(root, "apps/worker/fb-session.json"),
  ].filter((p): p is string => Boolean(p));

  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

export async function runSingleFacebookGroupOpenSerpQuery(
  buyerQuery: string,
  limit = 7,
  siteOverride = "facebook.com/groups",
  sourceLabelOverride = "Facebook กลุ่มสาธารณะ",
): Promise<CandidateSocialPost[]> {
  const site = siteOverride;
  const serverUrl = process.env.OPENSERP_URL?.trim();
  const localBin = resolveOpenSerpBinary();
  let items: OpenSerpResultItem[] = [];

  try {
    if (serverUrl) {
      const endpoint = `${serverUrl.replace(/\/$/, "")}/duckduckgo/search?text=${encodeURIComponent(`site:${site} ${buyerQuery}`)}&limit=${limit}`;
      const res = await fetch(endpoint, {
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok) {
        const json = (await res.json()) as
          | { results?: OpenSerpResultItem[] }
          | OpenSerpResultItem[];
        items = Array.isArray(json) ? json : (json.results ?? []);
      }
    } else if (localBin) {
      const { stdout } = await execFileAsync(
        localBin,
        [
          "search",
          "duckduckgo",
          buyerQuery,
          "--site",
          site,
          "--limit",
          String(limit),
          "--leakless",
        ],
        { maxBuffer: 8 * 1024 * 1024, timeout: 26000 },
      );
      const parsed = JSON.parse(stdout) as { results?: OpenSerpResultItem[] };
      items = parsed.results ?? [];
    }
  } catch (err) {
    console.warn(
      `[SellScout Radar] OpenSERP Facebook search warning ("${buyerQuery}"):`,
      err instanceof Error ? err.message : err,
    );
  }

  const out: CandidateSocialPost[] = [];
  for (const item of items) {
    if (item.type === "ad") continue;
    const rawUrl = item.url?.trim();
    if (!rawUrl || !isFacebookPostPermalink(rawUrl)) continue;

    const cleanTitle = (item.title ?? "")
      .replace(/\s*[|-]\s*Facebook\s*$/i, "")
      .trim();
    const rawSnippet = item.snippet?.trim() ?? "";
    const text = [cleanTitle, rawSnippet].filter(Boolean).join(" — ");
    if (!text) continue;

    out.push({
      platform: "facebook",
      postUrl: rawUrl,
      authorName: null,
      groupOrSourceName: sourceLabelOverride,
      contentText: text,
      rawTitle: cleanTitle || undefined,
      rawSnippet: rawSnippet || undefined,
      engine: "openserp",
    });
  }

  return out;
}

async function discoverTargetPublicGroupsViaOpenSerp(params: {
  groupUrls: string[];
  keywords: string[];
  locale: "th" | "en";
}): Promise<CandidateSocialPost[]> {
  const rawPrimary = params.keywords.map((k) => k.trim()).find(Boolean) ?? "";
  const primaryKw = rawPrimary ? normalizeBuyerSearchTerm(rawPrimary) : "";
  const intentToken = params.locale === "en" ? '"looking to buy"' : '"ตามหา"';
  const collected: CandidateSocialPost[] = [];

  for (const url of params.groupUrls.slice(0, 5)) {
    const slug = extractFacebookGroupSlug(url);
    if (!slug) continue;
    const groupSite = `facebook.com/groups/${slug}`;
    const query = primaryKw ? `${primaryKw} ${intentToken}` : intentToken;
    const hits = await runSingleFacebookGroupOpenSerpQuery(
      query,
      6,
      groupSite,
      params.locale === "en"
        ? `Public Facebook Group (${slug})`
        : `Facebook กลุ่มเปิด (${slug})`,
    );
    collected.push(...hits);
    await new Promise((r) => setTimeout(r, 350));
  }

  return collected;
}

async function discoverFacebookPostsViaOpenSerp(params: {
  keywords: string[];
  productName: string;
  category: string;
  uspHighlights?: string;
  locale: "th" | "en";
}): Promise<CandidateSocialPost[]> {
  const searchTerms = params.keywords
    .map((k) => normalizeBuyerSearchTerm(k))
    .filter((k) => k.length >= 2)
    .slice(0, 2);
  if (searchTerms.length === 0) {
    searchTerms.push(normalizeBuyerSearchTerm(params.productName));
  }

  const queriesToRun: string[] = [];
  for (const term of searchTerms) {
    const built = buildFacebookBuyerQueries({
      keyword: term,
      productName: params.productName,
      category: params.category,
      uspHighlights: params.uspHighlights,
      locale: params.locale,
    });
    for (const q of built) {
      if (!queriesToRun.includes(q)) {
        queriesToRun.push(q);
      }
    }
  }

  const sourceLabel =
    params.locale === "en" ? "Public Facebook Group" : "Facebook กลุ่มสาธารณะ";

  // Cap at 3 high-precision sequential OpenSERP queries with a brief gap to prevent DuckDuckGo throttling
  const collected: CandidateSocialPost[] = [];
  const batchQueries = queriesToRun.slice(0, 3);
  for (let i = 0; i < batchQueries.length; i++) {
    const hits = await runSingleFacebookGroupOpenSerpQuery(
      batchQueries[i]!,
      8,
      "facebook.com/groups",
      sourceLabel,
    );
    collected.push(...hits);
    if (i < batchQueries.length - 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  return collected;
}

async function discoverPostsViaCrawleeWorker(params: {
  groupUrls: string[];
  storageStatePath: string;
}): Promise<CandidateSocialPost[]> {
  const root = resolveMonorepoRoot();
  const workerDir = resolve(root, "apps/worker");
  const cliScript = resolve(workerDir, "src/crawl-groups-cli.ts");
  const tsxBin = resolve(
    workerDir,
    process.platform === "win32"
      ? "node_modules/.bin/tsx.cmd"
      : "node_modules/.bin/tsx",
  );

  if (!existsSync(cliScript) || !existsSync(tsxBin)) {
    return [];
  }

  try {
    const payload = JSON.stringify({
      groupUrls: params.groupUrls,
      maxPostsPerGroup: 6,
      storageStatePath: params.storageStatePath,
    });

    const { stdout } = await execFileAsync(tsxBin, [cliScript, payload], {
      cwd: workerDir,
      maxBuffer: 10 * 1024 * 1024,
      timeout: 55000,
      shell: process.platform === "win32",
    });

    const lastBraceIdx = stdout.lastIndexOf('{"posts":');
    const jsonSlice = lastBraceIdx >= 0 ? stdout.slice(lastBraceIdx) : stdout;
    const parsed = JSON.parse(jsonSlice) as {
      posts?: Array<{
        platform?: string;
        postUrl: string;
        contentText: string;
        authorOrSource?: string;
      }>;
    };

    return (parsed.posts ?? []).map((p) => ({
      platform: "facebook",
      postUrl: p.postUrl,
      authorName: p.authorOrSource ?? null,
      groupOrSourceName: "Facebook Group (เจาะลึก)",
      contentText: p.contentText,
      engine: "crawlee",
    }));
  } catch (err) {
    console.warn(
      "[SellScout Radar] Crawlee deep group worker failed:",
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

/**
 * Executes an end-to-end Facebook Buyer Campaign Scan:
 * 1. Verifies campaign & tenant ownership (+ consumes free scan quota on manual free_trial scans)
 * 2. Scrapes real Facebook Group post permalinks via OpenSERP (+ Crawlee if `targetGroupUrls` & `fb-session.json` present)
 * 3. Deduplicates against `social_leads` using `external_post_hash` BEFORE calling AI
 * 4. Applies Stage-1 Thai Seller Spam, Vehicle Parts/Repair Disambiguation & Positive Buyer-Intent filter
 * 5. Calls Gemini 2.5 Flash (`GEMINI_API_KEY`) to calibrate buying intent (สูงมาก / สูง / กลาง) & draft 3 Thai reply tones
 * 6. Discards low-intent posts (< 55) and persists qualified leads into `social_posts_raw`, `social_leads`, and `lead_reply_drafts`
 */
export async function scanCampaignNow(params: {
  workspaceId: string;
  campaignId: string;
  trigger: "manual" | "auto_schedule";
  injectedPosts?: CandidateSocialPost[];
}): Promise<CampaignScanReport> {
  const db = getDb();

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, params.workspaceId))
    .limit(1);

  if (!ws) {
    throw new CampaignFenceError(
      404,
      "WORKSPACE_NOT_FOUND",
      "ไม่พบบัญชีพื้นที่ทำงานของคุณ",
    );
  }

  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(
      and(
        eq(campaigns.id, params.campaignId),
        eq(campaigns.workspaceId, params.workspaceId),
      ),
    )
    .limit(1);

  if (!campaign) {
    throw new CampaignFenceError(
      404,
      "CAMPAIGN_NOT_FOUND",
      "ไม่พบแคมเปญที่ต้องการสแกน หรือคุณไม่มีสิทธิ์เข้าถึงแคมเปญนี้",
    );
  }

  const planLimits = computeCampaignPlanLimits(ws);
  let canDraftReplies = planLimits.canDraftReplies;
  let scansRemaining =
    planLimits.windowSearchesRemaining ??
    (planLimits.effectiveTier === "free_trial"
      ? Math.max(0, 3 - ws.freeScansUsed)
      : 999);
  let windowSearchesRemaining = planLimits.windowSearchesRemaining;
  let windowResetAt = planLimits.windowResetAt;

  if (params.trigger === "manual") {
    const consumed = await consumeWorkspaceSearchQuota({
      workspaceId: ws.id,
    });
    canDraftReplies = consumed.canDraftReplies;
    scansRemaining = consumed.scansRemaining;
    windowSearchesRemaining = consumed.windowSearchesRemaining;
    windowResetAt = consumed.windowResetAt;
  }

  const enginesUsed: string[] = [];
  let crawleeStatus: CampaignScanReport["crawleeStatus"] = "not_configured";
  let crawleeNote: string | undefined;
  const rawCollected: CandidateSocialPost[] = [];
  const searchLocale = resolveCampaignSearchLocale({
    productName: campaign.productName,
    category: campaign.category,
    uspHighlights: campaign.uspHighlights,
    icpPersona: campaign.icpPersona,
  });
  const effectiveKeywords = campaign.keywords
    .map((k) => normalizeBuyerSearchTerm(k))
    .filter((k) => k.length >= 2);

  if (params.injectedPosts) {
    enginesUsed.push("injected");
    rawCollected.push(...params.injectedPosts);
  } else {
    enginesUsed.push("openserp");
    const openSerpPosts = await discoverFacebookPostsViaOpenSerp({
      keywords: effectiveKeywords.length > 0 ? effectiveKeywords : campaign.keywords,
      productName: campaign.productName,
      category: campaign.category,
      uspHighlights: campaign.uspHighlights,
      locale: searchLocale,
    });
    rawCollected.push(...openSerpPosts);

    // Public Facebook Group monitoring (*เฉพาะกลุ่มเปิด — Zero Facebook login required!)
    if (campaign.targetGroupUrls.length > 0 && planLimits.maxDeepGroups > 0) {
      const publicGroupHits = await discoverTargetPublicGroupsViaOpenSerp({
        groupUrls: campaign.targetGroupUrls.slice(0, planLimits.maxDeepGroups),
        keywords: effectiveKeywords.length > 0 ? effectiveKeywords : campaign.keywords,
        locale: searchLocale,
      });
      rawCollected.push(...publicGroupHits);
      crawleeStatus = "public_groups_openserp";

      const fbSessionPath = resolveFbSessionPath();
      if (fbSessionPath) {
        const deepPosts = await discoverPostsViaCrawleeWorker({
          groupUrls: campaign.targetGroupUrls.slice(
            0,
            planLimits.maxDeepGroups,
          ),
          storageStatePath: fbSessionPath,
        });
        enginesUsed.push("crawlee");
        crawleeStatus = "used";
        rawCollected.push(...deepPosts);
      }
    }
  }

  // Deduplicate within current scraped batch by canonical `external_post_hash`
  const uniqueBatchMap = new Map<
    string,
    CandidateSocialPost & { externalPostHash: string; canonicalUrl: string }
  >();
  for (const post of rawCollected) {
    const canonicalUrl = canonicalizeSocialPostUrl(post.postUrl);
    const externalPostHash = computeExternalPostHash(post.postUrl);
    if (!uniqueBatchMap.has(externalPostHash)) {
      uniqueBatchMap.set(externalPostHash, {
        ...post,
        canonicalUrl,
        externalPostHash,
      });
    }
  }

  const uniqueBatch = Array.from(uniqueBatchMap.values());
  const fetchedCount = uniqueBatch.length;

  // Check existing `external_post_hash` rows in `social_leads` for this campaign BEFORE AI scoring
  const batchHashes = uniqueBatch.map((p) => p.externalPostHash);
  const existingLeadHashes = new Set<string>();

  if (batchHashes.length > 0) {
    const existingRows = await db
      .select({ externalPostHash: socialLeads.externalPostHash })
      .from(socialLeads)
      .where(
        and(
          eq(socialLeads.campaignId, campaign.id),
          inArray(socialLeads.externalPostHash, batchHashes),
        ),
      );

    for (const row of existingRows) {
      existingLeadHashes.add(row.externalPostHash);
    }
  }

  const maxPostAgeDays = campaign.maxPostAgeDays ?? 30;
  let duplicateSkippedCount = 0;
  let filteredNoiseCount = 0;
  let filteredOldCount = 0;
  const stage1Qualified: Array<
    CandidateSocialPost & {
      externalPostHash: string;
      canonicalUrl: string;
      postedAt: Date | null;
    }
  > = [];

  for (const candidate of uniqueBatch) {
    if (existingLeadHashes.has(candidate.externalPostHash)) {
      duplicateSkippedCount++;
      continue;
    }

    const prepared = prepareCandidatePostForFilter(candidate, {
      productName: campaign.productName,
      category: campaign.category,
      keywords: effectiveKeywords,
      negativeKeywords: campaign.negativeKeywords,
    });

    const freshness = isPostWithinMaxAgeDays(
      prepared.rawTextForDateCheck,
      maxPostAgeDays,
    );
    if (!freshness.withinRange) {
      filteredOldCount++;
      continue;
    }

    const stage1 = passesStageOneFilter(prepared.contentForScoring, {
      productName: campaign.productName,
      category: campaign.category,
      keywords: effectiveKeywords,
      negativeKeywords: campaign.negativeKeywords,
    });

    if (!stage1.passed) {
      filteredNoiseCount++;
      continue;
    }

    stage1Qualified.push({
      ...candidate,
      contentText: prepared.contentForScoring,
      postedAt: freshness.postedAt,
    });
  }

  const toScore = stage1Qualified.slice(0, 12);
  const aiEngine: CampaignScanReport["aiEngine"] = !canDraftReplies
    ? "intent_only_no_reply"
    : isGeminiConfigured()
      ? "gemini-2.5-flash"
      : "thai_smart_fallback";

  const savedLeads: SavedLeadPreview[] = [];

  for (const item of toScore) {
    // When `!canDraftReplies` (Free / Starter Search ฿199), skip LLM reply generation completely!
    let intentScore = 75;
    let intentSummary = `พบโพสต์ที่มีสัญญาณความต้องการซื้อเกี่ยวข้องกับ ${campaign.productName}`;
    let buyerStage:
      | "asking_recommendation"
      | "comparing_competitor"
      | "having_problem"
      | "ready_to_buy" = "asking_recommendation";
    let drafts: {
      user_review: string;
      expert_guru: string;
      polite_admin: string;
    } | null = null;

    if (canDraftReplies) {
      const scored = await scoreSocialPostAndDraftReplies(item.contentText, {
        productName: campaign.productName,
        category: campaign.category,
        uspHighlights: campaign.uspHighlights,
        icpPersona: campaign.icpPersona,
        competitors: campaign.competitors,
        keywords: effectiveKeywords,
        negativeKeywords: campaign.negativeKeywords,
        politeParticle: campaign.politeParticle,
        contactCtaText: campaign.contactCtaText,
        replyLanguage: searchLocale,
      });
      intentScore = scored.intentScore;
      intentSummary = scored.intentSummary;
      buyerStage = scored.buyerStage;
      drafts = scored.drafts;
    } else {
      // Deterministic zero-LLM-cost intent calibration without generating comment replies
      const stageInfo = passesStageOneFilter(item.contentText, {
        productName: campaign.productName,
        category: campaign.category,
        keywords: campaign.keywords,
        negativeKeywords: campaign.negativeKeywords,
      });
      if (!stageInfo.passed) {
        filteredNoiseCount++;
        continue;
      }
      if (stageInfo.detectedIntentTier === "very_high") {
        intentScore = 90;
        buyerStage = "ready_to_buy";
        intentSummary = `ผู้โพสต์ประกาศตามหา/ตั้งรับซื้อ ${campaign.productName} โดยตรง`;
      } else if (stageInfo.detectedIntentTier === "high") {
        intentScore = 78;
        buyerStage = "comparing_competitor";
        intentSummary = `ผู้โพสต์กำลังเปรียบเทียบรุ่นหรือตั้งงบตัดสินใจซื้อในหมวด ${campaign.productName}`;
      } else {
        intentScore = 62;
        buyerStage = "asking_recommendation";
        intentSummary = `ผู้โพสต์กำลังขอคำแนะนำเบื้องต้นเกี่ยวกับ ${campaign.productName}`;
      }
    }

    if (intentScore < MIN_QUALIFIED_BUYER_SCORE) {
      filteredNoiseCount++;
      continue;
    }

    const tierMeta = getBuyerIntentTier(intentScore);

    await db
      .insert(socialPostsRaw)
      .values({
        externalPostHash: item.externalPostHash,
        platform: item.platform,
        postUrl: item.postUrl,
        authorName: item.authorName ?? null,
        groupOrSourceName: item.groupOrSourceName ?? null,
        contentText: item.contentText,
        postedAt: item.postedAt ?? null,
      })
      .onConflictDoNothing();

    const [insertedLead] = await db
      .insert(socialLeads)
      .values({
        workspaceId: campaign.workspaceId,
        campaignId: campaign.id,
        externalPostHash: item.externalPostHash,
        productNameSnapshot: campaign.productName,
        intentScore,
        intentSummary,
        buyerStage,
        status: "new",
      })
      .onConflictDoNothing()
      .returning();

    if (!insertedLead) {
      duplicateSkippedCount++;
      continue;
    }

    if (canDraftReplies && drafts) {
      await db.insert(leadReplyDrafts).values([
        {
          leadId: insertedLead.id,
          tone: "user_review",
          replyText: drafts.user_review,
        },
        {
          leadId: insertedLead.id,
          tone: "expert_guru",
          replyText: drafts.expert_guru,
        },
        {
          leadId: insertedLead.id,
          tone: "polite_admin",
          replyText: drafts.polite_admin,
        },
      ]);
    }

    savedLeads.push({
      id: insertedLead.id,
      externalPostHash: item.externalPostHash,
      platform: item.platform,
      postUrl: item.postUrl,
      groupOrSourceName: item.groupOrSourceName ?? null,
      contentText: item.contentText,
      intentScore,
      intentLevel: tierMeta.level,
      intentLabelTh: tierMeta.labelTh,
      intentSummary,
      buyerStage,
      defaultReply: canDraftReplies && drafts ? drafts[campaign.defaultTone] : null,
    });
  }

  const polledAt = new Date();
  await db
    .update(campaigns)
    .set({
      lastPolledAt: polledAt,
      updatedAt: polledAt,
    })
    .where(eq(campaigns.id, campaign.id));

  let lineAlertReport: LineNotificationResult | undefined;
  if (savedLeads.length > 0 && planLimits.canLineAlert) {
    try {
      lineAlertReport = await notifyWorkspaceAboutNewLeads({
        workspaceId: campaign.workspaceId,
        minAlertScore: campaign.minAlertScore,
        leads: savedLeads.map((l) => ({
          leadId: l.id,
          productName: campaign.productName,
          platform: l.platform,
          groupOrSourceName: l.groupOrSourceName,
          contentText: l.contentText,
          intentScore: l.intentScore,
          intentSummary: l.intentSummary,
          postUrl: l.postUrl,
          defaultReply: l.defaultReply,
        })),
      });
    } catch (err) {
      console.warn(
        `[SellScout LINE Alert] Notification error for campaign ${campaign.id}:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return {
    campaignId: campaign.id,
    productName: campaign.productName,
    trigger: params.trigger,
    polledAt: polledAt.toISOString(),
    maxPostAgeDays,
    canDraftReplies,
    aiEngine,
    enginesUsed,
    crawleeStatus,
    crawleeNote,
    fetchedCount,
    duplicateSkippedCount,
    filteredNoiseCount,
    filteredOldCount,
    newLeadsSavedCount: savedLeads.length,
    newLeads: savedLeads,
    lineAlertReport,
    scansRemaining,
    windowSearchesRemaining,
    windowResetAt,
  };
}

export async function runDueScheduledCampaignScans(): Promise<{
  checkedCount: number;
  scannedCampaignIds: string[];
  newLeadsTotal: number;
}> {
  if (!isDatabaseConfigured()) {
    return { checkedCount: 0, scannedCampaignIds: [], newLeadsTotal: 0 };
  }

  const db = getDb();
  const activeRows = await db
    .select({
      campaign: campaigns,
      workspace: workspaces,
    })
    .from(campaigns)
    .innerJoin(workspaces, eq(campaigns.workspaceId, workspaces.id))
    .where(eq(campaigns.radarEnabled, true));

  const nowMs = Date.now();
  const scannedCampaignIds: string[] = [];
  let newLeadsTotal = 0;

  for (const row of activeRows) {
    if (!isPlanPaidActive(row.workspace)) continue;
    if (!computeCampaignPlanLimits(row.workspace).canEnableAutoRadar) continue;

    const intervalMs = Math.max(5, row.campaign.pollIntervalMinutes) * 60_000;
    const lastMs = row.campaign.lastPolledAt
      ? row.campaign.lastPolledAt.getTime()
      : 0;

    if (lastMs > 0 && nowMs - lastMs < intervalMs) {
      continue;
    }

    try {
      const report = await scanCampaignNow({
        workspaceId: row.workspace.id,
        campaignId: row.campaign.id,
        trigger: "auto_schedule",
      });
      scannedCampaignIds.push(row.campaign.id);
      newLeadsTotal += report.newLeadsSavedCount;
    } catch (err) {
      console.warn(
        `[SellScout Auto-Radar] Scheduled scan failed for campaign ${row.campaign.id}:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return {
    checkedCount: activeRows.length,
    scannedCampaignIds,
    newLeadsTotal,
  };
}

const globalForAutoRadar = globalThis as unknown as {
  __sellscoutAutoRadarTimer?: ReturnType<typeof setInterval>;
  __sellscoutAutoRadarRunning?: boolean;
};

export function ensureAutoRadarSchedulerStarted() {
  if (globalForAutoRadar.__sellscoutAutoRadarTimer) {
    return;
  }

  const timer = setInterval(async () => {
    if (globalForAutoRadar.__sellscoutAutoRadarRunning) return;
    globalForAutoRadar.__sellscoutAutoRadarRunning = true;
    try {
      await runDueScheduledCampaignScans();
    } catch {
      // Errors logged per campaign inside runDueScheduledCampaignScans
    } finally {
      globalForAutoRadar.__sellscoutAutoRadarRunning = false;
    }
  }, 60_000);

  timer.unref?.();
  globalForAutoRadar.__sellscoutAutoRadarTimer = timer;
}
