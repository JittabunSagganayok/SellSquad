# 📐 BA & SA Workflow Specification: SellSquad
> **เอกสารวิเคราะห์กระบวนการทางธุรกิจ (Business Analyst) และสถาปัตยกรรมระบบเชิงเทคนิค (Solution Architect)**
> **ครอบคลุม:** Customer Journey · Dual-Mode Social Radar · Auto-Comment & Auto-Inbox 24/7 · AI UGC Video Studio · Credit Ledger & Stripe Thailand · Cloud Topology

---

## 1. [BA View] End-to-End Customer & Business Journey Flow
ภาพรวมเส้นทางใช้งานของเจ้าของธุรกิจตั้งแต่วันแรกที่เข้าเว็บ การป้องกันคนปั๊มสิทธิ์ทดลองฟรี ไปจนถึงการทำงานของพนักงาน AI ทั้ง 4 ตำแหน่งเพื่อสร้างยอดขาย:

```mermaid
flowchart TD
    Start(["เจ้าของธุรกิจเข้าหน้าเว็บ SellSquad"]) --> Login["กดเข้าสู่ระบบด้วย LINE Login (พ่วงชวนแอด LINE OA อัตโนมัติ)"]
    Login --> CheckTrial{"ต้องการรับสิทธิ์ทดลองทำคลิป AI ฟรี 1 เครดิต?"}

    CheckTrial -- "ต้องการรับสิทธิ์ฟรี" --> OTP["กรอกเบอร์มือถือไทย + ยืนยันรหัส SMS OTP"]
    OTP --> CheckHash{"ตรวจ SHA-256 Hash ใน trial_fingerprints"}
    CheckHash -- "ยังไม่เคยรับสิทธิ์" --> GrantFree["เติม +1 เครดิตฟรี (คลิปติดลายน้ำ SellSquad)"]
    CheckHash -- "เคยรับสิทธิ์ไปแล้ว" --> BlockDup["ปฏิเสธเครดิตซ้ำ (ยังใช้งานหน้า Dashboard ได้)"]
    CheckTrial -- "ข้ามไปตั้งค่าร้านก่อน" --> SetupCamp

    GrantFree --> SetupCamp["กรอกฟอร์มตั้งค่าแคมเปญสินค้า 11 ช่อง (ICP, จุดขาย, คำค้นหา, ลิงก์กลุ่มเสริม)"]
    BlockDup --> SetupCamp

    SetupCamp --> ChoosePlan{"เลือกแพ็กเกจ / เติมเครดิต"}
    ChoosePlan -- "สมัครรายเดือน (Starter / Pro / Agency)" --> ActiveSquad["เปิดใช้งานทีม AI ครบ 4 ตำแหน่ง 24 ชม."]
    ChoosePlan -- "สแกน QR PromptPay เติมเครดิตเพิ่ม" --> TopupWallet["เงินเข้า Stripe TH -> เติมเครดิตเข้ากระเป๋าใน 3 วินาที"]
    TopupWallet --> ActiveSquad

    ActiveSquad --> Role1["1. นักสืบโซเชียล: กวาดโพสต์คนหาของ + แจ้งเตือนเข้า LINE OA"]
    ActiveSquad --> Role2["2. แอดมินป้ายยา: ร่าง/ตอบคอมเมนต์ภาษาไทย 3 โทน"]
    ActiveSquad --> Role3["3. แอดมินปิดการขาย: ตอบเม้นต์เพจ + ทัก Inbox Auto 24 ชม."]
    ActiveSquad --> Role4["4. ครีเอทีฟทำคลิป: สร้างคลิปรีวิว AI 9:16 โหลดไปยิง Ads"]

    Role1 --> Revenue(["เกิดออเดอร์และยอดขายซ้ำอัตโนมัติ"])
    Role2 --> Revenue
    Role3 --> Revenue
    Role4 --> Revenue
```

---

## 2. [SA View] Flow 1: ระบบเรดาร์หาลูกค้า 2 ระดับ (Dual-Mode Social Radar Pipeline)
แสดงลำดับการทำงานเบื้องหลังของ `apps/worker` โดยใช้ **โหมดหลัก `OpenSERP` (ไม่ล็อกอินโซเชียล)** เป็นค่าเริ่มต้นเสมอ และเปิด **โหมดเสริม `Crawlee + Playwright`** เฉพาะเมื่อแคมเปญมีการระบุลิงก์กลุ่ม Facebook เป้าหมาย:

