import {
  generateThaiUgcVideoScript,
  scoreSocialPostAndDraftReplies,
} from "@sellsquad/ai";
import { NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      kind?: "social_reply" | "ugc_script";
      postText?: string;
      productName?: string;
      category?: string;
      uspHighlights?: string;
      icpPersona?: string;
      politeParticle?: string;
      targetPainPoint?: string;
    };

    if (body.kind === "ugc_script") {
      const result = await generateThaiUgcVideoScript({
        productName: body.productName ?? "สินค้าของเรา",
        uspHighlights: body.uspHighlights ?? "เห็นผลไว คุ้มราคา",
        targetPainPoint: body.targetPainPoint ?? "ปัญหาที่แก้ไม่ตก",
        politeParticle: body.politeParticle ?? "ค่ะ",
      });
      return NextResponse.json(
        { ok: true, script: result.fullScriptTh, ...result },
        { headers: CORS_HEADERS },
      );
    }

    const postText = (body.postText ?? "").trim();
    if (!postText) {
      return NextResponse.json(
        { error: "ไม่พบข้อความโพสต์ที่จะให้ AI ร่างคำตอบ" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const scored = await scoreSocialPostAndDraftReplies(postText, {
      productName: body.productName ?? "สินค้าแนะนำจากร้านเรา",
      category: body.category ?? "สินค้าทั่วไป",
      uspHighlights:
        body.uspHighlights ?? "คุณภาพดี อ่อนโยน คุ้มค่าและมีรีวิวผู้ใช้จริง",
      icpPersona: body.icpPersona ?? "ผู้ที่กำลังมองหาสินค้าแก้ปัญหาตรงจุด",
      competitors: [],
      keywords: [],
      negativeKeywords: [],
      politeParticle: body.politeParticle ?? "ค่ะ",
    });

    return NextResponse.json({ ok: true, ...scored }, { headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างข้อความ" },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}
