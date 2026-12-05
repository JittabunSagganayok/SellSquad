import { CuteDetectiveSvg } from "@/components/DetectiveMascot";
import {
  ArrowRight,
  BellRing,
  MessageSquareHeart,
  Plus,
  Radar,
  Sparkles,
  Video,
} from "lucide-react";
import Link from "next/link";

export default function DashboardOverviewPage() {
  const squadStats = [
    {
      title: "โพสต์ลูกค้าพร้อมซื้อวันนี้",
      value: "18 รายการ",
      sub: "คะแนนโอกาสซื้อ ≥ 80% จำนวน 7 โพสต์",
      icon: Radar,
      badge: "กำลังสแกนทุก 30 นาที",
    },
    {
      title: "แจ้งเตือนเข้า LINE OA",
      value: "12 ครั้ง",
      sub: "คลิกเปิดไปตอบทันเวลา 9 โพสต์",
      icon: BellRing,
      badge: "เชื่อมต่อ LINE ปกติ",
    },
    {
      title: "แอดมิน AI ช่วยป้ายยาแล้ว",
      value: "43 คอมเมนต์",
      sub: "ผ่าน Chrome Extension ปลอดภัย 100%",
      icon: MessageSquareHeart,
      badge: "ไม่จำกัดครั้ง",
    },
    {
      title: "สตูดิโอสร้างคลิปรีวิวสินค้า AI",
      value: "Coming Soon",
      sub: "เปิดให้เรนเดอร์คลิปจริงในอัปเดตถัดไป",
      icon: Video,
      badge: "เร็วๆ นี้",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="animate-mascot-float hidden sm:block">
            <CuteDetectiveSvg className="h-16 w-16 shrink-0" />
          </div>
          <div>
            <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
              ห้องบัญชาการ Social Detective
            </h1>
            <p className="font-body mt-1 text-sm text-slate-500">
              ติดตามผลงานน้องนักสืบโซเชียล AI แอดมินป้ายยา และระบบปิดการขายของธุรกิจคุณในหน้าเดียว
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/campaigns/new"
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          สร้างแคมเปญสินค้าใหม่
        </Link>
      </div>

      {/* Stat Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {squadStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  {stat.badge}
                </span>
              </div>
              <p className="mt-4 text-xs font-medium text-slate-500">
                {stat.title}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stat.value}
              </p>
              <p className="font-body mt-1 text-xs text-slate-400">
                {stat.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Action Cards for the 3 Squad Roles */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600">
            <Sparkles className="h-4 w-4" />
            ขั้นตอนที่ 1 · สอนทีม AI ให้รู้จักสินค้า
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            ตั้งค่า ICP, จุดขาย และคู่แข่ง
          </h2>
          <p className="font-body mt-1.5 text-sm text-slate-500 leading-relaxed">
            กรอกรายละเอียดสินค้า คำค้นหา และคำต้องห้ามทีละช่องเพื่อให้ AI คัดเฉพาะลูกค้าตัวจริงแม่นยำสูงสุด
          </p>
          <Link
            href="/dashboard/campaigns/new"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-sky-600 hover:text-sky-700"
          >
            ไปหน้าตั้งค่าแคมเปญ <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
            <BellRing className="h-4 w-4" />
            ขั้นตอนที่ 2 · เปิดถาดลูกค้าพร้อมซื้อ
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            ตรวจโพสต์ใหม่ & กดป้ายยา 1 คลิก
          </h2>
          <p className="font-body mt-1.5 text-sm text-slate-500 leading-relaxed">
            ดูโพสต์ที่เรดาร์จับได้ เลือกโทนคำตอบภาษาไทย (ผู้ใช้จริง / กูรู / แอดมิน) แล้วเปิดโพสต์ไปวางตอบทันที
          </p>
          <Link
            href="/dashboard/leads"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 hover:text-emerald-700"
          >
            เปิดถาดลูกค้า (Lead Inbox) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
              <Video className="h-4 w-4" />
              ขั้นตอนที่ 3 · ปั้นคลิปรีวิวสินค้า AI
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
              เร็วๆ นี้ (Coming Soon)
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            สร้างคลิปขายของแนว Arcads
          </h2>
          <p className="font-body mt-1.5 text-sm text-slate-500 leading-relaxed">
            ทดลองให้ AI ร่างสคริปต์รีวิวสินค้าภาษาไทยได้แล้ววันนี้ ส่วนระบบเรนเดอร์วิดีโอ MP4 กำลังจะเปิดใช้งานเร็วๆ นี้
          </p>
          <Link
            href="/dashboard/video-studio"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-700"
          >
            ดูตัวอย่างสตูดิโอ (เร็วๆ นี้) <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
