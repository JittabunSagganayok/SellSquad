import { ScrollReveal } from "@/components/ScrollReveal";
import { LineLogo } from "@/components/SocialLogos";
import type { Locale } from "@/lib/i18n";
import {
  BellRing,
  Globe,
  Info,
  MessageCircle,
  MoreHorizontal,
  Phone,
  Send,
  Share2,
  ThumbsUp,
  Video,
} from "lucide-react";

/**
 * Block 1 Mockup: Authentic Facebook Group Post -> Instant Hot Lead Alert
 */
export function FbRadarToLineMockup({ locale = "th" }: { locale?: Locale }) {
  const isEn = locale === "en";

  return (
    <div className="relative rounded-3xl border border-slate-200/80 bg-[#F0F2F5] p-5 shadow-xl shadow-slate-200/50 md:p-6">
      {/* Authentic Facebook Post Card */}
      <div className="overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.12)]">
        {/* FB Post Header */}
        <div className="flex items-start justify-between px-4 pt-3.5 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-400 to-pink-500 text-xs font-bold text-white">
              {isEn ? "SK" : "ผิว"}
              <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-sky-500 text-[9px] font-bold text-white">
                M
              </span>
            </div>
            <div>
              <p className="text-[13px] leading-tight font-bold text-[#050505]">
                {isEn
                  ? "Skincare & Sensitive Skin Community"
                  : "กลุ่มรีวิวสกินแคร์กู้ผิวพัง"}{" "}
                ·{" "}
                <span className="font-semibold text-[#1877F2]">
                  {isEn ? "Public" : "สาธารณะ"}
                </span>
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#65676B]">
                <span className="font-medium text-[#050505]">
                  {isEn ? "Maya R." : "Mook P."}
                </span>{" "}
                · {isEn ? "4m" : "4 นาที"} · <Globe className="h-3 w-3" />
              </p>
            </div>
          </div>
          <MoreHorizontal className="h-5 w-5 text-[#65676B]" />
        </div>

        {/* FB Post Content */}
        <div className="font-body px-4 pb-3 text-[13.5px] leading-relaxed text-[#050505]">
          {isEn
            ? "Can anyone recommend a gentle serum for stubborn post-acne marks on sensitive skin? Everything I've tried stings—looking to buy something fragrance-free under $40!"
            : "มีใครแนะนำเซรั่มลดรอยสิวสำหรับคนผิวแพ้ง่ายบ้างไหมคะ ลองมาหลายตัวแล้วแสบผิวมาก อยากได้ตัวที่อ่อนโยนจริงๆ งบไม่เกินพันค่ะ 🙏🏻"}
        </div>

        {/* FB Reactions & Counts */}
        <div className="mx-4 flex items-center justify-between border-b border-[#CED0D4]/70 pb-2 text-[11px] text-[#65676B]">
          <div className="flex items-center gap-1">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1877F2] text-[9px] text-white">
              👍
            </span>
            <span className="-ml-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#F33E58] text-[9px] text-white">
              ❤
            </span>
            <span className="ml-0.5">24</span>
          </div>
          <span>{isEn ? "12 comments" : "12 ความคิดเห็น"}</span>
        </div>

        {/* FB Action Bar */}
        <div className="grid grid-cols-3 py-1.5 text-center text-[12px] font-semibold text-[#65676B]">
          <span className="flex items-center justify-center gap-1.5 py-1">
            <ThumbsUp className="h-4 w-4" /> {isEn ? "Like" : "ถูกใจ"}
          </span>
          <span className="flex items-center justify-center gap-1.5 py-1">
            <MessageCircle className="h-4 w-4" />{" "}
            {isEn ? "Comment" : "แสดงความคิดเห็น"}
          </span>
          <span className="flex items-center justify-center gap-1.5 py-1">
            <Share2 className="h-4 w-4" /> {isEn ? "Share" : "แชร์"}
          </span>
        </div>
      </div>

      {/* Glowing Connector Rail */}
      <div className="my-1 flex flex-col items-center">
        <div className="connector-dot" />
        <div className="connector-rail h-7" />
        <div className="connector-dot" />
      </div>

      {/* Instant Lead Notification Card */}
      <ScrollReveal direction="up" delayMs={260} durationMs={650}>
        <div className="overflow-hidden rounded-2xl border-2 border-[#06C755]/60 bg-white shadow-lg shadow-emerald-500/10">
          <div className="flex items-center justify-between bg-[#06C755] px-4 py-2 text-white">
            <span className="inline-flex items-center gap-2 text-xs font-bold">
              {isEn ? (
                <BellRing className="h-4 w-4 shrink-0" />
              ) : (
                <LineLogo className="h-5 w-5 shrink-0 rounded-md ring-1 ring-white/40" />
              )}
              {isEn
                ? "SellScout · Instant Ready-to-Buy Alert"
                : "LINE OA · SellScout แจ้งเตือนลูกค้าพร้อมซื้อ"}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
              {isEn ? "Intent: Very High" : "โอกาสซื้อ: สูงมาก"}
            </span>
          </div>
          <div className="p-3.5">
            <p className="text-xs font-bold text-slate-900">
              {isEn ? (
                <>
                  Matched buyer post in &ldquo;Skincare &amp; Sensitive Skin
                  Community&rdquo;
                </>
              ) : (
                <>
                  พบโพสต์ตรงกลุ่มเป้าหมายใน &ldquo;กลุ่มรีวิวสกินแคร์กู้ผิวพัง&rdquo;
                </>
              )}
            </p>
            <p className="font-body mt-1.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">
              <strong className="text-sky-700">
                {isEn ? "AI Reply Ready:" : "AI ร่างคำตอบรอไว้แล้ว:"}
              </strong>{" "}
              {isEn
                ? "My skin is super reactive too—switching to a fragrance-free niacinamide formula faded my dark spots in two weeks with zero stinging!"
                : "เราผิวแพ้ง่ายเหมือนกันเลยค่ะ เปลี่ยนมาใช้สูตรไม่มีน้ำหอมแล้วรอยจางไวมาก ไม่แสบผิวเลยค่ะ"}
            </p>
          </div>
        </div>
      </ScrollReveal>
    </div>
  );
}

