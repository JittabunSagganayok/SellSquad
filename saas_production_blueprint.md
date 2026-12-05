# 🚀 Master Production Blueprint: SellSquad
> **ทีมการตลาดและปิดการขาย AI ประจำธุรกิจคุณ — เรดาร์ดึงลูกค้าจาก Social Media อัตโนมัติ + แอดมิน AI ตอบคอมเมนต์ & ส่ง Inbox Auto 24 ชม. + สตูดิโอสร้างคลิปรีวิวสินค้า AI (สไตล์ Arcads.ai)**
> **Project Path:** `C:\Users\jitab\เดสก์ท็อป\Note iphone\SellSquad`
> **Tech Stack:** Turborepo + pnpm · Next.js 15 (App Router) · PostgreSQL + Drizzle ORM · Redis + BullMQ · OpenSERP / Crawlee + Playwright · Cloudflare R2 · Stripe Thailand · Meta Graph & LINE Messaging API

---

## 1. สรุปคอนเซปต์และจุดยืนแบรนด์ SellSquad (4-in-1 AI Marketing & Sales Squad)

| หมวดหมู่ | ข้อสรุปสถาปัตยกรรมล่าสุด |
| :--- | :--- |
| **แบรนด์ & คอนเซปต์** | **`SellSquad`** — วางจุดยืนเป็น **"ทีมการตลาดและทีมขาย AI 4 ตำแหน่งในเว็บเดียว"** ทำงานบน Cloud อัตโนมัติ 24 ชม. โดยที่ลูกค้าไม่ต้องเปิดคอมพิวเตอร์ทิ้งไว้ |
| **การตั้งค่าแคมเปญสินค้า** | ลูกค้ากรอกฟอร์มละเอียดทีละช่อง (`ICP`, `Keywords`, `Negative Keywords`, `คู่แข่ง`, `จุดขาย USP`, `โทนภาษาไทย`, `คำลงท้าย ครับ/ค่ะ/นะค้า`) + **ช่องตัวเลือกเสริม: ลิงก์กลุ่ม Facebook เป้าหมาย (`target_group_urls`)** |
| **พนักงานคนที่ 1: นักสืบโซเชียล 24 ชม. (Dual-Engine Radar)** | **• โหมดหลัก (Default — ไม่ล็อกอินโซเชียล):** ใช้ **`OpenSERP` / `SearXNG` + `RSSHub`** กวาดหาโพสต์สาธารณะวงกว้างทั่วโซเชียล (`FB`, `Pantip`, `Reddit`, `X`, `TikTok`) ฟรีและปลอดภัย 100%<br>**• โหมดเจาะลึก (Optional — เมื่อลูกค้าระบุลิงก์กลุ่ม FB):** ใช้ **`Crawlee + Playwright`** เลื่อนฟีดดูดโพสต์สดนาทีต่อนาทีในกลุ่มเป้าหมายนั้นโดยเฉพาะ |
| **พนักงานคนที่ 2: แอดมิน AI ตอบคอมเมนต์** | **MVP 1 ใช้เฉพาะบัญชี Official ของลูกค้าเท่านั้น** (วิเคราะห์บริบทด้วย `Gemini 2.5 Flash` ร่างคำตอบสุภาพ/ผู้เชี่ยวชาญในนามแบรนด์จริง โปร่งใส ไม่เสี่ยงแบน · *ส่วนระบบ "บัญชีม้า / Warmed-up Accounts" เก็บไว้ทำใน Phase 2*) |
| **พนักงานคนที่ 3: ระบบส่ง Inbox Auto ปิดการขาย 24 ชม.** | เชื่อมต่อ **Official Meta Graph API (FB Page / IG)** และ **LINE Messaging API Webhooks** — ลูกค้าเม้นต์ *"สนใจ / ขอราคา"* ปุ๊บ ตอบคอมเมนต์ + ทัก **Private Reply เข้า Messenger / IG DM / LINE** ส่งโปรโมชันและลิงก์ชำระเงินปิดการขายทันทีใน 1 วินาที |
| **พนักงานคนที่ 4: ครีเอทีฟทำคลิปขายของ (UGC Video Studio)** | **ยกไปพัฒนาใน MVP 2** *(ใน MVP 1 โฟกัสเรดาร์หาลูกค้า + ตอบเม้นต์ & ส่ง Inbox Auto ให้จบและเปิดขายไวที่สุดก่อน ส่วนโครง UI/DB ของคลิปรีวิว AI เตรียมรอไว้ต่อยอดใน MVP 2)* |
| **Auth, กันปั๊มของฟรี & การเงิน** | **LINE Login** (`bot_prompt=aggressive`) + **SMS OTP เบอร์ไทย** (`trial_fingerprints` กันสมัครซ้ำรับฟรี 1 คลิปติดลายน้ำ) · ชำระเงินผ่าน **Stripe Thailand** (ตัดบัตรรายเดือน + สแกน **QR PromptPay** เติมเครดิตอัตโนมัติ) |

