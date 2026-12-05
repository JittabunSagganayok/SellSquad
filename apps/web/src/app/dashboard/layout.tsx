import { DetectiveLogoIcon } from "@/components/DetectiveMascot";
import {
  Coins,
  CreditCard,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Puzzle,
  Video,
} from "lucide-react";
import Link from "next/link";

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  comingSoon?: boolean;
}> = [
  { href: "/dashboard", label: "ภาพรวมทีม AI", icon: LayoutDashboard },
  { href: "/dashboard/campaigns/new", label: "ตั้งค่าแคมเปญสินค้า", icon: FolderKanban },
  { href: "/dashboard/leads", label: "ถาดลูกค้าพร้อมซื้อ (Leads)", icon: Inbox },
  {
    href: "/dashboard/video-studio",
    label: "สตูดิโอสร้างคลิป AI",
    icon: Video,
    comingSoon: true,
  },
  { href: "/dashboard/billing", label: "แพ็กเกจ & เติมเครดิต", icon: CreditCard },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50/70">
      {/* Left Sidebar */}
      <aside className="hidden w-68 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white p-5 lg:flex">
        <div>
          <Link href="/" className="flex items-center gap-2.5 px-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 shadow-sm">
              <DetectiveLogoIcon className="h-7 w-7" />
            </span>
            <div>
              <p className="text-lg leading-none font-bold text-slate-900">
                Social Detective
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-400">
                AI Lead &amp; Sales Detective
              </p>
            </div>
          </Link>

          <nav className="mt-8 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-sky-50/80 hover:text-sky-700"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 text-slate-400" />
                    {item.label}
                  </span>
                  {item.comingSoon && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      เร็วๆ นี้
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Credit Wallet Widget */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50/90 to-indigo-50/90 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800">
                <Coins className="h-4 w-4 text-sky-600" />
                กระเป๋าเครดิตคลิป AI
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-indigo-700 shadow-2xs">
                15 เครดิต
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600">
              แพ็กเกจ Pro · แจ้งเตือน LINE เชื่อมต่อแล้ว
            </p>
            <Link
              href="/dashboard/billing"
              className="mt-3 block w-full rounded-xl bg-white py-2 text-center text-xs font-bold text-sky-700 shadow-2xs hover:bg-sky-50"
            >
              + เติมเครดิตด้วย QR PromptPay
            </Link>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            <Puzzle className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>Chrome Extension: พร้อมใช้งาน</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-9">{children}</main>
    </div>
  );
}
