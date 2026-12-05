# SellSquad — Project Rules & Architecture Memory

## 1. Dual-Mode Social Radar Architecture (Zero Paid Scraper Keys)

Always preserve the 2-tier social post discovery architecture in `@sellsquad/worker` (`apps/worker/src/scraper.ts`):

1. **Tier 1 (Default for ALL customer campaigns — Zero Social Login):**
   - Uses **OpenSERP** (`karust/openserp`) to search wide public social posts (`facebook.com/groups`, `pantip.com`, `reddit.com`) without requiring any social media account login or paid SERP API key.
   - **Local Windows Dev:** Automatically executes `references/bin/openserp/openserp.exe search duckduckgo ... --leakless`.
   - **Cloud Production:** Connects over HTTP to the internal `openserp` container via `OPENSERP_URL="http://openserp:7070"` (`openserp serve -a 0.0.0.0 -p 7070`).
2. **Tier 2 (Optional Deep Group Mode — Triggered when `campaign.targetGroupUrls` has URLs):**
   - Uses **Crawlee + Playwright** (`PlaywrightCrawler` with `browserPoolOptions: { useFingerprints: true }`) to open target Facebook Group URLs directly, dismiss unauthenticated login modals (`div[aria-label="Close"]` / `div[aria-label="ปิด"]`), scroll the feed at human pace, and extract live posts (`div[data-ad-preview="message"]`, `div[data-ad-comet-preview="message"]`, `div[role="article"]`).
   - Supports injecting rotated session cookies (`storageState`) and residential proxies on Cloud without touching the customer's personal Facebook account.

## 2. 2-Stage Cost-Controlled Filtering (`@sellsquad/ai`)

- **Stage 1 (`passesStageOneFilter`):** Always filter out negative keywords and Thai seller spam patterns (`พร้อมส่ง`, `#มีปลายทาง`, `เก็บปลายทาง`, `\d{2,5}.-`, `รับตัวแทน`, Shopee/TikTok affiliate links) BEFORE calling any LLM API.
- **Stage 2 (`scoreSocialPostAndDraftReplies`):** Score buyer intent (`0-100`) and draft 3 natural Thai reply tones (`user_review`, `expert_guru`, `polite_admin`) with Gemini 2.5 Flash.

## 3. MVP 1 vs MVP 2 Scope Boundaries

- **MVP 1 (Current Active Scope — Pure Social Radar + Official Auto-Comment & Auto-Inbox):**
  - Focus strictly on:
    1. **Dual-Mode Social Radar** (`OpenSERP` default + `Crawlee` optional FB group) + **LINE OA Hot Lead Alerts**
    2. **AI Comment Replies & 24/7 Auto-Inbox Sales Closer** using **ONLY the customer's Official Brand / Page / Shop Account** (Meta Graph API + LINE Messaging API).
    3. **Database + Stripe Thailand Subscription Billing** & Cloud Deployment.
  - Do NOT build external AI UGC video rendering pipelines or seeded "หน้าม้า" accounts in MVP 1.
- **MVP 2 Backlog (Deferred Post-MVP 1 Launch):**
  1. **Arcads-Style AI UGC Video Ad Studio** (Thai TTS + Lip-sync / Product-in-Hand video rendering + FFmpeg Thai subtitles/watermarks + Cloudflare R2 video delivery + Credit Top-up packs).
  2. **System-Managed Seeded / Warmed-up Account Pool ("บัญชีม้า")**, paired mandatory with **Anti-Collision & Anti-Clone Guards** (Fair-Share Routing cap 2–3 workspaces/post, 20–45 min staggered jitter delay, and distinct writing archetypes).

## 4. Useful Verification Commands

- Run all package typechecks: `npx pnpm@10 typecheck`
- Offline radar filter & scoring simulation: `npx pnpm@10 test:radar`
- Live OpenSERP + optional Crawlee group test: `npx pnpm@10 test:radar:live "เซรั่ม, ลดรอยสิว" -- --group "https://www.facebook.com/groups/3851917204855077"`

## 5. Cross-Machine Git & SpecStory Chat Sync

- Full conversation history (SpecStory + Antigravity Desktop Markdown transcripts, scrubbed of secrets and machine usernames) is synced in `.specstory/history/*.md`.
- When starting work on a new machine, run `npx --yes pnpm@10 sync:load` and inspect the latest file in `.specstory/history/` if additional historical context is needed.
- Before switching machines, run `npx --yes pnpm@10 sync:save "commit message"` (which automatically runs `npx --yes pnpm@10 chat:export`, encrypts `.env` -> `.env.encrypted`, commits, and pushes to `origin/main`).