---

## 2. สถาปัตยกรรมเรดาร์ 2 ระดับ (Dual-Mode Social Discovery Plan)

ออกแบบให้ลูกค้าเริ่มต้นใช้งานได้ทันทีแบบไร้รอยต่อ (Zero-Friction Onboarding) และขยายไปเจาะลึกเฉพาะกลุ่มได้เมื่อต้องการ:

```mermaid
flowchart TD
    Camp["ลูกค้าบันทึกแคมเปญสินค้า (Keywords + USP)"] --> ModeCheck{"ลูกค้าระบุลิงก์กลุ่ม FB (target_group_urls) หรือไม่?"}

    ModeCheck -- "1. Default (ทำงานเสมอสำหรับทุกแคมเปญ)" --> WideQ["Queue: wide-serp-radar (ไม่ต้องล็อกอินโซเชียล)"]
    WideQ --> OpenSERP["OpenSERP / SearXNG / RSSHub (+ Serper Fallback)"]
    OpenSERP --> RawPosts["กวาดโพสต์สาธารณะวงกว้าง (FB, Pantip, Reddit, X, TikTok)"]

    ModeCheck -- "2. Optional (มีลิงก์กลุ่ม FB แนบมา)" --> DeepQ["Queue: deep-group-radar (เจาะกลุ่มเป้าหมายสดๆ)"]
    DeepQ --> Crawlee["Crawlee + PlaywrightCrawler (Fingerprint + Managed Session Pool)"]
    Crawlee --> GroupPosts["เลื่อนฟีดดูดโพสต์ใหม่ + กด 'ดูเพิ่มเติม' เอาข้อความเต็ม"]

    RawPosts --> Dedupe["Global Dedupe Cache (social_posts_raw)"]
    GroupPosts --> Dedupe
    Dedupe --> Stage1["Stage 1: ตัวกรองโพสต์แม่ค้า/มือสอง/สแปม (ฟรี 0 บาท)"]
    Stage1 --> Stage2["Stage 2: Gemini 2.5 Flash ให้คะแนน Intent + ร่างคำตอบไทย 3 โทน"]
    Stage2 --> Notify["แจ้งเตือน LINE OA Flex Message & แสดงใน Lead Inbox"]
```

### เปรียบเทียบการทำงานทั้ง 2 โหมดในระบบเดียว

