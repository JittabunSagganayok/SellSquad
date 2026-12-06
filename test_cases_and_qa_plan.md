# 🧪 แผนการทดสอบระบบ & รายการ Test Cases ทั้งหมด (SellScout QA & Automated Test Plan)

> เอกสารรวบรวม **Test Cases มาตรฐานระดับ Production** สำหรับแพลตฟอร์ม **SellScout** ครอบคลุมทั้ง **Functional, Security / Anti-Abuse, Pricing & Paywall Fence, AI Thai Spam Filtering และ Browser E2E UI** พร้อมคำสั่งรัน Automated Test อัตโนมัติ

---

## ⚡ คำสั่งรัน Automated Tests ที่เตรียมไว้ในโปรเจกต์

| คำสั่ง | ประเภทการทดสอบ | สิ่งที่สคริปต์ตรวจให้อัตโนมัติ |
| :--- | :--- | :--- |
| `npx --yes pnpm@10 test:unit` | **Unit & Security Suite** (`scripts/test-unit.ts`) | กรองสแปมแม่ค้าไทย, แปลงเบอร์โทร `+66`, ป้องกันปลอมคุกกี้ HMAC, ตรวจเพดานฟีเจอร์แต่ละแพ็กเกจราคา (`0฿ / 199฿ / 990฿ / 2,490฿`) |
| `npx --yes pnpm@10 test:radar` | **Offline AI Radar Simulation** (`apps/worker/src/test-radar-offline.ts`) | จำลองโพสต์กลุ่ม Facebook ปะปนแม่ค้าขายของ ตรวจความแม่นยำการคัดออกและการร่างคำตอบ 3 โทน |
| `npx --yes pnpm@10 test:e2e` | **Live API + Playwright Browser E2E** (`scripts/test-e2e.ts`) | ยิง API จริง + เปิด Chrome จำลองคนกดหน้าเว็บตั้งแต่ยังไม่ล็อกอิน → ติด Auth Gate → สมัครสมาชิก → สแกนครบ 3 ครั้ง → ติด Paywall ครั้งที่ 4 → ตรวจไม่ให้ลิงก์เบลอหลุดใน Network JSON |
| `npx --yes pnpm@10 test:all` | **Full Regression Suite** | รันครบทุกชุดข้างต้นต่อเนื่องในคำสั่งเดียว (เหมาะรันก่อน Deploy หรือก่อนกด `sync:save`) |

---

## 📋 ตาราง Test Cases แยกตามโมดูล (30 Test Cases)

### โมดูล 1: ตัวกรองสแปมแม่ค้าไทย & ระบบให้คะแนน AI (`TC-AI`)
| Test ID | ชื่อเคสทดสอบ | ข้อมูลนำเข้า (Input) | ผลลัพธ์ที่คาดหวัง (Expected Result) | สถานะ Automate |
| :--- | :--- | :--- | :--- | :---: |
| `TC-AI-01` | บล็อกโพสต์แม่ค้าคำว่า `พร้อมส่ง` / `เก็บปลายทาง` | `"เซรั่มลดรอยสิว พร้อมส่งจ้า มีเก็บปลายทาง ทักแชท"` | `passesStageOneFilter` คืนค่า `passed: false` ทันที (เสียค่า LLM `0฿`) | ✅ Automated |
| `TC-AI-02` | บล็อกโพสต์ติดป้ายราคาไทย (`290.-`, `1,590.-`) | `"ปล่อยเซรั่มของแท้ ขวดละ 390.- ส่งฟรี"` | `passed: false` ด้วยกฎ Regex ราคาขายปลีกไทย | ✅ Automated |
| `TC-AI-03` | บล็อกโพสต์หาตัวแทนจำหน่าย & ลิงก์ Affiliate | `"รับตัวแทนไม่สต๊อก พิกัด https://s.shopee.co.th/xyz"` | `passed: false` ทันที ไม่ส่งเข้าคิวให้คะแนน | ✅ Automated |
| `TC-AI-04` | บล็อกคำต้องห้ามเฉพาะแคมเปญ (`Negative Keywords`) | โพสต์มีคำว่า `"ส่งต่อมือสอง"` เมื่อร้านตั้งเป็นคำต้องห้าม | `passed: false` (`reason: "negative_keyword"`) | ✅ Automated |
| `TC-AI-05` | ปล่อยผ่านโพสต์คนหาซื้อจริง (ทั้ง C2C & B2B) | `"ตามหา Rolex Submariner มือสอง นัดรับ กทม."` / `"แนะนำเซรั่มผิวแพ้ง่ายหน่อยค่ะ"` | `passed: true` ส่งต่อให้ AI ประเมินโอกาสซื้อ (`0–100%`) | ✅ Automated |
| `TC-AI-06` | ร่างคำตอบภาษาไทยครบ 3 โทน + คำลงท้ายถูกต้อง | สินค้า `ClearSkin` + คำลงท้าย `ค่ะ` | ได้ข้อความครบทั้ง `user_review`, `expert_guru`, `polite_admin` ลงท้ายสุภาพและไม่มีคำโฆษณาแข็ง | ✅ Automated |

