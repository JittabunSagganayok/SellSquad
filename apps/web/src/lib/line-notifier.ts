import { getBuyerIntentTier } from "@sellsquad/ai";
import {
  accounts,
  getDb,
  socialLeads,
  users,
  workspaceMembers,
  workspaces,
} from "@sellsquad/db";
import { and, eq, inArray } from "drizzle-orm";
import { computeCampaignPlanLimits } from "./campaign-service";

const LINE_PUSH_ENDPOINT = "https://api.line.me/v2/bot/message/push";
const MAX_LINE_ALERTS_PER_SCAN = 5;

export interface LineLeadAlertInput {
  leadId: string;
  productName: string;
  platform: string;
  groupOrSourceName: string | null;
  contentText: string;
  intentScore: number;
  intentSummary: string;
  postUrl: string;
  defaultReply?: string | null;
}

export interface LineNotificationResult {
  qualifiedCount: number;
  sentCount: number;
  recipientCount: number;
  skippedReason?:
    | "PLAN_NOT_ELIGIBLE"
    | "TOKEN_NOT_CONFIGURED"
    | "NO_LINE_RECIPIENT"
    | "NO_QUALIFIED_LEADS"
    | "DELIVERY_FAILED";
  errorDetail?: string;
}

export function isLineMessagingConfigured(): boolean {
  return Boolean(process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN?.trim());
}

export function getLineOaAddUrl(): string {
  return (
    process.env.NEXT_PUBLIC_LINE_OA_ADD_URL?.trim() ||
    "https://line.me/R/ti/p/@sellscout"
  );
}

function getAppBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim() ||
    "http://localhost:3005"
  ).replace(/\/+$/, "");
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function getIntentColors(labelTh: "สูงมาก" | "สูง" | "กลาง" | "ต่ำ"): {
  headerBg: string;
  badgeText: string;
} {
  if (labelTh === "สูงมาก") {
    return { headerBg: "#059669", badgeText: "#ECFDF5" };
  }
  if (labelTh === "สูง") {
    return { headerBg: "#0284C7", badgeText: "#F0F9FF" };
  }
  return { headerBg: "#D97706", badgeText: "#FFFBEB" };
}

/**
 * Builds a LINE Messaging API Flex Message card for a discovered buyer lead,
 * including calibrated intent tier, post excerpt, AI summary, and direct post CTA.
 */
export function buildLeadAlertFlexMessage(lead: LineLeadAlertInput) {
  const tier = getBuyerIntentTier(lead.intentScore);
  const colors = getIntentColors(tier.labelTh);
  const sourceLabel = lead.groupOrSourceName
    ? `${lead.platform.toUpperCase()} · ${truncateText(lead.groupOrSourceName, 45)}`
    : lead.platform.toUpperCase();
  const safeExcerpt = truncateText(lead.contentText, 180) || "-";
  const safeSummary = truncateText(lead.intentSummary, 140) || "-";
  const inboxUrl = `${getAppBaseUrl()}/dashboard/leads`;

  const bodyContents: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: truncateText(lead.productName, 60),
      weight: "bold",
      size: "md",
      color: "#0F172A",
      wrap: true,
    },
    {
      type: "text",
      text: sourceLabel,
      size: "xs",
      color: "#64748B",
      margin: "xs",
      wrap: true,
    },
    {
      type: "separator",
      margin: "md",
    },
    {
      type: "text",
      text: `“${safeExcerpt}”`,
      size: "sm",
      color: "#1E293B",
      wrap: true,
      margin: "md",
    },
    {
      type: "box",
      layout: "vertical",
      margin: "md",
      paddingAll: "10px",
      backgroundColor: "#F8FAFC",
      cornerRadius: "8px",
      contents: [
        {
          type: "text",
          text: "AI สรุปความต้องการ",
          size: "xxs",
          weight: "bold",
          color: "#0284C7",
        },
        {
          type: "text",
          text: safeSummary,
          size: "xs",
          color: "#475569",
          wrap: true,
          margin: "xs",
        },
      ],
    },
  ];

  if (lead.defaultReply) {
    bodyContents.push({
      type: "box",
      layout: "vertical",
      margin: "sm",
      paddingAll: "10px",
      backgroundColor: "#F0F9FF",
      cornerRadius: "8px",
      contents: [
        {
          type: "text",
          text: "ตัวอย่างข้อความตอบคอมเมนต์",
          size: "xxs",
          weight: "bold",
          color: "#0369A1",
        },
        {
          type: "text",
          text: truncateText(lead.defaultReply, 150),
          size: "xs",
          color: "#0F172A",
          wrap: true,
          margin: "xs",
        },
      ],
    });
  }

  return {
    type: "flex" as const,
    altText: truncateText(
      `[SellScout] พบโอกาสซื้อ${tier.labelTh}: ${lead.productName} — ${safeExcerpt}`,
      300,
    ),
    contents: {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "horizontal",
        backgroundColor: colors.headerBg,
        paddingAll: "14px",
        contents: [
          {
            type: "text",
            text: "SellScout Radar Alert",
            color: "#FFFFFF",
            weight: "bold",
            size: "xs",
            flex: 1,
          },
          {
            type: "text",
            text: `โอกาสซื้อ: ${tier.labelTh}`,
            color: colors.badgeText,
            weight: "bold",
            size: "xs",
            align: "end",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        paddingAll: "16px",
        contents: bodyContents,
      },
      footer: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        paddingAll: "14px",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#0F172A",
            height: "sm",
            action: {
              type: "uri",
              label: "เปิดดูโพสต์ต้นทาง",
              uri: lead.postUrl,
            },
          },
          {
            type: "button",
            style: "secondary",
            height: "sm",
            action: {
              type: "uri",
              label: "เปิดถาดลูกค้า SellScout",
              uri: inboxUrl,
            },
          },
        ],
      },
    },
  };
}

