# 🗓️ แผนงานละเอียดราย Sprint & Deadline สำหรับปิดจบ MVP 1 บนเครื่อง Local 100% (SellScout)

> **เป้าหมายหลัก:** ทำให้ **SellScout MVP 1** ทำงานได้จริงครบทุกจุดบนเครื่อง Local แบบ **End-to-End ของจริง (ไม่ใช่ข้อมูล Mock)** ตั้งแต่ สมัครสมาชิก → สแกนโพสต์จริงลงฐานข้อมูล → แจ้งเตือนเข้าแอป LINE จริง → ตอบเม้นเพจ & ส่ง Inbox Auto จริงผ่าน Tunnel → สแกนจ่าย QR PromptPay `฿199` / สมัคร `฿990` ปลดล็อกสิทธิ์จริงในโหมดทดสอบของ Stripe ก่อนนำขึ้น Cloud
>
> **ระยะเวลารวม:** **15 วัน (4 Sprints)** · เริ่ม **7 ธ.ค. 2026** → สำเร็จครบทุกฟีเจอร์บน Local วันที่ **21 ธ.ค. 2026**

---

## 📊 ภาพรวมตารางเวลาทั้ง 4 Sprints (Timeline Overview)

| Sprint | ช่วงวันที่ (Deadline) | ระยะเวลา | เป้าหมายหลัก (Milestone) | เกณฑ์วัดว่าสำเร็จจริงบน Local (Definition of Done) |
| :--- | :--- | :---: | :--- | :--- |
| **Sprint 0** | เสร็จแล้ว (6 ธ.ค. 2026) | ✅ Done | โครง Monorepo + หน้าเว็บ `SellScout` + ราคาใหม่ + Automated Test | หน้าเว็บ, กล่องทดลองสแกน, `OpenSERP`/`Crawlee`, และ `pnpm test:all` ผ่าน 100% |
| **Sprint 1** | **7 – 9 ธ.ค. 2026** | ✅ Done | **ฐานข้อมูล PostgreSQL จริง + ระบบสมาชิกจริง** | รีสตาร์ทเครื่องแล้วข้อมูลผู้ใช้ แพ็กเกจ และโควตาสแกนฟรี 3 ครั้งไม่หาย |
| **Sprint 2** | **10 – 13 ธ.ค. 2026** | 4 วัน | **แคมเปญจริง + เรดาร์ดูดโพสต์ลง DB + เด้งเข้า LINE จริง** | กดสร้างแคมเปญ → ดึงโพสต์จริงโชว์หน้า `/dashboard/leads` + LINE ในมือถือเด้งจริง |
| **Sprint 3** | **14 – 18 ธ.ค. 2026** | 5 วัน | **เชื่อมเพจร้าน + ตอบเม้น & ส่ง Inbox Auto ปิดการขายจริง** | ลองเม้นต์ *"สนใจ"* ใต้โพสต์เพจทดสอบ → บอทตอบเม้น + ทักเข้า Messenger จริงใน 2 วินาที |
| **Sprint 4** | **19 – 21 ธ.ค. 2026** | 3 วัน | **จ่ายเงิน Stripe QR PromptPay จริง (Test Mode) + ปิดจ๊อบ QA** | จำลองจ่าย `฿199` / `฿990` ผ่าน Stripe CLI → ปลดล็อกลิงก์เบลอและอัปเกรดสิทธิ์ทันที |

---

## ✅ รายการ Tasks งานละเอียดแยกตาม Sprint (ติ๊กเช็กความคืบหน้าได้ทีละข้อ)

### 🏁 Sprint 1: ฐานข้อมูลจริง + ระบบล็อกอินสมาชิกถาวร (`Real DB & Persistent Auth`)
**📅 กำหนดเสร็จ (Deadline): วันพุธที่ 9 ธ.ค. 2026**