```mermaid
sequenceDiagram
    autonumber
    participant Cron as BullMQ Scheduler
    participant DB as PostgreSQL (campaigns)
    participant OpenSERP as OpenSERP (:7070 Default)
    participant Crawlee as Crawlee + Playwright (Optional)
    participant Filter as Stage-1 Spam Filter
    participant Gemini as Gemini 2.5 Flash
    participant LINE as LINE Messaging API

    Cron->>DB: ดึงแคมเปญที่เปิดใช้งาน (radar_enabled = true)
    DB-->>Cron: คืนค่า Keywords, Negative Keywords, USP, target_group_urls

    rect rgb(240, 249, 255)
        Note over Cron,OpenSERP: โหมดหลัก (Default ทุกแคมเปญ — ไม่ต้องล็อกอิน Social Media)
        Cron->>OpenSERP: ค้นหาวงกว้าง (facebook.com/groups, pantip.com + คำค้นหา)
        OpenSERP-->>Cron: คืนรายการโพสต์สาธารณะแบบ JSON
    end

    opt ลูกค้ากรอกลิงก์กลุ่ม Facebook ใน target_group_urls
        rect rgb(245, 243, 255)
            Note over Cron,Crawlee: โหมดเจาะลึก (Optional — เลื่อนดูดโพสต์สดในกลุ่มเป้าหมาย)
            Cron->>Crawlee: ส่งลิงก์กลุ่มเข้าคิว deep-group-radar
            Crawlee->>Crawlee: สุ่ม Fingerprint + ปิดป๊อปอัปล็อกอิน + เลื่อนฟีดดูดโพสต์ล่าสุด
            Crawlee-->>Cron: คืนรายการโพสต์สดระดับนาทีต่อนาที
        end
    end

    loop ตรวจทีละโพสต์ที่ยังไม่เคยประมวลผล (Dedupe social_posts_raw)
        Cron->>Filter: ตรวจคำต้องห้าม + แพทเทิร์นแม่ค้าขายของ (พร้อมส่ง, 300.-, #มีปลายทาง)
        alt ติดตัวกรองด่าน 1 (เป็นโพสต์แม่ค้าหรือโพสต์ขยะ)
            Filter-->>Cron: ตัดทิ้งทันที (เสียค่า AI = 0 บาท)
        else ผ่านด่าน 1 (เป็นโพสต์คนถามหาสินค้าจริง)
            Filter->>Gemini: ส่งเนื้อหาโพสต์ + USP ร้านค้าเข้าประเมิน
            Gemini-->>Cron: คืนค่า Intent Score (0-100%) + ร่างคำตอบไทย 3 โทน
            Cron->>DB: บันทึกลง social_leads และ lead_reply_drafts
            opt คะแนน Intent Score >= min_alert_score (เช่น 75%)
                Cron->>LINE: ยิง Push Flex Message แจ้งเตือนเข้า LINE ลูกค้าทันที
            end
        end
    end
```

---

## 3. [SA View] Flow 2: ระบบตอบคอมเมนต์เพจ & ส่ง Inbox Auto ปิดการขาย 24 ชม.
กระบวนการทำงานบน Cloud ผ่าน **Official Webhooks (Meta Graph API & LINE Messaging API)** ที่ทำงานอัตโนมัติตลอด 24 ชั่วโมงแม้เจ้าของร้านปิดคอมและนอนหลับอยู่:

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as ลูกค้าปลายทาง (บน FB / IG / LINE)
    participant Meta as Meta Graph / LINE Platform
    participant Webhook as Next.js Webhook API
    participant Queue as Redis BullMQ (inbox-closer)
    participant AI as Gemini Sales Closer
    participant DB as PostgreSQL

    Buyer->>Meta: คอมเมนต์ใต้โพสต์/แอดเพจ ("สนใจค่ะ มีโปร 2 ขวดไหม")
    Meta->>Webhook: POST /api/webhooks/meta (Real-time Event)
    Webhook->>Queue: ตรวจลายเซ็น + โยนงานเข้าคิวทันที (ตอบ HTTP 200 ใน 100ms)
    Webhook-->>Meta: 200 OK

    Queue->>DB: ดึงข้อมูลแคมเปญสินค้า, ราคาโปรโมชัน และลิงก์ชำระเงิน
    Queue->>AI: วิเคราะห์คำถามลูกค้า + สร้างคำตอบปิดการขายเฉพาะบุคคล
    AI-->>Queue: คืนข้อความตอบคอมเมนต์สั้นๆ + ข้อความทัก Inbox พร้อมการ์ดโปรโมชัน

    par ตอบกลับ 2 ช่องทางพร้อมกันภายใน 1 วินาที
        Queue->>Meta: 1) ยิง Comment Reply API ("ส่งรายละเอียดโปรให้ในแชทแล้วนะคะ")
        Queue->>Meta: 2) ยิง Private Replies API ส่งโปรโมชัน + ปุ่มชำระเงินเข้า Messenger
    end

    Meta-->>Buyer: เด้งแจ้งเตือนข้อความเข้า Messenger พร้อมกดสั่งซื้อทันที
    Queue->>DB: บันทึกประวัติแชทและสถานะ Lead
