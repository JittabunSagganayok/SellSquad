# 🕵️ SellScout — นักสืบการตลาดและงานขาย AI ประจำธุรกิจคุณ (4-in-1 AI Squad)

แพลตฟอร์ม B2B SaaS ภาษาไทยสำหรับช่วยหาลูกค้า ตอบคอมเมนต์ และปิดการขายอัตโนมัติตลอด 24 ชม.:
1. **นักสืบโซเชียล 2 โหมด (Dual-Mode Social Radar — MVP 1)** — ค้นหาโพสต์คนหาซื้อของแบบกว้างไม่ต้องล็อกอินด้วย **OpenSERP** (ค่าเริ่มต้น) และเจาะลึกกลุ่ม Facebook เป้าหมายด้วย **Crawlee + Playwright** คัดกรองโพสต์แม่ค้าไทยด้วย AI 2 ชั้น พร้อมแจ้งเตือนเข้า **LINE OA** ทันที
2. **แอดมินตอบเม้น & ปิดการขายในแชท 24 ชม. (Auto-Comment & Auto-Inbox Sales Closer — MVP 1)** — เชื่อมบัญชีร้านค้าทางการ (Facebook Page / IG / LINE OA) ตอบคอมเมนต์และทักแชทปิดการขายพร้อมส่ง QR PromptPay อัตโนมัติ
3. **สตูดิโอสร้างคลิปป้ายยา AI ลุคคนไทย (Arcads-Style AI UGC Video Studio — MVP 2 `เร็วๆ นี้`)** — สร้างคลิปรีวิวสินค้าและโฆษณาพร้อมระบบสมุดบัญชีเครดิต (`SELECT ... FOR UPDATE`)
4. **ระบบบัญชีม้า Warm-up Pool + Anti-Collision Guard (MVP 2 `เร็วๆ นี้`)** — ระบบสลับบัญชีช่วยป้ายยาแบบเนียน ไม่ชนกันเอง

📚 **เอกสารหลักในโปรเจกต์:**
- [AGENTS.md](./AGENTS.md) — กฎเหล็กสถาปัตยกรรมและขอบเขต MVP 1 / MVP 2 (AI อ่านไฟล์นี้อัตโนมัติ)
- [mvp1_local_sprint_plan.md](./mvp1_local_sprint_plan.md) — ตารางงานราย Sprint, Checklist ละเอียด และ Deadline ปิดจบ MVP 1 บนเครื่อง Local 100%
- [production_launch_checklist.md](./production_launch_checklist.md) — **Checklist สิ่งที่ต้องเปลี่ยนตอนขึ้น Production จริง** (แก้ Callback URL จาก `localhost`, Publish Google/LINE, คีย์ `.env` จริง, Webhook ฯลฯ)
- [pricing_and_plg_strategy.md](./pricing_and_plg_strategy.md) — แผนราคาใหม่ (`0฿ ทดลองสแกนฟรี 3 ครั้ง` / `199฿ บุคคลทั่วไป` / `990฿ ร้านค้ามีเพจ` / `2,490฿ Agency`) และการคำนวณกำไรต่อแพ็กเกจ
- [test_cases_and_qa_plan.md](./test_cases_and_qa_plan.md) — ตาราง Test Cases ทั้ง 30 ข้อ และคู่มือรัน Automated Tests (`test:unit`, `test:e2e`, `test:all`)
- [mvp_roadmap_and_gtm.md](./mvp_roadmap_and_gtm.md) — แผนแยกเฟส MVP 1 vs MVP 2, วิเคราะห์กลุ่มลูกค้า, Use Case ยอดนิยม และแผนยิง Ads
- [saas_production_blueprint.md](./saas_production_blueprint.md) — พิมพ์เขียวสถาปัตยกรรม Production และ Database Schema ฉบับเต็ม
- [ba_sa_workflows.md](./ba_sa_workflows.md) — แผนผัง BA / SA Sequence & Flow Diagrams
- [.specstory/history/](./.specstory/history/) — ประวัติแชทการออกแบบและพัฒนาทั้งหมดในรูปแบบ Markdown (ซิงค์ข้ามเครื่องอัตโนมัติ)

---

## 🔄 วิธีสลับเครื่องใช้งานต่อจากนี้ (สั้นจบในคำสั่งเดียว / จำแค่ 2 คำสั่งจบ!)

โปรเจกต์นี้ตั้งค่าระบบ **Cross-Machine Sync** ไว้ครบทั้ง **โค้ด + ไฟล์ความลับ (`.env.encrypted` ด้วย `dotenvx`) + ความจำ AI (`AGENTS.md`) + ประวัติแชททั้งหมด (`.specstory/history/*.md`)**

