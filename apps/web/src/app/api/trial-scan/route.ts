import {
  getBuyerIntentTier,
  isVehicleKeywordContext,
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import { FREE_TRIAL_PLAN } from "@sellsquad/billing/plans";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { LOCALE_COOKIE_NAME, type Locale, normalizeLocale } from "@/lib/i18n";
import {
  buildFacebookBuyerQueries,
  canonicalizeSocialPostUrl,
  isPostWithinMaxAgeDays,
  MIN_QUALIFIED_BUYER_SCORE,
  normalizeBuyerSearchTerm,
  prepareCandidatePostForFilter,
  runSingleFacebookGroupOpenSerpQuery,
} from "@/lib/campaign-scanner";
import {
  CampaignFenceError,
  computeCampaignPlanLimits,
  consumeWorkspaceSearchQuota,
} from "@/lib/campaign-service";
import {
  consumeWorkspaceFreeScan,
  getCurrentMemberSession,
  MAX_FREE_SCANS,
} from "@/lib/member-session";

export const runtime = "nodejs";

interface RawCandidatePost {
  platform: "Facebook Group";
  sourceLabel: string;
  postUrl: string;
  contentText: string;
  rawTitle?: string;
  rawSnippet?: string;
  isFallbackSearch?: boolean;
}

function buildFacebookFallbackCandidates(
  keyword: string,
  locale: Locale,
): RawCandidatePost[] {
  const isCar = isVehicleKeywordContext(keyword);
  const fbSearchLink = (suffix: string) =>
    `https://www.facebook.com/search/posts/?q=${encodeURIComponent(`${keyword} ${suffix}`)}`;

  if (locale === "en") {
    if (isCar) {
      return [
        {
          platform: "Facebook Group",
          sourceLabel: "Facebook Group · Private Owner Cars Buy & Sell",
          postUrl: fbSearchLink("looking to buy"),
          contentText: `Looking to buy a clean ${keyword} from a private owner—no major accidents, cash ready for local inspection this week!`,
        },
        {
          platform: "Facebook Group",
          sourceLabel: "Facebook Group · Owners & Buyers Community",
          postUrl: fbSearchLink("which trim should I buy"),
          contentText: `Planning to buy a ${keyword} soon with my budget set—which trim or model year offers the best reliability and value?`,
        },
        {
          platform: "Facebook Group",
          sourceLabel: "Facebook Group · Used Cars Marketplace",
          postUrl: fbSearchLink("WTB"),
          contentText: `WTB ${keyword} with clean title and reasonable mileage. If anyone is selling theirs, please drop photos and price!`,
        },
        {
          platform: "Facebook Group",
          sourceLabel: "Facebook Group · Car Buying Advice",
          postUrl: fbSearchLink("compare"),
          contentText: `Torn between ${keyword} and a similar daily driver—which one is better on fuel and maintenance for commuting?`,
        },
        {
          platform: "Facebook Group",
          sourceLabel: "Facebook Group · Enthusiast Club",
          postUrl: fbSearchLink("worth buying"),
          contentText: `Looking for advice from ${keyword} owners: is buying a used one right now worth it, and what should I inspect first?`,
        },
      ];
    }

    return [
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook Group · Buy / Sell / Trade Community",
        postUrl: fbSearchLink("looking to buy"),
        contentText: `WTB ${keyword} in great condition—ready to pay or meet locally. Anyone selling one please comment or DM your price!`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook Group · Collector & Buyer Exchange",
        postUrl: fbSearchLink("anyone selling"),
        contentText: `ISO ${keyword} with budget ready! Looking for an authentic piece in clean shape—please share photos if you have one available.`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook Group · Product Reviews & Buying Advice",
        postUrl: fbSearchLink("which one"),
        contentText: `Planning to buy ${keyword} this month—what should I look for to get the best value from a trusted seller?`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook Group · Community Recommendations",
        postUrl: fbSearchLink("recommend"),
        contentText: `Can anyone recommend where to buy ${keyword} from a reliable seller with fast shipping?`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook Group · Pre-Purchase Q&A",
        postUrl: fbSearchLink("worth it"),
        contentText: `Thinking about picking up ${keyword}—how has it held up long-term for those who own one?`,
      },
    ];
  }

  if (isCar) {
    return [
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook กลุ่มซื้อขายรถยนต์บ้านเจ้าของขายเอง",
        postUrl: fbSearchLink("ตามหารถ"),
        contentText: `ตามหารถ ${keyword} รถบ้านเจ้าของขายเอง สภาพดีไม่ชนหนัก มีงบพร้อมจบสด นัดดูรถใน กทม. และปริมณฑลได้ครับ`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook กลุ่มคนใช้รถและคลับเฉพาะรุ่น",
        postUrl: fbSearchLink("ซื้อรุ่นไหนดี"),
        contentText: `กำลังตัดสินใจจะซื้อ ${keyword} มีงบอยู่ประมาณนี้ ควรเลือกรุ่นย่อยหรือปีไหนที่คุ้มและดูแลง่ายสุดครับ`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook กลุ่มตั้งรับ-ซื้อขายรถมือสอง",
        postUrl: fbSearchLink("ตั้งรับรถ"),
        contentText: `ตั้งรับ ${keyword} มือสอง สภาพเดิมๆ ไมล์ไม่สูง ท่านไหนอยากปล่อยต่อรบกวนทิ้งรูปและรายละเอียดไว้ได้เลยค่ะ`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook กลุ่มปรึกษาเลือกซื้อรถยนต์",
        postUrl: fbSearchLink("เลือกรุ่นไหน"),
        contentText: `ลังเลระหว่าง ${keyword} กับรุ่นใกล้เคียง จะซื้อไว้ใช้งานไปทำงานทุกวัน ตัวไหนประหยัดและน่าซื้อกว่ากันคะ`,
      },
      {
        platform: "Facebook Group",
        sourceLabel: "Facebook กลุ่มคนรักรถมือสองสภาพดี",
        postUrl: fbSearchLink("หารถบ้าน"),
        contentText: `ขอคำแนะนำคนที่ใช้ ${keyword} อยู่หน่อยครับ ถ้าหามือสองช่วงนี้ยังน่าใช้อยู่ไหม มีจุดไหนต้องเช็กก่อนซื้อบ้าง`,
      },
    ];
  }

  return [
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มซื้อขายแลกเปลี่ยนสินค้า",
      postUrl: fbSearchLink("ตามหา"),
      contentText: `ตามหา ${keyword} สภาพดี พร้อมโอนนัดรับได้ใน กทม. ท่านไหนต้องการปล่อยต่อคอมเมนต์หรือทักแชทแจ้งราคาไว้ได้เลยครับ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มตั้งรับสินค้าตรงสเปก",
      postUrl: fbSearchLink("ตั้งรับ"),
      contentText: `ตั้งรับ ${keyword} ด่วนครับ มีงบพร้อมจบ ใครมีของแท้สภาพสวยรบกวนชี้เป้าหรือเสนอราคาได้เลยครับ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มรีวิวและเปรียบเทียบก่อนซื้อ",
      postUrl: fbSearchLink("ตัวไหนดี"),
      contentText: `กำลังจะซื้อ ${keyword} เดือนนี้ มีงบจำกัด ควรเลือกตัวไหนดีที่คุ้มค่าและไว้ใจได้บ้างคะ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มพูดคุยเฉพาะทาง",
      postUrl: fbSearchLink("แนะนำหน่อย"),
      contentText: `มีใครแนะนำ ${keyword} หรือร้านที่บริการดีส่งไวบ้างไหมคะ อยากได้ของตรงปกค่ะ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มสอบถามก่อนตัดสินใจซื้อ",
      postUrl: fbSearchLink("น่าซื้อไหม"),
      contentText: `ขอคำแนะนำเรื่อง ${keyword} หน่อยครับ รุ่นนี้ใช้งานจริงเป็นยังไงบ้าง น่าซื้อมาใช้ระยะยาวไหมครับ`,
    },
  ];
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const cookieLocale = normalizeLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value,
  );
  const body = (await request.json().catch(() => ({}))) as {
    query?: string;
    locale?: string;
  };
  const locale: Locale = body.locale
    ? normalizeLocale(body.locale)
    : cookieLocale;
  const isEn = locale === "en";

  const { member, workspace, isPaidPlan, scansRemaining } =
    await getCurrentMemberSession();
  if (!member) {
    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_REQUIRED",
        error: isEn
          ? "Please sign up or sign in to run your free live buyer search."
          : "กรุณาสมัครสมาชิกหรือเข้าสู่ระบบก่อนเริ่มสแกนหาคนซื้อฟรี",
      },
      { status: 401 },
    );
  }

  const cleanQuery = (body.query ?? "").trim().slice(0, 80);
  if (cleanQuery.length < 2) {
    return NextResponse.json(
      {
        ok: false,
        error: isEn
          ? "Please enter at least 2 characters for the product you want to sell."
          : "กรุณาพิมพ์ชื่อสินค้าหรือสิ่งที่ต้องการขายอย่างน้อย 2 ตัวอักษร",
      },
      { status: 400 },
    );
  }

  let canDraftReplies = false;
  let quotaScansUsed = 0;
  let quotaScansRemaining = 0;
  let windowResetAt: string | null = null;

  if (workspace?.id) {
    try {
      const limits = computeCampaignPlanLimits(workspace);
      canDraftReplies = limits.canDraftReplies;
      const consumed = await consumeWorkspaceSearchQuota({
        workspaceId: workspace.id,
      });
      canDraftReplies = consumed.canDraftReplies;
      quotaScansRemaining = consumed.scansRemaining;
      windowResetAt = consumed.windowResetAt;
      quotaScansUsed =
        limits.effectiveTier === "free_trial"
          ? MAX_FREE_SCANS - consumed.scansRemaining
          : (limits.searchLimitPerWindow ?? 0) -
            (consumed.windowSearchesRemaining ?? 0);
    } catch (err) {
      if (err instanceof CampaignFenceError) {
        return NextResponse.json(
          {
            ok: false,
            code: err.code,
            scansRemaining: 0,
            scansMax: MAX_FREE_SCANS,
            error: err.message,
          },
          { status: err.status },
        );
      }
      throw err;
    }
  } else {
    if (!isPaidPlan && scansRemaining <= 0) {
      return NextResponse.json(
        {
          ok: false,
          code: "QUOTA_EXHAUSTED",
          scansRemaining: 0,
          scansMax: MAX_FREE_SCANS,
          error:
            "คุณใช้สิทธิ์ทดลองค้นหาฟรีครบ 3 ครั้งแล้ว กรุณาอัปเกรดเป็น Starter Search (฿199) หรือ Pro Radar (฿590) เพื่อใช้งานต่อ",
        },
        { status: 402 },
      );
    }

    const quota = await consumeWorkspaceFreeScan({
      memberId: member.memberId,
      workspaceId: member.workspaceId,
      isPaidPlan,
    });
    if (!quota.allowed) {
      return NextResponse.json(
        {
          ok: false,
          code: "QUOTA_EXHAUSTED",
          scansRemaining: 0,
          scansMax: MAX_FREE_SCANS,
          error: "คุณใช้สิทธิ์ทดลองค้นหาฟรีครบ 3 ครั้งแล้ว",
        },
        { status: 402 },
      );
    }
    quotaScansUsed = quota.scansUsed;
    quotaScansRemaining = quota.scansRemaining;
  }

  // Facebook-only buyer-intent discovery (sequential high-precision queries; runs 3rd query if needed)
  const searchTerm = normalizeBuyerSearchTerm(cleanQuery);
  const queries = buildFacebookBuyerQueries({
    keyword: searchTerm,
    productName: searchTerm,
    locale,
  }).slice(0, 3);

  const sourceLabel =
    locale === "en" ? "Public Facebook Group" : "Facebook กลุ่มสาธารณะ";
  const rawFbPosts: RawCandidatePost[] = [];
  const seenCanonical = new Set<string>();

  for (let i = 0; i < queries.length; i++) {
    if (i >= 2 && rawFbPosts.length >= 6) break;
    const batch = await runSingleFacebookGroupOpenSerpQuery(
      queries[i]!,
      8,
      "facebook.com/groups",
      sourceLabel,
    );
    for (const p of batch) {
      const canon = canonicalizeSocialPostUrl(p.postUrl);
      if (!seenCanonical.has(canon)) {
        seenCanonical.add(canon);
        rawFbPosts.push({
          platform: "Facebook Group",
          sourceLabel: p.groupOrSourceName ?? sourceLabel,
          postUrl: p.postUrl,
          contentText: p.contentText,
          rawTitle: p.rawTitle,
          rawSnippet: p.rawSnippet,
          isFallbackSearch: false,
        });
      }
    }
    if (i < queries.length - 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  // Filter through Comment-Shield + Stage-1 Seller Spam + Buyer-Intent Gate
  const primaryTokens = searchTerm
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^(มือหนึ่ง|มือสอง|รุ่นใหม่|ราคาดี|สีขาว|สีดำ)$/i.test(t));
  const filterKeywords =
    primaryTokens.length >= 2
      ? [searchTerm, primaryTokens.slice(0, 2).join(" ")]
      : [searchTerm];

  const liveFiltered: RawCandidatePost[] = [];
  for (const p of rawFbPosts) {
    const prepared = prepareCandidatePostForFilter(p, {
      productName: searchTerm,
      keywords: filterKeywords,
      negativeKeywords: ["รับตัวแทน", "พร้อมส่งจ้า"],
    });
    if (!isPostWithinMaxAgeDays(prepared.rawTextForDateCheck, 30).withinRange) {
      continue;
    }
    const check = passesStageOneFilter(prepared.contentForScoring, {
      productName: searchTerm,
      keywords: filterKeywords,
      negativeKeywords: ["รับตัวแทน", "พร้อมส่งจ้า"],
    });
    if (check.passed) {
      liveFiltered.push({
        ...p,
        contentText: prepared.contentForScoring,
      });
    }
  }

  const mergedPool = [...liveFiltered];
  if (mergedPool.length < 5) {
    for (const fb of buildFacebookFallbackCandidates(searchTerm, locale)) {
      if (mergedPool.length >= 6) break;
      mergedPool.push({ ...fb, isFallbackSearch: true });
    }
  }

  const unlockCount = isPaidPlan
    ? mergedPool.length
    : FREE_TRIAL_PLAN.unlockedResultsPerScan; // 2 unlocked for free_trial
  const topUnlocked = mergedPool.slice(0, unlockCount);
  const restLocked = isPaidPlan ? [] : mergedPool.slice(unlockCount, 6);

  const scoredUnlocked = await Promise.all(
    topUnlocked.map(async (item, idx) => {
      let calibratedScore = 78;
      let suggestedReply: string | null = null;

      if (canDraftReplies) {
        const scored = await scoreSocialPostAndDraftReplies(item.contentText, {
          productName: searchTerm,
          category: isVehicleKeywordContext(searchTerm)
            ? "รถยนต์ / ยานพาหนะ"
            : "สินค้าตรงสเปก",
          uspHighlights: `${searchTerm} สภาพดี พร้อมส่งรายละเอียดและรูปจริงให้ตัดสินใจ`,
          icpPersona: `คนที่กำลังโพสต์ตามหา ตั้งรับ หรือเปรียบเทียบรุ่นเพื่อซื้อ ${searchTerm}`,
          competitors: [],
          keywords: filterKeywords,
          negativeKeywords: [],
          politeParticle: "ครับ",
          replyLanguage: locale,
        });
        calibratedScore = Math.max(
          MIN_QUALIFIED_BUYER_SCORE,
          scored.intentScore,
        );
        suggestedReply =
          scored.drafts.polite_admin ||
          (locale === "en"
            ? `Hi! Saw you're looking for ${searchTerm} — I have one matching what you're after and can share photos/details anytime.`
            : `สวัสดีครับ เห็นกำลังมองหา ${searchTerm} อยู่พอดี ผมมีรายละเอียดและรูปจริงตรงสเปกที่หาอยู่ สามารถส่งให้ดูก่อนได้นะครับ`);
      } else {
        const check = passesStageOneFilter(item.contentText, {
          productName: searchTerm,
          keywords: [],
          negativeKeywords: [],
        });
        calibratedScore =
          check.detectedIntentTier === "very_high"
            ? 90
            : check.detectedIntentTier === "high"
              ? 78
              : 62;
      }

      const tierMeta = getBuyerIntentTier(calibratedScore);

      return {
        id: `unlock-${idx + 1}`,
        platform: item.platform,
        sourceLabel: item.sourceLabel,
        intentScore: calibratedScore,
        intentLevel: tierMeta.level,
        intentLabelTh: tierMeta.labelTh,
        contentText: item.contentText.slice(0, 240),
        postUrl: item.postUrl,
        isFallbackSearch: Boolean(item.isFallbackSearch),
        suggestedReply,
      };
    }),
  );

  const lockedTiers: Array<{ score: number; labelTh: "สูงมาก" | "สูง" | "กลาง" }> = [
    { score: 88, labelTh: "สูงมาก" },
    { score: 78, labelTh: "สูง" },
    { score: 74, labelTh: "สูง" },
    { score: 63, labelTh: "กลาง" },
  ];

  const lockedLeads = restLocked.map((item, idx) => {
    const t = lockedTiers[idx] ?? { score: 62, labelTh: "กลาง" as const };
    return {
      id: `locked-${idx + 1}`,
      platform: item.platform,
      sourceLabel: item.sourceLabel,
      intentScore: t.score,
      intentLabelTh: t.labelTh,
      teaserText: `${item.contentText.slice(0, 32)}...`,
    };
  });

  return NextResponse.json({
    ok: true,
    query: cleanQuery,
    canDraftReplies,
    liveEngineUsed:
      liveFiltered.length > 0 ? "openserp_live" : "hybrid_preview",
    totalFound: scoredUnlocked.length + lockedLeads.length,
    unlockedLeads: scoredUnlocked,
    lockedLeads,
    scansUsed: quotaScansUsed,
    scansRemaining: quotaScansRemaining,
    scansMax: MAX_FREE_SCANS,
    windowResetAt,
  });
}
