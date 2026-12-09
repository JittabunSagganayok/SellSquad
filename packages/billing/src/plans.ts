export const SEARCH_WINDOW_HOURS = 5;
export const STARTER_SEARCHES_PER_WINDOW = 10;

export interface FreeTrialSpec {
  tier: "free_trial";
  nameTh: string;
  nameEn: string;
  priceThb: 0;
  priceUsd: 0;
  freeLiveScansTotal: number;
  unlockedResultsPerScan: number;
  canDraftReplies: false;
  canEnableAutoRadar: false;
  canLineAlert: false;
  taglineTh: string;
  taglineEn: string;
  featuresTh: string[];
  featuresEn: string[];
}

export const FREE_TRIAL_PLAN: FreeTrialSpec = {
  tier: "free_trial",
  nameTh: "Free Member (ทดลองค้นหาฟรี)",
  nameEn: "Free Member (Live Search Trial)",
  priceThb: 0,
  priceUsd: 0,
  freeLiveScansTotal: 3,
  unlockedResultsPerScan: 2,
  canDraftReplies: false,
  canEnableAutoRadar: false,
  canLineAlert: false,
  taglineTh:
    "สมัครสมาชิกฟรี ทดลองกดค้นหาโพสต์คนกำลังตามหาซื้อสินค้าของคุณบน Facebook ได้ทันที",
  taglineEn:
    "Sign up free to run live searches for people actively looking to buy your product in Facebook groups.",
  featuresTh: [
    "ทดลองกดค้นหาโพสต์คนต้องการซื้อสดบนหน้าเว็บฟรี 3 ครั้ง",
    "เปิดดูโพสต์จริงและลิงก์ต้นทาง 2 รายการแรก/ครั้ง",
    "ยังไม่มีระบบเฝ้ารอโพสต์ แจ้งเตือน LINE และ AI ร่างตอบคอมเมนต์",
  ],
  featuresEn: [
    "3 free live buyer searches directly on the web",
    "Unlock full post details & Facebook links for the top 2 results per search",
    "Auto-watch alerts and AI reply drafting are not included",
  ],
};

export interface SellSquadPlanSpec {
  tier: "personal" | "pro" | "agency";
  segmentBadgeTh: string;
  segmentBadgeEn: string;
  nameTh: string;
  nameEn: string;
  taglineTh: string;
  taglineEn: string;
  priceThb: number;
  priceUsd: number;
  periodLabelTh: string;
  periodLabelEn: string;
  billingMode: "one_time_30d" | "monthly_subscription";
  billingSubnoteTh: string;
  billingSubnoteEn: string;
  ctaLabelTh: string;
  ctaLabelEn: string;
  includedMonthlyCredits: number;
  maxCampaigns: number;
  maxDeepGroups: number;
  pollIntervalMinutes: number;
  searchLimitPerWindow: number | null;
  searchWindowHours: number;
  canEnableAutoRadar: boolean;
  canLineAlert: boolean;
  canDraftReplies: boolean;
  autoInboxLimit: number | "unlimited" | null;
  teamSeats: number;
  popular?: boolean;
  featuresTh: string[];
  featuresEn: string[];
}

export const SELLSQUAD_PLANS: Record<
  SellSquadPlanSpec["tier"],
  SellSquadPlanSpec
