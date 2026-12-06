import assert from "node:assert/strict";
import {
  getMemberBySessionToken,
  upsertMemberInDatabase,
} from "../packages/auth/src/index.ts";
import {
  getDb,
  isDatabaseConfigured,
  users,
  workspaces,
} from "../packages/db/src/index.ts";
import { consumeWorkspaceFreeScan } from "../apps/web/src/lib/member-session.ts";
import { eq } from "drizzle-orm";

async function main() {
  console.log("\n🗄️  SellScout Neon PostgreSQL Auth & Workspace Integration Test (T1.2 & T1.3)\n");

  assert.equal(
    isDatabaseConfigured(),
    true,
    "Expected DATABASE_URL to be loaded from .env.local",
  );

  const db = getDb();
  const testEmail = `qa.t12.${Date.now()}@sellscout.test`;
  let createdUserId = "";
  let createdWorkspaceId = "";

  try {
    // TC-DB-01: First-time sign-in creates User + Session + Default Workspace + Owner Membership
    const first = await upsertMemberInDatabase({
      name: "คุณกานต์ T1.2",
      contact: testEmail,
      provider: "line",
    });

    createdUserId = first.user.id;
    createdWorkspaceId = first.workspace.id;

    assert.ok(first.user.id.startsWith("usr_"));
    assert.equal(first.user.email, testEmail);
    assert.equal(first.isNewWorkspace, true);
    assert.equal(first.workspace.planTier, "free_trial");
    assert.equal(first.workspace.freeScansUsed, 0);
    console.log(
      "  ✅ [TC-DB-01] สร้างแถว users, sessions, workspaces (free_trial) และ workspace_members บน Neon สำเร็จ",
    );

    // TC-DB-02: Second login with same identity resolves exact same User & Workspace (Idempotent)
    const second = await upsertMemberInDatabase({
      name: "คุณกานต์ T1.2",
      contact: testEmail.toUpperCase(),
      provider: "line",
    });
    assert.equal(second.user.id, first.user.id);
    assert.equal(second.workspace.id, first.workspace.id);
    assert.equal(second.isNewWorkspace, false);
    console.log(
      "  ✅ [TC-DB-02] ล็อกอินซ้ำด้วยบัญชีเดิมคืนค่า user.id และ workspace.id เดิม ไม่สร้างซ้ำซ้อน",
    );

    // TC-DB-03: Session token lookup resolves live User + Workspace from Neon PostgreSQL
    const resolved = await getMemberBySessionToken(second.sessionToken);
    assert.ok(resolved);
    assert.equal(resolved.user.id, first.user.id);
    assert.equal(resolved.workspace.id, first.workspace.id);
    console.log(
      "  ✅ [TC-DB-03] ตรวจสอบ Session Token ดึงข้อมูล User + Workspace จาก Neon PostgreSQL สำเร็จ",
    );

    // TC-DB-04: Atomic quota decrement in PostgreSQL (`workspaces.free_scans_used` 0 -> 1 -> 2 -> 3 -> blocked)
    const s1 = await consumeWorkspaceFreeScan({
      memberId: first.user.id,
      workspaceId: first.workspace.id,
    });
    const s2 = await consumeWorkspaceFreeScan({
      memberId: first.user.id,
      workspaceId: first.workspace.id,
    });
    const s3 = await consumeWorkspaceFreeScan({
      memberId: first.user.id,
      workspaceId: first.workspace.id,
    });
    const s4 = await consumeWorkspaceFreeScan({
      memberId: first.user.id,
      workspaceId: first.workspace.id,
    });

    assert.equal(s1.scansRemaining, 2);
    assert.equal(s2.scansRemaining, 1);
    assert.equal(s3.scansRemaining, 0);
    assert.equal(s4.allowed, false);

    const [wsInDb] = await db
      .select({ freeScansUsed: workspaces.freeScansUsed })
      .from(workspaces)
      .where(eq(workspaces.id, first.workspace.id));
    assert.equal(wsInDb?.freeScansUsed, 3);
    console.log(
      "  ✅ [TC-DB-04] ตัดโควตาสแกนฟรีแบบ Atomic ลงคอลัมน์ workspaces.free_scans_used บน Neon (0->3 และบล็อกครั้งที่ 4) สำเร็จ",
    );
  } finally {
    // Clean up temporary test rows so production Neon DB stays spotless
    if (createdUserId) {
      await db.delete(users).where(eq(users.id, createdUserId));
    }
    if (createdWorkspaceId) {
      await db
        .delete(workspaces)
        .where(eq(workspaces.id, createdWorkspaceId));
    }
  }

  console.log("\n📊 Summary: 4/4 Neon PostgreSQL Auth & Workspace tests passed (test rows cleaned up).\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Neon DB test failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
