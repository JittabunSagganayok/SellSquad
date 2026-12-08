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

const THAI_SELLER_SPAM_PATTERNS: RegExp[] = [
  /พร้อมส่ง(ครับ|ค่ะ|จ้า|นะ)?/i,
  /(มีบริการ)?เก็บ(เงิน)?ปลายทาง|#?มีปลายทาง/i,
  /\b\d{2,5}\s*\.-/,
  /รับตัวแทน(จำหน่าย)?/i,
  /สนใจทักแชทแม่ค้า/i,
  /s\.shopee\.co\.th/i,
  /vt\.tiktok\.com/i,
  /พิกัดหน้าโปรไฟล์/i,
];

/**
 * Normalizes Thai decomposed Sara Am (\u0E4D\u0E32 -> \u0E33) commonly emitted
 * in Facebook & Pantip HTML titles (e.g. "แนะนํา", "รอยดํา") so keyword matching is exact.
 */
export function normalizeThaiText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\u0e4d\u0e32/g, "\u0e33")
    .toLowerCase();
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

/**
 * Stage 1 (Zero LLM Cost): Deterministic filter adapted from RedSignal's listener
 * pattern, customized for Thai Facebook/Pantip seller spam & negative keywords.
 */
export function passesStageOneFilter(
  postText: string,
  campaign: Pick<CampaignContextInput, "keywords" | "negativeKeywords">,
): { passed: boolean; matchedKeywords: string[]; reason?: string } {
  const normalized = normalizeThaiText(postText);
  const normalizedRaw = postText.normalize("NFKC").replace(/\u0e4d\u0e32/g, "\u0e33");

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

  for (const spamRegex of THAI_SELLER_SPAM_PATTERNS) {
    if (spamRegex.test(normalizedRaw)) {
      return {
        passed: false,
        matchedKeywords: [],
        reason: "ตรวจพบแพทเทิร์นโพสต์ขายของจากแม่ค้าร้านอื่น",
      };
    }
  }

  // Empty keywords array means caller explicitly opted out of keyword filtering (e.g. ad-hoc search)
  if (campaign.keywords.length === 0) {
    return { passed: true, matchedKeywords: [] };
  }

  const matchedKeywords = campaign.keywords.filter((kw) => {
    const clean = normalizeThaiText(kw.trim());
    return clean.length > 0 && normalized.includes(clean);
  });

  if (matchedKeywords.length === 0) {
    return {
      passed: false,
      matchedKeywords: [],
      reason: "ไม่พบคำค้นหาที่ตรงกับแคมเปญ",
    };
  }

  return { passed: true, matchedKeywords };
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

function buildFallbackLeadScore(
  postText: string,
  campaign: CampaignContextInput,
): LeadScoringResult {
  const particle = campaign.politeParticle.trim() || "ครับ";
  const ctaSuffix = campaign.contactCtaText
    ? ` (${campaign.contactCtaText})`
    : "";
  const norm = normalizeThaiText(postText);

  let intentScore = 84;
  let buyerStage: LeadScoringResult["buyerStage"] = "asking_recommendation";

  if (/ตั้งรับ|ตามหา|พร้อมโอน|ซื้อที่ไหน|พิกัด|ด่วน/.test(norm)) {
    intentScore = 93;
    buyerStage = "ready_to_buy";
  } else if (/เทียบ|หรือ|ตัวไหนดี|ยี่ห้อไหนดี/.test(norm)) {
    intentScore = 88;
    buyerStage = "comparing_competitor";
  } else if (/แพ้|สิว|พัง|แก้ยังไง|ปัญหา|กลุ้ม/.test(norm)) {
    intentScore = 86;
    buyerStage = "having_problem";
  }

  return {
    intentScore,
    intentSummary: `ผู้โพสต์กำลังมองหาทางเลือกในหมวด ${campaign.category} ที่ตรงกับจุดเด่นของ ${campaign.productName}`,
    buyerStage,
    drafts: {
      user_review: `เราเคยเจอโจทย์แบบเดียวกันเลย${particle} ลองเปลี่ยนมาใช้ ${campaign.productName} แล้วเวิร์กมาก เพราะ${campaign.uspHighlights} ลองดูเป็นตัวเลือกได้นะ${particle}`,
      expert_guru: `สำหรับโจทย์นี้ แนะนำให้ดูตัวที่เน้นเรื่อง${campaign.uspHighlights}เป็นหลัก${particle} เท่าที่เทียบในตลาดตอนนี้ ${campaign.productName} ตอบโจทย์และคุ้มราคาสุด${particle}`,
      polite_admin: `สวัสดี${particle} ขออนุญาตแนะนำ ${campaign.productName} เป็นอีกหนึ่งตัวเลือกนะ${particle} จุดเด่นของเราคือ${campaign.uspHighlights} หากต้องการข้อมูลเพิ่มเติมสอบถามได้เลย${particle}${ctaSuffix}`,
    },
  };
}

/**
 * Stage 2: Uses Gemini 2.5 Flash (`GEMINI_API_KEY`) to score buyer intent (0-100) and generate
 * natural Thai social replies in 3 tones (with smart Thai fallback when no API key is set).
 */
export async function scoreSocialPostAndDraftReplies(
  postText: string,
  campaign: CampaignContextInput,
): Promise<LeadScoringResult> {
  const apiKey = getConfiguredGeminiApiKey();
  if (!apiKey) {
    return buildFallbackLeadScore(postText, campaign);
  }

  const particle = campaign.politeParticle.trim() || "ครับ";
  const googleProvider = createGoogleGenerativeAI({ apiKey });

  try {
    const { object } = await generateObject({
      model: googleProvider("gemini-2.5-flash"),
      schema: LeadScoringResultSchema,
      prompt: `คุณคือหัวหน้าทีมนักสืบการตลาด AI ของ SellScout เชี่ยวชาญการวิเคราะห์ Buying Intent ของคนไทยบนโซเชียลและการเขียนคอมเมนต์แนะนำสินค้าแบบเนียนเป็นธรรมชาติ ไม่ดูเป็นบอทขายตรง

ข้อมูลสินค้าของลูกค้า:
- ชื่อสินค้า/แบรนด์: ${campaign.productName} (${campaign.category})
- จุดขายหลัก (USP): ${campaign.uspHighlights}
- กลุ่มลูกค้าเป้าหมาย (ICP): ${campaign.icpPersona}
- คู่แข่งในตลาด: ${campaign.competitors.join(", ") || "-"}
- คำลงท้ายที่ต้องการ: "${particle}"
- ช่องทางติดต่อ (ใส่เฉพาะโทนแอดมิน หรือใส่เบาๆ ไม่ยัดเยียด): ${campaign.contactCtaText || "ไม่ต้องแนบลิงก์"}

โพสต์จากโซเชียลที่ตรวจพบ:
"""
${postText}
"""

งานของคุณ:
1. ให้คะแนนความต้องการซื้อจริง (intentScore 0-100): ถ้าเป็นคนถามหาของ ขอคำแนะนำ บ่นปัญหา หรือเทียบคู่แข่ง ให้ 75-100 แต่ถ้าเป็นแม่ค้ามาโพสต์ขายเอง หรือข่าวทั่วไป ให้ 0-30
2. สรุปสั้นๆ 1 ประโยคภาษาไทย (intentSummary) ว่าคนโพสต์ต้องการอะไร
3. ร่างคอมเมนต์ตอบกลับภาษาไทยธรรมชาติ 3 โทน:
   - user_review: เหมือนผู้ใช้จริง/เพื่อนมาแนะนำ เล่าประสบการณ์สั้นๆ เนียนๆ ไม่ขายตรง
   - expert_guru: ผู้รู้มาวิเคราะห์วิธีเลือกอย่างมีเหตุผล แล้วชี้เป้าชื่อแบรนด์แบบน่าเชื่อถือ
   - polite_admin: แอดมินแบรนด์เข้ามาแนะนำอย่างสุภาพ จริงใจ ลงท้ายด้วย "${particle}"`,
    });

    return object;
  } catch (err) {
    console.warn(
      "[SellScout AI] Gemini 2.5 Flash call failed, falling back to deterministic Thai scorer:",
      err instanceof Error ? err.message : err,
    );
    return buildFallbackLeadScore(postText, campaign);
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
