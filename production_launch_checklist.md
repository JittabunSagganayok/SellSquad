# 🚀 Production Launch Checklist (สิ่งที่ต้องเปลี่ยนจาก Local ก่อนขึ้นใช้งานจริง)

> เอกสารรวบรวมทุกจุดที่เคยตั้งค่าเป็น `localhost` หรือโหมดทดสอบ (`Testing` / `Dev`) ไว้ระหว่างพัฒนาบนเครื่อง เพื่อให้ไล่เช็กและเปลี่ยนเป็นค่า **Production จริง** ได้ครบ 100% ไม่ตกหล่นก่อนเปิดรับลูกค้าจริง

---

## 1. 🔐 เปลี่ยน Callback URL และสถานะแอปของระบบ Login (สำคัญมาก!)

### 1.1 LINE Developers Console (`Channel ID: 2013022847`)
- [ ] **เพิ่ม Callback URL ของ Production:** เข้าแท็บ **LINE Login → Callback URL** แล้วเพิ่ม:
  ```text
  https://<YOUR_DOMAIN>/api/auth/callback/line
  ```
  *(เช่น `https://sellscout.co/api/auth/callback/line` — สามารถใส่ไว้คู่กับ `http://localhost:3005/...` คนละบรรทัด หรือลบ `localhost` ออกเมื่อไม่ใช้แล้ว)*
- [x] **สถานะ Channel:** เปลี่ยนเป็น **`Published`** แล้ว (ล็อกอินได้ทุกบัญชี LINE)

### 1.2 Google Cloud Console (`Project: SellScout` / `uplifted-shine-516916-h5`)
- [ ] **Authorized JavaScript origins:** เข้า **Google Auth platform → Clients (`SellScout Local`)** แล้วเพิ่ม:
  ```text
  https://<YOUR_DOMAIN>
  ```
- [ ] **Authorized redirect URIs:** เพิ่มบรรทัดใหม่:
  ```text
  https://<YOUR_DOMAIN>/api/auth/callback/google
  ```
- [ ] **เปลี่ยนสถานะจาก `Testing` เป็น `In production`:** เข้า **Google Auth platform → Audience** แล้วกดปุ่ม **`Publish App`** เพื่อให้ลูกค้าทุกคนที่มี Gmail ล็อกอินได้ (ไม่จำกัดแค่ Test users)

---

## 2. ⚙️ เปลี่ยน Environment Variables บน Vercel / Railway

> **กฎเหล็ก:** บน Production ห้ามมีคำว่า `http://localhost:3005` หรือ `sk_test_` หลงเหลืออยู่เด็ดขาด

| ตัวแปร (Env Var) | ค่าเดิมตอนพัฒนา (Local) | ค่าที่ต้องเปลี่ยนเป็น Production |
| :--- | :--- | :--- |
| `BETTER_AUTH_URL` | `http://localhost:3005` | `https://<YOUR_DOMAIN>` |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3005` | `https://<YOUR_DOMAIN>` |
| `BETTER_AUTH_SECRET` | Random Dev String | สุ่ม Key ใหม่สำหรับ Prod ยาว 32+ ตัวอักษร |
| `DATABASE_URL` | Neon `production` (Pooled `-pooler`) | ใช้ Neon `production` branch (Pooled `-pooler`) |
| `DATABASE_URL_UNPOOLED` | Neon `production` (Direct) | ใช้สำหรับรัน `drizzle-kit push` / Migration เท่านั้น |
| `LINE_LOGIN_CHANNEL_ID` / `SECRET` | `2013022847` | ใช้ชุดเดิมได้ (หรือแยก Channel Prod ต่างหาก) |
| `GOOGLE_CLIENT_ID` / `SECRET` | `514831891958-...` | ใช้ชุดเดิมได้หลังเพิ่ม Redirect URI ใหม่ + Publish App |
| `GEMINI_API_KEY` | (คีย์ Dev) | คีย์ Production ของ Google AI Studio (เปิด Billing กัน Rate limit) |
| `STRIPE_SECRET_KEY` | `sk_test_...` | **`sk_live_...`** (Stripe Thailand Live Mode) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (จาก Stripe CLI) | **`whsec_...`** จาก Stripe Dashboard Live Webhook |
| `OPENSERP_URL` | `""` (รัน `openserp.exe` ในเครื่อง) | `http://openserp:7070` (Internal Private URL บน Railway) |
| `CRON_SECRET` | `""` (`instrumentation.ts` ตั้งเวลา 60 วิในเครื่องให้อัตโนมัติ) | สุ่ม Secret ยาว 32+ ตัวอักษร สำหรับให้ Vercel/Railway Cron ยิง `GET /api/radar/tick` (`Authorization: Bearer <CRON_SECRET>`) ทุก 5–15 นาที |
| `NEXT_PUBLIC_GA4_ID` | `""` (ปิดไว้ตอน Dev) | Measurement ID จาก Google Analytics 4 (ขึ้นต้นด้วย `G-XXXXXXXXXX`) |
| `NEXT_PUBLIC_META_PIXEL_ID` | `""` (ปิดไว้ตอน Dev) | Dataset / Pixel ID จาก Meta Events Manager (ตัวเลข 15–16 หลัก) |

