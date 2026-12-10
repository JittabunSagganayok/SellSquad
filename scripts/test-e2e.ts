import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { resolve } from "node:path";
import { chromium, type Browser } from "playwright";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3005";

async function isServerReady(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    return res.status < 500;
  } catch {
    return false;
  }
}

async function ensureDevServer(): Promise<ChildProcess | null> {
  if (await isServerReady(BASE_URL)) {
    console.log(`ℹ️ Using running SellScout web server at ${BASE_URL}`);
    return null;
  }

  console.log(`⏳ Starting temporary Next.js server at ${BASE_URL}...`);
  const webDir = resolve(process.cwd(), "../web");
  const child = spawn("npx", ["--yes", "next", "dev", "--port", "3005"], {
    cwd: webDir,
    shell: true,
    stdio: "ignore",
  });

  for (let i = 0; i < 40; i++) {
    if (await isServerReady(BASE_URL)) {
      console.log(`✓ Dev server ready at ${BASE_URL}`);
      return child;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  child.kill();
  throw new Error(`Timed out waiting for ${BASE_URL}`);
}

async function launchTestBrowser(): Promise<Browser> {
  try {
    return await chromium.launch({ headless: true, channel: "chrome" });
  } catch {
    return await chromium.launch({ headless: true });
  }
}

let passedCount = 0;
let failedCount = 0;

async function runCase(id: string, name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passedCount++;
    console.log(`  ✅ [${id}] ${name}`);
  } catch (err) {
    failedCount++;
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  ❌ [${id}] ${name}\n     ↳ ${msg}`);
  }
}

async function main() {
  console.log("\n🌐 SellScout Automated Live API & Playwright E2E Suite\n");
  const spawnedServer = await ensureDevServer();
  let browser: Browser | null = null;

  try {
    // -----------------------------------------------------------------------
    // Part A: Live HTTP API, Quota & Data-Leak Security Tests (TC-PLG / BILL)
    // -----------------------------------------------------------------------
    console.log("🔌 Part A: Live HTTP API, Auth Gate, 3-Scan Quota & Paywall Security");

    await runCase(
      "TC-PLG-01",
      "บล็อกผู้เยี่ยมชมที่ยังไม่สมัครสมาชิกเมื่อยิง POST /api/trial-scan (HTTP 401)",
      async () => {
        const res = await fetch(`${BASE_URL}/api/trial-scan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: "Rolex Submariner" }),
        });
        assert.equal(res.status, 401);
        const json = (await res.json()) as { code?: string };
        assert.equal(json.code, "AUTH_REQUIRED");
      },
    );

    await runCase(
      "TC-AUTH-04B",
      "ปฏิเสธคุกกี้ปลอมแปลงที่ส่งมากับ Header (HTTP 401)",
      async () => {
        const res = await fetch(`${BASE_URL}/api/trial-scan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: "sellscout_member=eyJtZW1iZXJJZCI6ImhhY2tlciJ9.invalidsig",
          },
          body: JSON.stringify({ query: "Rolex Submariner" }),
        });
        assert.equal(res.status, 401);
      },
    );

    // Create a unique isolated test member session
    const uniqueContact = `qa_e2e_${Date.now()}@line.local`;
    let memberCookieHeader = "";

    await runCase(
      "TC-PLG-02",
      "ออกคุกกี้สมาชิก HttpOnly และปฏิเสธคำค้นหาสั้นเกินไป (< 2 ตัวอักษร -> HTTP 400)",
      async () => {
        const loginRes = await fetch(`${BASE_URL}/api/member/session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "line",
            name: "QA Runner",
            contact: uniqueContact,
          }),
        });
        assert.equal(loginRes.status, 200);
        const setCookie = loginRes.headers.get("set-cookie") ?? "";
        assert.ok(
          setCookie.includes("sellscout_member=") &&
            setCookie.toLowerCase().includes("httponly"),
        );
        memberCookieHeader = setCookie.split(";")[0]!;

        const shortRes = await fetch(`${BASE_URL}/api/trial-scan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: memberCookieHeader,
          },
          body: JSON.stringify({ query: "x" }),
        });
        assert.equal(shortRes.status, 400);
      },
    );

    await runCase(
      "TC-PLG-03 & TC-PLG-05",
      "สแกนครั้งที่ 1–3 หักโควตา (2 -> 1 -> 0) และไม่มี URL หลุดในรายการเบลอ (lockedLeads)",
      async () => {
        for (const expectedRemaining of [2, 1, 0]) {
          const res = await fetch(`${BASE_URL}/api/trial-scan`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: memberCookieHeader,
            },
            body: JSON.stringify({ query: "ขาย Civic FE มือสอง" }),
          });
          assert.equal(res.status, 200);
          const data = (await res.json()) as {
            ok: boolean;
            scansRemaining: number;
            canDraftReplies?: boolean;
            unlockedLeads: Array<{
              postUrl?: string;
              suggestedReply?: string | null;
            }>;
            lockedLeads: Array<Record<string, unknown>>;
          };
          assert.equal(data.ok, true);
          assert.equal(data.scansRemaining, expectedRemaining);
          assert.equal(data.canDraftReplies, false);
          assert.equal(data.unlockedLeads.length, 2);
          assert.ok(data.unlockedLeads[0]?.postUrl);
          assert.equal(data.unlockedLeads[0]?.suggestedReply, null);
          assert.ok(data.lockedLeads.length >= 3);
          for (const locked of data.lockedLeads) {
            assert.equal(
              "postUrl" in locked,
              false,
              "Locked lead must NEVER leak postUrl in JSON!",
            );
          }
        }
      },
    );

    await runCase(
      "TC-PLG-04 & TC-AUTH-05B",
      "สแกนครั้งที่ 4 ติด Paywall (HTTP 402 QUOTA_EXHAUSTED) แม้ล็อกอินใหม่ด้วยบัญชีเดิม",
      async () => {
        const fourth = await fetch(`${BASE_URL}/api/trial-scan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: memberCookieHeader,
          },
          body: JSON.stringify({ query: "ขาย Civic FE มือสอง" }),
        });
        assert.equal(fourth.status, 402);

        // Re-login with same contact and verify quota is STILL 0
        const relogin = await fetch(`${BASE_URL}/api/member/session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: "line",
            name: "QA Runner",
            contact: uniqueContact,
          }),
        });
        const newCookie = (relogin.headers.get("set-cookie") ?? "").split(";")[0]!;
        const retry = await fetch(`${BASE_URL}/api/trial-scan`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: newCookie,
          },
          body: JSON.stringify({ query: "ขาย Civic FE มือสอง" }),
        });
        assert.equal(retry.status, 402);
      },
    );

    await runCase(
      "TC-BILL-05",
      "POST /api/billing/checkout จัดการคำขอแพ็กเกจ 199฿ / 990฿ อย่างปลอดภัยไม่แครช 500",
      async () => {
        const res = await fetch(`${BASE_URL}/api/billing/checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "subscription", tier: "personal" }),
        });
        assert.ok(res.status === 200 || res.status === 400);
      },
    );

    await runCase(
      "TC-LINE-02",
      "GET /api/notifications/line กั้นผู้เยี่ยมชม (401) และคืนสถานะการเชื่อมต่อ LINE OA สำหรับสมาชิก (200)",
      async () => {
        const unauth = await fetch(`${BASE_URL}/api/notifications/line`);
        assert.equal(unauth.status, 401);

        const authed = await fetch(`${BASE_URL}/api/notifications/line`, {
          headers: { Cookie: memberCookieHeader },
        });
        assert.equal(authed.status, 200);
        const body = (await authed.json()) as {
          ok?: boolean;
          canLineAlert?: boolean;
          lineOaAddUrl?: string;
        };
        assert.equal(body.ok, true);
        assert.equal(body.canLineAlert, false);
        assert.ok(body.lineOaAddUrl?.startsWith("https://"));
      },
    );

    // -----------------------------------------------------------------------
    // Part B: Playwright Headless Browser UI Flows (TC-UI-01 .. TC-UI-05)
    // -----------------------------------------------------------------------
    console.log("\n🎭 Part B: Playwright Real Browser E2E Flows");
    browser = await launchTestBrowser();
    const context = await browser.newContext({
      viewport: { width: 1366, height: 900 },
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await runCase(
      "TC-UI-01",
      "โหลดหน้าแรก SellScout + รูป Mascot ชิบะคมชัด + คลิกสลับการ์ดสัญญาณลูกค้า 1/3 -> 2/3",
      async () => {
        await page.goto(BASE_URL, { waitUntil: "networkidle" });
        await page.locator("header").getByText("SellScout").waitFor();

        const mascotLoaded = await page
          .locator('img[alt="SellScout Mascot"]')
          .first()
          .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 50);
        assert.equal(mascotLoaded, true);

        await page.getByText("1/3 · คลิกดูถัดไป").click();
        await page.getByText("2/3 · คลิกดูถัดไป").waitFor({ timeout: 4000 });
      },
    );

    await runCase(
      "TC-UI-02",
      "ผู้เยี่ยมชมกด 'ทดลองสแกนหาคนซื้อฟรี' จะติดหน้าต่างบังคับสมัครสมาชิกก่อนเสมอ",
      async () => {
        await page
          .getByRole("button", { name: /ทดลองสแกนหาคนซื้อฟรี/ })
          .click();
        await page
          .getByText(/สมัครสมาชิกฟรีเพื่อดูผลสแกน/)
          .waitFor({ timeout: 4000 });
      },
    );

    await runCase(
      "TC-UI-03",
      "สมาชิกทดลองค้นหาฟรีเห็นโพสต์ปลดล็อก 2 ใบ (ตัดการสร้างคำตอบ AI) + การ์ดเบลอชวนอัปเกรด ฿199 / ฿590",
      async () => {
        const uiEmail = `ui_qa_${Date.now()}@sellscout.test`;
        await page.evaluate(async (contact) => {
          await fetch("/api/member/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: "line",
              name: "คุณภูมิ QA",
              contact,
            }),
          });
        }, uiEmail);

        // Reload page so FreeLiveScanPlayground picks up the new HttpOnly member session cookie
        await page.reload({ waitUntil: "networkidle" });
        await page.getByText(/คุณภูมิ QA/).first().waitFor({ timeout: 5000 });

        await page
          .locator("#try-scan")
          .getByRole("button", { name: /ทดลองสแกนหาคนซื้อฟรี/ })
          .click();

        await page
          .getByText(/AI ร่างตอบคอมเมนต์ \+ แจ้งเตือน LINE เปิดให้ใน/)
          .first()
          .waitFor({ timeout: 30000 });

        const copyBtns = await page
          .getByRole("button", { name: "คัดลอกคำตอบ" })
          .count();
        assert.equal(copyBtns, 0);

        await page
          .getByRole("link", { name: /เริ่มใช้งาน ฿199 \/ ฿590/ })
          .waitFor({ timeout: 5000 });
      },
    );

    await runCase(
      "TC-UI-04",
      "ตารางราคาแสดงครบทั้ง ฿0, ฿199 / 30 วัน, ฿590 / เดือน, ฿1,990 / เดือน ทั้งหน้าแรกและหน้า Billing",
      async () => {
        const bodyText = await page.locator("#pricing").innerText();
        assert.ok(bodyText.includes("฿0"));
        assert.ok(bodyText.includes("฿199"));
        assert.ok(bodyText.includes("฿590"));
        assert.ok(bodyText.includes("฿1,990"));

        await page.goto(`${BASE_URL}/dashboard/billing`, {
          waitUntil: "networkidle",
        });
        const billingText = await page.locator("main").innerText();
        assert.ok(billingText.includes("฿199"));
        assert.ok(billingText.includes("฿590"));
        assert.ok(billingText.includes("฿1,990"));
      },
    );

    await runCase(
      "TC-UI-05",
      "เมนูแยก 'ขายในนามบุคคล' (พร้อมตัวกรองการค้นหาเพิ่มเติม) และ 'ขายในนามเพจ / ร้านค้า' ทำงานสมบูรณ์ไร้ Runtime Error",
      async () => {
        await page.goto(`${BASE_URL}/dashboard/quick-sell`, {
          waitUntil: "networkidle",
        });
        await page.locator("aside").getByText("ขายในนามบุคคล").waitFor();
        await page.locator("aside").getByText("ขายในนามเพจ / ร้านค้า").waitFor();

        // Expand optional search filter drawer on Individual Seller page
        await page
          .getByRole("button", { name: /ตัวเลือกกรองการค้นหาเพิ่มเติม/ })
          .click();
        await page
          .getByText(/ลิงก์กลุ่ม Facebook ที่ต้องการเฝ้ารอเป็นพิเศษ \(\*เฉพาะกลุ่มเปิดสาธารณะเท่านั้น\)/)
          .waitFor({ timeout: 4000 });

        for (const path of [
          "/dashboard",
          "/dashboard/campaigns/new",
          "/dashboard/leads",
          "/dashboard/video-studio",
        ]) {
          const resp = await page.goto(`${BASE_URL}${path}`, {
            waitUntil: "networkidle",
          });
          assert.equal(resp?.status(), 200, `Expected 200 on ${path}`);
        }
        await page.getByText(/เร็วๆ นี้/).first().waitFor({ timeout: 4000 });
        assert.equal(
          pageErrors.length,
          0,
          `Unexpected page errors: ${pageErrors.join("; ")}`,
        );
      },
    );

    await runCase(
      "TC-UI-06",
      "US/EU English Mode (?lang=en / EN toggle): แสดงหน้าเว็บภาษาอังกฤษและราคา USD ($0, $6, $19, $59) ครบถ้วน",
      async () => {
        await page.goto(`${BASE_URL}/?lang=en`, { waitUntil: "networkidle" });
        await page
          .getByText("Find Ready-to-Buy Leads on")
          .waitFor({ timeout: 5000 });
        const enPricing = await page.locator("#pricing").innerText();
        assert.ok(enPricing.includes("$0"));
        assert.ok(enPricing.includes("$6"));
        assert.ok(enPricing.includes("$19"));
        assert.ok(enPricing.includes("$59"));

        await page.goto(`${BASE_URL}/dashboard/billing`, {
          waitUntil: "networkidle",
        });
        const enBilling = await page.locator("main").innerText();
        assert.ok(enBilling.includes("Plans & Billing"));
        assert.ok(enBilling.includes("$6"));
        assert.ok(enBilling.includes("$19"));
        assert.ok(enBilling.includes("$59"));

        // Zero-Thai audit across every route (member display name is user data, excluded)
        const thaiRe = /[\u0E00-\u0E7F]+/g;
        const leaks: string[] = [];
        for (const path of [
          "/?lang=en",
          "/login",
          "/dashboard",
          "/dashboard/quick-sell",
          "/dashboard/campaigns/new",
          "/dashboard/leads",
          "/dashboard/billing",
          "/dashboard/video-studio",
        ]) {
          await page.goto(`${BASE_URL}${path}`, { waitUntil: "networkidle" });
          if (path === "/dashboard/quick-sell") {
            await page
              .getByRole("button", { name: /Optional Search Filters/i })
              .click()
              .catch(() => {});
          }
          const text = (await page.locator("body").innerText()).replace(
            /คุณภูมิ QA/g,
            "",
          ).replace(/(^|\s)ค(\s|$)/g, " "); // avatar initial of Thai test member name
          const found = text.match(thaiRe);
          if (found) leaks.push(`${path}: ${[...new Set(found)].slice(0, 8).join(" | ")}`);
        }
        assert.equal(leaks.length, 0, `Thai leaked in EN mode:\n${leaks.join("\n")}`);

        // Switch back to Thai cleanly
        await page.goto(`${BASE_URL}/?lang=th`, { waitUntil: "networkidle" });
      },
    );
  } finally {
    if (browser) await browser.close();
    if (spawnedServer) spawnedServer.kill();
  }

  console.log(
    `\n📊 Summary: ${passedCount}/${passedCount + failedCount} API & E2E tests passed.`,
  );
  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