---

### โมดูล 2: ระบบยืนยันตัวตน เบอร์มือถือไทย & ความปลอดภัยคุกกี้ (`TC-AUTH`)
| Test ID | ชื่อเคสทดสอบ | ข้อมูลนำเข้า (Input) | ผลลัพธ์ที่คาดหวัง (Expected Result) | สถานะ Automate |
| :--- | :--- | :--- | :--- | :---: |
| `TC-AUTH-01` | แปลงเบอร์มือถือไทย `08x/09x/06x` เป็น E.164 | `"081-234-5678"`, `"095 111 2222"` | คืนค่า `"+66812345678"`, `"+66951112222"` | ✅ Automated |
| `TC-AUTH-02` | รองรับเบอร์ที่ใส่รหัสประเทศ `+66` หรือ `66` มาแล้ว | `"+66812345678"`, `"66812345678"` | คืนค่ามาตรฐาน `"+66812345678"` ไม่ซ้ำ `+6666` | ✅ Automated |
| `TC-AUTH-03` | ปฏิเสธเบอร์บ้าน / เบอร์สั้นผิดรูปแบบ | `"02-123-4567"`, `"08123"`, `"abcdef"` | โยน Error รูปแบบเบอร์มือถือไทยไม่ถูกต้อง | ✅ Automated |
| `TC-AUTH-04` | ป้องกันการปลอมแปลงคุกกี้สมาชิก (`HMAC Tamper`) | แก้ไข `memberId` ในคุกกี้ `sellscout_member` เอง | ลายเซ็น HMAC ไม่ตรง ระบบปฏิเสธคุกกี้เป็น `null` ทันที | ✅ Automated |
| `TC-AUTH-05` | ป้องกันการกดล็อกเอาต์แล้วล็อกอินบัญชีเดิมเพื่อรีเซ็ตโควตาฟรี | ล็อกอินด้วย `contact` เดิมซ้ำหลังใช้สแกนครบ 3 ครั้ง | ได้ `memberId` เดิม โควตายังคงเหลือ `0/3` เท่าเดิม | ✅ Automated |

---

### โมดูล 3: โหมดทดลองสแกนฟรี 3 ครั้ง & ระบบกั้น Paywall (`TC-PLG`)
| Test ID | ชื่อเคสทดสอบ | ข้อมูลนำเข้า (Input) | ผลลัพธ์ที่คาดหวัง (Expected Result) | สถานะ Automate |
| :--- | :--- | :--- | :--- | :---: |
| `TC-PLG-01` | บล็อกผู้เยี่ยมชมที่ยังไม่สมัครสมาชิกไม่ให้ยิง API สแกน | `POST /api/trial-scan` โดยไม่มีคุกกี้สมาชิก | คืน HTTP `401` (`code: "AUTH_REQUIRED"`) | ✅ Automated |
| `TC-PLG-02` | ตรวจสอบคำค้นหาสั้นเกินไป | `POST /api/trial-scan` ด้วย `{ query: "a" }` | คืน HTTP `400` แจ้งให้พิมพ์อย่างน้อย 2 ตัวอักษร | ✅ Automated |
| `TC-PLG-03` | สมาชิกใหม่สแกนครั้งที่ 1–3 สำเร็จและหักโควตาถูกต้อง | สแกน 3 ครั้งต่อเนื่อง | ครั้งที่ 1 เหลือ `2/3`, ครั้งที่ 2 เหลือ `1/3`, ครั้งที่ 3 เหลือ `0/3` | ✅ Automated |
| `TC-PLG-04` | บล็อกการสแกนครั้งที่ 4 เมื่อโควตาฟรีหมด | สแกนครั้งที่ 4 ในบัญชีเดิม | คืน HTTP `402` (`code: "QUOTA_EXHAUSTED"`) ชวนอัปเกรด `฿199` | ✅ Automated |
| `TC-PLG-05` | **Data Leak Security:** โพสต์ที่ติดเบลอต้องไม่มี URL หลุดใน JSON | ตรวจ Network Payload ของ `lockedLeads` | เปิดเต็มเฉพาะ `unlockedLeads` 2 ตัวแรก ส่วน `lockedLeads` ไม่มีฟิลด์ `postUrl` หลุดไปหน้าบ้านเด็ดขาด | ✅ Automated |

---