```

---

## 4. [BA & SA View — MVP 2 Scope] Flow 3: สตูดิโอสร้างคลิปรีวิว AI & ระบบปกป้องเครดิต (State Machine)
> **หมายเหตุขอบเขต:** ฟีเจอร์สตูดิโอเรนเดอร์คลิปวิดีโอ AI ถูกจัดไว้ใน **MVP 2** (เพื่อให้ MVP 1 โฟกัสเรดาร์หาลูกค้า + ตอบคอมเมนต์ & Auto-Inbox ปิดการขายได้เร็วและต้นทุนต่ำที่สุด) โดยเตรียมโครง DB และ State Machine ไว้ตามนี้:

```mermaid
stateDiagram-v2
    [*] --> ValidateBalance: ลูกค้ากดสร้างคลิป (1 หรือ 2 เครดิต)

    ValidateBalance --> RejectedInsufficient: เครดิตไม่พอ (พาไปหน้าเติม PromptPay)
    ValidateBalance --> HoldCredits: เครดิตเพียงพอ (Lock แถวด้วย SELECT FOR UPDATE)

    HoldCredits --> Queued: หักเครดิต + บันทึก credit_ledger (video_render_hold)
    Queued --> GeneratingAudio: สร้างเสียงพากย์ไทยธรรมชาติ + Word Timestamps

    GeneratingAudio --> GeneratingScene: โหมดถือสินค้าในมือ (2 เครดิต)
    GeneratingAudio --> GeneratingLipSync: โหมดพูดสลับภาพสินค้า (1 เครดิต)

    GeneratingScene --> GeneratingLipSync: เจนภาพนักแสดงถือสินค้าสำเร็จ
    GeneratingLipSync --> Compositing: ขยับปากพูดตรงจังหวะเสียงสำเร็จ

    Compositing --> Completed: ฝังซับไทย + ลายน้ำ (เฉพาะบัญชีฟรี) + อัปโหลดขึ้น R2

    GeneratingAudio --> Failed: API ขัดข้องเกินจำนวน Retry
    GeneratingScene --> Failed: API ขัดข้องเกินจำนวน Retry
    GeneratingLipSync --> Failed: API ขัดข้องเกินจำนวน Retry
    Compositing --> Failed: FFmpeg ขัดข้อง

    Failed --> Refunded: คืนเครดิตอัตโนมัติ 100% (video_render_refund)
    Completed --> [*]: ลูกค้ากดดาวน์โหลดไฟล์ MP4 คมชัด
    Refunded --> [*]
    RejectedInsufficient --> [*]
