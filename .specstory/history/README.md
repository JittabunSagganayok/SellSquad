# 📜 SpecStory Chat History (Cross-Machine AI Sync)

โฟลเดอร์นี้เก็บประวัติแชทการออกแบบและพัฒนา **SellSquad** ในรูปแบบ Markdown มาตรฐานของ **SpecStory** (ผ่านการกรอง API Keys / Secrets และตัดชื่อ User เครื่องออกอัตโนมัติแล้ว) เพื่อซิงค์ผ่าน Git ข้ามเครื่อง

## วิธีใช้งานเมื่อสลับไปทำอีกเครื่อง (Machine 2)

1. ดึงโค้ดและประวัติแชทล่าสุดลงเครื่อง:
   ```bash
   npx --yes pnpm@10 sync:load
   ```
2. เปิดแชทใหม่บน **Antigravity** (หรือ Claude Code / Cursor) แล้วพิมพ์สั่ง AI สั้นๆ ว่า:
   > *"อ่าน `AGENTS.md` และไฟล์ล่าสุดใน `.specstory/history/` เพื่อเข้าใจบริบทโปรเจกต์ล่าสุด แล้วลุยงานต่อได้เลย"*
3. เมื่อทำงานบนเครื่องนั้นเสร็จ ก่อนสลับกลับ ให้รัน:
   ```bash
   npx --yes pnpm@10 sync:save "สรุปสิ่งที่ทำเพิ่ม"
   ```
   *(คำสั่ง `sync:save` จะรัน `export-specstory.mjs` แปลงแชทล่าสุดเป็น Markdown ลงโฟลเดอร์นี้อัตโนมัติก่อน Push ขึ้น GitHub)*
