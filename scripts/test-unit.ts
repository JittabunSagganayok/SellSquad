import assert from "node:assert/strict";
import {
  passesStageOneFilter,
  scoreSocialPostAndDraftReplies,
} from "../packages/ai/src/index.ts";
import { normalizeThaiPhoneToE164 } from "../packages/auth/src/index.ts";
import {
  CREDIT_TOPUP_PACKS,
  FREE_TRIAL_PLAN,
  SELLSQUAD_PLANS,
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
  console.log("\n💰 Module 4: Hybrid C2C/B2B Pricing & Feature Fence Rules");

  await runCase(
    "TC-BILL-01",
    "โหมดทดลองฟรีจำกัด 3 ครั้ง และปลดล็อก 2 โพสต์แรก/ครั้ง ส่วน Personal Pass = 199฿ ตั๋ว 30 วัน",
    () => {
      assert.equal(FREE_TRIAL_PLAN.priceThb, 0);
      assert.equal(FREE_TRIAL_PLAN.freeLiveScansTotal, 3);
      assert.equal(FREE_TRIAL_PLAN.unlockedResultsPerScan, 2);

      assert.equal(SELLSQUAD_PLANS.personal.priceThb, 199);
      assert.equal(SELLSQUAD_PLANS.personal.billingMode, "one_time_30d");
      assert.equal(SELLSQUAD_PLANS.personal.maxCampaigns, 1);
    },
  );

  await runCase(
    "TC-BILL-02",
    "Feature Fence: แพ็ก 199฿ ห้ามเจาะลึกกลุ่ม FB และห้ามเปิด Auto-Inbox เพจร้าน",
    () => {
      assert.equal(SELLSQUAD_PLANS.personal.maxDeepGroups, 0);
      assert.equal(SELLSQUAD_PLANS.personal.autoInboxLimit, null);
      assert.equal(SELLSQUAD_PLANS.personal.pollIntervalMinutes, 180);
    },
  );

  await runCase(
    "TC-BILL-03",
    "แพ็ก Shop Pro (990฿/เดือน) เปิดเจาะลึก 5 กลุ่ม + Auto-Inbox 1,500 แชท/เดือน",
    () => {
      assert.equal(SELLSQUAD_PLANS.pro.priceThb, 990);
      assert.equal(SELLSQUAD_PLANS.pro.billingMode, "monthly_subscription");
      assert.equal(SELLSQUAD_PLANS.pro.maxCampaigns, 3);
      assert.equal(SELLSQUAD_PLANS.pro.maxDeepGroups, 5);
      assert.equal(SELLSQUAD_PLANS.pro.autoInboxLimit, 1500);
    },
  );

  await runCase(
    "TC-BILL-04",
    "แพ็ก Business / Agency (2,490฿/เดือน) รองรับ 10 แคมเปญ 5 ที่นั่ง และแชทไม่จำกัด",
    () => {
      assert.equal(SELLSQUAD_PLANS.agency.priceThb, 2490);
      assert.equal(SELLSQUAD_PLANS.agency.maxCampaigns, 10);
      assert.equal(SELLSQUAD_PLANS.agency.maxDeepGroups, 20);
      assert.equal(SELLSQUAD_PLANS.agency.autoInboxLimit, "unlimited");
      assert.equal(SELLSQUAD_PLANS.agency.teamSeats, 5);
      assert.equal(CREDIT_TOPUP_PACKS.pack_10.priceThb, 690);
      assert.equal(CREDIT_TOPUP_PACKS.pack_30.priceThb, 1790);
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
