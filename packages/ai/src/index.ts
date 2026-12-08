import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";

export interface CampaignContextInput {
  productName: string;
  category: string;
  uspHighlights: string;
  icpPersona: string;
  competitors: string[];
  keywords: string[];
  negativeKeywords: string[];
  politeParticle: string;
  contactCtaText?: string | null;
}

export type BuyerIntentLevel = "very_high" | "high" | "medium" | "low";

export interface BuyerIntentTierMeta {
  level: BuyerIntentLevel;
  labelTh: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ";
  badgeTextTh: string;
  minScore: number;
}

/**
 * Maps numeric intentScore (0-100) into calibrated, accurate 3-level Thai buyer tiers:
 * - สูงมาก (85-100): Direct active purchase / wanted post (ตามหา, ตั้งรับ, มีงบพร้อมจบ, ซื้อสด/พร้อมโอน)
 * - สูง (70-84): Active model comparison or budgeted decision before buying (มีงบ..., เลือกรุ่นไหน, เทียบ 2 รุ่นก่อนซื้อ)
 * - กลาง (55-69): Early recommendation / problem-solving inquiry before purchase (แนะนำหน่อย, น่าซื้อไหม, ผิวแพ้ง่ายใช้อะไรดี)
 * - ต่ำ (<55): Non-buyer chatter, repair/parts mismatch, or seller ad -> discarded before entering inbox
 */
export function getBuyerIntentTier(score: number): BuyerIntentTierMeta {
  if (score >= 85) {
    return {
      level: "very_high",
      labelTh: "สูงมาก",
      badgeTextTh: "โอกาสซื้อ: สูงมาก",
      minScore: 85,
    };
  }
  if (score >= 70) {
    return {
      level: "high",
      labelTh: "สูง",
      badgeTextTh: "โอกาสซื้อ: สูง",
      minScore: 70,
    };
  }
  if (score >= 55) {
    return {
      level: "medium",
      labelTh: "กลาง",
      badgeTextTh: "โอกาสซื้อ: กลาง",
      minScore: 55,
    };
  }
  return {
    level: "low",
    labelTh: "ต่ำ",
    badgeTextTh: "โอกาสซื้อ: ต่ำ",
    minScore: 0,
  };
}

const THAI_SELLER_SPAM_PATTERNS: RegExp[] = [
  // General e-commerce / retail seller ads
  /พร้อมส่ง(ครับ|ค่ะ|จ้า|นะ|มอบ)?/i,
  /(มีบริการ)?เก็บ(เงิน)?ปลายทาง|#?มีปลายทาง/i,
  /\b\d{2,5}\s*\.-/,
  /รับตัวแทน(จำหน่าย)?/i,
  /สนใจทักแชทแม่ค้า/i,
  /s\.shopee\.co\.th/i,
  /vt\.tiktok\.com/i,
  /พิกัดหน้าโปรไฟล์/i,
  // Car dealer, salesperson & secondhand seller listings (selling, NOT buying!)
  /ฟรีดาวน์|ออกรถเพียง|ใช้เงินออกรถ\s*\d|ผ่อนเริ่มต้น|ผ่อนเดือนละ|จัดไฟแนนซ์ครบวงจร/i,
  /รับจองออนไลน์|เช็กโปรและสต๊อก|แคมเปญดี\s*\|?\s*รถพร้อม/i,
  /รับซื้อรถยนต์ทุกรุ่น|รับซื้อรถมือสอง\s*ให้ราคาสูง|โชว์รูมซื้อ[\s/-]*ขาย|ศูนย์จำหน่ายรถ/i,
  /ขออนุญาต(แอดมิน)?\s*(ขาย|ปล่อย|ส่งต่อ)|ตั้งขาย|ขายด่วน(ครับ|ค่ะ)?|เล่มพร้อมโอน|ไมล์แท้\s*ประวัติศูนย์/i,
  /ด่วน\s*ปรับราคา|ปรับลดราคา|ลดราคาพิเศษ|เจ้าของขายเอง\s*(?:ครับ|ค่ะ|นะ)|ไม่มีชน\s*ไม่มีอุบัติเหตุ|รถสีเดิมทั้งคัน/i,
  /(?:^|[—|\s])ขาย\s+(?:honda|toyota|mazda|isuzu|civic|city|hrv|hr-v|crv|rolex|นาฬิกา|รถยนต์|รถบ้าน|กระเป๋า)/i,
  /พิกัดอู่|พร้อมจูน\s*rom|นัดรับ\s*ที่ร้าน/i,
  /(?:☎️|📞|โทร\.?|tel\.?)\s*[:.]?\s*0[689]\d[-\s]?\d{3}[-\s]?\d{3,4}\s*(?:เซลล์|คุณ|ร้าน|สาขา)/i,
  // Lost / stolen / missing items & crime alerts (NOT buying!)
  /ถูกขโมย|โดนขโมย|ของหาย|ตามหาของหาย|ทำหาย|หล่นหาย|หายไปตั้งแต่|ลักทรัพย์|แจ้งความ|มีรางวัลนำจับ|พบเห็นแจ้ง|เบาะแส/i,
  /ขอความช่วยเหลือหน่อย(?:ครับ|ค่ะ).{0,60}(?:ตามหา|หาย|ขโมย)/i,
  // Counterfeit / replica listings
  /ก็อปเกรด|เกรดมิลเลอร์|งานมิลเลอร์|ก๊อปเกรด/i,
];