- [x] **`T1.1` เชื่อมต่อ PostgreSQL จริงสำหรับรัน Local** *(เสร็จแล้ว — เชื่อม Neon PostgreSQL `frosty-meadow-85634115` และ Push ตารางครบ)*
  - *วิธีทำที่ไวที่สุด (ไม่ต้องลง Docker หนักเครื่อง):* สร้างฟรีโปรเจกต์บน **Neon.tech** หรือ **Supabase** นำค่า `DATABASE_URL` ใส่ไฟล์ `.env`
  - รัน `npx --yes pnpm@10 db:push` เพื่อสร้างตารางจริงครบทั้ง 13 ตาราง (`users`, `workspaces`, `campaigns`, `social_leads`, `credit_ledger` ฯลฯ)
- [x] **`T1.2` ผูกระบบสมัครสมาชิก/ล็อกอินจริงเข้ากับตาราง `users` และ `workspaces`** *(เสร็จแล้ว — รองรับทั้ง Better Auth Hook + สร้าง `users`, `sessions`, `workspaces` อัตโนมัติบน Neon)*
  - ตั้งค่า `LINE Login Channel` (โหมด Dev Callback `http://localhost:3005/api/auth/callback/line`) และ/หรือ Google OAuth ใน `.env`
  - เขียน Hook สร้าง `workspace` เริ่มต้น (`planTier = "free_trial"`, `freeScansUsed = 0`) ให้อัตโนมัติทันทีที่ผู้ใช้ล็อกอินครั้งแรก
- [x] **`T1.3` ย้ายโควตาสแกนฟรี 3 ครั้ง (`freeScansUsed`) และสถานะแพ็กเกจลง PostgreSQL จริง** *(เสร็จแล้ว — ตัดโควตาแบบ Atomic SQL ใน `workspaces.free_scans_used` และปลดล็อกเมื่ออัปเกรด)*
  - อัปเดต `apps/web/src/lib/member-session.ts` และ `/api/trial-scan` ให้อ่าน-ตัดโควตาจากคอลัมน์ `workspaces.free_scans_used` และเช็กวันหมดอายุตั๋ว 30 วัน (`workspaces.pass_expires_at`) จาก DB จริง
  - ถ้าบัญชีอัปเกรดเป็น `personal` (`199฿`), `pro` (`990฿`) หรือ `agency` (`2,490฿`) แล้ว ให้ปลดล็อกดูโพสต์ในกล่องสแกนครบทุกใบโดยไม่เบลอ
- [x] **`T1.4` แสดงโปรไฟล์สมาชิกและสถานะแพ็กเกจจริงบน Sidebar ของ `/dashboard`** *(เสร็จแล้ว — แสดงรูปโปรไฟล์ ชื่อ อีเมล แพ็กเกจจริง โควตาสแกน/วันหมดอายุตั๋ว และปุ่มออกจากระบบครบทั้ง LINE & Google)*
  - ดึงชื่อผู้ใช้, ชื่อแพ็กเกจปัจจุบัน, จำนวนโควตา/วันหมดอายุตั๋ว 30 วัน และปุ่มออกจากระบบจริงแทนข้อความ Hardcode เดิม

---

### 🔍 Sprint 2: แคมเปญจริง + เรดาร์ดูดโพสต์ลงถาดลูกค้า + แจ้งเตือน LINE จริง (`Live Social Radar`)
**📅 กำหนดเสร็จ (Deadline): วันอาทิตย์ที่ 13 ธ.ค. 2026**