> = {
  personal: {
    tier: "personal",
    segmentBadgeTh: "เริ่มต้น · กดค้นหาโพสต์คนซื้อเอง",
    segmentBadgeEn: "Starter · On-Demand Buyer Search",
    nameTh: "Starter Search (ค้นหาคนซื้อ)",
    nameEn: "Starter Search",
    taglineTh:
      "เหมาะสำหรับผู้ที่ต้องการกดค้นหาโพสต์คนตามหาซื้อสินค้าของคุณด้วยตัวเอง ปลดล็อกลิงก์โพสต์ครบทุกใบ",
    taglineEn:
      "Ideal for sellers who want on-demand search for active buyer posts with every Facebook post link unlocked.",
    priceThb: 199,
    priceUsd: 6,
    periodLabelTh: "/ 30 วัน",
    periodLabelEn: "/ 30 days",
    billingMode: "one_time_30d",
    billingSubnoteTh: "รองรับ QR PromptPay และบัตรเครดิต · ยกเลิกได้เสมอ",
    billingSubnoteEn: "Cards & Apple/Google Pay supported · Cancel anytime",
    ctaLabelTh: "เริ่มใช้งาน Starter",
    ctaLabelEn: "Get Starter",
    includedMonthlyCredits: 0,
    maxCampaigns: 1,
    maxDeepGroups: 0,
    pollIntervalMinutes: 180,
    searchLimitPerWindow: STARTER_SEARCHES_PER_WINDOW,
    searchWindowHours: SEARCH_WINDOW_HOURS,
    canEnableAutoRadar: false,
    canLineAlert: false,
    canDraftReplies: false,
    autoInboxLimit: null,
    teamSeats: 1,
    featuresTh: [
      "ปลดล็อกดูโพสต์คนต้องการซื้อและลิงก์ Facebook ครบทุกรายการ",
      `กดค้นหาได้ ${STARTER_SEARCHES_PER_WINDOW} ครั้ง / รีเซ็ตโควตาใหม่อัตโนมัติทุก ${SEARCH_WINDOW_HOURS} ชั่วโมง`,
      "บันทึกสินค้าและตัวกรองคำค้นหาไว้กดค้นซ้ำได้ 1 รายการ (สลับของได้ 3 ครั้ง)",
      "คัดแยกระดับโอกาสซื้อ (สูงมาก / สูง / กลาง) และกรองช่วงเวลาโพสต์ได้",
      "ไม่รวมระบบเฝ้ารอโพสต์ แจ้งเตือน LINE และ AI ร่างข้อความตอบคอมเมนต์",
    ],
    featuresEn: [
      "Unlock all discovered buyer posts & direct Facebook links",
      `${STARTER_SEARCHES_PER_WINDOW} searches per ${SEARCH_WINDOW_HOURS}-hour auto-resetting window`,
      "Save 1 product profile with custom search filters (up to 3 item switches)",
      "Calibrated buyer intent tiers (Very High / High / Medium) & post age filter",
      "Does not include 24/7 post watching, instant alerts, or AI reply drafting",
    ],
  },
  pro: {
    tier: "pro",
    segmentBadgeTh: "คุ้มสุด · ทั้งขายนามบุคคล & เพจร้านค้า",
    segmentBadgeEn: "Most Popular · Individual & Shop Pages",
    nameTh: "Pro Radar (เฝ้าโพสต์ + LINE + ร่างตอบ)",
    nameEn: "Pro Radar (24/7 Watch + AI Replies)",
    taglineTh:
      "บอทเฝ้ารอโพสต์คนอยากซื้อให้อัตโนมัติ แจ้งเตือนทาง LINE ทันที พร้อม AI ร่างตอบคอมเมนต์และเฝ้ากลุ่มเปิด",
    taglineEn:
      "24/7 automated post watching with instant alerts, AI comment reply drafts in 3 tones, and 5 public group monitors.",
    priceThb: 590,
    priceUsd: 19,
    periodLabelTh: "/ เดือน",
    periodLabelEn: "/ month",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "ค้นหาไม่จำกัด + เฝ้าโพสต์ 24 ชม. · ยกเลิกได้ตลอดเวลา",
    billingSubnoteEn: "Unlimited searches + 24/7 monitoring · Cancel anytime",
    ctaLabelTh: "สมัครแพ็กเกจ Pro Radar",
    ctaLabelEn: "Start Pro Radar",
    includedMonthlyCredits: 10,
    maxCampaigns: 3,
    maxDeepGroups: 5,
    pollIntervalMinutes: 30,
    searchLimitPerWindow: null,
    searchWindowHours: SEARCH_WINDOW_HOURS,
    canEnableAutoRadar: true,
    canLineAlert: true,
    canDraftReplies: true,
    autoInboxLimit: null,
    teamSeats: 2,
    popular: true,
    featuresTh: [
      "กดค้นหาโพสต์คนอยากซื้อได้ไม่จำกัด (ไม่ติดโควตา 5 ชั่วโมง)",
      "ระบบเฝ้ารอโพสต์ใหม่อัตโนมัติทุก 30 นาที + แจ้งเตือนทาง LINE ทันที",
      "ปลดล็อก AI ร่างข้อความตอบคอมเมนต์ 3 โทน กดคัดลอกไปตอบได้ทันที",
      "ใส่ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอได้ 5 กลุ่ม (*เฉพาะกลุ่มเปิด)",
      "ตั้งเฝ้าสินค้าพร้อมกันได้ 3 รายการ (ใช้ได้ทั้งขายในนามบุคคลและนามเพจ)",
    ],
    featuresEn: [
      "Unlimited manual buyer searches (no 5-hour window cap)",
      "24/7 automated post watching every 30 min + instant LINE Flex alerts",
      "AI comment reply drafting in 3 natural tones (ready to copy & paste)",
      "Monitor up to 5 target Facebook Group URLs (*Public groups only)",
      "Track up to 3 products simultaneously (Individual or Page mode)",
    ],
  },
  agency: {
    tier: "agency",
    segmentBadgeTh: "สำหรับเพจร้านค้าใหญ่ · คลินิก · ทีมแอดมิน",
    segmentBadgeEn: "For Brands · Multi-Product Shops · Teams",
    nameTh: "Page & Business (เฝ้ากลุ่มใหญ่ + ตอบเพจ)",
    nameEn: "Page & Business",
    taglineTh:
      "เฝ้ารอโพสต์ความถี่สูงสุด รองรับ 20 กลุ่มเปิด พร้อมระบบตอบคอมเมนต์และส่ง Inbox เพจร้านอัตโนมัติ",
    taglineEn:
      "Fastest 15-minute group watching across 20 public Facebook groups with multi-seat team access.",
    priceThb: 1990,
    priceUsd: 59,
    periodLabelTh: "/ เดือน",
    periodLabelEn: "/ month",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "รองรับหลายเพจ/แบรนด์ และทีมงานแอดมินสูงสุด 5 คน",
    billingSubnoteEn: "Built for multi-brand pages & up to 5 team seats",
    ctaLabelTh: "สมัครแพ็กเกจ Page & Business",
    ctaLabelEn: "Get Page & Business",
    includedMonthlyCredits: 30,
    maxCampaigns: 10,
    maxDeepGroups: 20,
    pollIntervalMinutes: 15,
    searchLimitPerWindow: null,
    searchWindowHours: SEARCH_WINDOW_HOURS,
    canEnableAutoRadar: true,
    canLineAlert: true,
    canDraftReplies: true,
    autoInboxLimit: "unlimited",
    teamSeats: 5,
    featuresTh: [
      "เฝ้ารอโพสต์ความถี่สูงสุดทุก 15 นาที · ดูแลพร้อมกันสูงสุด 10 รายการ",
      "ใส่ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอได้ 20 กลุ่ม (*เฉพาะกลุ่มเปิด)",
      "แจ้งเตือนทาง LINE ไม่จำกัด + AI ร่างข้อความตอบคอมเมนต์ครบ 3 โทน",
      "เชื่อมเพจ FB / IG / LINE OA ตอบคอมเมนต์และทัก Inbox ปิดการขายอัตโนมัติ (เร็วๆ นี้)",
      "เพิ่มบัญชีทีมแอดมินช่วยดูแลได้ 5 ที่นั่ง + เครดิตสตูดิโอคลิป AI 30 เครดิต/ด. (เร็วๆ นี้)",
    ],
    featuresEn: [
      "Fastest 15-min post watching · Monitor up to 10 products at once",
      "Monitor up to 20 target Facebook Group URLs (*Public groups only)",
      "Unlimited instant alerts + AI 3-tone reply drafting",
      "Official Page Auto-Comment & Auto-Inbox closer (Coming Soon)",
      "5 team seats + 30 monthly AI Video Studio credits (Coming Soon)",
    ],
  },
};

export interface CreditTopupPack {
  id: "pack_10" | "pack_30";
  nameTh: string;
  nameEn: string;
  credits: number;
  priceThb: number;
  priceUsd: number;
  perCreditThb: number;
  perCreditUsd: number;
  badgeTh?: string;
  badgeEn?: string;
}

export const CREDIT_TOPUP_PACKS: Record<CreditTopupPack["id"], CreditTopupPack> =
  {
    pack_10: {
      id: "pack_10",
      nameTh: "แพ็กเติมเครดิต 10 เครดิต",
      nameEn: "10 Video Credits Pack",
      credits: 10,
      priceThb: 690,
      priceUsd: 19,
      perCreditThb: 69,
      perCreditUsd: 1.9,
    },
    pack_30: {
      id: "pack_30",
      nameTh: "แพ็กสุดคุ้ม 30 เครดิต",
      nameEn: "30 Video Credits Pack (Best Value)",
      credits: 30,
      priceThb: 1790,
      priceUsd: 49,
      perCreditThb: 59.6,
      perCreditUsd: 1.63,
      badgeTh: "ประหยัดขึ้น 14%",
      badgeEn: "Save 14%",
    },
  };