const VEHICLE_CONTEXT_REGEX =
  /\b(honda|toyota|mazda|isuzu|nissan|mitsubishi|ford|suzuki|mg|byd|gwm|ora|deepal|tesla|bmw|benz|mercedes|audi|volvo|porsche|lexus|mini|civic|city|hrv|hr-v|crv|cr-v|accord|jazz|freed|brio|wr-v|yaris|ativ|altis|camry|corolla|cross|fortuner|revo|hilux|vios|veloz|d-max|dmax|mu-x|mux|pajero|triton|almera|kicks|march|ranger|everest|cx-3|cx-5|cx-30|pcx|forza|click|giorno|lead\s*125|wave|scoopy|xmax|nmax|vespa)\b|ฮอนด้า|โตโยต้า|มาสด้า|อีซูซุ|นิสสัน|ฟอร์ด|เบนซ์|บีเอ็ม|รถยนต์|รถบ้าน|รถมือสอง|มอเตอร์ไซค์|บิ๊กไบค์/i;

const VEHICLE_PARTS_OR_REPAIR_REGEX =
  /ตามหาล้อ|ตั้งรับ.*ล้อ|ล้อแม็ก|ล้อถอดป้ายแดง|ยางรถยนต์|ยางป้ายแดง|อะไหล่|เกียร์\s*(?:mt|at|ออโต้|ธรรมดา)|กล่อง\s*สายไฟ|สายไฟครับ|วางเครื่อง|พร้อมวาง|ชิวหน้า|ท่อไอเสีย|โช๊ค(?:อัพ)?|ผ้าเบรค|แบตเตอรี่รถยนต์|ฟิล์มรถยนต์|กล้องติดรถ|\bobd2?\b|น้ำมันเครื่อง|อู่ซ่อม|แนะนำอู่|ซ่อมที่ไหน|เช็คระยะ|เคลมประกัน|ไฟเครื่องโชว์|อาการกระตุก|ตั้งวาล์ว/i;

// Positive buyer-intent patterns categorized into 3 calibrated tiers
const VERY_HIGH_INTENT_PATTERNS: RegExp[] = [
  /ตามหา(?!เซลล์)/i,
  /ตั้งรับ/i,
  /หาซื้อ/i,
  /ต้องการซื้อ/i,
  /อยากซื้อ/i,
  /หารถบ้าน|หารถมือสอง|หามือสอง/i,
  /หารถ.*เจ้าของขายเอง|ขอเจ้าของขายเอง|อยากได้.*เจ้าของขายเอง/i,
  /พร้อมจบ(สด)?|พร้อมโอน|ซื้อสด/i,
  /(?:ใคร|ท่านไหน)(?:มี|อยาก|ต้องการ)?ปล่อย/i,
  /ใครขายบ้าง/i,
];