- [x] **`T2.1` เชื่อมหน้าสร้าง/แก้ไขแคมเปญ (`/dashboard/campaigns/new`) กับ DB จริง + กฎกั้นแพ็กเกจ** *(เสร็จแล้ว — เชื่อม `GET / POST / PATCH / DELETE /api/campaigns` และ `/api/campaigns/[id]` กับตาราง `campaigns` บน Neon พร้อมบังคับ Feature Fence ครบทั้ง 4 แพ็กเกจและตัวนับสลับสินค้า 3 ครั้ง)*
  - บันทึกและดึงรายการแคมเปญจริงผ่าน `GET / POST / PATCH / DELETE /api/campaigns`
  - บังคับใช้ **Feature Fence** ฝั่ง Backend:
    - `free_trial`: บังคับอัปเกรดก่อนเปิดบอทเฝ้าแคมเปญอัตโนมัติ
    - `personal (199฿)`: สร้างได้สูงสุด `1` แคมเปญ (สลับแก้ไขสินค้าได้ไม่เกิน 3 ครั้ง/รอบตั๋ว) และบล็อกการส่งค่า `targetGroupUrls`
    - `pro (990฿)`: สูงสุด `3` แคมเปญ + ใส่ `targetGroupUrls` ได้สูงสุด `5` กลุ่ม
    - `agency (2,490฿)`: สูงสุด `10` แคมเปญ + ใส่ `targetGroupUrls` ได้สูงสุด `20` กลุ่ม
- [x] **`T2.2` สร้าง API ปุ่ม “สแกนหาลูกค้าทันที” (`POST /api/campaigns/[id]/scan`) + ตั้งเวลาสแกนอัตโนมัติ** *(เสร็จแล้ว — เชื่อม `OpenSERP` + `Crawlee` (`fb-session.json`) + ตัวกรองสแปมด่าน 1 รองรับสระไทยแตกตัว + `Gemini 2.5 Flash` ให้คะแนน/ร่าง 3 โทน + บันทึก `social_posts_raw`, `social_leads`, `lead_reply_drafts` กันซ้ำด้วย `external_post_hash` + ตั้งเวลาสแกนอัตโนมัติ)*
  - กดปุ่มจากหน้าเว็บแล้วเรียก `OpenSERP` (+ `Crawlee` ถ้าใส่ลิงก์กลุ่มและมีไฟล์ `fb-session.json` ในเครื่อง)
  - ผ่านตัวกรองสแปมด่าน 1 → เรียก `Gemini 2.5 Flash` จริง (`GEMINI_API_KEY` ใน `.env`) ให้คะแนนความอยากซื้อและร่างคำตอบ 3 โทน
  - บันทึกโพสต์ลง `social_posts_raw`, `social_leads` และ `lead_reply_drafts` โดยเช็ก `external_post_hash` ไม่ให้บันทึกโพสต์เดิมซ้ำ
- [x] **`T2.3` เปลี่ยนหน้าถาดลูกค้า (`/dashboard/leads`) และหน้าภาพรวม (`/dashboard`) ให้ดึงข้อมูลจริงจาก DB 100%** *(เสร็จแล้ว — ดึงโพสต์ลูกค้าและร่างคำตอบ 3 โทนจริงจาก Neon เรียงตาม `Intent Score` และเวลาล่าสุด กรองตามแคมเปญ/สถานะ บันทึกสถานะ `ตอบแล้ว` / `ข้าม` ลง DB จริง และแสดงสถิติจริงบน `/dashboard`)*
  - แสดงรายการโพสต์จริงที่เรดาร์จับได้ เรียงตามคะแนนโอกาสซื้อ (`Intent Score`) และเวลาล่าสุด
  - เพิ่มตัวกรองตามแคมเปญและสถานะ (`มาใหม่`, `เปิดดูแล้ว`, `ตอบแล้ว`, `ข้าม`) + ปุ่มกดทำเครื่องหมายว่าตอบแล้วจริงลง DB
- [x] **`T2.4` เชื่อมแจ้งเตือน LINE OA จริงเข้ามือถือ (`LINE Flex Message`)** *(เสร็จแล้ว — สร้าง Flex Message Card พร้อมระดับโอกาสซื้อและปุ่มเปิดโพสต์ต้นทาง, ส่งผ่าน LINE Push API ตามสิทธิ์ `Pro Radar` / `Page & Business` + `minAlertScore`, อัปเดต `line_notified_at`, เพิ่ม `/api/notifications/line` และปุ่มทดสอบแจ้งเตือน LINE)*
  - ใส่ `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN` ใน `.env`
  - ทดสอบสแกนเจอโพสต์คะแนน ≥ `minAlertScore` แล้วให้การ์ด LINE Flex เด้งเข้าแอป LINE ในมือถือจริง พร้อมปุ่มกดเปิดโพสต์ต้นทาง
