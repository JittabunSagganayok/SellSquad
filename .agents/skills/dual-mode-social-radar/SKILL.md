---
name: dual-mode-social-radar
description: >-
  Runbook and Cloud deployment guide for SellSquad's zero-paid-key Dual-Mode Social Radar
  combining OpenSERP (default zero-login wide social search) and Crawlee + Playwright
  (optional deep Facebook group live feed crawler). Use when modifying, testing, or
  deploying SellSquad's social scraping pipeline to Cloud (Railway, Fly.io, Docker, VPS).
---

# SellSquad Dual-Mode Social Radar (Local & Cloud Runbook)

## Overview

SellSquad discovers high-intent Thai social media buyers using a 2-tier open-source architecture in `SellSquad/apps/worker/src/scraper.ts`:

1. **Tier 1 — Wide Social Radar (Default, Zero Login):**
   - Powered by `karust/openserp`.
   - Appends Thai buyer-intent hints (`แนะนำหน่อย OR ตัวไหนดี`) and queries `facebook.com/groups`, `pantip.com`, etc.
   - Local binary: `SellSquad/references/bin/openserp/openserp.exe` (note: on Windows paths containing Thai characters, extract archives using relative paths after `Set-Location`).
   - Cloud mode: Set `OPENSERP_URL="http://openserp:7070"` pointing to the `karust/openserp` container.

2. **Tier 2 — Deep Facebook Group Crawler (Optional, when `targetGroupUrls` is provided):**
   - Powered by `apify/crawlee` (`PlaywrightCrawler`) + `playwright`.
   - Enables `browserPoolOptions: { useFingerprints: true }` and `Configuration({ persistStorage: false })` for stateless Cloud workers.
   - Automatically closes Facebook's login wall modal (`div[aria-label="Close"], div[aria-label="ปิด"]`) on public groups, scrolls 3–5 times with human-paced delays, and extracts post text + permalink from `div[data-ad-preview="message"]`, `div[data-ad-comet-preview="message"]`, and `div[role="article"]`.
   - For private groups or heavier pagination on Cloud, pass `storageStatePath` (or load encrypted cookies from `scraper_sessions` table) plus `ProxyConfiguration` in Crawlee.

## Cloud Deployment Checklist

1. **OpenSERP Service (`docker-compose.yml` / Railway Service 1):**
   - Image: `karust/openserp:latest` (note: OpenSERP browser mode requires Chromium inside its container or headless browser image; use the image with bundled Chromium or mount Chromium).
   - Command: `serve -a 0.0.0.0 -p 7070`
   - Expose internal port `7070` only on private network (`OPENSERP_URL=http://openserp:7070`).

2. **SellSquad Worker Service (`SellSquad/apps/worker/Dockerfile` / Railway Service 2):**
   - Base image MUST be `mcr.microsoft.com/playwright:v1.51.0-noble` (includes all Linux Chromium system libraries required by Crawlee's `PlaywrightCrawler`).
   - In Cloud Linux containers where Google Chrome stable isn't installed separately, omit `channel: "chrome"` (or set `PLAYWRIGHT_CHANNEL` env var) so Playwright uses its bundled Chromium binary seamlessly.
   - Set memory limit >= `1.5 GB` RAM per worker replica when running headless Chromium.

## Validation Commands

From `C:\Users\jitab\เดสก์ท็อป\Note iphone\SellSquad`:
- Offline stage-1/stage-2 test: `npx pnpm@10 test:radar`
- Live dual-engine test: `npx pnpm@10 test:radar:live "ครีมกันแดด, ผิวแพ้ง่าย" -- --group "https://www.facebook.com/groups/3851917204855077"`