const HIGH_INTENT_PATTERNS: RegExp[] = [
  /มีงบ|งบไม่เกิน|งบประมาณ|งบอยู่/i,
  /ซื้อรุ่นไหน|เลือกรุ่นไหน|ออกรุ่นไหน|ซื้อตัวไหน|ถอยรุ่นไหน/i,
  /(?:รุ่นไหน|ตัวไหน|ยี่ห้อไหน)(?:ดีกว่า|คุ้มกว่า|น่าซื้อกว่า)/i,
  /ระหว่าง.+กับ.+(?:ตัวไหน|รุ่นไหน|เลือกอะไร)/i,
  /ลังเล\s*\d?\s*รุ่น|กำลังตัดสินใจซื้อ|กำลังจะซื้อ|กำลังหารถ/i,
  /ซื้อที่ไหนดี|ซื้อร้านไหนดี|คลินิกไหนดี|ชี้เป้า/i,
  /ตามหาเซลล์/i,
];

const MEDIUM_INTENT_PATTERNS: RegExp[] = [
  /ตัวไหนดี|รุ่นไหนดี|ยี่ห้อไหนดี|สูตรไหนดี/i,
  /แนะนำหน่อย|ช่วยแนะนำ|ขอคำแนะนำ|มีใครแนะนำ|มีตัวไหนแนะนำ|แนะนำ.+หน่อย(?:ครับ|ค่ะ|คะ)/i,
  /น่าซื้อไหม|น่าใช้ไหม|คุ้มไหม/i,
  /ใช้อะไรดี|ที่ไหนดี|แก้ยังไงดี/i,
];

/**
 * Normalizes Thai decomposed Sara Am (\u0E4D\u0E32 -> \u0E33) commonly emitted
 * in Facebook HTML titles (e.g. "แนะนํา", "รอยดํา") so keyword matching is exact.
 */
export function normalizeThaiText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\u0e4d\u0e32/g, "\u0e33")
    .toLowerCase();
}

export function isVehicleKeywordContext(text: string): boolean {
  return VEHICLE_CONTEXT_REGEX.test(normalizeThaiText(text));
}

export function getConfiguredGeminiApiKey(): string | undefined {
  const key =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  return key || undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getConfiguredGeminiApiKey());
}

export function detectRuleBasedIntentSignal(
  normalizedText: string,
): "very_high" | "high" | "medium" | null {
  if (VERY_HIGH_INTENT_PATTERNS.some((rx) => rx.test(normalizedText))) {
    return "very_high";
  }
  if (HIGH_INTENT_PATTERNS.some((rx) => rx.test(normalizedText))) {
    return "high";
  }
  if (MEDIUM_INTENT_PATTERNS.some((rx) => rx.test(normalizedText))) {
    return "medium";
  }
  return null;
}

/**
 * Stage 1 (Zero LLM Cost): Deterministic filter customized for Thai Facebook
 * seller spam, vehicle parts/repair disambiguation, and mandatory buyer-intent signals.
 */
