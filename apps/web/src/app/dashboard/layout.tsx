import {
  DashboardMobileNav,
  DashboardSidebarAccount,
  DashboardSidebarNav,
} from "@/components/DashboardSidebarAccount";
import { DetectiveLogoIcon } from "@/components/DetectiveMascot";
import { LanguageToggle } from "@/components/LocaleProvider";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";
import { getCurrentMemberSession } from "@/lib/member-session";
import { cookies } from "next/headers";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const isEn = locale === "en";
  const { member, workspace, scansRemaining } = await getCurrentMemberSession();

  const serializedMember = member
    ? {
        name: member.name,
        contact: member.contact,
        image: member.image ?? null,
      }
    : null;

  const serializedWorkspace = workspace
    ? {
        id: workspace.id,
        name: workspace.name,
        planTier: workspace.planTier,
        freeScansUsed: workspace.freeScansUsed,
        creditBalance: workspace.creditBalance,
        passExpiresAt: workspace.passExpiresAt
          ? workspace.passExpiresAt.toISOString()
          : null,
      }
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50/70 lg:flex-row">
      {/* Mobile / Tablet Compact Top Bar */}
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950">
            <DetectiveLogoIcon className="h-6 w-6" />
          </span>
          <span className="text-base font-bold text-slate-900">SellScout</span>
        </Link>

        <div className="flex items-center gap-2">
          <LanguageToggle compact />
          {serializedMember ? (
            <Link
              href="/dashboard/billing"
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
            >
              {serializedMember.name} ·{" "}
              {serializedWorkspace?.planTier === "free_trial"
                ? isEn
                  ? `Free ${scansRemaining}/3`
                  : `ฟรี ${scansRemaining}/3`
                : serializedWorkspace?.planTier?.toUpperCase()}
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              {isEn ? "Sign In" : "เข้าสู่ระบบ"}
            </Link>
          )}
        </div>
      </header>
      <DashboardMobileNav />

      {/* Left Sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white p-5 lg:flex">
        <div>
          <Link href="/" className="flex items-center gap-2.5 px-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 shadow-sm">
              <DetectiveLogoIcon className="h-7 w-7" />
            </span>
            <div>
              <p className="text-lg leading-none font-bold text-slate-900">
                SellScout
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-400">
                AI Lead &amp; Sales Scout
              </p>
            </div>
          </Link>

          <DashboardSidebarNav />
        </div>

        {/* Live Member Account, Plan Tier, Scan Quota & Sign Out */}
        <DashboardSidebarAccount
          member={serializedMember}
          workspace={serializedWorkspace}
          scansRemaining={scansRemaining}
          scansMax={3}
        />
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-9">{children}</main>
    </div>
  );
}
