import assert from "node:assert/strict";
import { eq, inArray } from "drizzle-orm";
import {
  computeExternalPostHash,
  scanCampaignNow,
} from "../apps/web/src/lib/campaign-scanner.ts";
import {
  CampaignFenceError,
  consumeWorkspaceSearchQuota,
  createCampaignForWorkspace,
  deleteCampaignForWorkspace,
  listCampaignsForWorkspace,
  updateCampaignForWorkspace,
} from "../apps/web/src/lib/campaign-service.ts";
import {
  getDashboardOverviewStats,
  listLeadsForWorkspace,
  updateLeadStatusForWorkspace,
} from "../apps/web/src/lib/lead-service.ts";
import { notifyWorkspaceAboutNewLeads } from "../apps/web/src/lib/line-notifier.ts";
import { consumeWorkspaceFreeScan } from "../apps/web/src/lib/member-session.ts";
import {
  getMemberBySessionToken,
  upsertMemberInDatabase,
} from "../packages/auth/src/index.ts";
import {
  campaigns,
  getDb,
  isDatabaseConfigured,
  leadReplyDrafts,
  socialLeads,
  socialPostsRaw,
  users,
  workspaces,
} from "../packages/db/src/index.ts";

const SAMPLE_CAMPAIGN = {
  productName: "เซรั่มลดรอยสิว ClearSkin",
  category: "สกินแคร์ / ความงาม",
  uspHighlights: "ไม่มีน้ำหอม ผิวแพ้ง่ายใช้ได้ รอยดำจางใน 14 วัน",
  icpPersona: "คนเป็นสิวซ้ำซาก ผิวระคายเคืองง่าย",
  competitors: ["BrandA"],
  keywords: ["แนะนำ", "ลดรอยสิว"],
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
    "\n🗄️  SellScout Neon PostgreSQL Auth, Campaign Fence & Live Radar DB Integration Test (Sprint 1, T2.1 & T2.2)\n",
  );

  assert.equal(
    isDatabaseConfigured(),
    true,
    "Expected DATABASE_URL to be loaded from .env.local",
  );

  const db = getDb();
  const testEmail = `qa.t22.${Date.now()}@sellscout.test`;
  const peerEmail = `qa.peer.${Date.now()}@sellscout.test`;
  let createdUserId = "";
  let createdWorkspaceId = "";
  let peerUserId = "";
  let peerWorkspaceId = "";
  const insertedRawPostHashes = new Set<string>();

  try {
    // TC-DB-01: First-time sign-in creates User + Session + Default Workspace + Owner Membership
    const first = await upsertMemberInDatabase({
      name: "คุณกานต์ T2.2",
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
      name: "คุณกานต์ T2.2",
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

    // Since free_scans_used is already 3 from TC-DB-04, manual campaign scan on free_trial is blocked with 402 QUOTA_EXHAUSTED!
    await assertRejectsFence(
      () =>
        scanCampaignNow({
          workspaceId: createdWorkspaceId,
          campaignId: draftRes.campaign.id,
          trigger: "manual",
          injectedPosts: [],
        }),
      402,
      "QUOTA_EXHAUSTED",
    );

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
      "  ✅ [TC-DB-05] T2.1/T2.2 Feature Fence (free_trial): บล็อกเปิดบอท 24 ชม. (402) + บล็อกสแกนเมื่อครบโควตาฟรี 3 ครั้ง (402) สำเร็จ",
    );

    // TC-DB-06: Starter Search (`personal` 199฿) Feature Fence:
    // - No auto-radar / LINE alert (402 UPGRADE_REQUIRED when radarEnabled=true)
    // - No targetGroupUrls (403 DEEP_GROUPS_NOT_ALLOWED)
    // - Cuts AI reply message creation (0 lead_reply_drafts rows saved)
    // - Enforces 10 searches per 5-hour window with automatic reset after +5 hours!
    await db
      .update(workspaces)
      .set({
        planTier: "personal",
        passExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        campaignSwitchesUsed: 0,
        windowSearchesUsed: 0,
        windowResetAt: null,
      })
      .where(eq(workspaces.id, createdWorkspaceId));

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
          targetGroupUrls: ["https://www.facebook.com/groups/watchlover"],
        }),
      403,
      "DEEP_GROUPS_NOT_ALLOWED",
    );

    const personalCamp = await createCampaignForWorkspace(
      createdWorkspaceId,
      SAMPLE_CAMPAIGN,
    );
    assert.equal(personalCamp.campaign.radarEnabled, false);
    assert.equal(personalCamp.planLimits.canDraftReplies, false);
    assert.equal(personalCamp.planLimits.searchLimitPerWindow, 10);

    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "สินค้าชิ้นที่ 2",
        }),
      403,
      "MAX_CAMPAIGNS_REACHED",
    );

    // Verify scanning on Starter Search (199฿) saves buyer post WITHOUT creating AI reply drafts (`defaultReply === null`, 0 draft rows)
    const starterPostUrl = `https://www.facebook.com/groups/888111/permalink/${Date.now()}99`;
    insertedRawPostHashes.add(computeExternalPostHash(starterPostUrl));

    const starterScan = await scanCampaignNow({
      workspaceId: createdWorkspaceId,
      campaignId: personalCamp.campaign.id,
      trigger: "manual",
      injectedPosts: [
        {
          platform: "facebook",
          postUrl: starterPostUrl,
          groupOrSourceName: "Facebook กลุ่มสกินแคร์",
          contentText:
            "ตามหาเซรั่มลดรอยสิว สำหรับผิวแพ้ง่ายค่ะ งบไม่เกินพัน แนะนำหน่อยค่ะ",
          engine: "injected",
        },
      ],
    });
    assert.equal(starterScan.canDraftReplies, false);
    assert.equal(starterScan.newLeadsSavedCount, 1);
    assert.equal(starterScan.newLeads[0]?.defaultReply, null);
    assert.equal(starterScan.windowSearchesRemaining, 9);

    const starterDraftRows = await db
      .select()
      .from(leadReplyDrafts)
      .where(eq(leadReplyDrafts.leadId, starterScan.newLeads[0]!.id));
    assert.equal(
      starterDraftRows.length,
      0,
      "Expected 0 AI reply drafts saved on Starter Search tier",
    );

    // Exhaust remaining 9 searches in the 5-hour window (searches #2..#10)
    const baseNow = new Date();
    for (let i = 2; i <= 10; i++) {
      const q = await consumeWorkspaceSearchQuota({
        workspaceId: createdWorkspaceId,
        now: baseNow,
      });
      assert.equal(q.windowSearchesRemaining, 10 - i);
    }

    // 11th search within the same 5-hour window MUST be blocked with 429 SEARCH_WINDOW_LIMIT_REACHED
    await assertRejectsFence(
      () =>
        consumeWorkspaceSearchQuota({
          workspaceId: createdWorkspaceId,
          now: baseNow,
        }),
      429,
      "SEARCH_WINDOW_LIMIT_REACHED",
    );

    // Advancing clock by +5 hours 1 minute MUST auto-reset quota back to 9 remaining!
    const fiveHoursLater = new Date(baseNow.getTime() + (5 * 60 + 1) * 60_000);
    const afterReset = await consumeWorkspaceSearchQuota({
      workspaceId: createdWorkspaceId,
      now: fiveHoursLater,
    });
    assert.equal(afterReset.windowSearchesRemaining, 9);

    // Clean up starter test lead before Pro/Agency lead tests
    await db
      .delete(socialLeads)
      .where(eq(socialLeads.campaignId, personalCamp.campaign.id));

    const kwUpdate = await updateCampaignForWorkspace(
      createdWorkspaceId,
      personalCamp.campaign.id,
      { keywords: ["แนะนำ", "ลดรอยสิว"] },
    );
    assert.equal(kwUpdate.planLimits.productSwitchesUsed, 0);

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
      { productName: "เซรั่มลดรอยสิว ClearSkin" },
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
    console.log(
      "  ✅ [TC-DB-06] Starter Search (199฿): จำกัด 10 ค้นหา/รีเซ็ตทุก 5 ชม. + ตัดการสร้างคำตอบ AI (0 drafts) + บล็อกบอทเฝ้าโพสต์/กลุ่มเปิด สำเร็จ",
    );

    // TC-DB-07: Pro Radar (`pro` 590฿) Feature Fence (auto-watch 30m, AI replies enabled, max 3 campaigns, max 5 public FB groups)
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

    // Rejects non-group Facebook page URLs
    await assertRejectsFence(
      () =>
        createCampaignForWorkspace(createdWorkspaceId, {
          ...SAMPLE_CAMPAIGN,
          productName: "Pro ลิงก์ไม่ใช่กลุ่ม",
          targetGroupUrls: ["https://www.facebook.com/not_a_group_page"],
        }),
      400,
      "VALIDATION_ERROR",
    );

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
    assert.equal(pro2.campaign.radarEnabled, true);
    assert.equal(pro2.campaign.pollIntervalMinutes, 30);
    assert.equal(pro2.campaign.targetGroupUrls.length, 5);
    assert.equal(pro2.planLimits.canDraftReplies, true);

    await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Pro แคมเปญ 3",
    });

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
      "  ✅ [TC-DB-07] Pro Radar (590฿): เปิดเฝ้ารอโพสต์ทุก 30 นาที + ปลดล็อกร่างตอบ AI + รองรับลิงก์กลุ่มเปิด FB สูงสุด 5 กลุ่มสำเร็จ",
    );

    // TC-DB-08: T2.1 agency (2,490฿) Feature Fence + Multi-Tenant Isolation
    await db
      .update(workspaces)
      .set({ planTier: "agency" })
      .where(eq(workspaces.id, createdWorkspaceId));

    const twentyGroups = Array.from(
      { length: 20 },
      (_, i) => `https://www.facebook.com/groups/agencygroup${i + 1}`,
    );
    const agencyCamp = await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Agency 20 กลุ่ม",
      targetGroupUrls: twentyGroups,
    });
    assert.equal(agencyCamp.campaign.pollIntervalMinutes, 15);

    const listed = await listCampaignsForWorkspace(createdWorkspaceId);
    assert.equal(listed.campaigns.length, 4);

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
      () =>
        scanCampaignNow({
          workspaceId: peerWorkspaceId,
          campaignId: agencyCamp.campaign.id,
          trigger: "manual",
          injectedPosts: [],
        }),
      404,
      "CAMPAIGN_NOT_FOUND",
    );
    console.log(
      "  ✅ [TC-DB-08] T2.1/T2.2 Feature Fence (agency 2,490฿) + กั้นสิทธิ์สแกน/แก้ไขข้ามบัญชี (Multi-Tenant Isolation) สำเร็จ",
    );

    // TC-DB-09: T2.2 Stage-1 Spam Filter (with decomposed Thai Sara Am) + Persist `social_posts_raw`, `social_leads`, `lead_reply_drafts`
    const runTag = Date.now();
    const postUrl1 = `https://www.facebook.com/groups/999001/permalink/${runTag}01`;
    const postUrl2 = `https://www.facebook.com/groups/999002/posts/${runTag}02`;
    const spamUrl = `https://www.facebook.com/groups/999001/permalink/${runTag}03`;

    insertedRawPostHashes.add(computeExternalPostHash(postUrl1));
    insertedRawPostHashes.add(computeExternalPostHash(postUrl2));
    insertedRawPostHashes.add(computeExternalPostHash(spamUrl));

    const scan1 = await scanCampaignNow({
      workspaceId: createdWorkspaceId,
      campaignId: personalCamp.campaign.id,
      trigger: "manual",
      injectedPosts: [
        {
          // Contains decomposed Thai Sara Am "แนะนํา" (\u0E19\u0E4D\u0E32) as seen on real Facebook titles!
          platform: "facebook",
          postUrl: `${postUrl1}?fbclid=IwAR123456`,
          groupOrSourceName: "Facebook กลุ่มรีวิวสกินแคร์",
          contentText:
            "ช่วยแนะนําเซรั่ม ลดรอยสิว สำหรับคนผิวแพ้ง่ายหน่อยค่ะ งบไม่เกินพัน ตัวไหนดีคะ",
          engine: "injected",
        },
        {
          platform: "facebook",
          postUrl: postUrl2,
          groupOrSourceName: "Facebook กลุ่มคนรักผิวใส",
          contentText:
            "ตามหาเซรั่มลดรอยสิว สูตรอ่อนโยนไม่มีน้ำหอม พร้อมโอนครับ ใครแนะนำพิกัดซื้อได้บ้าง",
          engine: "injected",
        },
        {
          // Seller spam post — must be rejected at Stage 1 without saving
          platform: "facebook",
          postUrl: spamUrl,
          groupOrSourceName: "กลุ่มขายของ",
          contentText:
            "เซรั่มลดรอยสิว พร้อมส่งจ้า ขวดละ 390.- มีบริการเก็บเงินปลายทาง ทักแชทเลย",
          engine: "injected",
        },
      ],
    });

    assert.equal(scan1.fetchedCount, 3);
    assert.equal(scan1.filteredNoiseCount, 1);
    assert.equal(scan1.newLeadsSavedCount, 2);
    assert.equal(scan1.duplicateSkippedCount, 0);

    // Verify 2 rows in `social_leads` and 6 rows (3 tones x 2 leads) in `lead_reply_drafts`
    const dbLeads = await db
      .select()
      .from(socialLeads)
      .where(eq(socialLeads.campaignId, personalCamp.campaign.id));
    assert.equal(dbLeads.length, 2);

    const dbDrafts = await db
      .select()
      .from(leadReplyDrafts)
      .where(
        inArray(
          leadReplyDrafts.leadId,
          dbLeads.map((l) => l.id),
        ),
      );
    assert.equal(dbDrafts.length, 6);

    const [updatedCampRow] = await db
      .select({ lastPolledAt: campaigns.lastPolledAt })
      .from(campaigns)
      .where(eq(campaigns.id, personalCamp.campaign.id));
    assert.ok(updatedCampRow?.lastPolledAt instanceof Date);
    console.log(
      "  ✅ [TC-DB-09] T2.2 สแกนคัดกรองสแปม + รองรับสระไทยแตกตัว + บันทึก social_posts_raw, social_leads (2 แถว) และ lead_reply_drafts (6 แถว · 3 โทน) สำเร็จ",
    );

    // TC-DB-10: T2.2 `external_post_hash` Deduplication (even across mobile subdomain m.facebook.com & different utm/fbclid params!)
    const scan2 = await scanCampaignNow({
      workspaceId: createdWorkspaceId,
      campaignId: personalCamp.campaign.id,
      trigger: "manual",
      injectedPosts: [
        {
          platform: "facebook",
          postUrl: `https://m.facebook.com/groups/999001/permalink/${runTag}01/?utm_source=share`,
          contentText:
            "ช่วยแนะนําเซรั่ม ลดรอยสิว สำหรับคนผิวแพ้ง่ายหน่อยค่ะ งบไม่เกินพัน ตัวไหนดีคะ",
          engine: "injected",
        },
        {
          platform: "facebook",
          postUrl: `${postUrl2}/?utm_medium=social`,
          contentText:
            "ตามหาเซรั่มลดรอยสิว สูตรอ่อนโยนไม่มีน้ำหอม พร้อมโอนครับ ใครแนะนำพิกัดซื้อได้บ้าง",
          engine: "injected",
        },
      ],
    });

    assert.equal(scan2.newLeadsSavedCount, 0);
    assert.equal(scan2.duplicateSkippedCount, 2);

    const dbLeadsAfterRescan = await db
      .select()
      .from(socialLeads)
      .where(eq(socialLeads.campaignId, personalCamp.campaign.id));
    assert.equal(dbLeadsAfterRescan.length, 2);
    console.log(
      "  ✅ [TC-DB-10] T2.2 กันโพสต์ซ้ำด้วย external_post_hash (รวมถึง m.facebook.com / fbclid / utm_*) ไม่บันทึกซ้ำลง DB 100%",
    );

    // TC-DB-11: Live End-to-End Facebook-Only "Honda" Car-Buyer Scan -> Neon PostgreSQL (Zero Pantip, Zero Parts/Garage Noise!)
    const liveScanCamp = await createCampaignForWorkspace(createdWorkspaceId, {
      ...SAMPLE_CAMPAIGN,
      productName: "Honda รถบ้านมือสอง",
      category: "รถยนต์ / มอเตอร์ไซค์",
      uspHighlights: "รถบ้านเจ้าของขายเอง สภาพดี ไม่เคยชนหนัก นัดดูรถ กทม.",
      icpPersona: "คนที่กำลังโพสต์ตามหาหรือเปรียบเทียบรุ่นเพื่อซื้อรถ Honda",
      keywords: ["honda", "city", "hrv", "freed", "click"],
      negativeKeywords: ["รับตัวแทน"],
    });

    const liveReport = await scanCampaignNow({
      workspaceId: createdWorkspaceId,
      campaignId: liveScanCamp.campaign.id,
      trigger: "manual",
    });

    for (const lead of liveReport.newLeads) {
      insertedRawPostHashes.add(lead.externalPostHash);
      assert.equal(
        lead.platform,
        "facebook",
        "Expected 100% Facebook leads (Pantip completely removed)",
      );
      assert.ok(
        ["สูงมาก", "สูง", "กลาง"].includes(lead.intentLabelTh),
        `Expected calibrated 3-level intentLabelTh, got ${lead.intentLabelTh}`,
      );
    }

    assert.ok(
      liveReport.enginesUsed.includes("openserp"),
      "Expected live OpenSERP engine to be executed",
    );
    assert.ok(
      liveReport.fetchedCount > 0,
      "Expected live OpenSERP to fetch real Facebook Group permalinks for Honda",
    );
    assert.ok(
      liveReport.newLeadsSavedCount > 0,
      "Expected at least 1 real live Honda car-buyer lead saved to Neon PostgreSQL",
    );
    console.log(
      `  ✅ [TC-DB-11] Live Facebook-Only 'Honda' Scan -> Neon: ดึงโพสต์จริง ${liveReport.fetchedCount} รายการ · ตัดอะไหล่/อู่/เซลล์ออก ${liveReport.filteredNoiseCount} รายการ · บันทึกคนหาซื้อรถจริง ${liveReport.newLeadsSavedCount} รายการ (ระดับ: ${liveReport.newLeads.map((l) => l.intentLabelTh).join(", ")})`,
    );

    // TC-DB-12: T2.3 Lead Inbox Query (`listLeadsForWorkspace`) — 3-tone drafts join, Intent Score sort, campaign filter & tenant isolation
    const inboxForCamp = await listLeadsForWorkspace({
      workspaceId: createdWorkspaceId,
      campaignId: personalCamp.campaign.id,
      status: "all",
      sortBy: "intent_desc",
    });
    assert.equal(inboxForCamp.leads.length, 2);
    assert.equal(inboxForCamp.statusCounts.new, 2);
    assert.ok(
      inboxForCamp.leads[0]!.intentScore >= inboxForCamp.leads[1]!.intentScore,
      "Expected leads sorted by intentScore descending",
    );
    assert.ok(inboxForCamp.leads[0]!.drafts.user_review.length > 10);
    assert.ok(inboxForCamp.leads[0]!.drafts.expert_guru.length > 10);
    assert.ok(inboxForCamp.leads[0]!.drafts.polite_admin.length > 10);

    const peerInbox = await listLeadsForWorkspace({
      workspaceId: peerWorkspaceId,
    });
    assert.equal(peerInbox.leads.length, 0);
    console.log(
      "  ✅ [TC-DB-12] T2.3 ถาดลูกค้าดึงข้อมูลจริง + ร่างคำตอบ 3 โทน + เรียงตามโอกาสซื้อ + กรองตามแคมเปญและกั้นข้ามบัญชีสำเร็จ",
    );

    // TC-DB-13: T2.3 Lead Status Mutation (`replied`, `ignored`) & Real Dashboard Overview Stats (`getDashboardOverviewStats`)
    const firstLeadId = inboxForCamp.leads[0]!.id;
    const secondLeadId = inboxForCamp.leads[1]!.id;

    // Cross-tenant PATCH blocked with 404
    await assertRejectsFence(
      () =>
        updateLeadStatusForWorkspace({
          workspaceId: peerWorkspaceId,
          leadId: firstLeadId,
          rawInput: { status: "replied" },
        }),
      404,
      "LEAD_NOT_FOUND",
    );

    const markedReplied = await updateLeadStatusForWorkspace({
      workspaceId: createdWorkspaceId,
      leadId: firstLeadId,
      rawInput: { status: "replied" },
    });
    assert.equal(markedReplied.status, "replied");
    assert.ok(markedReplied.repliedAt instanceof Date);

    await updateLeadStatusForWorkspace({
      workspaceId: createdWorkspaceId,
      leadId: secondLeadId,
      rawInput: { status: "ignored" },
    });

    const repliedOnly = await listLeadsForWorkspace({
      workspaceId: createdWorkspaceId,
      campaignId: personalCamp.campaign.id,
      status: "replied",
    });
    assert.equal(repliedOnly.leads.length, 1);
    assert.equal(repliedOnly.statusCounts.replied, 1);
    assert.equal(repliedOnly.statusCounts.ignored, 1);
    assert.equal(repliedOnly.statusCounts.new, 0);

    const realStats = await getDashboardOverviewStats(createdWorkspaceId);
    assert.equal(
      realStats.totalLeads,
      2 + liveReport.newLeadsSavedCount,
      "Expected real totalLeads count matching DB rows",
    );
    assert.equal(realStats.repliedCount, 1);
    assert.ok(realStats.activeAutoRadarCampaigns >= 1);
    assert.ok(realStats.recentTopLeads.length >= 2);
    console.log(
      "  ✅ [TC-DB-13] T2.3 บันทึกสถานะ 'ตอบแล้ว' (repliedAt) / 'ข้าม' ลง Neon จริง และคำนวณสถิติหน้า /dashboard ตรงกับ DB 100%",
    );

    // TC-DB-14: T2.4 LINE OA Flex Message Alert + Feature Fence + `social_leads.line_notified_at` persistence
    const testLineUserId = "U1234567890abcdef1234567890abcdef";
    await db
      .update(users)
      .set({ lineUserId: testLineUserId })
      .where(eq(users.id, createdUserId));

    // Starter Search (`personal`) MUST NOT dispatch LINE alerts
    await db
      .update(workspaces)
      .set({
        planTier: "personal",
        passExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      })
      .where(eq(workspaces.id, createdWorkspaceId));

    const blockedLineRes = await notifyWorkspaceAboutNewLeads({
      workspaceId: createdWorkspaceId,
      minAlertScore: 70,
      leads: [
        {
          leadId: secondLeadId,
          productName: "เซรั่มลดรอยสิว ClearSkin",
          platform: "facebook",
          groupOrSourceName: "กลุ่มสกินแคร์",
          contentText: "ตามหาเซรั่มลดรอยสิวค่ะ",
          intentScore: 90,
          intentSummary: "ต้องการซื้อสูงมาก",
          postUrl: postUrl2,
        },
      ],
      channelAccessToken: "test-line-token",
    });
    assert.equal(blockedLineRes.sentCount, 0);
    assert.equal(blockedLineRes.skippedReason, "PLAN_NOT_ELIGIBLE");

    // Upgrade back to `pro` (Pro Radar ฿590) -> must push Flex Message for leads >= minAlertScore (70) and stamp `line_notified_at`
    await db
      .update(workspaces)
      .set({ planTier: "pro", passExpiresAt: null })
      .where(eq(workspaces.id, createdWorkspaceId));

    const pushedPayloads: Array<{ url: string; body: string }> = [];
    const mockFetch: typeof fetch = async (input, init) => {
      pushedPayloads.push({
        url: String(input),
        body: String(init?.body ?? ""),
      });
      return new Response(JSON.stringify({ sentMessages: [{ id: "m1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const proLineRes = await notifyWorkspaceAboutNewLeads({
      workspaceId: createdWorkspaceId,
      minAlertScore: 75,
      leads: [
        {
          leadId: secondLeadId,
          productName: "เซรั่มลดรอยสิว ClearSkin",
          platform: "facebook",
          groupOrSourceName: "กลุ่มสกินแคร์",
          contentText: "ตามหาเซรั่มลดรอยสิว สูตรอ่อนโยน พร้อมโอนครับ",
          intentScore: 88,
          intentSummary: "ผู้โพสต์ต้องการซื้อโดยตรง",
          postUrl: postUrl2,
          defaultReply: "สวัสดีค่ะ แนะนำตัว ClearSkin เลยค่ะ",
        },
        {
          // Below minAlertScore (75) -> must be skipped
          leadId: firstLeadId,
          productName: "เซรั่มลดรอยสิว ClearSkin",
          platform: "facebook",
          groupOrSourceName: "กลุ่มสกินแคร์",
          contentText: "ขอสอบถามเรื่องรอยสิวหน่อยครับ",
          intentScore: 60,
          intentSummary: "ระดับกลาง",
          postUrl: postUrl1,
        },
      ],
      channelAccessToken: "test-line-token",
      fetchFn: mockFetch,
    });

    assert.equal(proLineRes.qualifiedCount, 1);
    assert.equal(proLineRes.sentCount, 1);
    assert.equal(proLineRes.recipientCount, 1);
    assert.equal(pushedPayloads.length, 1);
    assert.equal(
      pushedPayloads[0]?.url,
      "https://api.line.me/v2/bot/message/push",
    );
    assert.ok(pushedPayloads[0]?.body.includes(testLineUserId));
    assert.ok(pushedPayloads[0]?.body.includes(postUrl2));

    const [notifiedLeadRow] = await db
      .select({
        status: socialLeads.status,
        lineNotifiedAt: socialLeads.lineNotifiedAt,
      })
      .from(socialLeads)
      .where(eq(socialLeads.id, secondLeadId));
    assert.equal(notifiedLeadRow?.status, "notified");
    assert.ok(notifiedLeadRow?.lineNotifiedAt instanceof Date);

    const statsAfterLine = await getDashboardOverviewStats(createdWorkspaceId);
    assert.equal(statsAfterLine.lineNotifiedCount, 1);
    console.log(
      "  ✅ [TC-DB-14] T2.4 ส่ง LINE Flex Message ตามสิทธิ์ Pro/Agency + เกณฑ์คะแนน + บันทึก line_notified_at ลง Neon สำเร็จ",
    );
  } finally {
    // Clean up temporary test rows (campaigns, social_leads, lead_reply_drafts cascade on workspace delete)
    if (createdWorkspaceId) {
      await db
        .delete(campaigns)
        .where(eq(campaigns.workspaceId, createdWorkspaceId));
      await db
        .delete(workspaces)
        .where(eq(workspaces.id, createdWorkspaceId));
    }
    if (insertedRawPostHashes.size > 0) {
      await db
        .delete(socialPostsRaw)
        .where(
          inArray(
            socialPostsRaw.externalPostHash,
            Array.from(insertedRawPostHashes),
          ),
        );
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
    "\n📊 Summary: 14/14 Neon PostgreSQL Auth, Feature Fence, Live Radar, Lead Inbox & LINE Alert tests passed (test rows cleaned up).\n",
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