export function passesStageOneFilter(
  postText: string,
  campaign: Pick<CampaignContextInput, "keywords" | "negativeKeywords"> & {
    productName?: string;
    category?: string;
  },
): {
  passed: boolean;
  matchedKeywords: string[];
  detectedIntentTier?: "very_high" | "high" | "medium";
  reason?: string;
} {
  const normalized = normalizeThaiText(postText);
  const normalizedRaw = postText
    .normalize("NFKC")
    .replace(/\u0e4d\u0e32/g, "\u0e33");

  // 1. User-configured negative keywords
  for (const neg of campaign.negativeKeywords) {
    const term = normalizeThaiText(neg.trim());
    if (term && normalized.includes(term)) {
      return {
        passed: false,
        matchedKeywords: [],
        reason: `พบคำต้องห้าม: ${neg}`,
      };
    }
  }

  // 2. Seller / Dealer / Shop promotional spam patterns
  for (const spamRegex of THAI_SELLER_SPAM_PATTERNS) {
    if (spamRegex.test(normalizedRaw)) {
      return {
        passed: false,
        matchedKeywords: [],
        reason: "ตรวจพบโพสต์ประกาศขายของ/โปรโมชันเซลล์/ร้านค้า",
      };
    }
  }

  // 3. Vehicle vs Spare Parts / Accessories / Repair Garage disambiguation
  const campaignDescriptor = [
    campaign.productName ?? "",
    campaign.category ?? "",
    ...campaign.keywords,
  ].join(" ");
  const isVehicleSearch = isVehicleKeywordContext(campaignDescriptor);
  const campaignExplicitlySellsParts =
    VEHICLE_PARTS_OR_REPAIR_REGEX.test(campaignDescriptor);

  if (
    isVehicleSearch &&
    !campaignExplicitlySellsParts &&
    VEHICLE_PARTS_OR_REPAIR_REGEX.test(normalizedRaw)
  ) {
    return {
      passed: false,
      matchedKeywords: [],
      reason:
        "โพสต์ถามหาอะไหล่ ของแต่ง หรืออู่ซ่อมบำรุง ไม่ใช่การหาซื้อรถโดยตรง",
    };
  }

  // 4. Keyword match check (when keywords are provided)
  let matchedKeywords: string[] = [];
  if (campaign.keywords.length > 0) {
    matchedKeywords = campaign.keywords.filter((kw) => {
      const clean = normalizeThaiText(kw.trim());
      return clean.length > 0 && normalized.includes(clean);
    });

    if (matchedKeywords.length === 0) {
      return {
        passed: false,
        matchedKeywords: [],
        reason: "ไม่พบคำค้นหาที่ตรงกับสินค้า",
      };
    }
  }

  // 5. Positive Buyer-Intent Signal requirement (reject random news/club chatter)
  const detectedTier = detectRuleBasedIntentSignal(normalized);
  if (!detectedTier) {
    return {
      passed: false,
      matchedKeywords: [],
      reason: "ไม่พบประโยคแสดงความต้องการซื้อหรือเปรียบเทียบก่อนซื้อในโพสต์",
    };
  }

  return {
    passed: true,
    matchedKeywords,
    detectedIntentTier: detectedTier,
  };
}

export const LeadScoringResultSchema = z.object({
  intentScore: z.number().int().min(0).max(100),
  intentSummary: z.string(),
  buyerStage: z.enum([
    "asking_recommendation",
    "comparing_competitor",
    "having_problem",
    "ready_to_buy",
  ]),
  drafts: z.object({
    user_review: z.string(),
    expert_guru: z.string(),
    polite_admin: z.string(),
  }),
});

export type LeadScoringResult = z.infer<typeof LeadScoringResultSchema>;

