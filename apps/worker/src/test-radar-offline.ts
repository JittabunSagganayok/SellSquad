import {
  type CampaignContextInput,
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import { pushLineHotLeadFlexAlert } from "./line-flex.js";

interface MockFbPost {
  id: string;
  groupName: string;
  author: string;
  url: string;
  contentText: string;
}

const DEMO_CAMPAIGN: CampaignContextInput & { minAlertScore: number } = {
  productName: "เซรั่มลดรอยสิว ClearSkin",
  category: "สกินแคร์ / ความงาม",
  uspHighlights:
    "สูตรอ่อนโยนไม่มีน้ำหอมและแอลกอฮอล์ ผิวแพ้ง่ายใช้ได้ไม่แสบ รอยดำจางไวใน 14 วัน ราคา 490 บาท",
  icpPersona:
    "คนผิวแพ้ง่ายที่เป็นสิวซ้ำซากและมีรอยดำ กำลังมองหาเซรั่มที่อ่อนโยนจริง",
  competitors: ["แบรนด์วิตามินซีเข้มข้น X", "เซรั่มกรดผลไม้ Y"],
  keywords: ["เซรั่ม", "ลดรอยสิว", "รอยดำ", "ผิวแพ้ง่าย"],
  negativeKeywords: ["มือสอง", "ส่งต่อ", "รับตัวแทน", "แลกเปลี่ยน"],
  politeParticle: "ค่ะ",
  contactCtaText: "LINE @clearskin",
  minAlertScore: 75,
};

const MOCK_FB_FEED: MockFbPost[] = [
  {
    id: "fb-001",
    groupName: "กลุ่มรีวิวสกินแคร์กู้ผิวพัง",
    author: "Mook P.",
    url: "https://www.facebook.com/groups/skincare/posts/1001",
    contentText:
      "มีใครแนะนำเซรั่มลดรอยสิวสำหรับคนผิวแพ้ง่ายบ้างไหมคะ ลองมาหลายตัวแล้วแสบผิวมาก งบไม่เกินพันค่ะ",
  },
  {
    id: "fb-002",
    groupName: "ตลาดนัดสกินแคร์ราคาส่ง",
    author: "ร้านบิวตี้ช็อป",
    url: "https://www.facebook.com/groups/market/posts/1002",
    contentText:
      "เซรั่มลดรอยสิวของเข้าใหม่ พร้อมส่งค่ะ มีบริการเก็บเงินปลายทาง ทักแชทแม่ค้าได้เลย พิกัดหน้าโปรไฟล์",
  },
  {
    id: "fb-003",
    groupName: "ส่งต่อสกินแคร์สภาพนางฟ้า",
    author: "Pimchanok",
    url: "https://www.facebook.com/groups/secondhand/posts/1003",
    contentText:
      "ขออนุญาตส่งต่อเซรั่มลดรอยสิวมือสองค่ะ เหลือประมาณ 80% แบ่งปัน 250 รวมส่ง",
  },
  {
    id: "fb-004",
    groupName: "สมาคมคนเป็นสิว ผิวแพ้ง่าย",
    author: "Nattapong K.",
    url: "https://www.facebook.com/groups/acne/posts/1004",
    contentText:
      "เพิ่งลองเซรั่มวิตามินซีเข้มข้นแล้วหน้าเห่อแสบแดงมากครับ อยากเปลี่ยนมาใช้ตัวที่ลดรอยดำแบบอ่อนโยนจริงๆ มีตัวไหนแนะนำไหมครับ",
  },
  {
    id: "fb-005",
    groupName: "รีวิวคาเฟ่กรุงเทพ",
    author: "Beam",
    url: "https://www.facebook.com/groups/cafe/posts/1005",
    contentText:
      "แถวอารีย์มีร้านกาแฟเงียบๆ นั่งทำงานได้ทั้งวันแนะนำไหมครับ ขอมีปลั๊กไฟด้วย",
  },
  {
    id: "fb-006",
    groupName: "ป้ายยาของดีบอกต่อ",
    author: "AffiliateBot",
    url: "https://www.facebook.com/groups/deals/posts/1006",
    contentText:
      "รวมเซรั่มลดรอยสิวลดราคา 50% กดสั่งเลยที่ https://s.shopee.co.th/xyz123",
  },
];

async function runOfflineRadarSimulation() {
  console.log("============================================================");
  console.log("⚡ SellSquad Offline Facebook Radar Simulator");
  console.log(
    `AI Mode: ${process.env.GEMINI_API_KEY ? "LIVE Gemini 2.5 Flash" : "Offline Deterministic Fallback (ฟรี 0 บาท)"}`,
  );
  console.log("============================================================\n");

  let stage1Blocked = 0;
  let stage2Passed = 0;
  let lineAlertsTriggered = 0;

  for (const post of MOCK_FB_FEED) {
    console.log(`📌 [${post.id}] ${post.groupName} (${post.author})`);
    console.log(`   ข้อความ: "${post.contentText}"`);

    // Stage 1: Zero-cost Thai seller-spam & negative keyword filter
    const stage1 = passesStageOneFilter(post.contentText, {
      keywords: DEMO_CAMPAIGN.keywords,
      negativeKeywords: DEMO_CAMPAIGN.negativeKeywords,
    });

    if (!stage1.passed) {
      stage1Blocked++;
      console.log(`   ❌ ตัดทิ้งตั้งแต่ด่าน 1 (ประหยัดค่า AI): ${stage1.reason}\n`);
      continue;
    }

    stage2Passed++;
    console.log(
      `   ✅ ผ่านด่าน 1 (ตรงคำค้นหา: ${stage1.matchedKeywords.join(", ")}) -> ส่งวิเคราะห์ AI ด่าน 2...`,
    );

    // Stage 2: AI Intent Scoring + 3-Tone Thai Reply Drafting
    const scored = await scoreSocialPostAndDraftReplies(
      post.contentText,
      DEMO_CAMPAIGN,
    );

    console.log(
      `   🎯 คะแนนโอกาสซื้อ: ${scored.intentScore}% (${scored.buyerStage})`,
    );
    console.log(`   📝 สรุป: ${scored.intentSummary}`);
    console.log(`   💬 ร่างป้ายยา (ผู้ใช้จริง): ${scored.drafts.user_review}`);

    // Stage 3: LINE OA Flex Alert check
    if (scored.intentScore >= DEMO_CAMPAIGN.minAlertScore) {
      lineAlertsTriggered++;
      await pushLineHotLeadFlexAlert({
        lineUserId: "U_DEMO_OFFLINE_USER",
        productName: DEMO_CAMPAIGN.productName,
        platform: "FACEBOOK",
        intentScore: scored.intentScore,
        postSnippet: post.contentText,
        suggestedReply: scored.drafts.user_review,
        postUrl: post.url,
      });
    }
    console.log("");
  }

  console.log("============================================================");
  console.log("📊 สรุปผลการทดสอบเรดาร์ (Offline Simulation Summary)");
  console.log(`- โพสต์ทั้งหมดที่สแกน: ${MOCK_FB_FEED.length} โพสต์`);
  console.log(
    `- ตัดโพสต์ขยะ/แม่ค้าทิ้งฟรีที่ด่าน 1: ${stage1Blocked} โพสต์ (ประหยัดค่า LLM ${Math.round((stage1Blocked / MOCK_FB_FEED.length) * 100)}%)`,
  );
  console.log(`- ลูกค้าตัวจริงที่ผ่านเข้าด่าน 2: ${stage2Passed} โพสต์`);
  console.log(`- แจ้งเตือน Hot Lead เข้า LINE OA: ${lineAlertsTriggered} รายการ`);
  console.log("============================================================");
}

runOfflineRadarSimulation().catch((err) => {
  console.error(err);
  process.exit(1);
});
