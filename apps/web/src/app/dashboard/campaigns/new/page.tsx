"use client";

import { CheckCircle2, Save, Sparkles } from "lucide-react";
import { useState } from "react";

export default function NewCampaignPage() {
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    productName: "",
    category: "สกินแคร์ / ความงาม",
    uspHighlights: "",
    icpPersona: "",
    competitors: "",
    keywords: "",
    negativeKeywords: "มือสอง, ส่งต่อ, รับตัวแทน, พร้อมส่ง",
    targetGroupUrls: "",
    defaultTone: "user_review",
    politeParticle: "ค่ะ",
    contactCtaText: "",
    minAlertScore: 75,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSavedMessage(null);

    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        competitors: form.competitors
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        keywords: form.keywords
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        negativeKeywords: form.negativeKeywords
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        targetGroupUrls: form.targetGroupUrls
          .split(/\r?\n|,/)
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });

    const data = (await res.json()) as { ok?: boolean; message?: string };
    setSubmitting(false);
    setSavedMessage(
      data.message ?? "บันทึกแคมเปญสินค้าและเริ่มเปิดเรดาร์หาลูกค้าเรียบร้อยแล้ว!",
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600">
          <Sparkles className="h-4 w-4" />
          ตั้งค่าสมองทีมการตลาด AI แบบละเอียด
        </div>
        <h1 className="mt-1 text-2xl leading-[1.3] font-bold text-slate-900 md:text-3xl">
          สร้างแคมเปญสินค้าใหม่
        </h1>
        <p className="font-body mt-1 text-sm text-slate-500">
          กรอกข้อมูล ICP จุดขาย คู่แข่ง และคำค้นหาให้ครบแต่ละช่อง เพื่อให้เรดาร์คัดโพสต์แม่นยำและเขียนคำตอบป้ายยาได้เหมือนคนจริงที่สุด
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="block text-sm font-bold text-slate-800">
              1. ชื่อสินค้า / แบรนด์ *
            </label>
            <input
              required
              placeholder="เช่น เซรั่มลดรอยสิว ClearSkin"
              value={form.productName}
              onChange={(e) =>
                setForm({ ...form, productName: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              2. หมวดหมู่ธุรกิจ *
            </label>
            <input
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            3. จุดขายหลักที่เหนือกว่าคู่แข่ง (USP Highlights) *
          </label>
          <textarea
            required
            rows={3}
            placeholder="เช่น ไม่มีน้ำหอมและแอลกอฮอล์ ผิวแพ้ง่ายใช้ได้ไม่แสบ รอยดำจางใน 14 วัน ราคาขวดละ 490 บาท"
            value={form.uspHighlights}
            onChange={(e) =>
              setForm({ ...form, uspHighlights: e.target.value })
            }
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            4. ลักษณะกลุ่มลูกค้าเป้าหมาย & ปัญหาที่เขามักโพสต์ถาม (ICP Persona) *
          </label>
          <textarea
            required
            rows={3}
            placeholder="เช่น วัยรุ่นและวัยทำงานที่เป็นสิวซ้ำซาก ผิวระคายเคืองง่าย กำลังหาสกินแคร์กู้ผิวหรือบ่นว่าใช้ตัวอื่นแล้วแพ้"
            value={form.icpPersona}
            onChange={(e) => setForm({ ...form, icpPersona: e.target.value })}
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="block text-sm font-bold text-slate-800">
              5. คำค้นหาดักจับลูกค้า (Keywords — คั่นด้วยลูกน้ำ) *
            </label>
            <input
              required
              placeholder="แนะนำเซรั่ม, ลดรอยสิว, ผิวแพ้ง่ายใช้อะไรดี"
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              6. คำต้องห้ามเพื่อตัดโพสต์ขยะ (Negative Keywords)
            </label>
            <input
              value={form.negativeKeywords}
              onChange={(e) =>
                setForm({ ...form, negativeKeywords: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div>
            <label className="block text-sm font-bold text-slate-800">
              7. รายชื่อคู่แข่งในตลาด
            </label>
            <input
              placeholder="แบรนด์ A, แบรนด์ B"
              value={form.competitors}
              onChange={(e) =>
                setForm({ ...form, competitors: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              8. โทนคำตอบหลักของ AI
            </label>
            <select
              value={form.defaultTone}
              onChange={(e) =>
                setForm({ ...form, defaultTone: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            >
              <option value="user_review">รีวิวผู้ใช้จริงเนียนๆ (แนะนำ)</option>
              <option value="expert_guru">กูรูผู้เชี่ยวชาญให้ความรู้</option>
              <option value="polite_admin">แอดมินร้านแนะนำสุภาพ</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-800">
              9. คำลงท้ายประจำแบรนด์
            </label>
            <select
              value={form.politeParticle}
              onChange={(e) =>
                setForm({ ...form, politeParticle: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
            >
              <option value="ค่ะ">ค่ะ</option>
              <option value="ครับ">ครับ</option>
              <option value="นะค้า">นะค้า</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            10. ลิงก์กลุ่ม Facebook ที่ต้องการเจาะลึกเป็นพิเศษ (ตัวเลือกเสริม — เว้นว่างได้)
          </label>
          <p className="mt-0.5 text-xs text-slate-500">
            ค่าเริ่มต้นระบบจะค้นหาโพสต์วงกว้างทั่วโซเชียลให้อัตโนมัติโดยไม่ต้องล็อกอิน แต่หากระบุลิงก์กลุ่ม ระบบจะส่งบอทเจาะลึกเข้าไปเลื่อนดูดโพสต์สดในกลุ่มนั้นเพิ่มให้ด้วย
          </p>
          <textarea
            rows={2}
            placeholder="เช่น https://www.facebook.com/groups/skincarethailand (บรรทัดละ 1 ลิงก์)"
            value={form.targetGroupUrls}
            onChange={(e) =>
              setForm({ ...form, targetGroupUrls: e.target.value })
            }
            className="font-body mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-800">
            11. ช่องทางติดต่อท้ายข้อความ (เลือกใส่หรือไม่ใส่ก็ได้)
          </label>
          <input
            placeholder="เช่น พิกัดเพจ ClearSkin Official หรือ LINE @clearskin"
            value={form.contactCtaText}
            onChange={(e) =>
              setForm({ ...form, contactCtaText: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            แจ้งเตือนเข้า LINE OA ทันทีเมื่อคะแนนโอกาสซื้อ (Intent Score) ≥{" "}
            <strong>{form.minAlertScore}%</strong>
          </p>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-sky-500/20 hover:brightness-105 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {submitting ? "กำลังบันทึก..." : "บันทึกและเปิดเรดาร์หาลูกค้า"}
          </button>
        </div>

        {savedMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {savedMessage}
          </div>
        )}
      </form>
    </div>
  );
}