### 1️⃣ ที่เครื่องที่ 2 (ตอนเริ่มเปิดงานครั้งแรก — ทำแค่รอบเดียว)

```powershell
git clone https://github.com/JittabunSagganayok/SellSquad.git SellSquad
cd SellSquad
npx --yes pnpm@10 sync:load
```
*(หากมีการใช้งานไฟล์ `.env` จริง ให้ก๊อปปี้ไฟล์กุญแจ `.env.keys` จากเครื่องที่ 1 มาวางไว้ในโฟลเดอร์ `SellSquad/` ของเครื่องที่ 2 เพียงครั้งเดียว — ห้ามอัปโหลด `.env.keys` ขึ้น Git เด็ดขาด)*

แล้วเปิดแชทใหม่บน **Antigravity** ที่โฟลเดอร์ `SellSquad` พิมพ์บอกสั้นๆ ว่า:

> *"อ่าน `AGENTS.md` และไฟล์ล่าสุดใน `.specstory/history/` เพื่อดูบริบทล่าสุด แล้วลุยต่อจากเดิมได้เลย"*

---

### 2️⃣ สูตรสลับเครื่องในชีวิตประจำวัน (จำแค่ 2 คำสั่งนี้จบ!)

- **ตอนเปิดเครื่องเริ่มทำงาน (ดึงโค้ด + แชทล่าสุด + ถอดรหัส `.env` + อัปเดตแพ็กเกจ):**
  ```powershell
  npx --yes pnpm@10 sync:load
  ```

- **ก่อนปิดงานเพื่อสลับกลับอีกเครื่อง (ใช้ได้ทั้ง 2 เครื่อง):**
  ```powershell
  npx --yes pnpm@10 sync:save "สรุปสิ่งที่ทำเพิ่ม"
  ```
  *(ระบบจะ Export แชทล่าสุดเป็น Markdown ลง `.specstory/history/` + เข้ารหัส `.env` + Commit + Push ขึ้น GitHub ให้อัตโนมัติครบในคำสั่งเดียว หรือถ้าอยากกดแปลงแชทเป็น Markdown อย่างเดียวโดยยังไม่ Push ใช้คำสั่ง `npx --yes pnpm@10 chat:export` ได้เลย)*

---

## 🧱 โครงสร้างโปรเจกต์ (Turborepo Monorepo)

- `apps/web` — Next.js 15 App Router (Landing Page + ห้องบัญชาการ Dashboard + API Routes)
- `apps/worker` — BullMQ Worker + Dual-Mode Scraper (`OpenSERP` + `Crawlee/Playwright`) + LINE Flex Push + Cloud `Dockerfile`
- `apps/extension` — Chrome Extension Manifest V3 (`apps/extension/dist`)
- `packages/db` — Drizzle ORM + PostgreSQL Schema + Append-only Credit Ledger (`SELECT ... FOR UPDATE`)
- `packages/auth` — Better Auth (LINE Login `bot_prompt=aggressive` + Google + ยืนยันเบอร์มือถือไทย OTP)
- `packages/billing` — Stripe Thailand (QR PromptPay & Monthly Subscriptions)
- `packages/ai` — Stage-1 ตัวกรองสแปมแม่ค้าไทย (0 บาท) + Stage-2 Gemini 2.5 Flash วิเคราะห์โอกาสซื้อและร่างคำตอบ 3 โทน
- `packages/storage` — Cloudflare R2 / MinIO S3 Presigned Upload & Download

---

## 💻 คำสั่งรันพัฒนาและทดสอบระบบ (Quick Commands)

```powershell
# รันเว็บแอป SellSquad (พอร์ต 3000 หรือกำหนดพอร์ตเอง)
npx --yes pnpm@10 dev:web

# ตรวจ TypeScript ทั้ง 8 แพ็กเกจใน Monorepo
npx --yes pnpm@10 typecheck

# รัน Automated Tests ทั้งหมดในคำสั่งเดียว (Unit + Security + Radar + Playwright E2E)
npx --yes pnpm@10 test:all

# หรือเลือกรันแยกตามชุดทดสอบ
npx --yes pnpm@10 test:unit
npx --yes pnpm@10 test:e2e
npx --yes pnpm@10 test:radar

# ทดสอบกวาดโพสต์จริงแบบ Live (OpenSERP + ระบุกลุ่ม Facebook เสริมได้)
npx --yes pnpm@10 test:radar:live "เซรั่ม, ลดรอยสิว" -- --group "https://www.facebook.com/groups/3851917204855077"

# สั่งแปลงประวัติแชทเป็น Markdown ลง .specstory/history/ เฉพาะกิจ
npx --yes pnpm@10 chat:export
```
