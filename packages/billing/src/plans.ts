export interface SellSquadPlanSpec {
  tier: "starter" | "pro" | "agency";
  nameTh: string;
  taglineTh: string;
  priceThbMonthly: number;
  includedMonthlyCredits: number;
  maxCampaigns: number;
  pollIntervalMinutes: number;
  copilotMonthlyLimit: number | "unlimited";
  teamSeats: number;
  popular?: boolean;
  featuresTh: string[];
}

export const SELLSQUAD_PLANS: Record<
  SellSquadPlanSpec["tier"],
  SellSquadPlanSpec
> = {
  starter: {
    tier: "starter",
    nameTh: "Starter (ร้านค้าเริ่มต้น)",
    taglineTh: "เหมาะสำหรับร้านค้าออนไลน์และเพจที่มีสินค้าตัวหลัก 1 รายการ",
    priceThbMonthly: 590,
    includedMonthlyCredits: 5,
    maxCampaigns: 1,
    pollIntervalMinutes: 120,
    copilotMonthlyLimit: 300,
    teamSeats: 1,
    featuresTh: [
      "ดูแลแคมเปญสินค้าได้ 1 รายการ",
      "นักสืบ AI กวาดโพสต์โซเชียลทุก 2 ชั่วโมง",
      "แจ้งเตือนลูกค้าพร้อมซื้อเข้า LINE OA ทันที",
      "ระบบ AI ตอบคอมเมนต์ & ส่ง Inbox Auto 300 ครั้ง/เดือน",
      "แถมเครดิตทำคลิปวิดีโอรีวิว AI ฟรี 5 เครดิต/เดือน (ไม่มีลายน้ำ)",
    ],
  },
  pro: {
    tier: "pro",
    nameTh: "Pro (แบรนด์โตไว)",
    taglineTh: "ทีมการตลาด AI เต็มสูบ กวาดถี่ทุก 30 นาที ป้ายยาไม่จำกัด",
    priceThbMonthly: 1490,
    includedMonthlyCredits: 15,
    maxCampaigns: 3,
    pollIntervalMinutes: 30,
    copilotMonthlyLimit: "unlimited",
    teamSeats: 2,
    popular: true,
    featuresTh: [
      "ดูแลแคมเปญสินค้าได้ 3 รายการ",
      "นักสืบ AI กวาดโพสต์ด่วนทุก 30 นาที",
      "แจ้งเตือน LINE Flex Message ไม่จำกัดจำนวน",
      "ระบบ AI ตอบคอมเมนต์ & ส่ง Inbox Auto ปิดการขายไม่จำกัด",
      "แถมเครดิตทำคลิปวิดีโอรีวิว AI ฟรี 15 เครดิต/เดือน (ไม่มีลายน้ำ)",
    ],
  },
  agency: {
    tier: "agency",
    nameTh: "Agency (ดูแลหลายแบรนด์)",
    taglineTh: "สำหรับเอเจนซี่และแบรนด์ใหญ่ที่มีหลายสินค้าและทีมแอดมิน",
    priceThbMonthly: 3490,
    includedMonthlyCredits: 40,
    maxCampaigns: 10,
    pollIntervalMinutes: 15,
    copilotMonthlyLimit: "unlimited",
    teamSeats: 5,
    featuresTh: [
      "ดูแลแคมเปญสินค้าได้สูงสุด 10 รายการ",
      "นักสืบ AI กวาดโพสต์เรียลไทม์ทุก 15 นาที",
      "เพิ่มทีมงานแอดมินช่วยกันตอบได้ 5 ที่นั่ง",
      "ระบบ AI ตอบคอมเมนต์ & ส่ง Inbox Auto ปิดการขายไม่จำกัด",
      "แถมเครดิตทำคลิปวิดีโอรีวิว AI ฟรี 40 เครดิต/เดือน (ไม่มีลายน้ำ)",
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