/**
 * Resolves all real LINE User IDs belonging to members of a workspace.
 * Checks both `users.line_user_id` and Better Auth `accounts` (`provider_id = 'line'`).
 */
export async function findLineRecipientsForWorkspace(
  workspaceId: string,
): Promise<string[]> {
  const db = getDb();

  const memberRows = await db
    .select({
      lineUserId: users.lineUserId,
      accountId: accounts.accountId,
      providerId: accounts.providerId,
    })
    .from(workspaceMembers)
    .innerJoin(users, eq(workspaceMembers.userId, users.id))
    .leftJoin(
      accounts,
      and(eq(accounts.userId, users.id), eq(accounts.providerId, "line")),
    )
    .where(eq(workspaceMembers.workspaceId, workspaceId));

  const recipients = new Set<string>();
  for (const row of memberRows) {
    const direct = row.lineUserId?.trim();
    if (direct && /^U[0-9a-f]{16,}$/i.test(direct)) {
      recipients.add(direct);
    }
    const linked = row.accountId?.trim();
    if (
      row.providerId === "line" &&
      linked &&
      /^U[0-9a-f]{16,}$/i.test(linked)
    ) {
      recipients.add(linked);
    }
  }

  return Array.from(recipients);
}

export async function pushLineFlexMessage(params: {
  to: string;
  message: ReturnType<typeof buildLeadAlertFlexMessage>;
  channelAccessToken?: string;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; status: number; error?: string }> {
  const token =
    params.channelAccessToken?.trim() ||
    process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN?.trim();

  if (!token) {
    return {
      ok: false,
      status: 0,
      error: "LINE_MESSAGING_CHANNEL_ACCESS_TOKEN is not configured",
    };
  }

  const doFetch = params.fetchFn ?? fetch;
  const res = await doFetch(LINE_PUSH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to: params.to,
      messages: [params.message],
    }),
  });

  if (!res.ok) {
    const bodyText = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      error: bodyText || `LINE Push API HTTP ${res.status}`,
    };
  }

  return { ok: true, status: res.status };
}

/**
 * Dispatches LINE Flex alerts for newly discovered leads that meet `minAlertScore`,
 * enforcing plan eligibility (`canLineAlert`), and marks `line_notified_at` in PostgreSQL.
 */
