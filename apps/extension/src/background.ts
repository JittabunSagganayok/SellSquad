interface DraftRequestMessage {
  type: "SELLSQUAD_DRAFT_REPLY";
  postText: string;
}

chrome.runtime.onMessage.addListener(
  (message: DraftRequestMessage, _sender, sendResponse) => {
    if (message.type !== "SELLSQUAD_DRAFT_REPLY") return false;

    void (async () => {
      try {
        const stored = await chrome.storage.sync.get([
          "apiUrl",
          "productName",
          "uspHighlights",
          "tone",
        ]);

        const apiUrl = String(stored.apiUrl || "http://localhost:3000").replace(
          /\/$/,
          "",
        );
        const tone = (stored.tone || "user_review") as
          | "user_review"
          | "expert_guru"
          | "polite_admin";

        const res = await fetch(`${apiUrl}/api/copilot/draft`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "social_reply",
            postText: message.postText,
            productName: stored.productName || "สินค้าแนะนำจากร้านเรา",
            uspHighlights:
              stored.uspHighlights || "เห็นผลจริง คุ้มราคา ผิวแพ้ง่ายใช้ได้",
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          drafts?: Record<string, string>;
          error?: string;
        };

        if (!data.ok || !data.drafts) {
          sendResponse({
            ok: false,
            error: data.error ?? "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ SellSquad",
          });
          return;
        }

        sendResponse({
          ok: true,
          replyText: data.drafts[tone] ?? data.drafts.user_review,
          allDrafts: data.drafts,
        });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : "Network error",
        });
      }
    })();

    return true;
  },
);
