import { getCurrentMemberSession } from "@/lib/member-session";
import { getDb, isDatabaseConfigured, users } from "@sellsquad/db";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const PENDING_EMAIL_COOKIE = "sellscout_pending_email";

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Stores the user's required newsletter/contact email before LINE OAuth redirect,
 * and persists it directly to `users.email` in Neon PostgreSQL once authenticated.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const cleanEmail = (body.email ?? "").trim().toLowerCase();

  if (!isValidEmail(cleanEmail)) {
    return NextResponse.json(
      { ok: false, error: "กรุณากรอกอีเมลที่ถูกต้อง (เช่น name@gmail.com)" },
      { status: 400 },
    );
  }

  const { member } = await getCurrentMemberSession();
  if (member?.userId && isDatabaseConfigured()) {
    try {
      const db = getDb();
      await db
        .update(users)
        .set({ email: cleanEmail, updatedAt: new Date() })
        .where(eq(users.id, member.userId));
    } catch {
      // Ignore if email already belongs to another row
    }
  }

  const res = NextResponse.json({ ok: true, email: cleanEmail });
  res.cookies.set(PENDING_EMAIL_COOKIE, cleanEmail, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 30, // 30 minutes to complete LINE OAuth
  });
  return res;
}

/**
 * Syncs any pending email cookie to the logged-in user's Neon PostgreSQL row.
 */
export async function GET() {
  const jar = await cookies();
  const pendingEmail = jar.get(PENDING_EMAIL_COOKIE)?.value?.trim();
  if (!pendingEmail || !isValidEmail(pendingEmail)) {
    return NextResponse.json({ synced: false });
  }

  const { member } = await getCurrentMemberSession();
  if (member?.userId && isDatabaseConfigured()) {
    try {
      const db = getDb();
      await db
        .update(users)
        .set({ email: pendingEmail, updatedAt: new Date() })
        .where(eq(users.id, member.userId));
    } catch {
      // Ignore duplicate email constraint
    }
    const res = NextResponse.json({ synced: true, email: pendingEmail });
    res.cookies.delete(PENDING_EMAIL_COOKIE);
    return res;
  }

  return NextResponse.json({ synced: false });
}
