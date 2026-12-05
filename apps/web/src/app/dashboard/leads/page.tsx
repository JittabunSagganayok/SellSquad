"use client";

import { Check, Copy, ExternalLink, MessageSquareHeart } from "lucide-react";
import { useState } from "react";

type ToneKey = "user_review" | "expert_guru" | "polite_admin";

const SAMPLE_LEADS = [
  {
    id: "lead-1",
    platform: "Facebook Public",
    source: "กลุ่มคนรักสกินแคร์กู้ผิวใส · 8 นาทีที่แล้ว",
    score: 96,
    postUrl: "https://www.facebook.com",
    postText:
      "ขอคำแนะนำเซรั่มลดรอยดำจากสิวหน่อยค่ะ ผิวแพ้ง่ายมาก เคยใช้วิตามินซีเข้มข้นแล้วแสบแดง อยากได้ตัวอ่อนโยนที่ใช้ได้ทุกวันค่ะ",
    drafts: {
      user_review:
        "เราผิวแพ้ง่ายเหมือนกันเลยค่ะ เมื่อก่อนใช้วิตซีแรงๆ แล้วหน้าเห่อแดงตลอด พอเปลี่ยนมาลองตัวที่เป็นสูตรไม่มีน้ำหอมกับแอลกอฮอล์ รอยดำค่อยๆ จางไวขึ้นมากแบบไม่แสบผิวเลยค่ะ",
      expert_guru:
        "ถ้าผิวระคายเคืองง่าย แนะนำให้เลี่ยงกรดผลไม้ความเข้มข้นสูงก่อนค่ะ ลองมองหาเซรั่มกลุ่ม Niacinamide ผสมสารปลอบประโลมผิวที่ปราศจากน้ำหอม จะช่วยลดรอยดำได้โดยไม่ทำลายเกราะป้องกันผิวค่ะ",
      polite_admin:
        "สวัสดีค่ะ ขออนุญาตแนะนำเซรั่มสูตรอ่อนโยนสำหรับผิวแพ้ง่ายโดยเฉพาะนะคะ ปราศจากน้ำหอมและแอลกอฮอล์ ช่วยลดเลือนรอยดำสิวโดยไม่ทำให้แสบแดง สอบถามสภาพผิวเพิ่มเติมได้เลยค่ะ",
    },
  },
  {
    id: "lead-2",
    platform: "Pantip โต๊ะเครื่องแป้ง",
    source: "กระทู้คำถาม · 24 นาทีที่แล้ว",
    score: 88,
    postUrl: "https://pantip.com",
    postText:
      "งบไม่เกิน 600 บาท มีเซรั่มลดรอยสิวตัวไหนคุ้มๆ บ้างครับ เพิ่งกดสิวมาอยากให้รอยหายทันรับปริญญาเดือนหน้าครับ",
    drafts: {
      user_review:
        "หลังกดสิวแนะนำโบกตัวที่ช่วยลดอักเสบคู่กับลดรอยเลยครับ เราใช้ขวดละสี่ร้อยกว่าบาท ทาเช้า-เย็นต่อเนื่องประมาณ 2 อาทิตย์รอยแดงหลังกดจางลงเยอะมากครับ",
      expert_guru:
        "ช่วงหลังกดสิวใหม่ๆ เป็นจังหวะทองในการทาลดรอยแดงเลยครับ แนะนำเลือกเนื้อเซรั่มซึมไวไม่อุดตันรูขุมขน ทาต่อเนื่อง 14-21 วันจะเห็นความต่างทันงานสำคัญแน่นอนครับ",
      polite_admin:
        "สวัสดีครับ หากเพิ่งกดสิวมา แนะนำเซรั่มลดรอยสูตรอ่อนโยนในงบไม่เกินห้าร้อยบาทครับ ช่วยปลอบประโลมรอยแดงหลังกดสิวและช่วยให้รอยจางไวขึ้นทันใช้งานครับ",
    },
  },
];

export default function LeadInboxPage() {
  const [selectedTone, setSelectedTone] = useState<Record<string, ToneKey>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  function copyDraft(leadId: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(leadId);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          ถาดลูกค้าพร้อมซื้อ (Social Lead Inbox)
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          รายการโพสต์ที่ผ่านการคัดกรองความต้องการซื้อแล้ว เลือกโทนคำตอบที่ชอบ กดคัดลอก หรือเปิดโพสต์ไปวางด้วย Chrome Extension ได้เลย
        </p>
      </div>

      <div className="space-y-5">
        {SAMPLE_LEADS.map((lead) => {
          const activeTone = selectedTone[lead.id] ?? "user_review";
          const currentDraft = lead.drafts[activeTone];

          return (
            <div
              key={lead.id}
              className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-lg bg-gradient-to-r from-orange-500 to-red-500 px-2.5 py-1 font-bold text-white">
                    {lead.platform}
                  </span>
                  <span className="font-medium text-slate-500">
                    {lead.source}
                  </span>
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  ● โอกาสซื้อ {lead.score}%
                </span>
              </div>

              <p className="font-body mt-4 text-base leading-relaxed font-medium text-slate-900">
                &ldquo;{lead.postText}&rdquo;
              </p>

              {/* Tone Switcher */}
              <div className="mt-5 rounded-2xl bg-gradient-to-br from-sky-50/80 to-indigo-50/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-800">
                    <MessageSquareHeart className="h-4 w-4 text-sky-600" />
                    ร่างคำตอบจากแอดมิน AI (เลือกสลับโทนได้):
                  </span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ["user_review", "ผู้ใช้จริงป้ายยา"],
                        ["expert_guru", "กูรูแนะนำ"],
                        ["polite_admin", "แอดมินสุภาพ"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setSelectedTone({ ...selectedTone, [lead.id]: key })
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          activeTone === key
                            ? "bg-sky-600 text-white shadow-2xs"
                            : "bg-white text-slate-600 hover:bg-sky-100/60"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="font-body mt-3 rounded-xl bg-white/95 p-3.5 text-sm leading-relaxed text-slate-800 shadow-2xs">
                  {currentDraft}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => copyDraft(lead.id, currentDraft)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === lead.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        คัดลอกแล้ว!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        คัดลอกคำตอบ
                      </>
                    )}
                  </button>

                  <a
                    href={lead.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:brightness-105"
                  >
                    เปิดโพสต์ไปวางด้วย Extension
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