- [~] **`T2.5` เชื่อม Chrome Extension (`apps/extension`) เข้ากับ API Token จริงของบัญชีผู้ใช้** *(เลื่อนออกไปหลัง MVP 1 — นำข้อความ Chrome Extension ออกจากหน้าเว็บแล้ว เพื่อให้ลูกค้าใช้ปุ่มคัดลอกคำตอบ 1 คลิกและ Auto-Inbox แทน ไม่สับสน)*
  - สร้างปุ่มคัดลอก `Extension API Key` ในหน้า Dashboard เอาไปวางใน Popup ของ Extension
  - ทดสอบเปิดหน้าโพสต์ Facebook / Pantip จริงบน Chrome เครื่องเรา กดปุ่ม `🕵️ SellScout ช่วยตอบโพสต์นี้` แล้วให้ดึงข้อมูล USP ของแคมเปญจริงมาร่างคำตอบวางลงช่องคอมเมนต์ได้ทันที

---

### 💬 Sprint 3: เชื่อมเพจร้าน Official + ตอบคอมเมนต์ & ส่ง Inbox Auto ปิดการขาย (`Auto-Closer`)
**📅 กำหนดเสร็จ (Deadline): วันศุกร์ที่ 18 ธ.ค. 2026**  
*(ใช้ `cloudflared tunnel --url http://localhost:3005` ฟรี เพื่อให้ Facebook & LINE ยิง Webhook เข้าเครื่อง Local ได้โดยตรง)*

- [ ] **`T3.1` เพิ่มตาราง `connected_channels` และ `inbox_conversations` ใน `packages/db`**
  - เก็บข้อมูลเพจร้านที่เชื่อมต่อ (`platform: "facebook_page" | "instagram" | "line_oa"`, `externalPageId`, `encryptedAccessToken`, ข้อความโปรโมชัน/ลิงก์ชำระเงินปิดการขาย, ตัวนับจำนวนแชทรายเดือน)
- [ ] **`T3.2` สร้างหน้า `/dashboard/channels` (ตั้งค่าเชื่อมต่อเพจ & LINE OA ร้านค้า)**
  - หน้าจอผูก Facebook Page Access Token และ LINE OA Webhook พร้อมสวิตช์เปิด-ปิด `Auto-Comment Reply` และ `Auto-Inbox Closer`
  - ล็อกให้เข้าใช้งานได้เฉพาะแพ็กเกจ `Shop Pro (990฿)` และ `Business / Agency (2,490฿)`
- [ ] **`T3.3` สร้าง Meta Webhook (`/api/webhooks/meta`) รับคอมเมนต์และแชทเพจจริงบน Local**
  - รองรับ `GET` ยืนยัน `hub.challenge` กับ Meta Developer App และ `POST` ตรวจลายเซ็น `X-Hub-Signature-256` ป้องกันการยิงปลอม
- [ ] **`T3.4` สร้าง AI ตอบคอมเมนต์ใต้โพสต์เพจ + ส่ง Private Reply เข้า Messenger ปิดการขายอัตโนมัติ**
  - เมื่อมีคนคอมเมนต์ใต้โพสต์ของเพจ (เช่น *"สนใจค่ะ / ราคาเท่าไหร่ / ผิวแพ้ง่ายใช้ได้ไหม"*) ให้ AI วิเคราะห์เจตนา:
    1. ตอบกลับคอมเมนต์ใต้โพสต์อย่างสุภาพ (`POST /{comment-id}/comments`)
    2. ทักส่วนตัวเข้า Messenger ลูกค้าทันที (`POST /{page-id}/messages` ด้วย `recipient.comment_id`) พร้อมส่งจุดขาย โปรโมชัน และลิงก์/QR ชำระเงินของร้าน
  - ตัดโควตาแชทรายเดือน (`1,500 แชท/เดือน` สำหรับ `Shop Pro`)