export async function notifyWorkspaceAboutNewLeads(params: {
  workspaceId: string;
  minAlertScore: number;
  leads: LineLeadAlertInput[];
  channelAccessToken?: string;
  fetchFn?: typeof fetch;
}): Promise<LineNotificationResult> {
  const db = getDb();

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, params.workspaceId))
    .limit(1);

  if (!ws) {
    return {
      qualifiedCount: 0,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "PLAN_NOT_ELIGIBLE",
    };
  }

  const limits = computeCampaignPlanLimits(ws);
  if (!limits.canLineAlert) {
    return {
      qualifiedCount: 0,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "PLAN_NOT_ELIGIBLE",
    };
  }

  const qualified = params.leads
    .filter((l) => l.intentScore >= params.minAlertScore)
    .slice(0, MAX_LINE_ALERTS_PER_SCAN);

  if (qualified.length === 0) {
    return {
      qualifiedCount: 0,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "NO_QUALIFIED_LEADS",
    };
  }

  const token =
    params.channelAccessToken?.trim() ||
    process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN?.trim();

  if (!token) {
    return {
      qualifiedCount: qualified.length,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "TOKEN_NOT_CONFIGURED",
    };
  }

  const recipients = await findLineRecipientsForWorkspace(params.workspaceId);
  if (recipients.length === 0) {
    return {
      qualifiedCount: qualified.length,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "NO_LINE_RECIPIENT",
    };
  }

  const notifiedLeadIds: string[] = [];
  let lastError: string | undefined;

  for (const lead of qualified) {
    const flexMessage = buildLeadAlertFlexMessage(lead);
    let deliveredAny = false;

    for (const recipientId of recipients) {
      const pushRes = await pushLineFlexMessage({
        to: recipientId,
        message: flexMessage,
        channelAccessToken: token,
        fetchFn: params.fetchFn,
      });
      if (pushRes.ok) {
        deliveredAny = true;
      } else if (pushRes.error) {
        lastError = pushRes.error;
      }
    }

    if (deliveredAny) {
      notifiedLeadIds.push(lead.leadId);
    }
  }

  if (notifiedLeadIds.length > 0) {
    const now = new Date();
    await db
      .update(socialLeads)
      .set({
        lineNotifiedAt: now,
        status: "notified",
      })
      .where(
        and(
          eq(socialLeads.workspaceId, params.workspaceId),
          inArray(socialLeads.id, notifiedLeadIds),
        ),
      );
  }

  return {
    qualifiedCount: qualified.length,
    sentCount: notifiedLeadIds.length,
    recipientCount: recipients.length,
    ...(notifiedLeadIds.length === 0
      ? {
          skippedReason: "DELIVERY_FAILED" as const,
          errorDetail: lastError,
        }
      : {}),
  };
}

/**
 * Sends a single sample LINE Flex Message to test real phone delivery for a workspace.
 */
export async function sendTestLineAlertForWorkspace(params: {
  workspaceId: string;
  productName?: string;
  channelAccessToken?: string;
  fetchFn?: typeof fetch;
}): Promise<LineNotificationResult> {
  const db = getDb();
  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, params.workspaceId))
    .limit(1);

  if (!ws || !computeCampaignPlanLimits(ws).canLineAlert) {
    return {
      qualifiedCount: 1,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "PLAN_NOT_ELIGIBLE",
    };
  }

  const token =
    params.channelAccessToken?.trim() ||
    process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN?.trim();

  if (!token) {
    return {
      qualifiedCount: 1,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "TOKEN_NOT_CONFIGURED",
    };
  }

  const recipients = await findLineRecipientsForWorkspace(params.workspaceId);
  if (recipients.length === 0) {
    return {
      qualifiedCount: 1,
      sentCount: 0,
      recipientCount: 0,
      skippedReason: "NO_LINE_RECIPIENT",
    };
  }

  const sampleFlex = buildLeadAlertFlexMessage({
    leadId: "test-alert",
    productName: params.productName?.trim() || "ทดสอบแจ้งเตือน SellScout",
    platform: "facebook",
    groupOrSourceName: "Facebook กลุ่มสาธารณะ (ทดสอบระบบ)",
    contentText:
      "ตัวอย่างการแจ้งเตือน: กำลังตามหาสินค้าที่คุณตั้งเฝ้ารอไว้ พร้อมนัดรับ/โอนครับ",
    intentScore: 92,
    intentSummary:
      "ข้อความทดสอบระบบแจ้งเตือน LINE Flex Message จาก SellScout สำเร็จ",
    postUrl: `${getAppBaseUrl()}/dashboard/leads`,
    defaultReply:
      "สวัสดีครับ ขออนุญาตแนะนำสินค้าตามที่กำลังมองหาครับ สอบถามรายละเอียดเพิ่มเติมได้เลยนะครับ",
  });

  let sentCount = 0;
  let lastError: string | undefined;

  for (const recipientId of recipients) {
    const res = await pushLineFlexMessage({
      to: recipientId,
      message: sampleFlex,
      channelAccessToken: token,
      fetchFn: params.fetchFn,
    });
    if (res.ok) {
      sentCount++;
    } else if (res.error) {
      lastError = res.error;
    }
  }

  return {
    qualifiedCount: 1,
    sentCount,
    recipientCount: recipients.length,
    ...(sentCount === 0
      ? { skippedReason: "DELIVERY_FAILED" as const, errorDetail: lastError }
      : {}),
  };
}