| มิติการทำงาน | โหมดที่ 1: Wide Social Radar *(Default ทุกคน)* | โหมดที่ 2: Deep FB Group Radar *(Optional เมื่อใส่ลิงก์กลุ่ม)* |
| :--- | :--- | :--- |
| **การตั้งค่าฝั่งลูกค้า** | ใส่แค่คำค้นหา (`keywords`) ไม่ต้องล็อกอินโซเชียลใดๆ | วางลิงก์กลุ่ม Facebook ที่ต้องการเฝ้าเป็นพิเศษ 1–10 กลุ่ม |
| **Engine หลักที่ใช้** | **[karust/openserp](https://github.com/karust/openserp)** + **[searxng/searxng](https://github.com/searxng/searxng)** + **[DIYgod/RSSHub](https://github.com/DIYgod/RSSHub)** *(มี `Serper.dev` เป็น Cloud Fallback)* | **[apify/crawlee](https://github.com/apify/crawlee)** (`PlaywrightCrawler` + `useFingerprints: true`) *(มี `Apify Cloud` เป็น Fallback)* |
| **ขอบเขตการค้นหา** | กวาดกว้างทั่วทั้ง Facebook สาธารณะ, Pantip, Reddit, X, TikTok พร้อมกัน | เจาะลึกเฉพาะในกลุ่ม Facebook เป้าหมาย (ดึงได้ทั้งกลุ่มเปิดและกลุ่มที่บัญชีระบบเข้าร่วมแล้ว) |
| **ความสดของโพสต์** | โพสต์สาธารณะที่ติด Index ค้นหา (ระดับชั่วโมง–วัน) | เรียลไทม์ตามลำดับเวลา (`CHRONOLOGICAL` ระดับนาทีต่อนาที) |
| **การจัดการความเสี่ยง** | **ปลอดภัย 100% (Zero Ban Risk)** ไม่ใช้บัญชี Facebook เลย | ใช้ Pool บัญชีสำรองของระบบฝั่ง Server (`scraper_sessions`) + สุ่ม Fingerprint + จำกัดความถี่การเลื่อนฟีดแบบคนจริง ไม่กระทบเฟซบุ๊กส่วนตัวของลูกค้า |

---

## 3. คลัง Open-Source GitHub ที่นำมาใช้พัฒนา SellSquad

### 3.1 โปรเจกต์ที่ Clone เก็บไว้แล้วใน `SellSquad/references/`
| โฟลเดอร์ในเครื่อง | ต้นฉบับ GitHub | การนำมาใช้งานจริงใน SellSquad |
| :--- | :--- | :--- |
| **`references/rea`** | [morluto/rea](https://github.com/morluto/rea) | ใช้แนวทาง Website Observation แกะโครงสร้าง DOM, ระบบสี, ลายตาราง Grid และแอนิเมชันของ `bazzly.ai` มาสร้างหน้าเว็บภาษาไทย |
| **`references/redsignal`** | [ivucicev/redsignal](https://github.com/ivucicev/redsignal) | ต้นแบบระบบ **2-Stage Noise Filter** (กรองคำค้น/คำต้องห้ามก่อนส่งเข้า LLM) ใน `@sellsquad/ai` |
| **`references/RedoraAI`** | [donebyai-team/RedoraAI](https://github.com/donebyai-team/RedoraAI) | ต้นแบบสถาปัตยกรรม Worker Spooler, การจำกัดโควตารายแพ็กเกจ และระบบ Retry งาน |
| **`references/atalaia`** | [mascanho/atalaia](https://github.com/mascanho/atalaia) | ต้นแบบการวิเคราะห์ Buying Intent จากบทสนทนาโซเชียลด้วย Google Gemini |
| **`references/examples`** | [wxt-dev/examples](https://github.com/wxt-dev/examples) | ต้นแบบ Content Script UI แบบแยก Shadow DOM สำหรับผู้ช่วยบนเบราว์เซอร์ |

### 3.2 Open-Source Engines สำหรับระบบเรดาร์ 2 ระดับ (Sprint 2)
| เครื่องมือ Open-Source | ต้นฉบับ GitHub | บทบาทในระบบเรดาร์ |
| :--- | :--- | :--- |
| **OpenSERP** | [karust/openserp](https://github.com/karust/openserp) | **Default Wide Radar Engine:** รันเป็น Microservice พอร์ต `7000` ยิง `/mega/search` ดึงผลลัพธ์จาก Google + Bing + DuckDuckGo พร้อมกันโดยไม่ต้องใช้ API Key |
| **SearXNG** | [searxng/searxng](https://github.com/searxng/searxng) | Meta-search JSON API สำรองสำหรับกระจายโหลดการค้นหาวงกว้างบน Docker Production |
| **RSSHub** | [DIYgod/RSSHub](https://github.com/DIYgod/RSSHub) | แปลงเว็บบอร์ดและโซเชียล (Reddit, X, YouTube, Telegram) เป็น JSON Feed เบาเครื่อง |
| **Crawlee (TypeScript)** | [apify/crawlee](https://github.com/apify/crawlee) | **Optional Deep Group Engine:** ไลบรารีหลักใน `apps/worker` สำหรับรัน `PlaywrightCrawler` พร้อมระบบสุ่ม Browser Fingerprint และจัดการ Proxy/Session Pool |
| **FB Group Scraper Ref** | [thanh2004nguyen/facebook-group-scraper](https://github.com/thanh2004nguyen/facebook-group-scraper) | ต้นแบบ Logic การเลื่อน Infinite Scroll ในกลุ่ม FB, การคลิกปุ่ม *"ดูเพิ่มเติม"* เพื่อดึงข้อความเต็ม และการโหลด `storageState.json` |
| **Crawl4AI** | [unclecode/crawl4ai](https://github.com/unclecode/crawl4ai) | ตัวช่วยแปลงหน้าเว็บที่มีโครงสร้างซับซ้อนให้เป็น Markdown สะอาดประหยัด Token ก่อนส่งเข้า LLM |

---

## 4. UI/UX & Thai Design System (เวอร์ชันอัปเดตล่าสุด)

- **ระบบฟอนต์ไทยทันสมัย:** ใช้ **`Prompt`** สำหรับพาดหัวและ UI หลัก คู่กับ **`Noto Sans Thai`** สำหรับเนื้อหาโพสต์และข้อความแชท (พร้อมระยะบรรทัด `leading-[1.35]` และเส้นโค้ง SVG ใต้คำสำคัญเพื่อไม่ให้ชนสระ/วรรณยุกต์ไทย)
- **พื้นหลังลายตารางสถาปัตยกรรม (`grid-pattern.svg`):** ตาราง SVG คมชัดสไตล์ `bazzly.ai` ซ้อนภายใต้ `isolate` container พร้อมแสง Aurora ฟุ้งด้านหลัง Hero
- **โลโก้ Social Media ทางการครบ 7 แพลตฟอร์ม (`SocialLogos.tsx`):** Facebook, Messenger, Instagram, Official LINE Icon, TikTok, X และ Reddit
- **การ์ดจำลอง UI Facebook สมจริง (`FacebookMockups.tsx`) + Scroll Animation (`ScrollReveal.tsx`):**
  1. โพสต์กลุ่มสาธารณะ Facebook จริง → เส้นไฟเรืองแสงวิ่งลงมายังการ์ดแจ้งเตือน LINE OA
  2. เธรดคอมเมนต์ Facebook จริงพร้อมคำตอบป้ายยาจาก AI และปุ่ม Reaction
  3. คอมเมนต์ใต้โพสต์เพจ → หน้าต่างแชท **Facebook Messenger จริง** ส่งโปรโมชันและปุ่มชำระเงินอัตโนมัติใน 0.8 วินาที

---

## 5. การอัปเดต Database Schema รองรับเรดาร์ 2 ระดับ & Auto-Inbox (`@sellsquad/db`)

เพิ่มเติมคอลัมน์และตารางสำหรับ Sprint 2–3 ต่อจากฐานข้อมูลหลักใน `packages/db`:
1. **อัปเกรดตาราง `campaigns`:**
   - `radar_mode`: `enum ('wide_default', 'wide_plus_groups')` — ค่าเริ่มต้นเป็น `'wide_default'` (ไม่ล็อกอินโซเชียล) และปรับเป็น `'wide_plus_groups'` อัตโนมัติเมื่อมีการใส่ลิงก์กลุ่ม
   - `target_group_urls`: `text[] default '{}'` — เก็บลิงก์กลุ่ม Facebook เฉพาะเจาะจงที่ลูกค้าต้องการให้ Crawlee เข้าไปเลื่อนดูดโพสต์สด
2. **ตาราง `scraper_sessions` *(เฉพาะฝั่ง Admin หลังบ้านสำหรับโหมดเจาะกลุ่ม FB)*:**
   - `id`, `account_label`, `storage_state_encrypted (text)`, `proxy_url`, `health_status (healthy | cooldown | checkpoint)`, `last_used_at` — จัดการ Pool เซสชันสำหรับ Crawlee แบบหมุนเวียนและพักบัญชีอัตโนมัติ
3. **ตาราง `connected_channels` & `inbox_conversations` *(สำหรับระบบ Auto-Comment & Auto-Inbox 24 ชม.)*:**
   - เก็บ Page Access Token ของ Facebook Page / IG Business และ LINE OA Channel ของร้านค้า เพื่อรับ Webhook คอมเมนต์และส่งข้อความทัก Inbox ปิดการขายอัตโนมัติตลอด 24 ชม.

---

## 6. แผนการพัฒนาแบบละเอียดรายเฟส (Updated Execution Roadmap)

### ✅ Sprint 1: โครงฐาน Monorepo, ระบบการเงิน & หน้าเว็บ SellSquad ภาษาไทย *(เสร็จสมบูรณ์)*
- Turborepo (`@sellsquad/db`, `@sellsquad/auth`, `@sellsquad/billing`, `@sellsquad/ai`, `@sellsquad/storage`, `@sellsquad/web`, `@sellsquad/worker`, `@sellsquad/extension`)
- หน้า Landing Page ภาษาไทยดีไซน์ครบ 4 พนักงาน AI + การ์ด Facebook จริง + Scroll Animation + Dashboard ครบทุกเมนู
- ระบบทดสอบเรดาร์ทั้งโหมด Offline (`pnpm test:radar`) และโหมดเชื่อม API สด (`pnpm test:radar:live`)

### 🔜 Sprint 2A: ระบบเรดาร์วงกว้างแบบไม่ล็อกอินโซเชียล (Default Wide Discovery Engine)
1. เพิ่มบริการ **`openserp`** (และ `rsshub` / `searxng`) ลงใน `docker-compose.yml` พร้อมสคริปต์รัน Binary บน Windows สำหรับพัฒนาในเครื่อง
2. สร้าง Adapter `fetchWideSocialPosts()` ใน `apps/worker/src/scraper.ts` ให้ยิงค้นหา `OpenSERP` เป็นตัวหลัก (กวาด `Facebook`, `Pantip`, `Reddit`, `X` โดยไม่ต้องใช้ API Key) และสลับไปใช้ `Serper.dev` อัตโนมัติเฉพาะกรณีต้องการ Fallback
3. สร้าง BullMQ Scheduler `wide-serp-radar` ดึงโพสต์ตามรอบเวลาแพ็กเกจลูกค้า → ตัดโพสต์ซ้ำใน `social_posts_raw` → กรองด่าน 1 → ให้คะแนนด้วย Gemini → ยิงแจ้งเตือนเข้า LINE OA

### 🔜 Sprint 2B: ระบบเรดาร์เจาะลึกกลุ่ม Facebook สด (Optional Deep Group Crawler)
1. เพิ่มช่องกรอก **"ลิงก์กลุ่ม Facebook ที่ต้องการเจาะลึก (ไม่บังคับ)"** (`target_group_urls`) ในหน้าฟอร์ม `/dashboard/campaigns/new`
2. ติดตั้ง **`crawlee` + `playwright`** ใน `apps/worker` สร้างคิวแยก `deep-group-radar` ที่ทำงานเฉพาะแคมเปญที่มี `target_group_urls`
3. พัฒนา `FacebookGroupCrawler` (โหลด `storageState` จาก Pool + เปิด `useFingerprints: true` + เลื่อนฟีด 3–5 รอบแบบจังหวะคนจริง + คลิก *"ดูเพิ่มเติม"* ดึงข้อความเต็ม) พร้อม Fallback ไปยัง `Apify` ได้ผ่านตัวแปร `.env`

### 🔜 Sprint 3 (ปิดท้าย MVP 1): ระบบ Auto-Comment & Auto-Inbox ปิดการขาย 24 ชม. + Deploy ขึ้น Cloud
1. สร้างหน้าเชื่อมต่อเพจ Facebook / IG Business (Meta OAuth) และ LINE OA ใน Dashboard (ใช้เฉพาะบัญชี Official ของลูกค้า)
2. สร้าง Webhook Endpoint `/api/webhooks/meta` และ `/api/webhooks/line` รับ Event คอมเมนต์ใต้โพสต์และข้อความแชทแบบเรียลไทม์ 24 ชม. (ไม่ต้องเปิดคอม)
3. ให้ Worker ตอบคอมเมนต์ใต้โพสต์เพจ + ยิง **Meta Private Replies API** ทักแชทเข้า Messenger ส่งโปรโมชันและลิงก์ชำระเงินปิดการขายอัตโนมัติ + เอาขึ้น Vercel & Railway เปิดรับลูกค้าจริง

---

## 7. 🗂️ MVP 2 Roadmap (ฟีเจอร์ขยายต่อหลังเปิดตัว MVP 1)

1. **สตูดิโอสร้างคลิปรีวิวสินค้า AI เต็มรูปแบบ (Arcads-Style UGC Video Pipeline — ย้ายมาจาก Step 4 เดิม):**
   - เชื่อมต่อ Thai TTS + โมเดลสร้างภาพถือสินค้า & Lip-sync Video (`fal.ai` / HeyGen) ในคิว `video-render`
   - ใช้ `FFmpeg` / `Remotion` ฝังซับไตเติลภาษาไทยและลายน้ำอัตโนมัติสำหรับบัญชีทดลองฟรี อัปโหลดไฟล์ MP4 ขึ้น Cloudflare R2 พร้อมเปิดขายแพ็กเติมเครดิต Top-up
2. **ระบบ Seeded / Warmed-up Account Pool ("บัญชีม้า" ช่วยป้ายยาแทนลูกค้า):**
   - พัฒนาเสริมคู่กับระบบ **Anti-Collision & Anti-Clone Guard** เต็มรูปแบบ:
     - **Fair-Share Lead Routing Lock:** จำกัดโควตา 1 โพสต์ต้นทางใน `social_posts_raw` แจกจ่ายให้ร้านในหมวดสินค้าเดียวกันไม่เกิน 2–3 เจ้า (สลับคิว Round-Robin)
     - **Staggered Jitter Delay:** หน่วงเวลาแจ้งเตือน/โพสต์ห่างกัน 20–45 นาที ไม่ให้รุมเม้นต์พร้อมกัน
     - **Anti-Clone Writing Archetypes:** บังคับฉีกโครงสร้างประโยคและมุมการเล่าเรื่องไม่ให้สำนวน AI ซ้ำกันในโพสต์เดียว
