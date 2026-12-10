import assert from "node:assert/strict";
import {
  getBuyerIntentTier,
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "../packages/ai/src/index.ts";
import {
  buildFacebookBuyerQueries,
  isFacebookPostPermalink,
  isPostWithinMaxAgeDays,
  prepareCandidatePostForFilter,
} from "../apps/web/src/lib/campaign-scanner.ts";
import { extractFacebookGroupSlug } from "../apps/web/src/lib/campaign-service.ts";
import { buildLeadAlertFlexMessage } from "../apps/web/src/lib/line-notifier.ts";
import { normalizeThaiPhoneToE164 } from "../packages/auth/src/index.ts";
import {
  CREDIT_TOPUP_PACKS,
  FREE_TRIAL_PLAN,
  SEARCH_WINDOW_HOURS,
  SELLSQUAD_PLANS,
  STARTER_SEARCHES_PER_WINDOW,
} from "../packages/billing/src/plans.ts";
import {
  consumeOneFreeScan,
  createNewMemberPayload,
  decodeMemberCookie,
  encodeMemberCookie,
} from "../apps/web/src/lib/member-session.ts";

interface CaseResult {
  id: string;
  name: string;
  passed: boolean;
  error?: string;
}

const results: CaseResult[] = [];

async function runCase(id: string, name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    results.push({ id, name, passed: true });
    console.log(`  ✅ [${id}] ${name}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, name, passed: false, error: msg });
    console.error(`  ❌ [${id}] ${name}\n     ↳ ${msg}`);
  }
}

async function main() {
  console.log("\n🧪 SellScout Automated Unit, Security & Pricing Test Suite\n");

  // -------------------------------------------------------------------------
  // Module 1: Thai Seller Spam Filter & AI Scorer (TC-AI-01 .. TC-AI-06)
  // -------------------------------------------------------------------------
  console.log("📦 Module 1: AI Filter & Natural Thai Drafter");

  await runCase(
    "TC-AI-01",
    "บล็อกโพสต์แม่ค้าที่มีคำว่า 'พร้อมส่ง' และ 'เก็บปลายทาง'",
    () => {
      const r = passesStageOneFilter(
        "เซรั่มลดรอยสิวของแท้ พร้อมส่งจ้า มีบริการเก็บปลายทาง ทักแชทเลย",
        { keywords: ["เซรั่ม"], negativeKeywords: [] },
      );
      assert.equal(r.passed, false);
    },
  );

  await runCase(
    "TC-AI-02",
    "บล็อกโพสต์ป้ายราคาขายปลีกไทย ('390.-')",
    () => {
      const r = passesStageOneFilter(
        "โปรวันนี้เซรั่มหน้าใส ขวดละ 390.- ส่งฟรีทั่วไทย",
        { keywords: ["เซรั่ม"], negativeKeywords: [] },
      );
      assert.equal(r.passed, false);
    },
  );

  await runCase(
    "TC-AI-03",
    "บล็อกโพสต์รับตัวแทนจำหน่าย & ลิงก์ Shopee Affiliate",
    () => {
      const r1 = passesStageOneFilter("เปิดบิลวันนี้ รับตัวแทนจำหน่ายเรทส่งตั้งแต่ชิ้นแรก", {
        keywords: [],
        negativeKeywords: [],
      });
      const r2 = passesStageOneFilter("พิกัดกดสั่งเลย https://s.shopee.co.th/99abc", {
        keywords: [],
        negativeKeywords: [],
      });
      assert.equal(r1.passed, false);
      assert.equal(r2.passed, false);
    },
  );

  await runCase(
    "TC-AI-04",
    "บล็อกคำต้องห้ามเฉพาะแคมเปญ (Negative Keywords)",
    () => {
      const r = passesStageOneFilter("ส่งต่อมือสอง เซรั่มใช้ไป 2 ครั้งค่ะ", {
        keywords: ["เซรั่ม"],
        negativeKeywords: ["ส่งต่อมือสอง"],
      });
      assert.equal(r.passed, false);
    },
  );

  await runCase(
    "TC-AI-05",
    "ปล่อยผ่านโพสต์คนหาซื้อจริงทั้งกลุ่ม C2C (Rolex/รถ) และ B2B (สกินแคร์)",
    () => {
      const c2c = passesStageOneFilter(
        "ตามหา Rolex Submariner มือสอง ปีใหม่ๆ นัดรับใน กทม. ได้ครับ",
        { keywords: ["Rolex"], negativeKeywords: [] },
      );
      const b2b = passesStageOneFilter(
        "มีใครแนะนำเซรั่มลดรอยสิวสำหรับคนผิวแพ้ง่ายบ้างไหมคะ งบไม่เกินพันค่ะ",
        { keywords: ["เซรั่ม"], negativeKeywords: [] },
      );
      assert.equal(c2c.passed, true);
      assert.equal(b2b.passed, true);
    },
  );

  await runCase(
    "TC-AI-06",
    "สร้างร่างคำตอบภาษาไทยครบ 3 โทน พร้อมคำลงท้ายตามที่กำหนด",
    async () => {
      const scored = await scoreSocialPostAndDraftReplies(
        "มีใครแนะนำเซรั่มลดรอยสิวผิวแพ้ง่ายบ้างไหมคะ งบไม่เกินพันค่ะ",
        {
          productName: "ClearSkin Serum",
          category: "สกินแคร์",
          uspHighlights: "ปราศจากน้ำหอมและแอลกอฮอล์ รอยสิวจางไว",
          icpPersona: "คนผิวแพ้ง่ายที่มีรอยสิว",
          competitors: [],
          keywords: ["เซรั่มลดรอยสิว"],
          negativeKeywords: [],
          politeParticle: "ค่ะ",
        },
      );
      assert.ok(scored.intentScore >= 0 && scored.intentScore <= 100);
      assert.ok(scored.drafts.user_review.length > 15);
      assert.ok(scored.drafts.expert_guru.length > 15);
      assert.ok(scored.drafts.polite_admin.length > 15);
    },
  );

  await runCase(
    "TC-AI-07",
    "ค้นหา 'Honda' บล็อกโพสต์อะไหล่ (ล้อ/เกียร์/OBD2), อู่ซ่อม, เซลล์ขายรถ และโพสต์คุยทั่วไป แต่ปล่อยผ่านคนหาซื้อรถจริง",
    () => {
      const hondaCtx = {
        productName: "Honda",
        category: "รถยนต์",
        keywords: ["honda", "hrv", "freed", "city"],
        negativeKeywords: [],
      };

      // Non-car-buying posts that MUST be blocked
      assert.equal(
        passesStageOneFilter(
          "ขออนุญาติตั้งรับ ตามหาล้อ HRV Rs ปี2026-2027ค่ะ",
          hondaCtx,
        ).passed,
        false,
        "Expected wheel wanted post to be blocked for car campaign",
      );
      assert.equal(
        passesStageOneFilter(
          "ตั้งรับ honda b series พร้อม เกียร์mt กล่อง สายไฟ ขอแบบพร้อมวางครับ",
          hondaCtx,
        ).passed,
        false,
        "Expected engine/gearbox swap post to be blocked",
      );
      assert.equal(
        passesStageOneFilter(
          "OBD2 ซื้อรุ่นไหนดีครับ ใช้กับ Honda HRV Rs 2025",
          hondaCtx,
        ).passed,
        false,
        "Expected OBD2 accessory post to be blocked",
      );
      assert.equal(
        passesStageOneFilter(
          "อยากถอยรถใหม่ Honda City ออกรถเพียง 3,491 บาท ฟรีดาวน์ ผ่อนเริ่มต้น 6,733 บ.",
          hondaCtx,
        ).passed,
        false,
        "Expected salesperson installment ad to be blocked",
      );
      assert.equal(
        passesStageOneFilter(
          "วันหยุดพาเจ้า Honda City ไปขับเล่นเขาใหญ่อากาศดีมากครับ",
          hondaCtx,
        ).passed,
        false,
        "Expected casual club chatter without buyer intent to be blocked",
      );

      // Genuine car-buying posts that MUST pass
      const directBuyer = passesStageOneFilter(
        "ตามหา Honda Freed เจ้าของขายเอง ไม่เกิน 2.5 พร้อมจบสดค่ะ ทิ้งช่องทางการติดต่อไว้ให้หน่อยค่ะ",
        hondaCtx,
      );
      const modelComparer = passesStageOneFilter(
        "Honda City e:HEV 2026 รุ่น Rs กับ Sv ทุกคนจะเลือกรุ่นไหน เพราะอะไรครับ",
        hondaCtx,
      );
      assert.equal(directBuyer.passed, true);
      assert.equal(directBuyer.detectedIntentTier, "very_high");
      assert.equal(modelComparer.passed, true);
      assert.equal(modelComparer.detectedIntentTier, "high");
    },
  );

  await runCase(
    "TC-AI-08",
    "เกณฑ์ระดับโอกาสซื้อแม่นยำ 3 ระดับ: สูงมาก (ตั้งรับ/พร้อมจบ) · สูง (มีงบ/เทียบรุ่น) · กลาง (ขอคำแนะนำเบื้องต้น)",
    async () => {
      const carCampaign = {
        productName: "Honda Freed",
        category: "รถยนต์มือสอง",
        uspHighlights: "รถบ้านมือเดียว สภาพสวย ไม่เคยชน",
        icpPersona: "คนหาซื้อรถครอบครัวมือสอง",
        competitors: [],
        keywords: ["honda"],
        negativeKeywords: [],
        politeParticle: "ครับ",
      };

      const veryHigh = await scoreSocialPostAndDraftReplies(
        "ตามหา Honda Freed เจ้าของขายเอง ไม่เกิน 2.5 พร้อมจบสดค่ะ",
        carCampaign,
      );
      const high = await scoreSocialPostAndDraftReplies(
        "กำลังจะซื้อรถครอบครัว มีงบไม่เกิน 4 แสน เลือกรุ่นไหนคุ้มกว่ากันครับ",
        carCampaign,
      );
      const medium = await scoreSocialPostAndDraftReplies(
        "ขอคำแนะนำรถครอบครัวประหยัดน้ำมันหน่อยครับ น่าใช้ไหม",
        carCampaign,
      );

      assert.equal(getBuyerIntentTier(veryHigh.intentScore).labelTh, "สูงมาก");
      assert.equal(getBuyerIntentTier(high.intentScore).labelTh, "สูง");
      assert.equal(getBuyerIntentTier(medium.intentScore).labelTh, "กลาง");
    },
  );

  await runCase(
    "TC-AI-09",
    "บล็อกลิงก์ Pantip, หน้าเพจเต็นท์รถ และหน้าโฮมกลุ่ม รับเฉพาะลิงก์โพสต์จริงบน Facebook เท่านั้น",
    () => {
      assert.equal(isFacebookPostPermalink("https://pantip.com/topic/40887709"), false);
      assert.equal(
        isFacebookPostPermalink("https://www.facebook.com/HondaCertifiedUsedCarByBom"),
        false,
      );
      assert.equal(
        isFacebookPostPermalink("https://www.facebook.com/groups/181767055247269"),
        false,
      );
      assert.equal(
        isFacebookPostPermalink(
          "https://www.facebook.com/groups/1008190656664982/permalink/2435969947220372",
        ),
        true,
      );
      assert.equal(
        isFacebookPostPermalink(
          "https://www.facebook.com/groups/1137871536633307/posts/2632355527184893",
        ),
        true,
      );
    },
  );

  await runCase(
    "TC-AI-10",
    "บล็อกโพสต์ของหาย/ถูกขโมย (Rolex ถูกขโมย), นาฬิกาก็อปเกรด และโพสต์ประกาศขายรถ ('ปรับราคา ขาย... เจ้าของขายเองครับ')",
    () => {
      assert.equal(
        passesStageOneFilter(
          "Rolex Market TH | ขอความช่วยเหลือหน่อยครับ ตอนนี้กำลังตามหานาฬิกา 2 เรือนที่ถูกขโมย!! เป็นนาฬิกา Rolex ทั้ง 2 เรือน",
          {
            productName: "rolex มือสอง",
            keywords: ["rolex"],
            negativeKeywords: [],
          },
        ).passed,
        false,
        "Expected stolen Rolex alert post to be blocked",
      );

      assert.equal(
        passesStageOneFilter(
          "นาฬิกาก็็อปเกรดมิลเลอร์มือสองโดยตรง | ตามหา Rolex Daytona เครื่อง 7750",
          {
            productName: "rolex มือสอง",
            keywords: ["rolex"],
            negativeKeywords: [],
          },
        ).passed,
        false,
        "Expected replica/copy watch post to be blocked",
      );

      assert.equal(
        passesStageOneFilter(
          "ตามหา civic rs ค่ะ ออกรถครั้งแรก — ด่วน ปรับราคา ขาย honda civic fe ตัว rs ehev ปี 24 สีขาว ไมล์ 31,XXX เจ้าของขายเองครับ ไม่มีชน ไม่มีอุบัติเหตุ",
          {
            productName: "honda civic 2020",
            keywords: ["honda", "civic"],
            negativeKeywords: [],
          },
        ).passed,
        false,
        "Expected seller price-cut listing with snippet to be blocked",
      );
    },
  );

  await runCase(
    "TC-AI-11",
    "ตัวกรองช่วงเวลาโพสต์ (Default ไม่เกิน 30 วัน) คัดโพสต์เก่าเกิน 1 เดือน / ปีเก่าออกแม่นยำ",
    () => {
      const refNow = new Date("2026-12-08T10:00:00Z");

      // Within 30 days -> PASS
      assert.equal(
        isPostWithinMaxAgeDays("3 days ago ตามหา Honda Civic ค่ะ", 30, refNow)
          .withinRange,
        true,
      );
      assert.equal(
        isPostWithinMaxAgeDays("Nov 20, 2026 ตั้งรับ Rolex Submariner", 30, refNow)
          .withinRange,
        true,
      );
      assert.equal(
        isPostWithinMaxAgeDays("2 สัปดาห์ที่ผ่านมา หาซื้อกล้องครับ", 30, refNow)
          .withinRange,
        true,
      );

      // Older than 30 days -> REJECT when maxPostAgeDays = 30
      assert.equal(
        isPostWithinMaxAgeDays("2 months ago ตามหา Honda Civic", 30, refNow)
          .withinRange,
        false,
      );
      assert.equal(
        isPostWithinMaxAgeDays("Oct 1, 2026 ตามหา Rolex", 30, refNow)
          .withinRange,
        false,
      );
      assert.equal(
        isPostWithinMaxAgeDays("4y · Public ตั้งรับรถมือสอง", 30, refNow)
          .withinRange,
        false,
      );
      assert.equal(
        isPostWithinMaxAgeDays("22 ก.ค. 66 ขอคำแนะนำรถมือสอง", 30, refNow)
          .withinRange,
        false,
      );

      // Passes when user expands range to 90 days for Oct 1 (~68 days ago)
      assert.equal(
        isPostWithinMaxAgeDays("Oct 1, 2026 ตามหา Rolex", 90, refNow)
          .withinRange,
        true,
      );
    },
  );

  await runCase(
    "TC-AI-12",
    "บล็อกโพสต์หลุดกรองจาก Deep Research: จ้าง KOL/Influencer, ร้านรับซื้อ-จำนำ, สเปคขายมือสองไม่พิมพ์คำว่าขาย, 'ตามหาเนื้อคู่/ใครตามหา' และ ISO กล้อง",
    () => {
      // KOL / UGC hiring ad using "ตามหา" + "Budget"
      assert.equal(
        passesStageOneFilter(
          "ตามหา Influencer / UGC Creator รีวิวเซรั่มสำหรับผิวเป็นสิว Budget : 250 บาท/คลิป",
          { productName: "เซรั่ม", keywords: ["เซรั่ม"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected KOL recruitment post to be blocked",
      );

      // Seller using "ตามหาเนื้อคู่" & "ใครกำลังตามหา"
      assert.equal(
        passesStageOneFilter(
          "Rolex Submariner ปี 2022 Full Set สภาพสวยกริบ ตามหาเนื้อคู่ครับ 099-369-1234",
          { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected seller 'ตามหาเนื้อคู่' post to be blocked",
      );
      assert.equal(
        passesStageOneFilter(
          "ใครกำลังตามหา Rolex Explorer สวยกริบ ใบไทย เข้ามาดูที่ร้านได้เลย",
          { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected seller 'ใครกำลังตามหา' hook to be blocked",
      );

      // Pawnshop / dealer multi-brand buying ad
      assert.equal(
        passesStageOneFilter(
          "WTB : ตามหาด่วน Patek / Rolex รับซื้อ | จำนำ | แลกเปลี่ยน | ฝากขาย นาฬิกาหรู ให้ราคาสูงที่สุด จ่ายสดทันที ส่งรูปประเมินราคาฟรี",
          { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected pawnshop / dealer buying ad to be blocked",
      );

      // Thai marketplace listing omitting the word "ขาย" (battery health + specs + price)
      assert.equal(
        passesStageOneFilter(
          "iPhone 15 Pro 128gb เครื่องศูนย์ไทย สุขภาพแบต 88% อีมี่ตรง กล่องครบ ราคา 25,900 บาท",
          { productName: "iPhone 15", keywords: ["iphone 15"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected spec+price seller listing without 'ขาย' to be blocked",
      );

      // Camera ISO should not trigger English "ISO" (In Search Of) buyer intent
      assert.equal(
        passesStageOneFilter(
          "Shooting Fujifilm XT5 at ISO 1600 tonight in Bangkok street market",
          { productName: "Fujifilm", keywords: ["fujifilm"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected camera ISO number not to falsely trigger buyer intent",
      );

      // Replica / custom frankenwatch listing ("งานประกอบลงรูปมาได้ครับ")
      assert.equal(
        passesStageOneFilter(
          "นาฬิกามือสอง โพสต์ขายฟรี | ตามหา Rolex งานประกอบลงรูปมาได้ครับ",
          { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
        ).passed,
        false,
        "Expected custom/clone watch 'งานประกอบ' post to be blocked",
      );

      // Genuine Thai buyer asking price / budget ("ขอราคา / งบไม่เกิน") MUST still pass!
      assert.equal(
        passesStageOneFilter(
          "หาซื้อ MacBook Air M1 ราคาไม่เกิน 15,000 บาท ขอแบต 95+ นัดรับฝั่งธน",
          { productName: "MacBook Air", keywords: ["macbook"], negativeKeywords: [] },
        ).passed,
        true,
        "Expected genuine buyer with 'ราคาไม่เกิน 15,000 บาท' to pass",
      );
    },
  );

  await runCase(
    "TC-AI-13",
    "Comment-Contamination Shield: แยก Title ผู้ซื้อจริงออกจาก Snippet คอมเมนต์ผู้ขาย และตัดโพสต์คนขายที่โดนต่อท้ายด้วย 'ตามหาค่ะ'",
    () => {
      // Case A: Real buyer OP in Title + competing seller comment in Snippet
      const buyerWithSellerReply = prepareCandidatePostForFilter(
        {
          rawTitle: "ตามหา Rolex explore 36 mm งบไม่เกิน 200K ครับ",
          rawSnippet:
            "ขออนุญาตฝากค่ะ Like new op 36 หน้าดำ ปี21 อปก: กล่องนอก กล่องใน การ์ด 249,999",
          contentText:
            "ตามหา Rolex explore 36 mm งบไม่เกิน 200K ครับ — ขออนุญาตฝากค่ะ Like new op 36 หน้าดำ ปี21 อปก: กล่องนอก กล่องใน การ์ด 249,999",
        },
        { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
      );
      assert.equal(
        buyerWithSellerReply.contentForScoring,
        "ตามหา Rolex explore 36 mm งบไม่เกิน 200K ครับ",
      );
      assert.equal(
        passesStageOneFilter(buyerWithSellerReply.contentForScoring, {
          productName: "Rolex",
          keywords: ["rolex"],
          negativeKeywords: [],
        }).passed,
        true,
      );

      // Case B: Seller OP in Title + stray "ตามหาค่ะ" snippet from adjacent feed
      const sellerTitleAdjacentSnippet = prepareCandidatePostForFilter(
        {
          rawTitle: "✨ Rolex Oyster Perpetual Multi-color ✨ Ref. 126000",
          rawSnippet: "ตามหาค่ะ. 0 reactions · 1 comment",
          contentText:
            "✨ Rolex Oyster Perpetual Multi-color ✨ Ref. 126000 — ตามหาค่ะ. 0 reactions · 1 comment",
        },
        { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
      );
      assert.equal(
        passesStageOneFilter(sellerTitleAdjacentSnippet.contentForScoring, {
          productName: "Rolex",
          keywords: ["rolex"],
          negativeKeywords: [],
        }).passed,
        false,
        "Expected luxury catalog headline + adjacent 'ตามหาค่ะ 0 reactions' to be blocked",
      );

      const explicitSellerTitle = prepareCandidatePostForFilter(
        {
          rawTitle: "Rolex Submariner Full Set ปี 2023 สภาพสวยกริบ ราคา 390,000 บาท",
          rawSnippet: "ตามหาค่ะ 0 reactions",
          contentText:
            "Rolex Submariner Full Set ปี 2023 สภาพสวยกริบ ราคา 390,000 บาท — ตามหาค่ะ 0 reactions",
        },
        { productName: "Rolex", keywords: ["rolex"], negativeKeywords: [] },
      );
      assert.equal(
        passesStageOneFilter(explicitSellerTitle.contentForScoring, {
          productName: "Rolex",
          keywords: ["rolex"],
          negativeKeywords: [],
        }).passed,
        false,
        "Expected seller headline to stay blocked even if snippet says 'ตามหาค่ะ'",
      );

      // Case C: Wrong model in buyer headline ("14pro") + "iPhone 15" in seller comment
      const wrongModelBuyer = prepareCandidatePostForFilter(
        {
          rawTitle: "ซื้อ-ขาย iPhone มือสอง | ตามหา 14pro",
          rawSnippet: "iPhone 15 plus 128gb ศูนย์ไทย ราคา 21,900 บาท",
          contentText:
            "ซื้อ-ขาย iPhone มือสอง | ตามหา 14pro — iPhone 15 plus 128gb ศูนย์ไทย ราคา 21,900 บาท",
        },
        { productName: "iPhone 15", keywords: ["iphone 15"], negativeKeywords: [] },
      );
      assert.equal(
        passesStageOneFilter(wrongModelBuyer.contentForScoring, {
          productName: "iPhone 15",
          keywords: ["iphone 15"],
          negativeKeywords: [],
        }).passed,
        false,
        "Expected 14pro buyer post not to match iPhone 15 via seller comment",
      );
    },
  );

  await runCase(
    "TC-AI-14",
    "Query Builder: คงคำค้นภาษาไทยแม้ชื่อแบรนด์เป็นอังกฤษ (Rolex/Honda Civic), หลีกเลี่ยง 'ตามหา' ในหมวดสกินแคร์ (กัน KOL), และสลับเป็น EN เมื่อ locale='en'",
    () => {
      const thWatch = buildFacebookBuyerQueries({
        keyword: "ปล่อย Rolex Submariner",
        productName: "Rolex Submariner",
        locale: "th",
      });
      assert.ok(thWatch.some((q) => q.includes('"หาซื้อ"') && q.includes("Rolex Submariner")));
      assert.ok(!thWatch.some((q) => q.includes("looking for")));
      assert.ok(!thWatch.some((q) => q.includes(" OR ")));

      const thSkincare = buildFacebookBuyerQueries({
        keyword: "เซรั่มลดสิว",
        productName: "ClearSkin",
        category: "สกินแคร์ / ความงาม",
        locale: "th",
      });
      assert.ok(thSkincare.some((q) => q.includes('"แนะนำหน่อย"')));
      assert.ok(!thSkincare.some((q) => q.includes('"ตามหา"')));

      const enWatch = buildFacebookBuyerQueries({
        keyword: "Rolex Submariner",
        productName: "Rolex Submariner",
        locale: "en",
      });
      assert.ok(enWatch.some((q) => q.includes('"looking to buy"') || q.includes('"WTB"')));
    },
  );

  // -------------------------------------------------------------------------
  // Module 2: Auth, Thai Phone Normalization & HMAC Cookie Guard (TC-AUTH)
  // -------------------------------------------------------------------------
  console.log("\n🔐 Module 2: Auth, Phone E.164 & HMAC Session Security");

  await runCase(
    "TC-AUTH-01",
    "แปลงเบอร์มือถือไทย 08x / 09x / 06x เป็นมาตรฐาน +66",
    () => {
      assert.equal(normalizeThaiPhoneToE164("081-234-5678"), "+66812345678");
      assert.equal(normalizeThaiPhoneToE164("095 111 2222"), "+66951112222");
      assert.equal(normalizeThaiPhoneToE164("0629998888"), "+66629998888");
    },
  );

  await runCase(
    "TC-AUTH-02",
    "รองรับเบอร์ที่ขึ้นต้นด้วย +66 หรือ 66 โดยไม่ซ้อนรหัสประเทศ",
    () => {
      assert.equal(normalizeThaiPhoneToE164("+66812345678"), "+66812345678");
      assert.equal(normalizeThaiPhoneToE164("66812345678"), "+66812345678");
    },
  );

  await runCase(
    "TC-AUTH-03",
    "ปฏิเสธเบอร์บ้าน (02) หรือเบอร์สั้นผิดรูปแบบ",
    () => {
      assert.throws(() => normalizeThaiPhoneToE164("02-123-4567"));
      assert.throws(() => normalizeThaiPhoneToE164("08123"));
      assert.throws(() => normalizeThaiPhoneToE164("not-a-phone"));
    },
  );

  await runCase(
    "TC-AUTH-04",
    "ป้องกันการปลอมแปลงหรือแก้ไขคุกกี้สมาชิก (HMAC-SHA256 Tamper Check)",
    () => {
      const validPayload = createNewMemberPayload({
        name: "คุณนนท์",
        contact: "line_non_01",
        provider: "line",
      });
      const signed = encodeMemberCookie(validPayload);
      const decoded = decodeMemberCookie(signed);
      assert.ok(decoded);
      assert.equal(decoded.memberId, validPayload.memberId);

      // Tamper payload bytes while keeping original signature
      const [, origSig] = signed.split(".");
      const forgedPayload = Buffer.from(
        JSON.stringify({ ...validPayload, memberId: "hacked-new-id" }),
      ).toString("base64url");
      assert.equal(decodeMemberCookie(`${forgedPayload}.${origSig}`), null);
      assert.equal(decodeMemberCookie("garbage.token"), null);
    },
  );

  await runCase(
    "TC-AUTH-05",
    "ล็อกเอาต์แล้วล็อกอินซ้ำด้วยบัญชีเดิมต้องได้ memberId เดิมและรีเซ็ตโควตาสแกนฟรีไม่ได้",
    () => {
      const firstLogin = createNewMemberPayload({
        name: "คุณเมย์",
        contact: "may_rolex_seller",
        provider: "line",
      });
      const secondLogin = createNewMemberPayload({
        name: "คุณเมย์",
        contact: "MAY_ROLEX_SELLER",
        provider: "line",
      });
      assert.equal(firstLogin.memberId, secondLogin.memberId);

      assert.equal(consumeOneFreeScan(firstLogin.memberId).scansRemaining, 2);
      assert.equal(consumeOneFreeScan(firstLogin.memberId).scansRemaining, 1);
      assert.equal(consumeOneFreeScan(firstLogin.memberId).scansRemaining, 0);
      // 4th attempt via secondLogin must be denied!
      const fourth = consumeOneFreeScan(secondLogin.memberId);
      assert.equal(fourth.allowed, false);
      assert.equal(fourth.scansRemaining, 0);
    },
  );

  // -------------------------------------------------------------------------
  // Module 4: Pricing Tiers & Feature Fence Invariants (TC-BILL-01 .. 04)
  // -------------------------------------------------------------------------
  console.log("\n💰 Module 4: Seller Modes, 5-Hour Search Quota & Feature Fence Rules");

  await runCase(
    "TC-BILL-01",
    "โหมดทดลองฟรีจำกัด 3 ครั้ง ตัด AI ร่างตอบ · แพ็กเริ่มต้น Starter Search = 199฿ / 30 วัน จำกัด 10 ค้นหาต่อรอบ 5 ชม.",
    () => {
      assert.equal(FREE_TRIAL_PLAN.priceThb, 0);
      assert.equal(FREE_TRIAL_PLAN.freeLiveScansTotal, 3);
      assert.equal(FREE_TRIAL_PLAN.unlockedResultsPerScan, 2);
      assert.equal(FREE_TRIAL_PLAN.canDraftReplies, false);

      assert.equal(SELLSQUAD_PLANS.personal.priceThb, 199);
      assert.equal(SELLSQUAD_PLANS.personal.billingMode, "one_time_30d");
      assert.equal(SELLSQUAD_PLANS.personal.maxCampaigns, 1);
      assert.equal(
        SELLSQUAD_PLANS.personal.searchLimitPerWindow,
        STARTER_SEARCHES_PER_WINDOW,
      );
      assert.equal(SELLSQUAD_PLANS.personal.searchLimitPerWindow, 10);
      assert.equal(
        SELLSQUAD_PLANS.personal.searchWindowHours,
        SEARCH_WINDOW_HOURS,
      );
      assert.equal(SELLSQUAD_PLANS.personal.searchWindowHours, 5);
    },
  );

  await runCase(
    "TC-BILL-02",
    "Feature Fence: Starter Search (199฿) ตัดการสร้างข้อความตอบกลับ, ปิดบอทเฝ้าโพสต์/แจ้งเตือน LINE และห้ามใส่ลิงก์กลุ่มเปิด",
    () => {
      assert.equal(SELLSQUAD_PLANS.personal.canDraftReplies, false);
      assert.equal(SELLSQUAD_PLANS.personal.canEnableAutoRadar, false);
      assert.equal(SELLSQUAD_PLANS.personal.canLineAlert, false);
      assert.equal(SELLSQUAD_PLANS.personal.maxDeepGroups, 0);
      assert.equal(SELLSQUAD_PLANS.personal.autoInboxLimit, null);
    },
  );

  await runCase(
    "TC-BILL-03",
    "แพ็ก Pro Radar (590฿/เดือน) ปลดล็อกเฝ้ารอโพสต์ทุก 30 นาที + แจ้งเตือน LINE + ร่างตอบคอมเมนต์ + เฝ้ากลุ่มเปิด FB 5 กลุ่ม",
    () => {
      assert.equal(SELLSQUAD_PLANS.pro.priceThb, 590);
      assert.equal(SELLSQUAD_PLANS.pro.billingMode, "monthly_subscription");
      assert.equal(SELLSQUAD_PLANS.pro.searchLimitPerWindow, null);
      assert.equal(SELLSQUAD_PLANS.pro.canEnableAutoRadar, true);
      assert.equal(SELLSQUAD_PLANS.pro.canLineAlert, true);
      assert.equal(SELLSQUAD_PLANS.pro.canDraftReplies, true);
      assert.equal(SELLSQUAD_PLANS.pro.pollIntervalMinutes, 30);
      assert.equal(SELLSQUAD_PLANS.pro.maxCampaigns, 3);
      assert.equal(SELLSQUAD_PLANS.pro.maxDeepGroups, 5);

      // Verify Facebook Public Group URL parser accepts valid group links and rejects pages/non-FB
      assert.equal(
        extractFacebookGroupSlug("https://www.facebook.com/groups/rolexmarketth/?ref=share"),
        "rolexmarketth",
      );
      assert.equal(
        extractFacebookGroupSlug("https://www.facebook.com/somebrandpage"),
        null,
      );
      assert.equal(
        extractFacebookGroupSlug("https://pantip.com/groups/123"),
        null,
      );
    },
  );

  await runCase(
    "TC-BILL-04",
    "แพ็ก Page & Business (1,990฿/เดือน) เฝ้าโพสต์ทุก 15 นาที รองรับ 10 รายการ 20 กลุ่มเปิด 5 ที่นั่ง และตอบแชทเพจไม่จำกัด",
    () => {
      assert.equal(SELLSQUAD_PLANS.agency.priceThb, 1990);
      assert.equal(SELLSQUAD_PLANS.agency.pollIntervalMinutes, 15);
      assert.equal(SELLSQUAD_PLANS.agency.maxCampaigns, 10);
      assert.equal(SELLSQUAD_PLANS.agency.maxDeepGroups, 20);
      assert.equal(SELLSQUAD_PLANS.agency.canDraftReplies, true);
      assert.equal(SELLSQUAD_PLANS.agency.autoInboxLimit, "unlimited");
      assert.equal(SELLSQUAD_PLANS.agency.teamSeats, 5);
      assert.equal(CREDIT_TOPUP_PACKS.pack_10.priceThb, 690);
      assert.equal(CREDIT_TOPUP_PACKS.pack_30.priceThb, 1790);
    },
  );

  // -------------------------------------------------------------------------
  // Module 5: T2.4 LINE OA Flex Message Alert Builder (TC-LINE-01)
  // -------------------------------------------------------------------------
  console.log("\n📲 Module 5: LINE OA Flex Message Builder (T2.4)");

  await runCase(
    "TC-LINE-01",
    "สร้างการ์ด LINE Flex Message พร้อมระดับโอกาสซื้อ (สูงมาก/สูง) และปุ่มเปิดโพสต์ต้นทาง",
    () => {
      const targetUrl =
        "https://www.facebook.com/groups/1008190656664982/permalink/2435969947220372";
      const flex = buildLeadAlertFlexMessage({
        leadId: "lead-1",
        productName: "Rolex Submariner มือสอง",
        platform: "facebook",
        groupOrSourceName: "Facebook กลุ่มคนรักนาฬิกา",
        contentText: "ตามหา Rolex Submariner ปีใหม่ๆ นัดรับ กทม. พร้อมจบครับ",
        intentScore: 92,
        intentSummary: "ผู้โพสต์ประกาศตั้งรับซื้อโดยตรง มีความพร้อมซื้อสูงมาก",
        postUrl: targetUrl,
        defaultReply: "สวัสดีครับ ขออนุญาตส่งรายละเอียดให้ชมนะครับ",
      });

      assert.equal(flex.type, "flex");
      assert.ok(flex.altText.length <= 300);
      assert.ok(flex.altText.includes("สูงมาก"));
      assert.equal(flex.contents.type, "bubble");
      const headerJson = JSON.stringify(flex.contents.header);
      assert.ok(headerJson.includes("โอกาสซื้อ: สูงมาก"));
      const primaryAction = flex.contents.footer.contents[0]!.action;
      assert.equal(primaryAction.type, "uri");
      assert.equal(primaryAction.uri, targetUrl);
    },
  );

  await runCase(
    "TC-AI-15",
    "US/EU English Mode: คัดกรองโพสต์ภาษาอังกฤษ (WTB/Looking to buy vs For Sale) และร่างคำตอบภาษาอังกฤษ 3 โทน",
    async () => {
      const enCtx = {
        productName: "Rolex Submariner",
        category: "Luxury Watches",
        keywords: ["rolex", "submariner"],
        negativeKeywords: [],
      };

      // Seller listing must be rejected
      assert.equal(
        passesStageOneFilter(
          "Rolex Submariner 126610LN For Sale - In stock, DM to order!",
          enCtx,
        ).passed,
        false,
      );

      // Genuine US/EU buyer must pass as very_high
      const buyer = passesStageOneFilter(
        "WTB Rolex Submariner no date, cash ready in NYC, anyone selling?",
        enCtx,
      );
      assert.equal(buyer.passed, true);
      assert.equal(buyer.detectedIntentTier, "very_high");

      const scored = await scoreSocialPostAndDraftReplies(
        "WTB Rolex Submariner no date, cash ready in NYC, anyone selling?",
        {
          ...enCtx,
          uspHighlights: "Full box & papers 2023, local meetup available",
          icpPersona: "Watch collectors looking for clean full-set Submariner",
          competitors: [],
          politeParticle: "",
          replyLanguage: "en",
        },
      );
      assert.equal(getBuyerIntentTier(scored.intentScore).labelEn, "Very High");
      assert.ok(scored.drafts.user_review.length > 20);
      assert.ok(scored.drafts.polite_admin.length > 20);
    },
  );

  const failed = results.filter((r) => !r.passed);
  console.log(
    `\n📊 Summary: ${results.length - failed.length}/${results.length} unit & security tests passed.`,
  );
  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