function buildCalibratedFallbackScore(
  postText: string,
  campaign: CampaignContextInput,
): LeadScoringResult {
  const particle = campaign.politeParticle.trim() || "ครับ";
  const ctaSuffix = campaign.contactCtaText
    ? ` (${campaign.contactCtaText})`
    : "";
  const norm = normalizeThaiText(postText);

  // Re-verify non-buyer / parts noise so direct calls to scorer are also strictly calibrated
  const stageCheck = passesStageOneFilter(postText, {
    productName: campaign.productName,
    category: campaign.category,
    keywords: [],
    negativeKeywords: campaign.negativeKeywords,
  });

  if (!stageCheck.passed) {
    return {
      intentScore: 20,
      intentSummary:
        stageCheck.reason ?? "โพสต์ไม่เกี่ยวข้องกับการซื้อสินค้าโดยตรง",
      buyerStage: "asking_recommendation",
      drafts: {
        user_review: "",
        expert_guru: "",
        polite_admin: "",
      },
    };
  }

  let intentScore = 62; // Default "กลาง" (55-69)
  let buyerStage: LeadScoringResult["buyerStage"] = "asking_recommendation";

  if (stageCheck.detectedIntentTier === "very_high") {
    const hasUrgentOrCash = /พร้อมจบ|พร้อมโอน|ซื้อสด|ด่วน|ไม่เกิน\s*\d/.test(norm);
    intentScore = hasUrgentOrCash ? 94 : 88;
    buyerStage = "ready_to_buy";
  } else if (stageCheck.detectedIntentTier === "high") {
    const hasExplicitBudget = /มีงบ|งบไม่เกิน|งบประมาณ/.test(norm);
    intentScore = hasExplicitBudget ? 81 : 75;
    buyerStage = "comparing_competitor";
  } else {
    const hasProblemPain = /แพ้|สิว|พัง|ปัญหา|กลุ้ม/.test(norm);
    intentScore = hasProblemPain ? 65 : 60;
    buyerStage = hasProblemPain ? "having_problem" : "asking_recommendation";
  }

  return {
    intentScore,
    intentSummary:
      buyerStage === "ready_to_buy"
        ? `ผู้โพสต์ประกาศตามหา/ตั้งรับ ${campaign.productName} โดยตรง มีความพร้อมซื้อสูงมาก`
        : buyerStage === "comparing_competitor"
          ? `ผู้โพสต์กำลังเปรียบเทียบรุ่นหรือมีงบประมาณเพื่อตัดสินใจเลือกซื้อในหมวด ${campaign.productName}`
          : `ผู้โพสต์กำลังขอคำแนะนำเบื้องต้นในหมวด ${campaign.category}`,
    buyerStage,
    drafts: {
      user_review: `เราเคยดูตัวเลือกแนวนี้เหมือนกัน${particle} พอได้ใช้ ${campaign.productName} แล้วประทับใจมาก เพราะ${campaign.uspHighlights} ลองเก็บไว้เทียบดูได้นะ${particle}`,
      expert_guru: `สำหรับโจทย์ที่ถามมา แนะนำให้พิจารณาจุดเด่นเรื่อง${campaign.uspHighlights}เป็นหลัก${particle} เท่าที่เทียบความคุ้มค่าตอนนี้ ${campaign.productName} ตอบโจทย์ตรงสุด${particle}`,
      polite_admin: `สวัสดี${particle} ขออนุญาตแนะนำ ${campaign.productName} ไว้เป็นตัวเลือกนะ${particle} รายละเอียดเด่นคือ ${campaign.uspHighlights} สอบถามหรือขอดูรูปเพิ่มเติมได้เลย${particle}${ctaSuffix}`,
    },
  };
}

/**
 * Stage 2: Uses Gemini 2.5 Flash (`GEMINI_API_KEY`) with strict 3-tier buying-intent
 * calibration so non-buyers/parts/sellers score < 55 (discarded) and real buyers map
 * accurately to สูงมาก (85-100), สูง (70-84), or กลาง (55-69).
 */
export async function scoreSocialPostAndDraftReplies(
  postText: string,
  campaign: CampaignContextInput,
): Promise<LeadScoringResult> {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    return buildCalibratedFallbackScore(postText, campaign);
  }

  const particle = campaign.politeParticle.trim() || "ครับ";
  const googleProvider = createGoogleGenerativeAI({ apiKey });

  try {
    const { object } = await generateObject({
      model: googleProvider("gemini-2.5-flash"),
      schema: LeadScoringResultSchema,
      prompt: `คุณคือหัวหน้าทีมวิเคราะห์ Buying Intent ของ SellScout สำหรับคัดกรองโพสต์คนอยากซื้อจริงบน Facebook

ข้อมูลสินค้าที่ผู้ขายต้องการขาย:
- สินค้า/รุ่น: ${campaign.productName} (${campaign.category})
- รายละเอียด/จุดขาย: ${campaign.uspHighlights}
- กลุ่มลูกค้าเป้าหมาย: ${campaign.icpPersona}
- คู่แข่งในตลาด: ${campaign.competitors.join(", ") || "-"}
- คำลงท้าย: "${particle}"
- ช่องทางติดต่อ: ${campaign.contactCtaText || "ไม่ต้องแนบลิงก์"}

โพสต์จาก Facebook ที่ตรวจพบ:
"""
${postText}
"""

เกณฑ์การให้คะแนนความต้องการซื้อ (ต้องเข้มงวดและแม่นยำ ห้ามเฟ้อ):
- 85 ถึง 100 (ระดับ "สูงมาก"): คนโพสต์ประกาศ "ตามหา / ตั้งรับ / หาซื้อ" ตัวสินค้าหลัก (${campaign.productName}) โดยตรง หรือระบุงบพร้อมจบ/พร้อมโอน/หาเจ้าของขายเอง
- 70 ถึง 84 (ระดับ "สูง"): คนโพสต์กำลังจะซื้อสินค้าหลักจริง มีงบระบุ หรือกำลังเปรียบเทียบ 2-3 รุ่นเพื่อตัดสินใจซื้อ (เช่น รุ่น A กับ รุ่น B ซื้อตัวไหนดี)
- 55 ถึง 69 (ระดับ "กลาง"): คนโพสต์ขอคำแนะนำกว้างๆ ถามรีวิวว่าน่าซื้อไหม หรือบ่นปัญหาที่สินค้านี้แก้ได้แต่ยังไม่ได้ระบุว่าจะซื้อทันที
- 0 ถึง 40 (ระดับ "ต่ำ — ต้องคัดทิ้ง"): โพสต์คนขาย/เซลล์/เต็นท์รถมาโพสต์ขายเอง, โพสต์ถามหา "อะไหล่/ล้อ/ยาง/เกียร์/ของแต่ง/อู่ซ่อม" ในขณะที่ผู้ขายต้องการขายรถทั้งคัน, หรือโพสต์คุยเล่น/ข่าวทั่วไปที่ไม่ได้จะซื้อสินค้าหลัก

งานของคุณ:
1. ประเมิน intentScore ตามเกณฑ์ด้านบนอย่างเคร่งครัด
2. สรุปสั้นๆ 1 ประโยคภาษาไทย (intentSummary) ว่าคนโพสต์ต้องการซื้ออะไรแน่
3. ร่างคอมเมนต์ตอบกลับภาษาไทยธรรมชาติ 3 โทน (user_review, expert_guru, polite_admin ลงท้ายด้วย "${particle}")`,
    });

    return object;
  } catch (err) {
    console.warn(
      "[SellScout AI] Gemini 2.5 Flash call failed, falling back to calibrated Thai scorer:",
      err instanceof Error ? err.message : err,
    );
    return buildCalibratedFallbackScore(postText, campaign);
  }
}