### โมดูล 4: โครงสร้างราคาใหม่ & เส้นกั้นฟีเจอร์ (`TC-BILL`)
| Test ID | ชื่อเคสทดสอบ | ข้อมูลนำเข้า (Input) | ผลลัพธ์ที่คาดหวัง (Expected Result) | สถานะ Automate |
| :--- | :--- | :--- | :--- | :---: |
| `TC-BILL-01` | แพ็ก `Personal Pass` (`199฿`) เป็นการจ่ายครั้งเดียว 30 วัน | ตรวจสเปก `SELLSQUAD_PLANS.personal` | `priceThb === 199`, `billingMode === "one_time_30d"`, `maxCampaigns === 1` | ✅ Automated |
| `TC-BILL-02` | เส้นกั้นไม่ให้ร้านค้าใหญ่ใช้แพ็ก `199฿` แทน `990฿` | ตรวจสิทธิ์ `maxDeepGroups` และ `autoInboxLimit` ของ `personal` | `maxDeepGroups === 0` และ `autoInboxLimit === null` (ต่อเพจไม่ได้) | ✅ Automated |
| `TC-BILL-03` | แพ็ก `Shop Pro` (`990฿/เดือน`) เปิดฟีเจอร์ร้านค้าครบชุด | ตรวจสเปก `SELLSQUAD_PLANS.pro` | `priceThb === 990`, `maxCampaigns === 3`, `maxDeepGroups === 5`, `autoInboxLimit === 1500` | ✅ Automated |
| `TC-BILL-04` | แพ็ก `Business / Agency` (`2,490฿/เดือน`) ไม่จำกัดแชท | ตรวจสเปก `SELLSQUAD_PLANS.agency` | `priceThb === 2490`, `maxCampaigns === 10`, `autoInboxLimit === "unlimited"`, `teamSeats === 5` | ✅ Automated |
| `TC-BILL-05` | API สร้างหน้าจ่ายเงินแจ้งข้อความชัดเจนเมื่อยังไม่ใส่คีย์ Stripe | `POST /api/billing/checkout` ในเครื่อง Dev | คืน HTTP `400` พร้อมข้อความภาษาไทยอ่านเข้าใจง่าย ไม่แครช `500` | ✅ Automated |

---

### โมดูล 5: ทดสอบการแสดงผลและกดใช้งานจริงบนเบราว์เซอร์ (`TC-UI` — Playwright E2E)
| Test ID | ชื่อเคสทดสอบ | ขั้นตอนจำลองบนเบราว์เซอร์จริง | ผลลัพธ์ที่คาดหวัง (Expected Result) | สถานะ Automate |
| :--- | :--- | :--- | :--- | :---: |
| `TC-UI-01` | โหลดหน้าแรก `SellScout` + Mascot + การ์ดสัญญาณลูกค้า | เปิด `/` เช็ก Navbar, Mascot น้องชิบะ, คลิกการ์ดสัญญาณลูกค้า | แสดงชื่อ `SellScout`, โลโก้เรดาร์, คลิกการ์ดสลับโพสต์ `1/3 → 2/3` ไม่มี Console Error | ✅ Automated |
| `TC-UI-02` | ผู้เยี่ยมชมกดสแกนที่ `#try-scan` ติดด่านสมัครสมาชิก | คลิกปุ่มคำค้นตัวอย่าง → คลิก `ทดลองสแกนหาคนซื้อฟรี` | เปิดกล่องสมัครสมาชิกฟรี (`สำหรับสมาชิกเท่านั้น`) ไม่ยอมให้สแกนข้ามล็อกอิน | ✅ Automated |
| `TC-UI-03` | สมัครสมาชิกผ่าน LINE แล้วแสดงโพสต์จริง + การ์ดเบลอชวนจ่าย `฿199` | คลิก `เข้าสู่ระบบด้วย LINE แล้วดูผลสแกนทันที` | แสดงโพสต์ปลดล็อก 2 ใบ + ปุ่มคัดลอกคำตอบ + การ์ดเบลอพร้อมปุ่ม `ปลดล็อก ฿199 (QR PromptPay)` | ✅ Automated |
| `TC-UI-04` | ตรวจตารางราคาใหม่ครบทั้งหน้าแรกและหน้า `/dashboard/billing` | เลื่อนดู `#pricing` และเปิด `/dashboard/billing` | แสดงครบทั้ง `฿0`, `฿199 / 30 วัน`, `฿990 / เดือน`, `฿2,490 / เดือน` ตรงกันทุกหน้า | ✅ Automated |
| `TC-UI-05` | ตรวจหน้า Dashboard หลัก, สร้างแคมเปญ, ถาดลูกค้า และ Video Studio | เปิด `/dashboard`, `/campaigns/new`, `/leads`, `/video-studio` | โหลดสำเร็จ HTTP `200` ทุกหน้า และหน้า Video Studio มีป้าย `เร็วๆ นี้ (Coming Soon)` ชัดเจน | ✅ Automated |
