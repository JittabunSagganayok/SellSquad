export const SEARCH_WINDOW_HOURS = 5;
export const STARTER_SEARCHES_PER_WINDOW = 10;

export interface FreeTrialSpec {
  tier: "free_trial";
  nameTh: string;
  priceThb: 0;
  freeLiveScansTotal: number;
  unlockedResultsPerScan: number;
  canDraftReplies: false;
  canEnableAutoRadar: false;
  canLineAlert: false;
  taglineTh: string;
  featuresTh: string[];
}

export const FREE_TRIAL_PLAN: FreeTrialSpec = {
  tier: "free_trial",
  nameTh: "Free Member (ทดลองค้นหาฟรี)",
  priceThb: 0,
  freeLiveScansTotal: 3,
  unlockedResultsPerScan: 2,
  canDraftReplies: false,
  canEnableAutoRadar: false,
  canLineAlert: false,
  taglineTh:
    "สมัครสมาชิกฟรี ทดลองกดค้นหาโพสต์คนกำลังตามหาซื้อสินค้าของคุณบน Facebook ได้ทันที",
  featuresTh: [
    "ทดลองกดค้นหาโพสต์คนต้องการซื้อสดบนหน้าเว็บฟรี 3 ครั้ง",
    "เปิดดูโพสต์จริงและลิงก์ต้นทาง 2 รายการแรก/ครั้ง",
    "ยังไม่มีระบบเฝ้ารอโพสต์ แจ้งเตือน LINE และ AI ร่างตอบคอมเมนต์",
  ],
};

export interface SellSquadPlanSpec {
  tier: "personal" | "pro" | "agency";
  segmentBadgeTh: string;
  nameTh: string;
  taglineTh: string;
  priceThb: number;
  periodLabelTh: string;
  billingMode: "one_time_30d" | "monthly_subscription";
  billingSubnoteTh: string;
  ctaLabelTh: string;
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
}

export const SELLSQUAD_PLANS: Record<
  SellSquadPlanSpec["tier"],
  SellSquadPlanSpec
> = {
  personal: {
    tier: "personal",
    segmentBadgeTh: "เริ่มต้น · กดค้นหาโพสต์คนซื้อเอง",
    nameTh: "Starter Search (ค้นหาคนซื้อ)",
    taglineTh:
      "เหมาะสำหรับผู้ที่ต้องการกดค้นหาโพสต์คนตามหาซื้อสินค้าของคุณด้วยตัวเอง ปลดล็อกลิงก์โพสต์ครบทุกใบ",
    priceThb: 199,
    periodLabelTh: "/ 30 วัน",
    billingMode: "one_time_30d",
    billingSubnoteTh: "สแกน QR PromptPay ครั้งเดียว · ไม่ตัดบัตรซ้ำอัตโนมัติ",
    ctaLabelTh: "เริ่มใช้งาน Starter (QR PromptPay)",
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
  },
  pro: {
    tier: "pro",
    segmentBadgeTh: "คุ้มสุด · ทั้งขายนามบุคคล & เพจร้านค้า",
    nameTh: "Pro Radar (เฝ้าโพสต์ + LINE + ร่างตอบ)",
    taglineTh:
      "บอทเฝ้ารอโพสต์คนอยากซื้อให้อัตโนมัติ แจ้งเตือนทาง LINE ทันที พร้อม AI ร่างตอบคอมเมนต์และเฝ้ากลุ่มเปิด",
    priceThb: 590,
    periodLabelTh: "/ เดือน",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "ค้นหาไม่จำกัด + เฝ้าโพสต์ 24 ชม. · ยกเลิกได้ตลอดเวลา",
    ctaLabelTh: "สมัครแพ็กเกจ Pro Radar",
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
  },
  agency: {
    tier: "agency",
    segmentBadgeTh: "สำหรับเพจร้านค้าใหญ่ · คลินิก · ทีมแอดมิน",
    nameTh: "Page & Business (เฝ้ากลุ่มใหญ่ + ตอบเพจ)",
    taglineTh:
      "เฝ้ารอโพสต์ความถี่สูงสุด รองรับ 20 กลุ่มเปิด พร้อมระบบตอบคอมเมนต์และส่ง Inbox เพจร้านอัตโนมัติ",
    priceThb: 1990,
    periodLabelTh: "/ เดือน",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "รองรับหลายเพจ/แบรนด์ และทีมงานแอดมินสูงสุด 5 คน",
    ctaLabelTh: "สมัครแพ็กเกจ Page & Business",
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
  },
};

export interface CreditTopupPack {
  id: "pack_10" | "pack_30";
  nameTh: string;
  credits: number;
  priceThb: number;
  perCreditThb: number;
  badgeTh?: string;
}

export const CREDIT_TOPUP_PACKS: Record<CreditTopupPack["id"], CreditTopupPack> =
  {
    pack_10: {
      id: "pack_10",
      nameTh: "แพ็กเติมเครดิต 10 เครดิต",
      credits: 10,
      priceThb: 690,
      perCreditThb: 69,
    },
    pack_30: {
      id: "pack_30",
      nameTh: "แพ็กสุดคุ้ม 30 เครดิต",
      credits: 30,
      priceThb: 1790,
      perCreditThb: 59.6,
      badgeTh: "ประหยัดขึ้น 14%",
    },
  };