- [ ] **`T3.5` สร้าง LINE OA Webhook (`/api/webhooks/line`) ช่วยแอดมินตอบแชทปิดการขายอัตโนมัติ**
  - ตรวจ `x-line-signature` และใช้ข้อมูลสินค้าของแคมเปญตอบคำถามลูกค้าใน LINE OA อัตโนมัติ

---

### 💳 Sprint 4: ระบบชำระเงิน Stripe QR PromptPay บน Local + ทดสอบปิดจบ MVP 1 (`Billing & Release Gate`)
**📅 กำหนดเสร็จ (Deadline): วันอาทิตย์ที่ 21 ธ.ค. 2026**

- [ ] **`T4.1` เชื่อม Stripe Test Mode + `Stripe CLI` ยิง Webhook เข้า Localhost จริง**
  - ใส่ `STRIPE_SECRET_KEY` (`sk_test_...`) และรัน `stripe listen --forward-to localhost:3005/api/webhooks/stripe`
  - ทดสอบกดซื้อ **ตั๋ว 30 วัน `Personal Pass ฿199` (สแกน QR PromptPay จำลองของ Stripe)** และทดสอบสมัครรายเดือน **`Shop Pro ฿990`**
- [ ] **`T4.2` ตรวจสอบระบบอัปเกรดและหมดอายุสิทธิ์อัตโนมัติหลังจ่ายเงินสำเร็จ**
  - ยืนยันว่า Webhook อัปเดต `planTier` และ `passExpiresAt` (+30 วันสำหรับแพ็ก `199฿`) ใน PostgreSQL จริงแบบ Idempotent (ยิงซ้ำไม่บวกซ้ำ)
  - ยืนยันว่าหน้าเว็บปลดล็อกโพสต์ที่เบลอ ขยายจำนวนแคมเปญ และเปิดหน้าเชื่อมต่อเพจร้านให้ทันทีตามแพ็กเกจที่ซื้อ
- [ ] **`T4.3` อัปเดตชุด Automated E2E Tests ครบทุกฟีเจอร์และซิงค์ปิดจบ MVP 1 Local**
  - เพิ่มเทสจำลอง Meta/LINE Webhook Signature และ Stripe Webhook ใน `pnpm test:all` ให้ผ่านเขียวครบ 100%
  - พร้อมยกขึ้น Cloud (Vercel + Railway) ในวันที่ **22 ธ.ค. 2026** ได้ทันทีโดยไม่ต้องรื้อโค้ด

---

## 🔑 รายการ API Keys ฟรี/โหมดทดสอบที่ต้องเตรียมใส่ไฟล์ `.env` บนเครื่องระหว่างทำ 4 Sprints

1. **`DATABASE_URL`** *(ใช้ตั้งแต่ Sprint 1)* — สมัครฟรีที่ Neon.tech หรือ Supabase (ใช้เวลา 2 นาที)
2. **`GEMINI_API_KEY`** *(ใช้ใน Sprint 2)* — ขอฟรี/ผูกบัญชีที่ Google AI Studio
3. **`LINE_LOGIN_CHANNEL_ID` / `SECRET` & `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`** *(ใช้ใน Sprint 1–2)* — สร้างฟรีที่ LINE Developers Console
4. **`META_APP_SECRET` & `META_VERIFY_TOKEN` + เพจทดสอบ 1 เพจ** *(ใช้ใน Sprint 3)* — สร้างฟรีที่ Meta for Developers + รัน `cloudflared` ฟรีในเครื่อง
5. **`STRIPE_SECRET_KEY` (`sk_test_...`) & `STRIPE_WEBHOOK_SECRET`** *(ใช้ใน Sprint 4)* — โหมดทดสอบฟรี 100% บน Stripe Dashboard Thailand
