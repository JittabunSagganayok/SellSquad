export interface FreeTrialSpec {
  tier: "free_trial";
  nameTh: string;
  priceThb: 0;
  freeLiveScansTotal: number;
  unlockedResultsPerScan: number;
  taglineTh: string;
  featuresTh: string[];
}

export const FREE_TRIAL_PLAN: FreeTrialSpec = {
  tier: "free_trial",
  nameTh: "Free Member (ทดลองสแกนสดฟรี)",
  priceThb: 0,
  freeLiveScansTotal: 3,
  unlockedResultsPerScan: 2,
  taglineTh:
    "สมัครสมาชิกฟรีด้วย LINE กดสแกนหาคนอยากซื้อสินค้าคุณบนหน้าเว็บได้ทันที",
  featuresTh: [
    "กดสแกนหาคนซื้อสดบนหน้าเว็บฟรี 3 ครั้ง",
    "เปิดดูโพสต์จริง + ข้อความที่ AI ร่างให้ 2 รายการแรก/ครั้ง",
    "ยังไม่มีบอทเฝ้าอัตโนมัติ 24 ชม. และยังไม่เด้งเข้า LINE",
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
    segmentBadgeTh: "สำหรับบุคคลทั่วไป · คนปล่อยของ",
    nameTh: "Personal Pass (ปล่อยของไว)",
    taglineTh:
      "เหมาะสำหรับคนอยากขายแบรนด์เนมมือสอง นาฬิกา รถบ้าน กล้อง หรือคอนโด (ไม่ต้องมีเพจร้าน)",
    priceThb: 199,
    periodLabelTh: "/ 30 วัน",
    billingMode: "one_time_30d",
    billingSubnoteTh: "สแกน QR PromptPay ครั้งเดียวจบ · ไม่ตัดบัตรซ้ำอัตโนมัติ",
    ctaLabelTh: "ซื้อตั๋ว 30 วัน (QR PromptPay)",
    includedMonthlyCredits: 0,
    maxCampaigns: 1,
    maxDeepGroups: 0,
    pollIntervalMinutes: 180,
    autoInboxLimit: null,
    teamSeats: 1,
    featuresTh: [
      "ปลดล็อกดูโพสต์และลิงก์คนหาซื้อครบทุกรายการ",
      "ตั้งเรดาร์เฝ้าของที่อยากขายได้ 1 ชิ้น (เปลี่ยนได้เมื่อขายออก)",
      "บอทส่องโพสต์สาธารณะอัตโนมัติทุก 3 ชั่วโมง",
      "เด้งแจ้งเตือนเข้า LINE ส่วนตัว (สูงสุด 60 โพสต์ตรงสเปก/30 วัน)",
      "AI ร่างคำตอบสุภาพให้ กด Copy ไปวางคอมเมนต์เองได้ทันที",
    ],
  },
  pro: {
    tier: "pro",
    segmentBadgeTh: "สำหรับร้านค้าออนไลน์ · มีเพจจริงจัง",
    nameTh: "Shop Pro (ร้านค้า & คลินิก)",
    taglineTh:
      "ครบเครื่องทั้งนักสืบหาลูกค้าใหม่เจาะลึกกลุ่ม + แอดมิน AI เฝ้าเพจปิดการขาย 24 ชม.",
    priceThb: 990,
    periodLabelTh: "/ เดือน",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "คุ้มกว่าจ้างแอดมิน · ยกเลิกได้ตลอดเวลา",
    ctaLabelTh: "สมัครแพ็กเกจ Shop Pro",
    includedMonthlyCredits: 10,
    maxCampaigns: 3,
    maxDeepGroups: 5,
    pollIntervalMinutes: 30,
    autoInboxLimit: 1500,
    teamSeats: 2,
    popular: true,
    featuresTh: [
      "ดูแลสินค้า/บริการพร้อมกันได้ 3 แคมเปญ",
      "สแกนด่วนทุก 30 นาที + ระบุลิงก์เจาะลึกกลุ่ม FB ได้ 5 กลุ่ม",
      "แจ้งเตือนเข้า LINE OA ไม่จำกัด + แถม Chrome Extension ป้ายยา 1 คลิก",
      "เชื่อมเพจ FB / IG / LINE OA ตอบเม้น + ส่ง Inbox Auto ปิดการขาย 24 ชม. (1,500 แชท/ด.)",
      "แถมเครดิตสร้างคลิปรีวิว AI ฟรี 10 เครดิต/เดือน (เมื่อเปิดสตูดิโอ)",
    ],
  },
  agency: {
    tier: "agency",
    segmentBadgeTh: "สำหรับร้านใหญ่ · เต็นท์รถ · เอเจนซี่",
    nameTh: "Business / Agency",
    taglineTh:
      "สแกนเรียลไทม์ ปิดการขายไม่จำกัดแชท รองรับหลายเพจและทีมแอดมินช่วยกันดูแล",
    priceThb: 2490,
    periodLabelTh: "/ เดือน",
    billingMode: "monthly_subscription",
    billingSubnoteTh: "รองรับหลายแบรนด์และทีมงานแอดมินสูงสุด 5 คน",
    ctaLabelTh: "สมัครแพ็กเกจ Business",
    includedMonthlyCredits: 30,
    maxCampaigns: 10,
    maxDeepGroups: 20,
    pollIntervalMinutes: 15,
    autoInboxLimit: "unlimited",
    teamSeats: 5,
    featuresTh: [
      "ดูแลสินค้า/แบรนด์ได้สูงสุด 10 แคมเปญ (หลายเพจ)",
      "สแกนเรียลไทม์ทุก 15 นาที + เจาะลึกกลุ่ม FB สูงสุด 20 กลุ่ม",
      "เชื่อมเพจตอบเม้น + ส่ง Inbox Auto ปิดการขาย 24 ชม. ไม่จำกัดแชท",
      "เพิ่มบัญชีทีมแอดมินช่วยกันดูถาดลูกค้าได้ 5 ที่นั่ง",
      "แถมเครดิตสร้างคลิปรีวิว AI ฟรี 30 เครดิต/เดือน (เมื่อเปิดสตูดิโอ)",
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
