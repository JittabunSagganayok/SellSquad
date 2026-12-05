import { campaigns, getDb, isDatabaseConfigured } from "@sellsquad/db";
import { NextResponse } from "next/server";
import { z } from "zod";

const CreateCampaignSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  productName: z.string().min(1),
  category: z.string().min(1),
  uspHighlights: z.string().min(1),
  icpPersona: z.string().min(1),
  competitors: z.array(z.string()).default([]),
  keywords: z.array(z.string()).min(1),
  negativeKeywords: z.array(z.string()).default([]),
  defaultTone: z
    .enum(["user_review", "expert_guru", "polite_admin"])
    .default("user_review"),
  politeParticle: z.string().default("ค่ะ"),
  contactCtaText: z.string().optional(),
  minAlertScore: z.number().int().min(10).max(100).default(75),
});

export async function POST(request: Request) {
  try {
    const parsed = CreateCampaignSchema.parse(await request.json());

    if (!isDatabaseConfigured() || !parsed.workspaceId) {
      return NextResponse.json({
        ok: true,
        mode: "preview",
        message: `ตั้งค่าแคมเปญ "${parsed.productName}" เรียบร้อยแล้ว! (โหมดพรีวิว — เชื่อม DATABASE_URL เพื่อบันทึกลง PostgreSQL จริง)`,
      });
    }

    const db = getDb();
    const [created] = await db
      .insert(campaigns)
      .values({
        workspaceId: parsed.workspaceId,
        productName: parsed.productName,
        category: parsed.category,
        uspHighlights: parsed.uspHighlights,
        icpPersona: parsed.icpPersona,
        competitors: parsed.competitors,
        keywords: parsed.keywords,
        negativeKeywords: parsed.negativeKeywords,
        defaultTone: parsed.defaultTone,
        politeParticle: parsed.politeParticle,
        contactCtaText: parsed.contactCtaText,
        minAlertScore: parsed.minAlertScore,
        radarEnabled: true,
      })
      .returning();

    return NextResponse.json({
      ok: true,
      campaign: created,
      message: `บันทึกแคมเปญ "${parsed.productName}" และเปิดเรดาร์ 24 ชม. สำเร็จ!`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "ข้อมูลแคมเปญไม่ถูกต้อง" },
      { status: 400 },
    );
  }
}
