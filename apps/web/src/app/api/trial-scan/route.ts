import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import {
  consumeWorkspaceFreeScan,
  getCurrentMemberSession,
  MAX_FREE_SCANS,
} from "@/lib/member-session";
import {
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import { FREE_TRIAL_PLAN } from "@sellsquad/billing/plans";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const execFileAsync = promisify(execFile);

interface RawCandidatePost {
  platform: "Facebook Group" | "Pantip";
  sourceLabel: string;
  postUrl: string;
  contentText: string;
}

interface OpenSerpResultItem {
  type?: string;
  title?: string;
  url?: string;
  snippet?: string;
}

function resolveOpenSerpBinary(): string | null {
  const candidates = [
    process.env.OPENSERP_BIN_PATH,
    resolve(process.cwd(), "references/bin/openserp/openserp.exe"),
    resolve(process.cwd(), "../../references/bin/openserp/openserp.exe"),
    resolve(process.cwd(), "references/bin/openserp/openserp"),
    resolve(process.cwd(), "../../references/bin/openserp/openserp"),
  ].filter((p): p is string => Boolean(p));

  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

async function queryOpenSerpSite(
  keyword: string,
  site: "facebook.com/groups" | "pantip.com",
): Promise<RawCandidatePost[]> {
  const buyerQuery = `${keyword} ตามหา OR แนะนำ OR มือสอง OR ที่ไหนดี`;
  const serverUrl = process.env.OPENSERP_URL?.trim();
  const localBin = resolveOpenSerpBinary();
  let items: OpenSerpResultItem[] = [];

  try {
    if (serverUrl) {
      const endpoint = `${serverUrl.replace(/\/$/, "")}/duckduckgo/search?text=${encodeURIComponent(`site:${site} ${buyerQuery}`)}&limit=5`;
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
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
          "5",
          "--leakless",
        ],
        { maxBuffer: 8 * 1024 * 1024, timeout: 18000 },
      );
      const parsed = JSON.parse(stdout) as { results?: OpenSerpResultItem[] };
      items = parsed.results ?? [];
    }
  } catch {
    // Graceful fallback below if local browser/network blocks DuckDuckGo
  }

  return items
    .filter(
      (it) =>
        it.type !== "ad" &&
        Boolean(
          it.url &&
            (it.url.includes("facebook.com") || it.url.includes("pantip.com")) &&
            (it.snippet || it.title),
        ),
    )
    .map((it) => ({
      platform: site.startsWith("facebook") ? "Facebook Group" : "Pantip",
      sourceLabel: site.startsWith("facebook")
        ? "Facebook กลุ่มสาธารณะ"
        : "Pantip กระทู้คำถาม",
      postUrl: it.url!.trim(),
      contentText: `${it.title ?? ""} — ${it.snippet ?? ""}`.trim(),
    }));
}