```

---

## 5. [BA & SA View] Flow 4: ระบบชำระเงิน Stripe Thailand (Subscription & QR PromptPay)
รองรับพฤติกรรมคนไทยทั้งการสมัครแพ็กเกจรายเดือนและการสแกน **QR PromptPay** เติมเครดิตแบบเงินเข้าปุ๊บเครดิตเด้งเข้ากระเป๋าทันทีโดยไม่ต้องส่งสลิป:

```mermaid
sequenceDiagram
    autonumber
    actor Owner as เจ้าของธุรกิจ (ผู้ใช้ SellSquad)
    participant Web as SellSquad Web (/dashboard/billing)
    participant Stripe as Stripe Thailand Checkout
    participant Hook as Webhook (/api/webhooks/stripe)
    participant DB as PostgreSQL (credit_ledger)

    Owner->>Web: กดเลือกแพ็กเกจ หรือ กดเติมเครดิต (10 / 30 เครดิต)
    Web->>Stripe: สร้าง Checkout Session (THB — รองรับ PromptPay QR & บัตร)
    Stripe-->>Owner: แสดงหน้าสแกน QR PromptPay / กรอกบัตร

    Owner->>Stripe: สแกนจ่ายเงินผ่านแอปธนาคารมือถือ
    Stripe->>Hook: ยิง Event checkout.session.completed (พร้อมลายเซ็น)

    Hook->>DB: เช็กตาราง webhook_events ว่าเคยประมวลผล event_id นี้หรือยัง
    alt เคยประมวลผลไปแล้ว (Duplicate Webhook)
        DB-->>Hook: ข้ามการทำงาน (Idempotent ป้องกันเติมเครดิตเบิ้ล)
    else ยังไม่เคยประมวลผล
        Hook->>DB: Transaction: ล็อก workspaces -> บวก credit_balance -> บันทึก credit_ledger -> บันทึก webhook_events
        DB-->>Hook: Commit สำเร็จ
    end

    Hook-->>Stripe: 200 OK
    Stripe-->>Owner: Redirect กลับหน้าเว็บพร้อมเครดิตใหม่ทันที
```

---

## 6. [SA View] Cloud Production Deployment Topology
สถาปัตยกรรมการวางระบบบน Cloud เมื่อเปิดให้บริการจริง เพื่อแยกภาระงานหน้าเว็บออกจากงานรันเบราว์เซอร์ (`OpenSERP` + `Crawlee`) อย่างเด็ดขาด:

```mermaid
flowchart LR
    subgraph PublicEdge["Public Edge & CDN"]
        Vercel["Vercel (apps/web Next.js + Webhooks)"]
        R2["Cloudflare R2 CDN (MP4 Videos & Product Assets)"]
    end

    subgraph PrivateCloud["Private Worker Cluster (Railway / Fly.io)"]
        Worker["Worker Container (BullMQ + Crawlee + Playwright Chromium)"]
        OpenSERP["OpenSERP Container (:7070 Internal HTTP)"]
    end

    subgraph ManagedData["Managed Data Layer"]
        PG[("PostgreSQL (Supabase / Neon)")]
        Redis[("Redis (Upstash BullMQ)")]
    end

    Vercel --> PG
    Vercel --> Redis
    Vercel --> R2

    Worker <--> Redis
    Worker --> PG
    Worker --> R2
    Worker -- "Internal HTTP (OPENSERP_URL)" --> OpenSERP
```

---

## 7. [BA & SA Scope Decision] ขอบเขตฟีเจอร์ MVP 1 vs MVP 2

| เฟสการพัฒนา | ขอบเขตฟีเจอร์หลัก (Scope) | เหตุผลทางธุรกิจและสถาปัตยกรรม |
| :--- | :--- | :--- |
| **MVP 1 (กำลังทำตอนนี้)** | 1) เรดาร์หาลูกค้า 2 ระดับ (`OpenSERP` + `Crawlee`) + แจ้งเตือน LINE OA<br>2) ตอบคอมเมนต์ & ส่ง **Inbox Auto 24 ชม.** ด้วย **บัญชี Official ของลูกค้าเท่านั้น**<br>3) ระบบสมาชิก + ชำระเงินรายเดือน Stripe Thailand | เปิดตัวทำเงินได้ไวที่สุด กำไรขั้นต้นสูง (~90% เพราะไม่มีต้นทุนค่า API เรนเดอร์วิดีโอแพงๆ), โปร่งใสไม่เสี่ยงโดนแบน และไม่ต้องดูแลฟาร์มบัญชี |
| **MVP 2 (ขยายต่อหลังเปิดตัว)** | 1) **สตูดิโอสร้างคลิปรีวิวสินค้า AI (แนว Arcads.ai)** + ระบบเติมเครดิต Top-up<br>2) **ระบบบัญชีม้า (Warmed-up / Seeded Accounts)** คู่กับระบบกันเม้นต์ชน 3 ชั้น | ต่อยอดเพิ่ม ARPU จากลูกค้าฐานเดิมที่เริ่มได้ยอดขายจากเรดาร์และ Auto-Inbox ใน MVP 1 แล้ว |
