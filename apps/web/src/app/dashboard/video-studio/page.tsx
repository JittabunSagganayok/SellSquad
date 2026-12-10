"use client";

import { useLocale } from "@/components/LocaleProvider";
import { Sparkles, Video, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";

const ACTORS = [
  {
    id: "actor-mind",
    nameTh: "คุณมายด์ (24 ปี)",
    nameEn: "Maya (24)",
    tagTh: "สายบิวตี้ / สกินแคร์ · ห้องนอนแสงธรรมชาติ",
    tagEn: "Beauty & Skincare · Natural daylight bedroom",
  },
  {
    id: "actor-non",
    nameTh: "คุณนนท์ (28 ปี)",
    nameEn: "Noah (28)",
    tagTh: "สายแกดเจ็ต / ออฟฟิศ · โต๊ะทำงานมินิมอล",
    tagEn: "Tech & Gadgets · Minimalist desk setup",
  },
  {
    id: "actor-ploi",
    nameTh: "คุณพลอย (31 ปี)",
    nameEn: "Chloe (31)",
    tagTh: "สายแม่บ้าน / สุขภาพ · ห้องนั่งเล่นอบอุ่น",
    tagEn: "Home & Wellness · Warm cozy living room",
  },
];

const DEFAULT_PRODUCT_TH = "เซรั่มลดรอยสิว ClearSkin";
const DEFAULT_PRODUCT_EN = "ClearSkin Dark-Spot Serum";
const DEFAULT_SCRIPT_TH =
  "ใครที่เป็นสิวแล้วทิ้งรอยดำไว้กวนใจต้องลองตัวนี้เลยค่ะ เนื้อเซรั่มบางเบาซึมไวมาก ไม่แสบผิวเลย ใช้ต่อเนื่องสองอาทิตย์ผิวดูใสขึ้นจริง ต้องมีติดโต๊ะเครื่องแป้งแล้วค่ะ!";
const DEFAULT_SCRIPT_EN =
  "If stubborn post-acne marks never seem to fade, you need to try this! The texture absorbs in seconds with zero stinging on sensitive skin—my skin looked noticeably clearer in just two weeks!";

export default function VideoStudioPage() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  const [selectedActor, setSelectedActor] = useState(ACTORS[0]!.id);
  const [mode, setMode] = useState<"talking_broll" | "product_in_hand">(
    "product_in_hand",
  );
  const [productName, setProductName] = useState(
    isEn ? DEFAULT_PRODUCT_EN : DEFAULT_PRODUCT_TH,
  );
  const [scriptText, setScriptText] = useState(
    isEn ? DEFAULT_SCRIPT_EN : DEFAULT_SCRIPT_TH,
  );
  const [generatingScript, setGeneratingScript] = useState(false);
  const [renderNotice, setRenderNotice] = useState<string | null>(null);

  useEffect(() => {
    setProductName((prev) => {
      if (isEn && prev === DEFAULT_PRODUCT_TH) return DEFAULT_PRODUCT_EN;
      if (!isEn && prev === DEFAULT_PRODUCT_EN) return DEFAULT_PRODUCT_TH;
      return prev;
    });
    setScriptText((prev) => {
      if (isEn && prev === DEFAULT_SCRIPT_TH) return DEFAULT_SCRIPT_EN;
      if (!isEn && prev === DEFAULT_SCRIPT_EN) return DEFAULT_SCRIPT_TH;
      return prev;
    });
  }, [isEn]);

  const creditCost = mode === "product_in_hand" ? 2 : 1;

  async function handleAutoScript() {
    setGeneratingScript(true);
    try {
      if (isEn) {
        setScriptText(
          `Struggling to find something that actually works? Let me put you onto ${productName}—lightweight, gentle, and noticeably effective within two weeks. Definitely worth checking out!`,
        );
        return;
      }
      const res = await fetch("/api/copilot/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "ugc_script",
          productName,
          uspHighlights: "อ่อนโยนไม่มีน้ำหอม รอยสิวจางไวใน 14 วัน",
          targetPainPoint: "รอยดำจากสิวหายช้าและผิวแพ้ง่าย",
          politeParticle: "ค่ะ",
        }),
      });
      const data = (await res.json()) as { script?: string };
      if (data.script) {
        setScriptText(data.script);
      }
    } finally {
      setGeneratingScript(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
            <Video className="h-4 w-4" />
            {isEn
              ? "Arcads-Style AI UGC Ad Studio"
              : "Arcads-Style Thai UGC Ad Studio"}
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-bold text-amber-700">
            {isEn ? "⏳ Coming Soon" : "⏳ เร็วๆ นี้ (Coming Soon)"}
          </span>
        </div>
        <h1 className="mt-1 text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          {isEn
            ? "AI UGC Review Video Studio (9:16 Ad-Ready)"
            : "สตูดิโอสร้างคลิปรีวิวสินค้า AI (9:16 พร้อมยิง Ads)"}
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          {isEn
            ? "AI video rendering is launching in our next update (MVP 2) — try drafting TikTok/Reels UGC ad scripts for free today!"
            : "ฟีเจอร์เรนเดอร์วิดีโอพรีเซนเตอร์ AI กำลังจะเปิดให้ใช้งานในอัปเดตถัดไป (MVP 2) — ตอนนี้คุณสามารถทดลองใช้ AI แต่งบทพูดป้ายยาสไตล์ TikTok/Reels ล่วงหน้าได้ฟรี!"}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
          {/* 1. Actor Picker */}
          <div>
            <label className="block text-sm font-bold text-slate-900">
              {isEn
                ? "1. Choose an AI Creator (Authentic Handheld Style)"
                : "1. เลือกนักแสดง AI ลุคคนไทย (สไตล์ถ่ายมือถือรีวิวจริง)"}
            </label>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
              {ACTORS.map((actor) => (
                <button
                  key={actor.id}
                  type="button"
                  onClick={() => setSelectedActor(actor.id)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    selectedActor === actor.id
                      ? "border-2 border-indigo-500 bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900">
                    {isEn ? actor.nameEn : actor.nameTh}
                  </p>
                  <p className="font-body mt-1 text-xs text-slate-500">
                    {isEn ? actor.tagEn : actor.tagTh}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Video Mode Picker */}
          <div>
            <label className="block text-sm font-bold text-slate-900">
              {isEn
                ? "2. Select Video Review Format"
                : "2. เลือกรูปแบบวิดีโอรีวิวสินค้า"}
            </label>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("product_in_hand")}
                className={`rounded-2xl border p-4 text-left transition ${
                  mode === "product_in_hand"
                    ? "border-2 border-indigo-500 bg-indigo-50/50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {isEn
                      ? "Product-in-Hand Review"
                      : "โหมดถือสินค้าในมือพูดรีวิวจริง"}
                  </span>
                  <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {isEn ? "2 Credits" : "2 เครดิต"}
                  </span>
                </div>
                <p className="font-body mt-1.5 text-xs text-slate-500">
                  {isEn
                    ? "Creator holds your actual product in hand with natural lip-sync for maximum scroll-stopping impact."
                    : "นักแสดงหยิบถือสินค้าของคุณในมือพร้อมขยับปากพูดภาษาไทยสมจริง ดูว้าวและหยุดนิ้วคนไถฟีดได้ดีที่สุด"}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode("talking_broll")}
                className={`rounded-2xl border p-4 text-left transition ${
                  mode === "talking_broll"
                    ? "border-2 border-sky-500 bg-sky-50/50"
                    : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {isEn
                      ? "Talking-Head + Crisp Product B-Roll"
                      : "โหมดพูดหน้ากล้อง + ภาพสินค้าประกอบ"}
                  </span>
                  <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    {isEn ? "1 Credit" : "1 เครดิต"}
                  </span>
                </div>
                <p className="font-body mt-1.5 text-xs text-slate-500">
                  {isEn
                    ? "Creator speaks to camera cut with 100% sharp, undistorted photos of your product packaging."
                    : "นักแสดงพูดรีวิวสลับโชว์ภาพสินค้าจริงของคุณ ตัวอักษรบนฉลากสินค้าคมชัดเป๊ะ 100% ประหยัดเครดิต"}
                </p>
              </button>
            </div>
          </div>

          {/* 3. Script */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-900">
                {isEn
                  ? "3. UGC Ad Script (15–25s Recommended)"
                  : "3. บทพูดรีวิวภาษาไทย (แนะนำ 15–25 วินาที)"}
              </label>
              <button
                type="button"
                onClick={handleAutoScript}
                disabled={generatingScript}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {generatingScript
                  ? isEn
                    ? "Generating..."
                    : "กำลังแต่งบท..."
                  : isEn
                    ? "Generate AI Hook & Script"
                    : "ให้ AI แต่งบทป้ายยาใหม่"}
              </button>
            </div>

            <input
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder={
                isEn ? "Product name to review" : "ชื่อสินค้าที่จะรีวิว"
              }
              className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-indigo-400"
            />

            <textarea
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              className="font-body mt-2.5 w-full rounded-xl border border-slate-200 p-3.5 text-sm leading-relaxed outline-none focus:border-indigo-400"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setRenderNotice(
                isEn
                  ? `You're on the early-access list! AI video rendering (${creditCost} credits) will notify you as soon as MVP 2 goes live.`
                  : `บันทึกความสนใจเรียบร้อยแล้ว! ระบบเรนเดอร์คลิปวิดีโอ AI (${creditCost} เครดิต) จะแจ้งเตือนคุณทันทีที่เปิดใช้งานในอัปเดตถัดไป`,
              )
            }
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-6 py-3.5 text-sm font-bold text-amber-900 transition hover:bg-amber-100"
          >
            <Sparkles className="h-4 w-4 text-amber-600" />
            {isEn
              ? "Coming Soon — Notify Me When Video Rendering Launches"
              : "เร็วๆ นี้ (Coming Soon) — กดรับแจ้งเตือนเมื่อเปิดให้เรนเดอร์คลิป"}
          </button>

          {renderNotice && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
              {renderNotice}
            </p>
          )}
        </div>

        {/* Right 9:16 Preview Frame */}
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-950 p-5 text-white shadow-lg">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>{isEn ? "9:16 Vertical Preview" : "ตัวอย่างสัดส่วน 9:16"}</span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px]">
              {isEn ? "Auto Captions" : "ซับไทยอัตโนมัติ"}
            </span>
          </div>

          <div className="my-12 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs">
            <p className="text-center text-sm leading-snug font-bold text-amber-300">
              {scriptText.slice(0, 72)}...
            </p>
          </div>

          <div className="rounded-xl bg-white/5 p-3 text-[11px] text-slate-300">
            {isEn
              ? "Note: Free trial renders include a small SellScout corner watermark; all paid plans & credit packs render 100% watermark-free."
              : "หมายเหตุ: บัญชีทดลองฟรี (Free Trial 1 เครดิต) จะมีลายน้ำ SellScout มุมล่าง ส่วนแพ็กเกจรายเดือนและเครดิตเติมเงินไม่มีลายน้ำ 100%"}
          </div>
        </div>
      </div>
    </div>
  );
}