const UgcScriptSchema = z.object({
  hookText: z.string(),
  fullScriptTh: z.string(),
  estimatedSeconds: z.number(),
});

export async function generateThaiUgcVideoScript(params: {
  productName: string;
  uspHighlights: string;
  targetPainPoint: string;
  politeParticle: string;
}): Promise<z.infer<typeof UgcScriptSchema>> {
  const particle = params.politeParticle.trim() || "ค่ะ";
  const apiKey = getConfiguredGeminiApiKey();

  if (!apiKey) {
    const fullScriptTh = `ใครที่ยังเจอปัญหา${params.targetPainPoint}ต้องหยุดดูคลิปนี้เลย${particle}! ตอนแรกก็ไม่คิดว่าจะเห็นผลไวขนาดนี้ จนได้ลอง ${params.productName} ตัวนี้เลย จุดที่ชอบมากคือ${params.uspHighlights} ใช้ง่ายในชีวิตจริงมากๆ ใครเล็งอยู่บอกเลยว่าคุ้ม ต้องไปตำตามด่วนเลย${particle}!`;
    return {
      hookText: `ใครที่ยังเจอปัญหา${params.targetPainPoint}ต้องหยุดดูคลิปนี้เลย${particle}!`,
      fullScriptTh,
      estimatedSeconds: 22,
    };
  }

  const googleProvider = createGoogleGenerativeAI({ apiKey });
  const { object } = await generateObject({
    model: googleProvider("gemini-2.5-flash"),
    schema: UgcScriptSchema,
    prompt: `เขียนสคริปต์วิดีโอสั้น UGC รีวิวสินค้าภาษาไทย (ความยาวพูด 18-25 วินาที ประมาณ 260-380 ตัวอักษร) สไตล์ครีเอเตอร์คนไทยถ่ายมือถือรีวิวลง TikTok / Reels:
- สินค้า: ${params.productName}
- ปัญหาลูกค้าที่จะขยี้ใน 3 วินาทีแรก (Hook): ${params.targetPainPoint}
- จุดขายหลัก: ${params.uspHighlights}
- คำลงท้าย: ${particle}
ให้ภาษาพูดเป็นธรรมชาติ กระชับ น่าฟัง ไม่ดูเหมือนอ่านบทโฆษณาทีวี`,
  });

  return object;
}
