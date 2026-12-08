import { getBuyerIntentTier } from "@sellsquad/ai";

export interface LineHotLeadFlexPayload {
  lineUserId: string;
  productName: string;
  platform: string;
  intentScore: number;
  postSnippet: string;
  suggestedReply: string;
  postUrl: string;
}

/**
 * Sends a rich LINE OA Flex Message alert when SellSquad discovers a high-intent buyer post.
 */
export async function pushLineHotLeadFlexAlert(
  payload: LineHotLeadFlexPayload,
): Promise<{ sent: boolean }> {
  const tier = getBuyerIntentTier(payload.intentScore);
  const token = process.env.LINE_MESSAGING_CHANNEL_ACCESS_TOKEN;
  if (!token) {
    console.log(
      `[LINE Preview] Hot Lead (โอกาสซื้อ: ${tier.labelTh}) -> ${payload.lineUserId}: ${payload.postSnippet.slice(0, 60)}`,
    );
    return { sent: false };
  }

  const response = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      to: payload.lineUserId,
      messages: [
        {
          type: "flex",
          altText: `🔥 SellScout พบลูกค้าพร้อมซื้อ (โอกาสซื้อ: ${tier.labelTh}) สำหรับ ${payload.productName}`,
          contents: {
            type: "bubble",
            body: {
              type: "box",
              layout: "vertical",
              spacing: "sm",
              contents: [
                {
                  type: "text",
                  text: `⚡ โอกาสซื้อ: ${tier.labelTh} · ${payload.platform}`,
                  weight: "bold",
                  color: "#059669",
                  size: "xs",
                },
                {
                  type: "text",
                  text: payload.productName,
                  weight: "bold",
                  size: "md",
                  wrap: true,
                },
                {
                  type: "text",
                  text: payload.postSnippet.slice(0, 180),
                  size: "sm",
                  color: "#334155",
                  wrap: true,
                },
                {
                  type: "separator",
                  margin: "md",
                },
                {
                  type: "text",
                  text: `ร่างป้ายยา: ${payload.suggestedReply.slice(0, 160)}`,
                  size: "xs",
                  color: "#0284C7",
                  wrap: true,
                  margin: "md",
                },
              ],
            },
            footer: {
              type: "box",
              layout: "vertical",
              contents: [
                {
                  type: "button",
                  style: "primary",
                  color: "#0EA5E9",
                  action: {
                    type: "uri",
                    label: "เปิดโพสต์ไปวางคำตอบ",
                    uri: payload.postUrl,
                  },
                },
              ],
            },
          },
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`LINE Messaging API error: HTTP ${response.status}`);
  }

  return { sent: true };
}