/**
 * Block 2 Mockup: Authentic Facebook Comment Thread with Natural AI Reply
 */
export function FbCommentThreadMockup({ locale = "th" }: { locale?: Locale }) {
  const isEn = locale === "en";

  const tones = isEn
    ? [
        { label: "Peer Review", active: true },
        { label: "Expert Advice", active: false },
        { label: "Friendly Seller", active: false },
      ]
    : [
        { label: "รีวิวผู้ใช้จริง", active: true },
        { label: "กูรูผู้เชี่ยวชาญ", active: false },
        { label: "แอดมินสุภาพ", active: false },
      ];

  return (
    <div className="relative rounded-3xl border border-slate-200/80 bg-[#F0F2F5] p-5 shadow-xl shadow-slate-200/50 md:p-6">
      <div className="rounded-xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.12)]">
        <div className="mb-3 flex items-center justify-between border-b border-[#CED0D4]/60 pb-2">
          <span className="text-xs font-bold text-[#65676B]">
            {isEn ? "All Comments · Facebook" : "ความคิดเห็นทั้งหมด · Facebook"}
          </span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            {isEn ? "● 24/7 Ready" : "● Auto 24 ชม."}
          </span>
        </div>

        {/* Parent Comment */}
        <div className="flex gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
            {isEn ? "A" : "N"}
          </div>
          <div className="flex-1">
            <div className="inline-block rounded-2xl bg-[#F0F2F5] px-3.5 py-2">
              <p className="text-[12px] font-bold text-[#050505]">
                {isEn ? "Alex K." : "Nattapong K."}
              </p>
              <p className="font-body text-[13px] text-[#050505]">
                {isEn
                  ? "What actually works for post-acne redness on sensitive skin? Looking for honest recommendations, no harsh acids."
                  : "มีตัวไหนลดรอยสิวเห็นผลจริงบ้างครับ ผิวผมแพ้ง่ายมาก ขอแบบไม่ม้าครับ"}
              </p>
            </div>
            <div className="mt-1 ml-2 flex gap-3 text-[11px] font-semibold text-[#65676B]">
              <span>{isEn ? "Like" : "ถูกใจ"}</span>
              <span>{isEn ? "Reply" : "ตอบกลับ"}</span>
              <span className="font-normal">{isEn ? "6m" : "6 นาที"}</span>
            </div>

            {/* Nested AI Reply Bubble */}
            <ScrollReveal direction="up" delayMs={260} durationMs={650}>
              <div className="mt-2.5 flex gap-2 border-l-2 border-[#CED0D4] pl-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-[11px] font-bold text-white">
                  {isEn ? "C" : "P"}
                </div>
                <div className="relative flex-1">
                  <div className="rounded-2xl border border-sky-200 bg-[#E7F3FF]/60 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12px] font-bold text-[#050505]">
                        {isEn ? "Chloe S." : "Ploy S."}
                      </p>
                      <span className="rounded-md bg-gradient-to-r from-sky-500 to-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        🕵️ SellScout AI
                      </span>
                    </div>
                    <p className="font-body mt-1 text-[13px] leading-relaxed text-[#050505]">
                      {isEn
                        ? "I have super reactive skin too! Switching to ClearSkin's fragrance-free calming serum calmed the redness within two weeks without causing any new breakouts 👍"
                        : "เราผิวแพ้ง่ายเหมือนกันเลยค่ะ เมื่อก่อนทาอะไรก็แสบหน้า จนเปลี่ยนมาใช้ ClearSkin สูตรไม่มีน้ำหอม รอยดำจางไวมาก ไม่ดันสิวเพิ่มเลยค่ะ 👍"}
                    </p>
                  </div>

                  {/* Floating FB Reaction Pill */}
                  <div className="absolute right-2 -bottom-2 flex items-center gap-1 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#65676B] shadow-md">
                    <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#1877F2] text-[8px] text-white">
                      👍
                    </span>
                    <span className="-ml-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F33E58] text-[8px] text-white">
                      ❤
                    </span>
                    <span>14</span>
                  </div>

                  <div className="mt-1 ml-2 flex gap-3 text-[11px] font-semibold text-[#65676B]">
                    <span className="text-[#1877F2]">
                      {isEn ? "Like" : "ถูกใจ"}
                    </span>
                    <span>{isEn ? "Reply" : "ตอบกลับ"}</span>
                    <span className="font-normal">{isEn ? "1m" : "1 นาที"}</span>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>

        {/* 3 Tone Selector Preview */}
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#CED0D4]/60 pt-3">
          {tones.map((t) => (
            <div
              key={t.label}
              className={`rounded-lg py-1.5 text-center text-[11px] font-bold ${
                t.active
                  ? "bg-[#E7F3FF] text-[#1877F2]"
                  : "bg-[#F0F2F5] text-[#65676B]"
              }`}
            >
              {t.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Block 3 Mockup: Authentic Facebook Comment -> Real Facebook Messenger Auto-Inbox Chat
 */
export function FbAutoInboxMessengerMockup({
  locale = "th",
}: {
  locale?: Locale;
}) {
  const isEn = locale === "en";

  return (
    <div className="relative rounded-3xl border border-slate-200/80 bg-[#F0F2F5] p-5 shadow-xl shadow-slate-200/50 md:p-6">
      {/* Top: FB Page Comment triggering Auto-Inbox */}
      <div className="rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.12)]">
        <div className="flex gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">
            {isEn ? "R" : "พ"}
          </div>
          <div className="flex-1">
            <div className="rounded-2xl bg-[#F0F2F5] px-3.5 py-2">
              <p className="text-[12px] font-bold text-[#050505]">
                {isEn ? "Rachel W." : "Praew W."}{" "}
                <span className="font-normal text-[#65676B]">
                  {isEn
                    ? "· Commented on Page post"
                    : "· คอมเมนต์ใต้โพสต์เพจ"}
                </span>
              </p>
              <p className="font-body text-[13px] text-[#050505]">
                {isEn
                  ? "Interested in this serum! Do you have a 2-bottle bundle, and is it safe for sensitive skin?"
                  : "สนใจเซรั่มตัวนี้ค่ะ มีโปร 2 ขวดไหมคะ ผิวแพ้ง่ายใช้ได้มั้ย"}
              </p>
            </div>
            <p className="mt-1 ml-2 text-[11px] font-semibold text-[#1877F2]">
              {isEn
                ? "💬 Page sent a private reply via Messenger"
                : "💬 เพจตอบกลับส่วนตัวเข้า Messenger แล้ว"}
            </p>
          </div>
        </div>
      </div>

      {/* Glowing Connector Rail */}
      <div className="my-1 flex flex-col items-center">
        <div className="connector-dot" />
        <div className="connector-rail h-7" />
        <div className="connector-dot" />
      </div>

      {/* Bottom: Authentic Facebook Messenger Chat Window */}
      <ScrollReveal direction="up" delayMs={280} durationMs={650}>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          {/* Messenger Header */}
          <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-bold text-white">
                CS
                <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#31A24C]" />
              </div>
              <div>
                <p className="text-[13px] leading-tight font-bold text-[#050505]">
                  ClearSkin Official
                </p>
                <p className="text-[11px] font-medium text-[#31A24C]">
                  {isEn ? "● Auto-Inbox Active 24/7" : "● Auto-Inbox ทำงาน 24 ชม."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[#0084FF]">
              <Phone className="h-4 w-4" />
              <Video className="h-4 w-4" />
              <Info className="h-4 w-4" />
            </div>
          </div>

          {/* Messenger Conversation Body */}
          <div className="space-y-2.5 bg-white p-4">
            {/* Customer Message (Left Gray Bubble) */}
            <div className="flex justify-start">
              <div className="font-body max-w-[78%] rounded-2xl rounded-bl-sm bg-[#E4E6EB] px-3.5 py-2 text-[12.5px] text-[#050505]">
                {isEn
                  ? "Interested in the 2-bottle bundle! Is it safe for sensitive skin?"
                  : "สนใจโปร 2 ขวดค่ะ ผิวแพ้ง่ายใช้ได้มั้ยคะ"}
              </div>
            </div>

            {/* SellScout Auto-Inbox Reply (Right Messenger Blue Bubble) */}
            <div className="flex justify-end">
              <div className="font-body max-w-[85%] rounded-2xl rounded-br-sm bg-[#0084FF] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-white shadow-xs">
                {isEn ? (
                  <>
                    Hi Rachel! Yes—our formula is 100% fragrance-free &amp;
                    alcohol-free, ideal for sensitive skin. Grab our{" "}
                    <strong>2-Bottle Bundle for $39 + Free Shipping</strong>{" "}
                    (reg. $48) right below 👇
                  </>
                ) : (
                  <>
                    สวัสดีค่ะคุณแพรว 💖 ผิวแพ้ง่ายใช้ได้เลยค่ะ
                    สูตรไม่มีน้ำหอมและแอลกอฮอล์ ตอนนี้มีโปร{" "}
                    <strong>2 ขวด 890฿ ส่งฟรี</strong> (ปกติ 980฿)
                    รับโปรนี้กดยืนยันออเดอร์ด้านล่างได้เลยนะคะ 👇
                  </>
                )}
              </div>
            </div>

            {/* Messenger Product Checkout Card */}
            <div className="flex justify-end">
              <div className="w-[82%] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xs">
                <div className="bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 py-2.5 text-white">
                  <p className="text-xs font-bold">
                    {isEn
                      ? "ClearSkin Duo Set (2 Bottles)"
                      : "ClearSkin Duo Set (2 ขวด)"}
                  </p>
                  <p className="text-[11px] text-sky-100">
                    {isEn
                      ? "$39 · Free Express Shipping · Apple Pay / Card"
                      : "฿890 · ส่งฟรีทั่วไทย · เก็บปลายทาง/PromptPay"}
                  </p>
                </div>
                <div className="p-2">
                  <div className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-center text-xs font-bold text-[#0084FF] shadow-2xs">
                    <Send className="h-3.5 w-3.5" />
                    {isEn ? "Checkout Now" : "สั่งซื้อ / ชำระเงินทันที"}
                  </div>
                </div>
              </div>
            </div>

            <p className="text-right text-[10px] text-[#65676B]">
              {isEn
                ? "Sent automatically in 0.8s · Runs 24/7 in the cloud ✓"
                : "ส่งอัตโนมัติใน 0.8 วินาที · ไม่ต้องเปิดคอม ✓"}
            </p>
          </div>
        </div>
      </ScrollReveal>
    </div>
  );
}
