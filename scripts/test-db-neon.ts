import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import {
  CampaignFenceError,
  createCampaignForWorkspace,
  deleteCampaignForWorkspace,
  listCampaignsForWorkspace,
  updateCampaignForWorkspace,
} from "../apps/web/src/lib/campaign-service.ts";
import { consumeWorkspaceFreeScan } from "../apps/web/src/lib/member-session.ts";
import {
  getMemberBySessionToken,
  upsertMemberInDatabase,
} from "../packages/auth/src/index.ts";
import {
  campaigns,
  getDb,
  isDatabaseConfigured,
  users,
  workspaces,
} from "../packages/db/src/index.ts";

const SAMPLE_CAMPAIGN = {
  productName: "เซรั่มลดรอยสิว ClearSkin",
  category: "สกินแคร์ / ความงาม",
  uspHighlights: "ไม่มีน้ำหอม ผิวแพ้ง่ายใช้ได้ รอยดำจางใน 14 วัน",
  icpPersona: "คนเป็นสิวซ้ำซาก ผิวระคายเคืองง่าย",
  competitors: ["BrandA"],
  keywords: ["แนะนำเซรั่ม", "ลดรอยสิว"],
  negativeKeywords: ["รับตัวแทน"],
  defaultTone: "user_review" as const,
  politeParticle: "ค่ะ",
  minAlertScore: 75,
};

async function assertRejectsFence(
  fn: () => Promise<unknown>,
  expectedStatus: number,
  expectedCode: string,
) {
  let caught: unknown = null;
  try {
    await fn();
  } catch (err) {
    caught = err;
  }
  assert.ok(
    caught instanceof CampaignFenceError,
    `Expected CampaignFenceError(${expectedCode}), got ${String(caught)}`,
  );
  assert.equal(caught.status, expectedStatus);
  assert.equal(caught.code, expectedCode);
}

