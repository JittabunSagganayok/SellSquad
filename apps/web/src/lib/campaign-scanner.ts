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
import { CampaignFenceError } from "./campaign-service";
import {
  consumeWorkspaceFreeScan,
  isPlanPaidActive,
  MAX_FREE_SCANS,
} from "./member-session";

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
  defaultReply: string;
}

export interface CampaignScanReport {
  campaignId: string;
  productName: string;
  trigger: "manual" | "auto_schedule";
  polledAt: string;
  aiEngine: "gemini-2.5-flash" | "thai_smart_fallback";
  enginesUsed: string[];
  crawleeStatus: "used" | "not_configured" | "skipped_missing_fb_session";
  crawleeNote?: string;
  fetchedCount: number;
  duplicateSkippedCount: number;
  filteredNoiseCount: number;
  newLeadsSavedCount: number;
  newLeads: SavedLeadPreview[];
  scansRemaining: number;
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

/**
 * Builds clean, non-OR Facebook Group buyer-intent search queries tailored to the product domain
 * (avoiding DuckDuckGo `OR` operator escaping `site:facebook.com/groups`).
 */
export function buildFacebookBuyerQueries(params: {
  keyword: string;
  productName?: string;
  category?: string;
}): string[] {
  const clean = params.keyword.trim();
  const contextText = `${params.productName ?? ""} ${params.category ?? ""} ${clean}`;

  if (isVehicleKeywordContext(contextText)) {
    return [
      `${clean} ตามหารถ`,
      `${clean} ซื้อรุ่นไหนดี`,
      `${clean} เลือกรุ่นไหน`,
    ];
  }

  return [
    `${clean} ตามหา`,
    `${clean} ตั้งรับ`,
    `${clean} ตัวไหนดี`,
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

async function runSingleFacebookGroupOpenSerpQuery(
  buyerQuery: string,
  limit = 7,
): Promise<CandidateSocialPost[]> {
  const site = "facebook.com/groups";
  const serverUrl = process.env.OPENSERP_URL?.trim();
  const localBin = resolveOpenSerpBinary();
  let items: OpenSerpResultItem[] = [];

  try {
    if (serverUrl) {
      const endpoint = `${serverUrl.replace(/\/$/, "")}/duckduckgo/search?text=${encodeURIComponent(`site:${site} ${buyerQuery}`)}&limit=${limit}`;
      const res = await fetch(endpoint, {
        signal: AbortSignal.timeout(18000),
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
        { maxBuffer: 8 * 1024 * 1024, timeout: 22000 },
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
    const text = [cleanTitle, item.snippet?.trim()].filter(Boolean).join(" — ");
    if (!text) continue;

    out.push({
      platform: "facebook",
      postUrl: rawUrl,
      authorName: null,
      groupOrSourceName: "Facebook กลุ่มสาธารณะ",
      contentText: text,
      engine: "openserp",
    });
  }

  return out;
}

async function discoverFacebookPostsViaOpenSerp(params: {
  keywords: string[];
  productName: string;
  category: string;
}): Promise<CandidateSocialPost[]> {
  const searchTerms = params.keywords
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 2);

  const queriesToRun: string[] = [];
  for (const term of searchTerms) {
    const built = buildFacebookBuyerQueries({
      keyword: term,
      productName: params.productName,
      category: params.category,
    });
    for (const q of built) {
      if (!queriesToRun.includes(q)) {
        queriesToRun.push(q);
      }
    }
  }

  // Cap at 4 sequential OpenSERP queries per scan to keep response snappy & avoid DuckDuckGo rate limits
  const collected: CandidateSocialPost[] = [];
  for (const q of queriesToRun.slice(0, 4)) {
    const hits = await runSingleFacebookGroupOpenSerpQuery(q, 7);
    collected.push(...hits);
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

  const paidActive = isPlanPaidActive(ws);
  let scansRemaining = paidActive
    ? 999
    : Math.max(0, MAX_FREE_SCANS - ws.freeScansUsed);

  if (params.trigger === "manual" && !paidActive) {
    const quota = await consumeWorkspaceFreeScan({
      memberId: ws.id,
      workspaceId: ws.id,
      isPaidPlan: false,
    });
    if (!quota.allowed) {
      throw new CampaignFenceError(
        402,
        "QUOTA_EXHAUSTED",
        "คุณใช้สิทธิ์ทดลองสแกนฟรีครบ 3 ครั้งแล้ว กรุณาอัปเกรดเป็น Personal Pass (฿199) หรือ Shop Pro (฿990) เพื่อสแกนหาลูกค้าไม่จำกัด",
      );
    }
    scansRemaining = quota.scansRemaining;
  }

  const enginesUsed: string[] = [];
  let crawleeStatus: CampaignScanReport["crawleeStatus"] = "not_configured";
  let crawleeNote: string | undefined;
  const rawCollected: CandidateSocialPost[] = [];

  if (params.injectedPosts) {
    enginesUsed.push("injected");
    rawCollected.push(...params.injectedPosts);
  } else {
    enginesUsed.push("openserp");
    const openSerpPosts = await discoverFacebookPostsViaOpenSerp({
      keywords: campaign.keywords,
      productName: campaign.productName,
      category: campaign.category,
    });
    rawCollected.push(...openSerpPosts);

    if (campaign.targetGroupUrls.length > 0) {
      const fbSessionPath = resolveFbSessionPath();
      if (fbSessionPath) {
        const deepPosts = await discoverPostsViaCrawleeWorker({
          groupUrls: campaign.targetGroupUrls,
          storageStatePath: fbSessionPath,
        });
        enginesUsed.push("crawlee");
        crawleeStatus = "used";
        rawCollected.push(...deepPosts);
      } else {
        crawleeStatus = "skipped_missing_fb_session";
        crawleeNote =
          "ใช้ OpenSERP กวาดโพสต์กลุ่ม Facebook สาธารณะแล้ว (หากต้องการให้ Crawlee ล็อกอินเจาะกลุ่มปิด ให้วางไฟล์ fb-session.json ไว้ที่โฟลเดอร์โปรเจกต์)";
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

  let duplicateSkippedCount = 0;
  let filteredNoiseCount = 0;
  const stage1Qualified: Array<
    CandidateSocialPost & { externalPostHash: string; canonicalUrl: string }
  > = [];

  for (const candidate of uniqueBatch) {
    if (existingLeadHashes.has(candidate.externalPostHash)) {
      duplicateSkippedCount++;
      continue;
    }

    const stage1 = passesStageOneFilter(candidate.contentText, {
      productName: campaign.productName,
      category: campaign.category,
      keywords: campaign.keywords,
      negativeKeywords: campaign.negativeKeywords,
    });

    if (!stage1.passed) {
      filteredNoiseCount++;
      continue;
    }

    stage1Qualified.push(candidate);
  }

  const toScore = stage1Qualified.slice(0, 8);
  const aiEngine: CampaignScanReport["aiEngine"] = isGeminiConfigured()
    ? "gemini-2.5-flash"
    : "thai_smart_fallback";

  const savedLeads: SavedLeadPreview[] = [];

  for (const item of toScore) {
    // Stage 2: Score buyer intent & draft 3 Thai tones via Gemini 2.5 Flash
    const scored = await scoreSocialPostAndDraftReplies(item.contentText, {
      productName: campaign.productName,
      category: campaign.category,
      uspHighlights: campaign.uspHighlights,
      icpPersona: campaign.icpPersona,
      competitors: campaign.competitors,
      keywords: campaign.keywords,
      negativeKeywords: campaign.negativeKeywords,
      politeParticle: campaign.politeParticle,
      contactCtaText: campaign.contactCtaText,
    });

    // Strictly discard low-intent / non-buyer posts (< 55)
    if (scored.intentScore < MIN_QUALIFIED_BUYER_SCORE) {
      filteredNoiseCount++;
      continue;
    }

    const tierMeta = getBuyerIntentTier(scored.intentScore);

    await db
      .insert(socialPostsRaw)
      .values({
        externalPostHash: item.externalPostHash,
        platform: item.platform,
        postUrl: item.postUrl,
        authorName: item.authorName ?? null,
        groupOrSourceName: item.groupOrSourceName ?? null,
        contentText: item.contentText,
      })
      .onConflictDoNothing();

    const [insertedLead] = await db
      .insert(socialLeads)
      .values({
        workspaceId: campaign.workspaceId,
        campaignId: campaign.id,
        externalPostHash: item.externalPostHash,
        productNameSnapshot: campaign.productName,
        intentScore: scored.intentScore,
        intentSummary: scored.intentSummary,
        buyerStage: scored.buyerStage,
        status: "new",
      })
      .onConflictDoNothing()
      .returning();

    if (!insertedLead) {
      duplicateSkippedCount++;
      continue;
    }

    await db.insert(leadReplyDrafts).values([
      {
        leadId: insertedLead.id,
        tone: "user_review",
        replyText: scored.drafts.user_review,
      },
      {
        leadId: insertedLead.id,
        tone: "expert_guru",
        replyText: scored.drafts.expert_guru,
      },
      {
        leadId: insertedLead.id,
        tone: "polite_admin",
        replyText: scored.drafts.polite_admin,
      },
    ]);

    savedLeads.push({
      id: insertedLead.id,
      externalPostHash: item.externalPostHash,
      platform: item.platform,
      postUrl: item.postUrl,
      groupOrSourceName: item.groupOrSourceName ?? null,
      contentText: item.contentText,
      intentScore: scored.intentScore,
      intentLevel: tierMeta.level,
      intentLabelTh: tierMeta.labelTh,
      intentSummary: scored.intentSummary,
      buyerStage: scored.buyerStage,
      defaultReply: scored.drafts[campaign.defaultTone],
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

  return {
    campaignId: campaign.id,
    productName: campaign.productName,
    trigger: params.trigger,
    polledAt: polledAt.toISOString(),
    aiEngine,
    enginesUsed,
    crawleeStatus,
    crawleeNote,
    fetchedCount,
    duplicateSkippedCount,
    filteredNoiseCount,
    newLeadsSavedCount: savedLeads.length,
    newLeads: savedLeads,
    scansRemaining,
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
