import {
  CuteDetectiveSvg,
  DetectiveFloatingCompanion,
  DetectiveHeroMascot,
  DetectiveLogoIcon,
} from "@/components/DetectiveMascot";
import {
  FbAutoInboxMessengerMockup,
  FbCommentThreadMockup,
  FbRadarToLineMockup,
} from "@/components/FacebookMockups";
import { FreeLiveScanPlayground } from "@/components/FreeLiveScanPlayground";
import { NavbarAuthActions } from "@/components/NavbarAuthActions";
import { ScrollReveal } from "@/components/ScrollReveal";
import { LineLogo, SocialPlatformShowcase } from "@/components/SocialLogos";
import {
  CREDIT_TOPUP_PACKS,
  FREE_TRIAL_PLAN,
  SELLSQUAD_PLANS,
} from "@sellsquad/billing/plans";
import {
  ArrowRight,
  Check,
  Crown,
  MessageSquareHeart,
  Radar,
  Send,
  ShieldCheck,
  Star,
  Video,
} from "lucide-react";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";
import { cookies } from "next/headers";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);
  const isEn = locale === "en";
  const plans = Object.values(SELLSQUAD_PLANS);
  const topups = Object.values(CREDIT_TOPUP_PACKS);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip">
      {/* Global architectural SVG grid backdrop (Bazzly style) */}
      <div
        aria-hidden="true"
        className="bg-bazzly-grid-mask pointer-events-none fixed inset-0 -z-10"
      />

      {/* Sticky Floating Pill Navbar */}
      <div className="sticky top-4 z-50 px-4">
        <header className="mx-auto flex h-16 max-w-[1100px] items-center justify-between rounded-2xl border border-slate-200/70 bg-white/92 px-5 shadow-sm backdrop-blur-md">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-indigo-950 shadow-md shadow-sky-500/20">
              <DetectiveLogoIcon className="h-7 w-7" />
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              SellScout
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a
              href="#try-scan"
              className="font-semibold text-emerald-700 transition hover:text-emerald-800"
            >
              {isEn ? "Try Live Search" : "ทดลองสแกนฟรี"}
            </a>
            <a href="#squad" className="transition hover:text-slate-900">
              {isEn ? "Features" : "ฟีเจอร์หลัก"}
            </a>
            <a href="#pricing" className="transition hover:text-slate-900">
              {isEn ? "Pricing" : "แพ็กเกจราคา"}
            </a>
            <Link
              href="/dashboard"
              className="font-semibold transition hover:text-sky-600"
            >
              {isEn ? "Dashboard" : "เปิด Dashboard"}
            </Link>
          </nav>

          <NavbarAuthActions />
        </header>
      </div>

      {/* Centered High-Impact Thai Hero */}
      <section className="relative mx-auto max-w-5xl px-4 pt-12 pb-20 text-center md:pt-16 md:pb-28">
        {/* Soft ambient aurora glow behind Hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-6 -z-10 mx-auto h-72 max-w-3xl rounded-full bg-gradient-to-r from-amber-200/35 via-sky-200/35 to-indigo-200/30 blur-3xl"
        />

        {/* Studio Mascot + Live Buyer Signal UI Card (Zero Stacked Pill Clutter) */}
        <DetectiveHeroMascot />

        <h1 className="mx-auto max-w-4xl text-4xl leading-[1.35] font-bold tracking-tight text-slate-900 sm:text-5xl md:text-6xl md:leading-[1.32]">
          {isEn ? "Find Ready-to-Buy Leads on " : "ส่องหาลูกค้าพร้อมซื้อจาก "}
          <span className="relative inline-block whitespace-nowrap">
            <span className="hot-text-gradient font-extrabold">
              Social Media
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 260 14"
              fill="none"
              className="pointer-events-none absolute -bottom-1.5 left-0 w-full"
            >
              <path
                d="M4 10C62 2.5 198 2.5 256 9.5"
                stroke="url(#heroBrush)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <defs>
                <linearGradient id="heroBrush" x1="0" y1="0" x2="260" y2="0">
                  <stop offset="0%" stopColor="#F97316" />
                  <stop offset="100%" stopColor="#EF4444" />
                </linearGradient>
              </defs>
            </svg>
          </span>
          <span className="mt-2 block">
            <span className="primary-text-gradient whitespace-nowrap font-extrabold">
              {isEn ? "Automatically" : "แบบอัตโนมัติ"}
            </span>
          </span>
        </h1>

        <p className="font-body mx-auto mt-7 max-w-2xl text-base leading-relaxed text-slate-600 md:text-lg">
          {isEn ? (
            <>
              Stop manually scrolling Facebook groups all day. Let{" "}
              <strong className="font-semibold text-slate-800">SellScout</strong>{" "}
              find active buyers, watch public groups 24/7, and draft{" "}
              <strong className="font-semibold text-slate-800">
                natural AI replies
              </strong>{" "}
              so you close deals first.
            </>
          ) : (
            <>
              ไม่ต้องนั่งไถกลุ่ม Facebook เองทั้งวัน ให้น้องนักสืบ{" "}
              <strong className="font-semibold text-slate-800">SellScout</strong>{" "}
              ช่วยค้นหาและเฝ้ารอโพสต์คนอยากซื้อ เด้งแจ้งเตือนเข้า LINE ทันที พร้อม{" "}
              <strong className="font-semibold text-slate-800">AI ร่างคำตอบภาษาไทย</strong>{" "}
              ให้คุณกดคัดลอกไปปิดการขายได้ไวกว่าใครในเว็บเดียว
            </>
          )}
        </p>

        {/* Authentic Social Media Platform Logos Showcase */}
        <SocialPlatformShowcase locale={locale} />

        <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
          <a
            href="#try-scan"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-105 sm:w-auto"
          >
            {isEn
              ? "Try 3 Free Live Searches"
              : "ทดลองสแกนหาคนซื้อฟรี (3 ครั้ง)"}
            <ArrowRight className="h-4 w-4" />
          </a>

          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl border border-emerald-200 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/40 sm:w-auto"
          >
            <LineLogo className="h-6 w-6 shrink-0" />
            {isEn ? "Sign Up Free" : "สมัครสมาชิกด้วย LINE"}
          </Link>
        </div>

        <p className="mt-4 text-sm font-medium text-teal-600">
          {isEn
            ? "Built for both Individual Sellers & Shop Pages (Start at $6 / 30 days or $19/mo)"
            : "รองรับทั้งการขายในนามบุคคล และขายในนามเพจ / ร้านค้า (เริ่มต้น ฿199 หรือเฝ้าโพสต์แจ้งเตือน LINE ฿590/ด.)"}
        </p>

        {/* Social proof bar */}
        <div className="mt-9 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-500">
          <div className="flex -space-x-2">
            {(isEn
              ? ["A", "M", "J", "S", "K"]
              : ["ก", "น", "พ", "ม", "อ"]
            ).map((ch, idx) => (
              <div
                key={ch}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-slate-100 to-slate-200 text-xs font-bold text-slate-700 shadow-xs"
                style={{ zIndex: 10 - idx }}
              >
                {ch}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="h-4 w-4 fill-current" />
            ))}
          </div>
          <span>
            {isEn
              ? "Built for watch & car resellers, e-commerce brands, clinics, and agencies"
              : "รองรับทั้งคนขายแบรนด์เนม/รถมือสอง ร้านค้าออนไลน์ คลินิก และเอเจนซี่"}
          </span>
        </div>
      </section>

      {/* Interactive 1-Feature Free Member Live Scan Playground */}
      <FreeLiveScanPlayground />

      {/* Connected Workflow Feature Blocks (Bazzly UI Mockup Architecture) */}
      <section id="squad" className="bg-white/65 py-20 backdrop-blur-[1px] md:py-28">
        <div className="mx-auto max-w-6xl px-4">
          <ScrollReveal direction="up" className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-widest text-sky-600 uppercase">
              YOUR 4-IN-1 AI MARKETING &amp; SALES SQUAD
            </p>
            <h2 className="mt-2 text-3xl leading-[1.3] font-bold tracking-tight text-slate-900 md:text-5xl md:leading-[1.26]">
              {isEn ? (
                <>
                  Like Having a Full{" "}
                  <span className="primary-text-gradient">
                    4-Role Sales Team
                  </span>{" "}
                  in One Workspace
                </>
              ) : (
                <>
                  เหมือนมีพนักงานการตลาดและทีมขายมือโปร{" "}
                  <span className="primary-text-gradient">4 ตำแหน่ง</span> ในเว็บเดียว
                </>
              )}
            </h2>
            <p className="font-body mt-4 text-lg text-slate-500">
              {isEn
                ? "From 24/7 buyer discovery and natural comment replies to automated inbox closing and UGC ad creation."
                : "แบ่งหน้าที่ชัดเจนตั้งแต่ต้นน้ำหาลูกค้า กลางน้ำป้ายยา ส่ง Inbox Auto ปิดการขาย ไปจนถึงทำคลิปโฆษณา"}
            </p>
          </ScrollReveal>

          <div id="workflow" className="mt-20 space-y-24">
            {/* Block 1: Social Radar -> Instant Alert */}
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <ScrollReveal direction="left">
                <div className="inline-flex items-center gap-2 rounded-xl bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-700">
                  <Radar className="h-4 w-4" />
                  {isEn
                    ? "Role 1 · 24/7 Social Buyer Scout"
                    : "พนักงานคนที่ 1 · นักสืบหาลูกค้าโซเชียล 24 ชม."}
                </div>
                <h3 className="mt-4 text-3xl leading-[1.32] font-bold text-slate-900 md:text-4xl">
                  {isEn
                    ? "Catch every post where someone is actively looking to buy what you sell"
                    : "จับทุกโพสต์ที่คนกำลังถามหาสินค้าคุณ แล้วเด้งเข้า LINE ทันที"}
                </h3>
                <p className="font-body mt-4 text-base leading-relaxed text-slate-600 md:text-lg">
                  {isEn
                    ? "SellScout continuously monitors public Facebook buy/sell groups and communities 24/7—automatically filtering out dealer spam, spare parts, and off-topic posts so only genuine buyers reach your inbox."
                    : "ระบบกวาดโพสต์สาธารณะจากกลุ่มซื้อขายและชุมชนบน Facebook ตลอด 24 ชั่วโมง ตัดโพสต์ขายของ อู่ซ่อม และอะไหล่ที่ไม่เกี่ยวทิ้งให้อัตโนมัติ แล้วคัดเฉพาะคนที่มีโอกาสซื้อจริงส่งตรงเข้า LINE Official Account ของคุณ"}
                </p>
                <ul className="mt-6 space-y-2.5 text-sm font-medium text-slate-700">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {isEn
                      ? "Automatically blocks seller ads, stolen/replica posts, and irrelevant noise"
                      : "กรองโพสต์ขายของ/รับตัวแทนออกอัตโนมัติ ไม่เปลืองโควตา"}
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {isEn
                      ? "Calibrated AI intent scoring (Very High / High / Medium) per post"
                      : "AI แยกเกณฑ์ระดับโอกาสซื้อแม่นยำ (สูงมาก / สูง / กลาง) รายโพสต์"}
                  </li>
                </ul>
              </ScrollReveal>

              {/* Authentic Facebook Group Post -> Alert */}
              <ScrollReveal direction="right" delayMs={120}>
                <FbRadarToLineMockup locale={locale} />
              </ScrollReveal>
            </div>

            {/* Block 2: AI Natural Comment Responder */}
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <ScrollReveal direction="left" delayMs={120} className="order-2 lg:order-1">
                <FbCommentThreadMockup locale={locale} />
              </ScrollReveal>

              <ScrollReveal direction="right" className="order-1 lg:order-2">
                <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700">
                  <MessageSquareHeart className="h-4 w-4" />
                  {isEn
                    ? "Role 2 · AI Comment Reply Drafter"
                    : "พนักงานคนที่ 2 · แอดมิน AI ตอบคอมเมนต์ป้ายยา"}
                </div>
                <h3 className="mt-4 text-3xl leading-[1.32] font-bold text-slate-900 md:text-4xl">
                  {isEn
                    ? "Draft authentic, helpful replies that never sound like a spam bot"
                    : "ร่างคอมเมนต์ภาษาไทยเป็นธรรมชาติ ไม่แข็งเหมือนบอทแปล"}
                </h3>
                <p className="font-body mt-4 text-base leading-relaxed text-slate-600 md:text-lg">
                  {isEn
                    ? "Our AI reads the buyer's exact question and generates 3 natural reply angles tailored to your product's USPs—ready to copy and post in one click."
                    : "AI อ่านบริบทโพสต์และคำถามของลูกค้าอย่างเข้าใจ แล้วสร้างคำตอบป้ายยาที่เข้ากับจุดขายร้านคุณได้ถึง 3 โทน พร้อมตอบกลับอัตโนมัติหรือเลือกอนุมัติก่อนโพสต์ได้ทันทีโดยไม่ต้องเปิดคอมค้างไว้"}
                </p>
                <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  {isEn
                    ? "Switch seamlessly between Peer Review, Expert Advice, and Friendly Seller tones"
                    : "รองรับคำลงท้าย ครับ / ค่ะ / นะค้า ตามบุคลิกแบรนด์"}
                </div>
              </ScrollReveal>
            </div>

            {/* Block 3: Auto-Inbox 24/7 Sales Closer (Coming Soon - Sprint 3 / MVP 2) */}
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <ScrollReveal direction="left">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-700">
                    <Send className="h-4 w-4" />
                    {isEn
                      ? "Role 3 · 24/7 Auto-Inbox Sales Closer"
                      : "พนักงานคนที่ 3 · ระบบส่ง Inbox Auto ปิดการขาย 24 ชม."}
                  </div>
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                    {isEn ? "Coming Soon" : "เร็วๆ นี้ (Coming Soon)"}
                  </span>
                </div>
                <h3 className="mt-4 text-3xl leading-[1.32] font-bold text-slate-900 md:text-4xl">
                  {isEn
                    ? "Turn every 'Interested!' comment into an instant Messenger DM that closes the sale"
                    : "ลูกค้าเม้นต์สนใจปุ๊บ ส่ง Inbox Auto ทักหาและปิดการขายให้ทันที"}
                </h3>
                <p className="font-body mt-4 text-base leading-relaxed text-slate-600 md:text-lg">
                  {isEn ? (
                    <>
                      Runs 24/7 in the cloud—
                      <strong className="font-semibold text-slate-800">
                        no need to leave your computer on.
                      </strong>{" "}
                      Connect your official Facebook Page or Instagram, and
                      whenever a shopper comments, AI replies publicly and DMs
                      your offer and checkout link automatically.
                    </>
                  ) : (
                    <>
                      ทำงานอัตโนมัติบน Cloud ตลอด 24 ชั่วโมง{" "}
                      <strong className="font-semibold text-slate-800">
                        ไม่ต้องเปิดคอมทิ้งไว้
                      </strong>{" "}
                      เพียงเชื่อมต่อเพจ Facebook, Instagram หรือ LINE OA เมื่อลูกค้าคอมเมนต์สอบถามหรือทักเข้ามา
                      AI จะดึงเข้า Inbox ส่งรายละเอียดสินค้า โปรโมชัน และปิดออเดอร์ให้ทันทีแบบไม่หลุดสักแชท
                    </>
                  )}
                </p>
                <ul className="mt-6 space-y-2.5 text-sm font-medium text-slate-700">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {isEn
                      ? 'Customer comments "Interested / Price?" → Public reply + Private DM in 1 second'
                      : 'ลูกค้าเม้นต์ "สนใจ / ขอราคา" → ตอบคอมเมนต์ + ส่ง Inbox Auto ใน 1 วินาที'}
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {isEn
                      ? "Answers product FAQs, sends bundle offers, and attaches direct checkout links"
                      : "ตอบคำถามตามจุดขายสินค้า ส่งโปรโมชัน และแนบลิงก์ชำระเงินปิดการขายอัตโนมัติ"}
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-emerald-500" />
                    {isEn
                      ? "100% compliant Official Meta & Messaging APIs — safe while you sleep"
                      : "เชื่อมต่อผ่าน Official API (Meta & LINE) ทำงานตอนหลับได้ ปลอดภัย 100%"}
                  </li>
                </ul>
              </ScrollReveal>

              {/* Authentic Facebook Comment -> Real Facebook Messenger Auto-Inbox */}
              <ScrollReveal direction="right" delayMs={120}>
                <FbAutoInboxMessengerMockup locale={locale} />
              </ScrollReveal>
            </div>

            {/* Block 4: Arcads-style AI UGC Video Studio (Coming Soon) */}
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <ScrollReveal direction="left" delayMs={120} className="order-2 lg:order-1 relative rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-sky-50/60 p-6 md:p-8 shadow-xl shadow-slate-200/40">
                <span className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-xs font-bold text-amber-800 shadow-2xs">
                  {isEn ? "⏳ Coming Soon" : "⏳ เร็วๆ นี้ (Coming Soon)"}
                </span>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-900 p-4 text-white shadow-lg">
                    <div className="flex items-center justify-between text-[11px] text-sky-300">
                      <span>9:16 TikTok / Reels</span>
                      <span className="rounded bg-sky-500/20 px-2 py-0.5 font-bold">
                        {isEn ? "Product-in-Hand" : "โหมดถือสินค้าจริง"}
                      </span>
                    </div>
                    <div className="mt-8 rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                      <p className="text-xs font-semibold text-amber-300">
                        {isEn
                          ? "AI Creator: Maya (Skincare)"
                          : "นักแสดง AI: คุณมายด์ (สายบิวตี้)"}
                      </p>
                      <p className="font-body mt-1 text-xs leading-snug text-white/90">
                        {isEn ? (
                          <>
                            &ldquo;This is the serum that finally faded my dark
                            spots—absorbs instantly with zero stickiness!&rdquo;
                          </>
                        ) : (
                          <>
                            &ldquo;ตัวนี้แหละค่ะที่ช่วยให้รอยสิวจางไวมาก เนื้อซึมไวไม่เหนียวเลย!&rdquo;
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-md">
                    <div>
                      <p className="text-xs font-bold text-amber-600 uppercase">
                        COMING SOON · MVP 2
                      </p>
                      <p className="mt-2 text-sm font-bold text-slate-900">
                        {isEn
                          ? "Download HD MP4 Ready for Paid Ads"
                          : "ดาวน์โหลดไฟล์ MP4 คมชัดพร้อมยิงแอด"}
                      </p>
                      <p className="font-body mt-2 text-xs leading-relaxed text-slate-500">
                        {isEn
                          ? "AI UGC video rendering is launching in our next update. Preview the studio and generate ad scripts free today."
                          : "ฟีเจอร์เรนเดอร์คลิปรีวิว AI กำลังเตรียมเปิดให้ใช้งานในอัปเดตถัดไป ทดลองแต่งสคริปต์ล่วงหน้าได้แล้ววันนี้"}
                      </p>
                    </div>
                    <Link
                      href="/dashboard/video-studio"
                      className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      {isEn
                        ? "Preview Studio (Coming Soon)"
                        : "ดูตัวอย่างสตูดิโอ (เร็วๆ นี้)"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal direction="right" className="order-1 lg:order-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
                    <Video className="h-4 w-4" />
                    {isEn
                      ? "Role 4 · AI UGC Video Ad Creator"
                      : "พนักงานคนที่ 4 · ครีเอทีฟ & พรีเซนเตอร์ทำคลิป AI"}
                  </div>
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                    {isEn ? "Coming Soon" : "เร็วๆ นี้ (Coming Soon)"}
                  </span>
                </div>
                <h3 className="mt-4 text-3xl leading-[1.32] font-bold text-slate-900 md:text-4xl">
                  {isEn
                    ? "Generate authentic 9:16 UGC product review videos ready for ads in minutes"
                    : "เสกคลิปรีวิวสินค้า AI ลุคคนไทยสมจริง พร้อมยิง Ads ในไม่กี่นาที"}
                </h3>
                <p className="font-body mt-4 text-base leading-relaxed text-slate-600 md:text-lg">
                  {isEn
                    ? "Skip shipping samples and waiting weeks for creators. Pick a handheld-style AI presenter, upload your product photo, and render scroll-stopping vertical video ads in 2 modes."
                    : "ไม่ต้องส่งสินค้าไปจ้างอินฟลูเอนเซอร์แล้วรอเป็นอาทิตย์ เลือกนายแบบ/นางแบบ AI สไตล์ถ่ายมือถือบ้านๆ อัปโหลดรูปสินค้า แล้วเลือกสร้างคลิปได้ถึง 2 โหมด พร้อมซับไตเติลภาษาไทยไม่สระลอย"}
                </p>
                <ul className="mt-6 space-y-2.5 text-sm font-medium text-slate-700">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-indigo-500" />
                    {isEn ? (
                      <span>
                        <strong>Mode 1 (1 Credit):</strong> Talking-head review
                        + crisp 100% accurate product B-roll
                      </span>
                    ) : (
                      <span>
                        <strong>โหมด 1 (1 เครดิต):</strong> พูดรีวิวหน้ากล้อง +
                        ตัดสลับภาพสินค้าฉลากคมชัด 100%
                      </span>
                    )}
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-4 w-4 text-indigo-500" />
                    {isEn ? (
                      <span>
                        <strong>Mode 2 (2 Credits):</strong> AI creator holding
                        and reviewing your actual product in hand
                      </span>
                    ) : (
                      <span>
                        <strong>โหมด 2 (2 เครดิต):</strong> นักแสดง AI
                        ถือสินค้าของคุณในมือพูดรีวิวจริงๆ
                      </span>
                    )}
                  </li>
                </ul>
              </ScrollReveal>
            </div>
          </div>
        </div>
      </section>

      {/* High-Contrast Deep Navy Banner (Bazzly Mid-Page Style) */}
      <section className="px-4 py-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-950 via-[#0f2847] to-slate-950 px-6 py-14 text-center text-white shadow-2xl md:px-14 md:py-18">
          <div className="mx-auto mb-3 flex justify-center animate-mascot-float">
            <CuteDetectiveSvg excited className="h-28 w-28" />
          </div>
          <h2 className="mx-auto max-w-3xl text-3xl leading-[1.32] font-bold md:text-5xl">
            {isEn
              ? "Let SellScout Hunt for Active Buyers While You Close the Deals"
              : "ให้น้องนักสืบ SellScout ลุยงานหลังบ้าน ส่วนคุณรอรับออเดอร์หน้าบ้าน"}
          </h2>
          <p className="font-body mx-auto mt-4 max-w-xl text-base text-sky-100/80 md:text-lg">
            {isEn
              ? "Start searching live public Facebook groups in seconds — no credit card required."
              : "ทดลองใช้งานได้ทันที ผูก LINE Login เพื่อรับแจ้งเตือนโพสต์ลูกค้าพร้อมซื้อเข้ามือถือแบบเรียลไทม์"}
          </p>
          <div className="mt-8">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-sky-400 to-indigo-500 px-8 py-4 text-base font-bold text-slate-950 shadow-xl shadow-sky-500/25 transition hover:brightness-110"
            >
              {isEn
                ? "Send Your AI Scout to Find Buyers Free"
                : "ส่งนักสืบ AI ออกหาลูกค้าฟรีตอนนี้"}
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Pricing + How Credits Work Breakdown (Bazzly Pricing Style) */}
      <section id="pricing" className="py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-widest text-sky-600 uppercase">
              SIMPLE PRICING FOR EVERYONE
            </p>
            <h2 className="mt-2 text-3xl leading-[1.3] font-bold text-slate-900 md:text-5xl">
              {isEn ? (
                <>
                  Simple Pricing{" "}
                  <span className="primary-text-gradient">
                    Pays Off On Your First Sale
                  </span>
                </>
              ) : (
                <>
                  เริ่มต้นเบาๆ ได้ทุกคน{" "}
                  <span className="primary-text-gradient">คุ้มตั้งแต่ชิ้นแรกที่ขายออก</span>
                </>
              )}
            </h2>
            <p className="font-body mt-4 text-lg text-slate-500">
              {isEn
                ? "Start with on-demand buyer search or upgrade for 24/7 public Facebook group watching and AI reply drafting."
                : "เริ่มจากโหมดกดค้นหาโพสต์คนซื้อเองเบาๆ หรืออัปเกรดให้ระบบเฝ้ารอโพสต์ แจ้งเตือนทาง LINE พร้อมร่างตอบคอมเมนต์และเฝ้ากลุ่มเปิด Facebook อัตโนมัติ"}
            </p>
          </div>

          {/* Free Member Trial Strip */}
          <div className="mx-auto mt-10 flex max-w-4xl flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {isEn ? "$0 · New Members" : "฿0 · สำหรับสมาชิกใหม่"}
                </span>
                <span className="text-sm font-bold text-slate-900">
                  {isEn ? FREE_TRIAL_PLAN.nameEn : FREE_TRIAL_PLAN.nameTh}
                </span>
              </div>
              <p className="font-body mt-1 text-xs text-slate-600">
                {isEn
                  ? FREE_TRIAL_PLAN.taglineEn
                  : "กดค้นหาโพสต์คนต้องการซื้อสดบนหน้าเว็บฟรี 3 ครั้ง (เปิดดูโพสต์จริงและลิงก์ต้นทาง 2 รายการแรก/ครั้ง ไม่ต้องผูกบัตร)"}
              </p>
            </div>
            <a
              href="#try-scan"
              className="shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              {isEn ? "Try Live Search Above ↑" : "ขึ้นไปลองสแกนฟรีด้านบน ↑"}
            </a>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.tier}
                className={`relative flex flex-col justify-between rounded-3xl bg-white p-7 transition ${
                  plan.popular
                    ? "border-2 border-sky-400 shadow-2xl shadow-sky-500/10"
                    : "border border-slate-200/90 shadow-lg shadow-slate-200/30"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 right-6 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-1 text-xs font-bold text-white shadow-sm">
                    <Crown className="h-3.5 w-3.5" />
                    {isEn
                      ? "Best Value · Individual & Page"
                      : "คุ้มที่สุด · ทั้งนามบุคคล & เพจร้าน"}
                  </span>
                )}

                <div>
                  <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                    {isEn ? plan.segmentBadgeEn : plan.segmentBadgeTh}
                  </span>

                  <h3 className="mt-3 text-xl font-bold text-slate-900">
                    {isEn ? plan.nameEn : plan.nameTh}
                  </h3>
                  <p className="font-body mt-1.5 text-sm text-slate-500">
                    {isEn ? plan.taglineEn : plan.taglineTh}
                  </p>

                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                      {isEn
                        ? `$${plan.priceUsd.toLocaleString()}`
                        : `฿${plan.priceThb.toLocaleString()}`}
                    </span>
                    <span className="text-sm font-medium text-slate-500">
                      {isEn ? plan.periodLabelEn : plan.periodLabelTh}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-teal-700">
                    {isEn ? plan.billingSubnoteEn : plan.billingSubnoteTh}
                  </p>

                  <ul className="mt-5 space-y-3 border-t border-slate-100 pt-5 text-sm text-slate-700">
                    {(isEn ? plan.featuresEn : plan.featuresTh).map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/dashboard/billing"
                  className={`mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition ${
                    plan.popular
                      ? "bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-500/20 hover:brightness-105"
                      : plan.billingMode === "one_time_30d"
                        ? "bg-slate-900 text-white hover:bg-slate-800"
                        : "border border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {isEn ? plan.ctaLabelEn : plan.ctaLabelTh}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ))}
          </div>

          {/* Credit Breakdown & Top-up Card */}
          <div className="mx-auto mt-10 max-w-4xl rounded-3xl border border-sky-200/60 bg-white p-7 shadow-lg shadow-sky-500/5 md:p-8">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-lg font-bold text-slate-900">
                    {isEn
                      ? "How Do AI Video Credits Work?"
                      : "ระบบเครดิตคลิป AI ทำงานอย่างไร?"}
                  </h4>
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    {isEn ? "Coming Soon" : "เร็วๆ นี้ (Coming Soon)"}
                  </span>
                </div>
                <p className="font-body mt-1 text-sm text-slate-500">
                  {isEn
                    ? "Buyer discovery and 24/7 group watching are included in your plan. Video credits are only used when rendering AI UGC ad videos:"
                    : "การหาลูกค้าและแจ้งเตือน LINE รวมอยู่ในแพ็กเกจรายเดือนแล้ว เครดิตจะถูกตัดเฉพาะตอนสั่งสร้างคลิปวิดีโอเท่านั้น:"}
                </p>
                <div className="mt-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                    <span className="font-medium text-slate-700">
                      {isEn
                        ? "Talking-head review + crisp product B-roll"
                        : "คลิปโหมดพูดหน้ากล้อง + ภาพสินค้าชัดเป๊ะ"}
                    </span>
                    <span className="font-bold text-sky-700">
                      {isEn ? "1 Credit" : "1 เครดิต"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                    <span className="font-medium text-slate-700">
                      {isEn
                        ? "AI creator holding your product in hand"
                        : "คลิปโหมดนักแสดง AI ถือสินค้าในมือพูดรีวิว"}
                    </span>
                    <span className="font-bold text-indigo-700">
                      {isEn ? "2 Credits" : "2 เครดิต"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-sky-50/80 to-indigo-50/80 p-5">
                <div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-sky-700 shadow-2xs">
                    {isEn
                      ? "Instant Card, Apple Pay & Google Pay Checkout"
                      : "รองรับสแกน QR PromptPay อัตโนมัติ"}
                  </span>
                  <h4 className="mt-3 text-base font-bold text-slate-900">
                    {isEn
                      ? "Top Up Video Credits Anytime (Never Expire)"
                      : "เติมเครดิตทำคลิปเพิ่มได้ตลอด (เครดิตไม่หมดอายุ)"}
                  </h4>
                  <div className="mt-3 space-y-2 text-sm">
                    {topups.map((pack) => (
                      <div
                        key={pack.id}
                        className="flex items-center justify-between rounded-xl bg-white/90 px-3.5 py-2 shadow-2xs"
                      >
                        <span className="font-semibold text-slate-800">
                          {isEn ? pack.nameEn : pack.nameTh}
                        </span>
                        <span className="font-bold text-slate-900">
                          {isEn
                            ? `$${pack.priceUsd.toLocaleString()}`
                            : `฿${pack.priceThb.toLocaleString()}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  {isEn
                    ? "Powered by Stripe — credits are added to your workspace immediately after payment."
                    : "ชำระผ่าน Stripe Thailand เงินเข้าปุ๊บเครดิตเด้งเข้าบัญชีใน 3 วินาที ไม่ต้องส่งสลิป"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/70 bg-white py-12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-slate-900 to-indigo-950">
              <DetectiveLogoIcon className="h-6 w-6" />
            </span>
            <span className="font-bold text-slate-900">SellScout</span>
            <span>
              {isEn
                ? "— Your 24/7 AI Social Lead Scout"
                : "— นักสืบโซเชียล AI ประจำธุรกิจไทย"}
            </span>
          </div>
          <p>© 2026 SellScout. All rights reserved.</p>
        </div>
      </footer>

      {/* Cute Floating Detective Helper Pill */}
      <DetectiveFloatingCompanion />
    </div>
  );
}