async function main() {
  console.log(
    "\n🗄️  SellScout Neon PostgreSQL Auth, Workspace & Campaign Fence Integration Test (Sprint 1 & T2.1)\n",
  );

  assert.equal(
    isDatabaseConfigured(),
    true,
    "Expected DATABASE_URL to be loaded from .env.local",
  );

  const db = getDb();
  const testEmail = `qa.t21.${Date.now()}@sellscout.test`;
  const peerEmail = `qa.peer.${Date.now()}@sellscout.test`;
  let createdUserId = "";
  let createdWorkspaceId = "";
  let peerUserId = "";
  let peerWorkspaceId = "";

  try {
    // TC-DB-01: First-time sign-in creates User + Session + Default Workspace + Owner Membership
    const first = await upsertMemberInDatabase({
      name: "คุณกานต์ T2.1",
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
      name: "คุณกานต์ T2.1",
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

    // TC-DB-05: T2.1 free_trial Feature Fence (blocks auto-radar & deep groups, allows 1 draft)
    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          radarEnabled: true,
        }),
      402,
      "UPGRADE_REQUIRED",
    );
    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          radarEnabled: false,
          targetGroupUrls: ["https://www.facebook.com/groups/skincarethailand"],
        }),
      403,
      "DEEP_GROUPS_NOT_ALLOWED",
    );

    const draftRes = await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      radarEnabled: false,
    });
    assert.equal(draftRes.campaign.radarEnabled, false);

    await assertRejectsFence(
      () =>
        updateCampaignForWorkspace(createdWorkspaceId, draftRes.campaign.id, {
          radarEnabled: true,
        }),
      402,
      "UPGRADE_REQUIRED",
    );
    await deleteCampaignForWorkspace(createdWorkspaceId, draftRes.campaign.id);
    console.log(
      "  ✅ [TC-DB-05] T2.1 Feature Fence (free_trial): บล็อกเปิดบอท 24 ชม. (402) + บล็อกลิงก์กลุ่ม FB (403) + บันทึก/ลบร่างสำเร็จ",
    );

    // TC-DB-06: T2.1 personal (199฿) Feature Fence (1 campaign, poll 180m, no deep groups, max 3 product switches)
    await db
      .update(workspaces)
      .set({
        planTier: "personal",
        passExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        campaignSwitchesUsed: 0,
      })
      .where(eq(workspaces.id, createdWorkspaceId));

    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          targetGroupUrls: ["https://www.facebook.com/groups/watchlover"],
        }),
      403,
      "DEEP_GROUPS_NOT_ALLOWED",
    );

    const personalCamp = await createCampaignForWorkspace(
      createdWorkspaceId,
      SAMPLE_CAMPAIGN,
    );
    assert.equal(personalCamp.campaign.radarEnabled, true);
    assert.equal(personalCamp.campaign.pollIntervalMinutes, 180);

    // Max 1 campaign check
    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "สินค้าชิ้นที่ 2",
        }),
      403,
      "MAX_CAMPAIGNS_REACHED",
    );

    // Editing keywords ONLY (same productName) does NOT consume a product switch
    const kwUpdate = await updateCampaignForWorkspace(
      createdWorkspaceId,
      personalCamp.campaign.id,
      { keywords: ["เซรั่มสิว", "ลดรอยดำ"] },
    );
    assert.equal(kwUpdate.planLimits.productSwitchesUsed, 0);

    // Switching productName 3 times succeeds (1 -> 2 -> 3), 4th switch & delete-bypass blocked!
    await updateCampaignForWorkspace(
      createdWorkspaceId,
      personalCamp.campaign.id,
      { productName: "Rolex Submariner มือสอง" },
    );
    await updateCampaignForWorkspace(
      createdWorkspaceId,
      personalCamp.campaign.id,
      { productName: "Leica Q2 สภาพนางฟ้า" },
    );
    const sw3 = await updateCampaignForWorkspace(
      createdWorkspaceId,
      personalCamp.campaign.id,
      { productName: "กระเป๋า Celine Ava" },
    );
    assert.equal(sw3.planLimits.productSwitchesUsed, 3);
    assert.equal(sw3.planLimits.productSwitchesRemaining, 0);

    await assertRejectsFence(
      () =>
        updateCampaignForWorkspace(
          createdWorkspaceId,
          personalCamp.campaign.id,
          { productName: "สินค้าชิ้นที่ 4 เกินโควตา" },
        ),
      403,
      "PRODUCT_SWITCH_LIMIT_REACHED",
    );
    await assertRejectsFence(
      () =>
        deleteCampaignForWorkspace(
          createdWorkspaceId,
          personalCamp.campaign.id,
        ),
      403,
      "PRODUCT_SWITCH_LIMIT_REACHED",
    );
    console.log(
      "  ✅ [TC-DB-06] T2.1 Feature Fence (personal 199฿): จำกัด 1 แคมเปญ, บล็อกกลุ่ม FB, สลับสินค้าได้สูงสุด 3 ครั้ง และกันลบสร้างใหม่ทะลุโควตาสำเร็จ",
    );

    // TC-DB-07: T2.1 pro (990฿) Feature Fence (max 3 campaigns, max 5 deep groups, poll 30m)
    await db
      .update(workspaces)
      .set({ planTier: "pro", passExpiresAt: null })
      .where(eq(workspaces.id, createdWorkspaceId));

    const fiveGroups = Array.from(
      { length: 5 },
      (_, i) => `https://www.facebook.com/groups/progroup${i + 1}`,
    );
    const sixGroups = [
      ...fiveGroups,
      "https://www.facebook.com/groups/progroup6",
    ];

    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "Pro เกินกลุ่ม",
          targetGroupUrls: sixGroups,
        }),
      403,
      "DEEP_GROUPS_LIMIT_EXCEEDED",
    );

    const pro2 = await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Pro แคมเปญ 2",
      targetGroupUrls: fiveGroups,
    });
    assert.equal(pro2.campaign.pollIntervalMinutes, 30);
    assert.equal(pro2.campaign.targetGroupUrls.length, 5);

    await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Pro แคมเปญ 3",
    });

    // 4th campaign on Shop Pro must be blocked
    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "Pro แคมเปญ 4 เกินลิมิต",
        }),
      403,
      "MAX_CAMPAIGNS_REACHED",
    );
    console.log(
      "  ✅ [TC-DB-07] T2.1 Feature Fence (pro 990฿): รองรับสูงสุด 3 แคมเปญ + เจาะลึกกลุ่ม FB สูงสุด 5 กลุ่ม (สแกนทุก 30 นาที) สำเร็จ",
    );

    // TC-DB-08: T2.1 agency (2,490฿) Feature Fence (max 20 groups, poll 15m) + Multi-Tenant Isolation
    await db
      .update(workspaces)
      .set({ planTier: "agency" })
      .where(eq(workspaces.id, createdWorkspaceId));

    const twentyGroups = Array.from(
      { length: 20 },
      (_, i) => `https://www.facebook.com/groups/agencygroup${i + 1}`,
    );
    const twentyOneGroups = [
      ...twentyGroups,
      "https://www.facebook.com/groups/agencygroup21",
    ];

    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "Agency 21 กลุ่ม",
          targetGroupUrls: twentyOneGroups,
        }),
      403,
      "DEEP_GROUPS_LIMIT_EXCEEDED",
    );

    const agencyCamp = await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Agency 20 กลุ่ม",
      targetGroupUrls: twentyGroups,
    });
    assert.equal(agencyCamp.campaign.pollIntervalMinutes, 15);
    assert.equal(agencyCamp.campaign.targetGroupUrls.length, 20);

    const listed = await listCampaignsForWorkspace(createdWorkspaceId);
    assert.equal(listed.campaigns.length, 4);
    assert.equal(listed.planLimits.maxCampaigns, 10);

    // Tenant Isolation: Another user/workspace cannot PATCH or DELETE this workspace's campaign
    const peer = await upsertMemberInDatabase({
      name: "Peer Tenant",
      contact: peerEmail,
      provider: "google",
    });
    peerUserId = peer.user.id;
    peerWorkspaceId = peer.workspace.id;

    await assertRejectsFence(
      () =>
        updateCampaignForWorkspace(peerWorkspaceId, agencyCamp.campaign.id, {
          productName: "Hacked Name",
        }),
      404,
      "CAMPAIGN_NOT_FOUND",
    );
    await assertRejectsFence(
      () => deleteCampaignForWorkspace(peerWorkspaceId, agencyCamp.campaign.id),
      404,
      "CAMPAIGN_NOT_FOUND",
    );
    console.log(
      "  ✅ [TC-DB-08] T2.1 Feature Fence (agency 2,490฿ · 20 กลุ่ม · 15 นาที) + กั้นสิทธิ์ข้ามบัญชี (Multi-Tenant Isolation) สำเร็จ",
    );
  } finally {
    // Clean up temporary test rows (campaigns cascade on workspace delete)
    if (createdWorkspaceId) {
      await db
        .delete(campaigns)
        .where(eq(campaigns.workspaceId, createdWorkspaceId));
      await db
        .delete(workspaces)
        .where(eq(workspaces.id, createdWorkspaceId));
    }
    if (createdUserId) {
      await db.delete(users).where(eq(users.id, createdUserId));
    }
    if (peerWorkspaceId) {
      await db
        .delete(workspaces)
        .where(eq(workspaces.id, peerWorkspaceId));
    }
    if (peerUserId) {
      await db.delete(users).where(eq(users.id, peerUserId));
    }
  }

  console.log(
    "\n📊 Summary: 8/8 Neon PostgreSQL Auth, Quota & Campaign Feature Fence tests passed (test rows cleaned up).\n",
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(
    "❌ Neon DB test failed:",
    err instanceof Error ? err.message : err,
  );
  process.exit(1);
});
