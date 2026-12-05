import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  type CampaignContextInput,
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import {
  fetchDeepFacebookGroupViaCrawlee,
  fetchWideSocialPostsViaOpenSerp,
  type ScrapedSocialPost,
} from "./scraper.js";

function loadRootEnvFiles() {
  const candidates = [
    resolve(process.cwd(), "../../.env.local"),
    resolve(process.cwd(), "../../.env"),
    resolve(process.cwd(), "../web/.env.local"),
    resolve(process.cwd(), ".env"),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      const val = line
        .slice(eqIdx + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (val && !process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

async function runLiveDualModeRadarTest() {
  loadRootEnvFiles();

  const args = process.argv.slice(2);
  const groupFlagIdx = args.indexOf("--group");
  const optionalGroupUrl =
    groupFlagIdx !== -1 ? args[groupFlagIdx + 1] : process.env.FB_PUBLIC_GROUP_URL;
  const keywordArg = args.find(
    (a, idx) => !a.startsWith("--") && (groupFlagIdx === -1 || idx !== groupFlagIdx + 1),
  );

  const keywords = keywordArg
    ? keywordArg
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : ["เซรั่ม", "ลดรอยสิว", "ผิวแพ้ง่าย"];

  const campaign: CampaignContextInput & { minAlertScore: number } = {
    productName: "เซรั่มลดรอยสิว ClearSkin",
    category: "สกินแคร์ / ความงาม",
    uspHighlights:
      "สูตรอ่อนโยนไม่มีน้ำหอมและแอลกอฮอล์ ผิวแพ้ง่ายใช้ได้ไม่แสบ รอยดำจางไวใน 14 วัน ราคา 490 บาท",
    icpPersona: "คนที่กำลังถามหาเซรั่มลดรอยสิวสำหรับคนผิวแพ้ง่าย",
    competitors: [],
    keywords,
    negativeKeywords: ["มือสอง", "ส่งต่อ", "รับตัวแทน"],
    politeParticle: "ค่ะ",
    contactCtaText: "LINE @clearskin",
    minAlertScore: 75,
  };

  console.log("============================================================");
  console.log("⚡ SellSquad LIVE Open-Source Social Radar (Zero Paid Keys!)");
  console.log(`🔍 คำค้นหา: ${keywords.join(", ")}`);
  console.log(
    `🧠 โหมด AI: ${process.env.GEMINI_API_KEY ? "Gemini 2.5 Flash (ของจริง)" : "Local Thai Fallback (ฟรี 0 บาท)"}`,
  );
  console.log("============================================================\n");

  const allPosts: ScrapedSocialPost[] = [];

  // 1. Always run Tier 1 Default: Zero-Login Wide Social Discovery via OpenSERP
  console.log(
    "🌐 [โหมดหลัก Default] กำลังกวาดหาโพสต์สาธารณะทั่วโซเชียลด้วย OpenSERP (ไม่ต้องล็อกอิน)...",
  );
  const widePosts = await fetchWideSocialPostsViaOpenSerp({
    keywords,
    sites: ["facebook.com/groups", "pantip.com"],
    limitPerSite: 5,
  });
  allPosts.push(...widePosts);
  console.log(`   ✓ OpenSERP ดึงโพสต์จริงมาได้ ${widePosts.length} รายการ\n`);

  // 2. Run Tier 2 Optional if a Facebook Group URL was supplied
  if (optionalGroupUrl) {
    console.log(
      `🕵️ [โหมดเสริม Deep Group] กำลังใช้ Crawlee + Playwright เลื่อนดูดโพสต์สดในกลุ่ม: ${optionalGroupUrl}...`,
    );
    const deepPosts = await fetchDeepFacebookGroupViaCrawlee({
      groupUrls: [optionalGroupUrl],
      maxPostsPerGroup: 6,
    });
    allPosts.push(...deepPosts);
    console.log(`   ✓ Crawlee ดึงโพสต์สดในกลุ่มมาได้ ${deepPosts.length} รายการ\n`);
  }

  let rejectedNoise = 0;
  let qualifiedLeads = 0;

  for (const [idx, post] of allPosts.entries()) {
    console.log(`------------------------------------------------------------`);
    console.log(
      `#${idx + 1} [${post.platform.toUpperCase()} · ${post.engineUsed}]`,
    );
    console.log(`🔗 ลิงก์จริง: ${post.postUrl}`);
    console.log(`📄 ข้อความ: ${post.contentText.slice(0, 220)}`);

    const stage1 = passesStageOneFilter(post.contentText, {
      keywords: campaign.keywords,
      negativeKeywords: campaign.negativeKeywords,
    });

    if (!stage1.passed) {
      rejectedNoise++;
      console.log(`❌ ตัดออกที่ด่าน 1 (ประหยัดค่า AI): ${stage1.reason}`);
      continue;
    }

    qualifiedLeads++;
    const scored = await scoreSocialPostAndDraftReplies(
      post.contentText,
      campaign,
    );
    console.log(`✅ ผ่านคัดกรอง! คะแนนโอกาสซื้อ: ${scored.intentScore}%`);
    console.log(`💬 ร่างคำตอบป้ายยา: ${scored.drafts.user_review}`);
  }

  console.log(`\n============================================================`);
  console.log(`📊 สรุปผลการดึงโพสต์จริง (Live Open-Source Radar Summary)`);
  console.log(`- ดึงโพสต์จริงจากโซเชียลทั้งหมด: ${allPosts.length} โพสต์`);
  console.log(`- กรองโพสต์แม่ค้า/ขายของ/ไม่ตรงออกอัตโนมัติ: ${rejectedNoise} โพสต์`);
  console.log(`- โพสต์ลูกค้ากลุ่มเป้าหมายพร้อมไปตอบ: ${qualifiedLeads} โพสต์`);
  console.log(`============================================================`);
}

runLiveDualModeRadarTest().catch((err) => {
  console.error("❌ เกิดข้อผิดพลาด:", err);
  process.exit(1);
});
