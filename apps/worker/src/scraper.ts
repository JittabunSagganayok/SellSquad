import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { Configuration, PlaywrightCrawler } from "crawlee";
import type { Cookie } from "playwright";

const execFileAsync = promisify(execFile);

export interface ScrapedSocialPost {
  platform: "facebook" | "pantip" | "reddit";
  postUrl: string;
  title: string;
  contentText: string;
  authorOrSource: string;
  publishedHint?: string;
  engineUsed: string;
}

interface OpenSerpResultItem {
  type?: string;
  title?: string;
  url?: string;
  snippet?: string;
  domain?: string;
}

interface OpenSerpJsonOutput {
  results?: OpenSerpResultItem[];
}

function resolveLocalOpenSerpBinary(): string | null {
  const candidates = [
    process.env.OPENSERP_BIN_PATH,
    resolve(process.cwd(), "../../references/bin/openserp/openserp.exe"),
    resolve(process.cwd(), "references/bin/openserp/openserp.exe"),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * TIER 1 (DEFAULT — ZERO SOCIAL LOGIN, ZERO API KEY):
 * Wide Social Discovery across Facebook Public Groups/Posts & Pantip using OpenSERP.
 * Supports both OpenSERP HTTP Server (Docker/Cloud) and direct local openserp.exe CLI.
 */
export async function fetchWideSocialPostsViaOpenSerp(params: {
  keywords: string[];
  sites?: Array<"facebook.com/groups" | "facebook.com" | "pantip.com">;
  limitPerSite?: number;
}): Promise<ScrapedSocialPost[]> {
  const sites = params.sites ?? ["facebook.com/groups", "pantip.com"];
  const limit = params.limitPerSite ?? 6;
  const baseKeywords = params.keywords.join(" ");
  // Add Thai buyer-intent hint words so SERP prioritizes real questions over brand ads
  const buyerQuery = `${baseKeywords} แนะนำหน่อย OR ตัวไหนดี`;

  const openSerpServerUrl = process.env.OPENSERP_URL?.trim();
  const localBin = resolveLocalOpenSerpBinary();

  const collected: ScrapedSocialPost[] = [];
  const seenUrls = new Set<string>();

  for (const site of sites) {
    let items: OpenSerpResultItem[] = [];

    if (openSerpServerUrl) {
      const endpoint = `${openSerpServerUrl.replace(/\/$/, "")}/duckduckgo/search?text=${encodeURIComponent(`site:${site} ${buyerQuery}`)}&limit=${limit}`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const json = (await res.json()) as
          | OpenSerpJsonOutput
          | OpenSerpResultItem[];
        items = Array.isArray(json) ? json : (json.results ?? []);
      }
    } else if (localBin) {
      const { stdout } = await execFileAsync(
        localBin,
        [
          "search",
          "duckduckgo",
          buyerQuery,
          "--site",
          site,
          "--limit",
          String(limit),
          "--leakless",
        ],
        { maxBuffer: 10 * 1024 * 1024, timeout: 45000 },
      );
      const parsed = JSON.parse(stdout) as OpenSerpJsonOutput;
      items = parsed.results ?? [];
    } else {
      throw new Error(
        "ไม่พบ OpenSERP (กรุณาตั้งค่า OPENSERP_URL หรือวาง openserp.exe ไว้ที่ references/bin/openserp/)",
      );
    }

    for (const item of items) {
      if (item.type === "ad") continue;
      const url = item.url?.trim();
      if (!url || seenUrls.has(url)) continue;
      if (!url.includes("facebook.com") && !url.includes("pantip.com")) {
        continue;
      }
      seenUrls.add(url);

      const platform: ScrapedSocialPost["platform"] = site.includes("pantip")
        ? "pantip"
        : "facebook";

      collected.push({
        platform,
        postUrl: url,
        title: item.title ?? "",
        contentText: `${item.title ?? ""} — ${item.snippet ?? ""}`.trim(),
        authorOrSource:
          platform === "pantip"
            ? "Pantip กระทู้ถาม-ตอบ"
            : "Facebook กลุ่มสาธารณะ",
        engineUsed: "OpenSERP (Zero-Login Default)",
      });
    }
  }

  return collected;
}

/**
 * TIER 2 (OPTIONAL — WHEN CUSTOMER SUPPLIES FACEBOOK GROUP URLS):
 * Deep Facebook Group Live Feed Crawler built on Open-Source Apify Crawlee + Playwright
 * with browser fingerprint rotation and optional saved session cookies (storageState.json).
 */
export async function fetchDeepFacebookGroupViaCrawlee(params: {
  groupUrls: string[];
  maxPostsPerGroup?: number;
  storageStatePath?: string;
}): Promise<ScrapedSocialPost[]> {
  const maxPosts = params.maxPostsPerGroup ?? 8;
  const extracted: ScrapedSocialPost[] = [];
  const seenText = new Set<string>();

  const config = new Configuration({
    persistStorage: false,
  });

  const crawler = new PlaywrightCrawler(
    {
      headless: true,
      maxRequestsPerCrawl: params.groupUrls.length,
      browserPoolOptions: {
        useFingerprints: true,
      },
      launchContext: {
        launchOptions: process.env.PLAYWRIGHT_USE_BUNDLED_CHROMIUM
          ? {}
          : { channel: "chrome" },
      },
      async requestHandler({ page, request }) {
        if (params.storageStatePath && existsSync(params.storageStatePath)) {
          const state = JSON.parse(
            readFileSync(params.storageStatePath, "utf8"),
          ) as { cookies?: Cookie[] };
          if (state.cookies && state.cookies.length > 0) {
            await page.context().addCookies(state.cookies);
          }
        }

        await page.goto(request.url, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        await page.waitForTimeout(2500);

        // Dismiss Facebook unauthenticated login modal overlay if shown on public groups
        const closeModalBtn = page.locator('div[aria-label="Close"], div[aria-label="ปิด"]').first();
        if (await closeModalBtn.isVisible().catch(() => false)) {
          await closeModalBtn.click().catch(() => undefined);
        }

        // Human-paced scroll to hydrate feed posts
        for (let i = 0; i < 3; i++) {
          await page.mouse.wheel(0, 1100);
          await page.waitForTimeout(1200);
        }

        const rawPosts = await page.evaluate(() => {
          const results: Array<{ text: string; link: string; author: string }> =
            [];
          const messageNodes = document.querySelectorAll(
            'div[data-ad-preview="message"], div[data-ad-comet-preview="message"], div[role="article"]',
          );

          messageNodes.forEach((node) => {
            const text = (node as HTMLElement).innerText?.trim() ?? "";
            if (text.length < 25) return;
            const article = node.closest('div[role="article"]') ?? node.parentElement;
            const anchor = article?.querySelector(
              'a[href*="/posts/"], a[href*="/permalink/"], a[href*="story_fbid"]',
            ) as HTMLAnchorElement | null;
            const authorEl = article?.querySelector("h2, h3, strong");
            results.push({
              text,
              link: anchor?.href ?? window.location.href,
              author: authorEl?.textContent?.trim() ?? "สมาชิกกลุ่ม Facebook",
            });
          });
          return results;
        });

        for (const post of rawPosts) {
          const key = post.text.slice(0, 80);
          if (seenText.has(key)) continue;
          seenText.add(key);

          extracted.push({
            platform: "facebook",
            postUrl: post.link,
            title: post.text.slice(0, 90),
            contentText: post.text,
            authorOrSource: post.author,
            engineUsed: "Crawlee + Playwright (Deep Group Mode)",
          });

          if (extracted.length >= maxPosts * params.groupUrls.length) break;
        }
      },
    },
    config,
  );

  await crawler.run(params.groupUrls);
  return extracted;
}