---

## 3. 🌐 เปลี่ยน URL ในโค้ด & Chrome Extension (`apps/`)

- [ ] **Chrome Extension (`apps/extension/public/manifest.json`):**
  - เพิ่มโดเมนจริงใน `host_permissions` แทน/คู่กับ `http://localhost:3000/*`:
    ```json
    "https://<YOUR_DOMAIN>/*"
    ```
- [ ] **Chrome Extension Popup (`apps/extension/public/popup.html`):**
  - เปลี่ยนค่าเริ่มต้นของ `<input id="apiUrl" value="http://localhost:3000" />` เป็น `https://<YOUR_DOMAIN>` แล้วรัน `npx --yes pnpm@10 --filter @sellsquad/extension build` ก่อนส่งขึ้น Chrome Web Store
- [ ] **Auth `trustedOrigins` (`packages/auth/src/index.ts`):**
  - ตรวจสอบว่า `BETTER_AUTH_URL` / `NEXT_PUBLIC_APP_URL` ชี้ไปที่ `https://<YOUR_DOMAIN>` (ระบบจะดึง `baseURL` เข้า `trustedOrigins` อัตโนมัติ)

---

## 4. 🔔 ตั้งค่า Webhook URL ปลายทางจริง (แทน Tunnel & Stripe CLI)

- [ ] **Stripe Thailand Live Dashboard:**
  - เพิ่ม Webhook Endpoint ใหม่: `https://<YOUR_DOMAIN>/api/webhooks/stripe` (เลือก Event `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`)
- [ ] **Meta Developer App (Facebook Page / IG Auto-Inbox — Sprint 3):**
  - เปลี่ยน Webhook Callback URL จาก `cloudflared tunnel` เป็น: `https://<YOUR_DOMAIN>/api/webhooks/meta`
- [ ] **LINE Messaging API (LINE OA Webhook — Sprint 3):**
  - เปลี่ยน Webhook URL ใน LINE Developers Console เป็น: `https://<YOUR_DOMAIN>/api/webhooks/line`

---

## 5. 📊 ติดตั้งและทดสอบระบบวัดผลโฆษณา (GA4, Meta Pixel & ลิงก์ UTM)

- [ ] **สร้างและใส่ ID จริงบน Production (~10 นาที):**
  - **GA4:** เข้า Google Analytics → Admin → Create Property → Web Stream → คัดลอก **Measurement ID (`G-XXXXXXXXXX`)** ใส่ใน `NEXT_PUBLIC_GA4_ID`
  - **Meta Pixel:** เข้า Meta Events Manager → Connect Data → Web → Meta Pixel → คัดลอก **Dataset / Pixel ID** ใส่ใน `NEXT_PUBLIC_META_PIXEL_ID`
- [ ] **ทดสอบยิง Event จริงด้วย Meta Pixel Helper + GA4 Realtime:**
  - เข้า `https://<YOUR_DOMAIN>` → เช็กว่าขึ้น `PageView`
  - กดทดลองสแกนฟรี → เช็กว่าขึ้น `Search` (`trial_scan`)
  - กดสมัคร / ล็อกอิน → เช็กว่าขึ้น `CompleteRegistration` (`sign_up`)
  - กดอัปเกรดแพ็กเกจ → เช็กว่าขึ้น `InitiateCheckout` (`begin_checkout`) และหลังจ่ายสำเร็จขึ้น `Purchase` (`purchase`)
- [ ] **สร้างลิงก์ UTM ทุกช่องทางก่อนยิงแอด / แปะโปรไฟล์:**
  - ใช้รูปแบบ `https://<YOUR_DOMAIN>/?utm_source=...&utm_medium=...&utm_campaign=...&utm_content=...` (เช่น `utm_source=tiktok&utm_medium=paid_social&utm_campaign=th_watch_q1&utm_content=clip1_rolex`) และเติม `&lang=en` สำหรับแอดฝั่ง US/EU

---

## 6. 🛡️ ตรวจความปลอดภัย & คุณภาพก่อนกด Launch

- [ ] อุดช่องโหว่โหมด Dev: ตรวจสอบว่าปิดการล็อกอินแบบไม่ผ่าน OAuth จริงบน Production (`NODE_ENV === "production"` ต้องบังคับผ่าน LINE / Google OAuth จริงเท่านั้น)
- [ ] รัน `npx --yes pnpm@10 typecheck` และ `npx --yes pnpm@10 build` ผ่านครบ 100%
- [ ] รัน `npx --yes pnpm@10 test:all` และ `npx --yes pnpm@10 test:db` ผ่านเขียวทุกข้อ
- [ ] ทดสอบล็อกอินด้วย LINE & Google จริงบนโดเมน `https://<YOUR_DOMAIN>` + ทดสอบจ่าย `฿1` จริงผ่าน QR PromptPay 1 รอบก่อนยิง Ads เก็บลูกค้าครับ
