/**
 * Injects an isolated Shadow DOM floating SellSquad Copilot button on
 * Facebook, X, LinkedIn, and Reddit so users can 1-click generate & paste
 * context-aware Thai replies safely using their own browser session.
 */
function mountSellSquadCopilotWidget() {
  if (document.getElementById("sellsquad-copilot-host")) return;

  const host = document.createElement("div");
  host.id = "sellsquad-copilot-host";
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: "open" });
  const wrapper = document.createElement("div");
  wrapper.innerHTML = `
    <style>
      .ssq-fab {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 2147483647;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 10px 16px;
        border-radius: 999px;
        border: none;
        background: linear-gradient(135deg, #0ea5e9, #4f46e5);
        color: #fff;
        font-family: system-ui, sans-serif;
        font-size: 13px;
        font-weight: 700;
        box-shadow: 0 10px 25px rgba(14, 165, 233, 0.35);
        cursor: pointer;
      }
      .ssq-toast {
        position: fixed;
        right: 20px;
        bottom: 70px;
        z-index: 2147483647;
        max-width: 340px;
        padding: 12px 14px;
        border-radius: 14px;
        background: #0f172a;
        color: #f8fafc;
        font-family: system-ui, sans-serif;
        font-size: 12px;
        line-height: 1.5;
        box-shadow: 0 12px 30px rgba(15, 23, 42, 0.35);
        display: none;
      }
    </style>
    <div class="ssq-toast" id="ssqToast"></div>
    <button class="ssq-fab" id="ssqBtn" type="button">🕵️ SellScout ช่วยตอบโพสต์นี้</button>
  `;

  shadow.appendChild(wrapper);

  const btn = shadow.getElementById("ssqBtn") as HTMLButtonElement;
  const toast = shadow.getElementById("ssqToast") as HTMLDivElement;

  function showToast(msg: string) {
    toast.textContent = msg;
    toast.style.display = "block";
    setTimeout(() => {
      toast.style.display = "none";
    }, 5000);
  }

  btn.addEventListener("click", () => {
    const selectedText = window.getSelection()?.toString().trim();
    const articleText =
      document.querySelector("article")?.textContent?.trim().slice(0, 600) ??
      document.body.innerText.slice(0, 600);
    const postText = selectedText || articleText;

    btn.textContent = "⏳ AI กำลังร่างคำตอบ...";
    chrome.runtime.sendMessage(
      { type: "SELLSQUAD_DRAFT_REPLY", postText },
      (res?: { ok?: boolean; replyText?: string; error?: string }) => {
        btn.textContent = "🕵️ SellScout ช่วยตอบโพสต์นี้";
        if (!res?.ok || !res.replyText) {
          showToast(res?.error ?? "กรุณาเปิดเซิร์ฟเวอร์ SellScout ก่อนใช้งาน");
          return;
        }

        void navigator.clipboard.writeText(res.replyText);
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          (active.isContentEditable ||
            active.tagName === "TEXTAREA" ||
            active.tagName === "INPUT")
        ) {
          document.execCommand("insertText", false, res.replyText);
        }
        showToast(`คัดลอกคำตอบพร้อมวางแล้ว: "${res.replyText.slice(0, 90)}..."`);
      },
    );
  });
}

mountSellSquadCopilotWidget();