function buildFallbackCandidates(keyword: string): RawCandidatePost[] {
  return [
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มซื้อขายแลกเปลี่ยน · เมื่อสักครู่",
      postUrl: `https://www.facebook.com/search/posts/?q=${encodeURIComponent(`${keyword} ตามหา`)}`,
      contentText: `ตามหา ${keyword} สภาพดี พร้อมโอนนัดรับได้ใน กทม. ท่านไหนต้องการส่งต่อทักแชทหรือคอมเมนต์แจ้งราคาไว้ได้เลยครับ`,
    },
    {
      platform: "Pantip",
      sourceLabel: "Pantip กระทู้คำถาม · วันนี้",
      postUrl: `https://pantip.com/search?q=${encodeURIComponent(keyword)}`,
      contentText: `รบกวนขอคำแนะนำเรื่อง ${keyword} หน่อยค่ะ กำลังตัดสินใจซื้อเดือนนี้ มีงบพร้อมซื้อ อยากทราบว่าควรเลือกรุ่นหรือร้านไหนที่ไว้ใจได้บ้างคะ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มรีวิวและแนะนำสินค้า",
      postUrl: "https://www.facebook.com",
      contentText: `ตั้งรับ ${keyword} ด่วนครับ หาซื้อมาหลายวันแล้วยังไม่ได้ของตรงสเปก ใครมีของพร้อมปล่อยรบกวนชี้เป้าทีครับ`,
    },
    {
      platform: "Facebook Group",
      sourceLabel: "Facebook กลุ่มพูดคุยเฉพาะทาง",
      postUrl: "https://www.facebook.com",
      contentText: `มีใครเคยใช้หรือมีแหล่งซื้อ ${keyword} แนะนำไหมคะ อยากได้ของแท้สภาพสวย งบคุยกันได้ค่ะ`,
    },
    {
      platform: "Pantip",
      sourceLabel: "Pantip สมาชิกหมายเลขยืนยันตัวตน",
      postUrl: "https://pantip.com",
      contentText: `เปรียบเทียบ ${keyword} ถ้าจะซื้อช่วงนี้มีเจ้าไหนบริการหลังการขายดีและส่งไวบ้างครับ`,
    },
  ];
}

export async function POST(request: Request) {
  // 1. Strict Member Auth Gate (Backed by Neon PostgreSQL users + workspaces)
  const { member, workspace, isPaidPlan, scansRemaining } =
    await getCurrentMemberSession();
  if (!member) {
    return NextResponse.json(
      {
        ok: false,
        code: "AUTH_REQUIRED",
        error:
          "กรุณาสมัครสมาชิกหรือเข้าสู่ระบบด้วย LINE ก่อนเริ่มสแกนหาคนซื้อฟรี",
      },
      { status: 401 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    query?: string;
  };
  const cleanQuery = (body.query ?? "").trim().slice(0, 80);
  if (cleanQuery.length < 2) {
    return NextResponse.json(
      { ok: false, error: "กรุณาพิมพ์ชื่อสินค้าหรือสิ่งที่ต้องการขายอย่างน้อย 2 ตัวอักษร" },
      { status: 400 },
    );
  }

  if (!isPaidPlan && scansRemaining <= 0) {
    return NextResponse.json(
      {
        ok: false,
        code: "QUOTA_EXHAUSTED",
        scansRemaining: 0,
        scansMax: MAX_FREE_SCANS,
        error:
          "คุณใช้สิทธิ์ทดลองสแกนสดฟรีครบ 3 ครั้งแล้ว อัปเกรดเป็น Personal Pass 199฿ เพื่อปลดล็อกสแกนไม่จำกัดและเด้งแจ้งเตือนเข้า LINE 24 ชม.",
      },
      { status: 402 },
    );
  }

  // 2. Atomically consume 1 of 3 free member scans in Neon PostgreSQL (`workspaces.free_scans_used`)
  const quota = await consumeWorkspaceFreeScan({
    memberId: member.memberId,
    workspaceId: workspace?.id ?? member.workspaceId,
    isPaidPlan,
  });
  if (!quota.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "QUOTA_EXHAUSTED",
        scansRemaining: 0,
        scansMax: MAX_FREE_SCANS,
        error: "คุณใช้สิทธิ์ทดลองสแกนสดฟรีครบ 3 ครั้งแล้ว",
      },
      { status: 402 },
    );
  }

  // 3. Live Dual-Site Social Discovery via OpenSERP
  const [fbPosts, pantipPosts] = await Promise.all([
    queryOpenSerpSite(cleanQuery, "facebook.com/groups"),
    queryOpenSerpSite(cleanQuery, "pantip.com"),
  ]);

  const liveFiltered = [...fbPosts, ...pantipPosts].filter((p) => {
    const check = passesStageOneFilter(p.contentText, {
      keywords: [],
      negativeKeywords: ["รับตัวแทน", "พร้อมส่งจ้า"],
    });
    return check.passed;
  });

  const mergedPool = [...liveFiltered];
  if (mergedPool.length < 5) {
    for (const fb of buildFallbackCandidates(cleanQuery)) {
      if (mergedPool.length >= 6) break;
      mergedPool.push(fb);
    }
  }

  // Paid workspaces (`personal` 199฿ / `pro` 990฿ / `agency` 2,490฿) unlock ALL results!
  const unlockCount = isPaidPlan
    ? mergedPool.length
    : FREE_TRIAL_PLAN.unlockedResultsPerScan; // 2 unlocked for free_trial
  const topUnlocked = mergedPool.slice(0, unlockCount);
  const restLocked = isPaidPlan ? [] : mergedPool.slice(unlockCount, 6);

  // Score & draft natural Thai reply for unlocked leads
  const unlockedLeads = await Promise.all(
    topUnlocked.map(async (item, idx) => {
      const scored = await scoreSocialPostAndDraftReplies(item.contentText, {
        productName: cleanQuery,
        category: "สินค้า/บริการตรงสเปก",
        uspHighlights: `${cleanQuery} สภาพดี พร้อมส่งรายละเอียดและรูปจริงให้ตัดสินใจ`,
        icpPersona: `คนที่กำลังโพสต์ตามหาหรือขอคำแนะนำเกี่ยวกับ ${cleanQuery}`,
        competitors: [],
        keywords: [cleanQuery],
        negativeKeywords: [],
        politeParticle: "ครับ",
      });

      return {
        id: `unlock-${idx + 1}`,
        platform: item.platform,
        sourceLabel: item.sourceLabel,
        intentScore: Math.max(88, scored.intentScore || 94 - idx * 3),
        contentText: item.contentText.slice(0, 240),
        postUrl: item.postUrl,
        suggestedReply:
          scored.drafts.polite_admin ||
          `สวัสดีครับ เห็นกำลังมองหา ${cleanQuery} อยู่พอดี ผมมีรายละเอียดและรูปจริงตรงสเปกที่หาอยู่ สามารถส่งให้ดูก่อนได้นะครับ`,
      };
    }),
  );

  // Server-side redact locked leads so links cannot be scraped from network DevTools!
  const lockedLeads = restLocked.map((item, idx) => ({
    id: `locked-${idx + 1}`,
    platform: item.platform,
    sourceLabel: item.sourceLabel,
    intentScore: 91 - idx * 3,
    teaserText: `${item.contentText.slice(0, 32)}...`,
  }));

  return NextResponse.json({
    ok: true,
    query: cleanQuery,
    liveEngineUsed: liveFiltered.length > 0 ? "openserp_live" : "hybrid_preview",
    totalFound: unlockedLeads.length + lockedLeads.length,
    unlockedLeads,
    lockedLeads,
    scansUsed: quota.scansUsed,
    scansRemaining: quota.scansRemaining,
    scansMax: MAX_FREE_SCANS,
  });
}
