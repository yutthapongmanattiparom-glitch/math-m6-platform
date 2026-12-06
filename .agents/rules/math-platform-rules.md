---
trigger: always_on
---

# Engineering & Agent Rules — Math M.6 Platform

ไฟล์นี้คือกฎบังคับสำหรับ AI Agent (Antigravity) และนักพัฒนาทุกคน ห้ามละเมิดกฎในหมวด Security และ Architecture โดยเด็ดขาด

## 1. Tech Stack Lock (ห้ามเปลี่ยนเครื่องมือหลักโดยไม่ได้รับอนุญาต)
- **Framework:** Next.js (App Router) + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS + shadcn/ui + Lucide Icons
- **Database & Auth:** Supabase (PostgreSQL + `@supabase/ssr`)
- **Math Rendering:** KaTeX (`katex` / `react-katex`) — ห้ามใช้ `dangerouslySetInnerHTML` โดยไม่ผ่านการ sanitize หรือใช้ KaTeX render option `throwOnError: false`
- **Object Storage:** Cloudflare R2 (เชื่อมต่อผ่าน `@aws-sdk/client-s3` ด้วย Presigned URL จากฝั่ง Server เท่านั้น)
- **Spreadsheet Export:** `exceljs` หรือ `xlsx` (รองรับภาษาไทยสมบูรณ์)
- **Validation:** `zod` สำหรับตรวจสอบ Input ทุก API Route และ Server Action

## 2. Critical Security & Anti-Cheat Rules (กฎเหล็กด้านความปลอดภัย)
1. **ZERO Answer Key Leakage:**
   - เฉลยข้อสอบถูกแยกไว้ในตาราง `question_answer_keys` เท่านั้น
   - ห้าม query ตาราง `question_answer_keys` จาก Client Component หรือส่งคอลัมน์เฉลยลงไปใน payload ของหน้านักเรียนระหว่างทำสอบเด็ดขาด
   - การตรวจข้อสอบปรนัยและเติมคำตอบสั้น ต้องทำงานผ่าน **Server Action หรือ Next.js API Route** ที่ใช้สิทธิ์ Server (Service Role หรือ Secure RPC) หลังนักเรียนกดยืนยันส่งข้อสอบเท่านั้น
2. **RLS First:**
   - ทุกตารางในฐานข้อมูลต้องเปิด Row-Level Security (RLS)
   - ห้ามใช้ `SUPABASE_SERVICE_ROLE_KEY` ในโค้ดฝั่ง Client หรือไฟล์ที่นำเข้าโดย Client Component เด็ดขาด ใช้ได้เฉพาะ Server-side utilities ที่จำเป็น (เช่น ระบบตัดเกรดอัตโนมัติ หรือเขียน `audit_logs`)
3. **Server-Side Time Enforcement:**
   - ห้ามเชื่อเวลาจากเครื่องของนักเรียนในการตรวจว่าหมดเวลาสอบแล้วหรือยัง ต้องตรวจสอบเทียบกับ `NOW()` ของ Server / Database เสมอ (อนุโลม Grace Period สูงสุด 30 วินาทีสำหรับการซิงก์หลังหมดเวลา)
4. **Private Exam Images (PDPA Compliance):**
   - บัคเก็ต Cloudflare R2 ที่เก็บรูปถ่ายลายมือนักเรียนต้องเป็น **Private Bucket** ห้ามเปิด Public URL
   - การอัปโหลดและเปิดดูรูปภาพต้องขอ **Presigned URL อายุสั้น** (Upload: 5 นาที, View: 15 นาที) ผ่าน API Route ที่ตรวจสอบสิทธิ์แล้วว่าผู้ขอเป็นเจ้าของคำตอบหรือครูประจำห้องนั้นจริง
5. **Audit Trail:**
   - ทุกครั้งที่ครูแก้ไขคะแนนสอบ (`final_score`) หลังจากประกาศผลแล้ว หรือส่งออกข้อมูลคะแนนทั้งห้อง ต้องบันทึกเหตุการณ์ลงตาราง `audit_logs`

## 3. Math UX & Performance Rules
1. **Math Equation Input:**
   - สร้าง Reusable Component `<MathToolbar />` สำหรับจิ้มแทรกสัญลักษณ์ ม.6 (LaTeX) ลงใน Textarea พร้อม `<MathPreview />` แสดงผล KaTeX แบบ Real-time ข้างใต้
2. **Client-Side Image Compression:**
   - ก่อนอัปโหลดภาพวิธีทำอัตนัยขึ้น R2 ต้องประมวลผลบนเบราว์เซอร์ (Canvas API) ให้ผู้ใช้ครอป/หมุนภาพได้ แปลงเป็นความกว้างสูงสุด 1600px คุณภาพ WebP/JPEG โดยให้ขนาดไฟล์ไม่เกิน **300 KB**
3. **Offline-Resilient Exam State:**
   - ระหว่างทำสอบ เก็บ Draft คำตอบไว้ใน `localStorage` ด้วย Key รูปแบบ `exam_draft:{assessmentId}:{studentId}` ทุกครั้งที่คำตอบเปลี่ยน และ Debounce ซิงก์ขึ้นฐานข้อมูลทุก 5–10 วินาที
   - แสดงสถานะการเชื่อมต่อชัดเจนบนมุมขวาบน (`บันทึกแล้ว` / `กำลังซิงก์` / `ออฟไลน์ — บันทึกในเครื่องแล้ว`)
4. **Iframe Security สำหรับสื่อ Interactive:**
   - การฝัง GeoGebra / Desmos ต้องตรวจสอบ URL Whitelist (`geogebra.org`, `desmos.com`, `youtube.com`, `youtu.be`) ก่อนบันทึกและก่อน Render `<iframe>`

## 4. Coding & Antigravity Workflow Rules
1. **Plan Before Coding:** ก่อนสร้างหรือแก้ไขไฟล์มากกว่า 2 ไฟล์ ให้สรุปแผนรายการไฟล์ที่จะสร้าง/แก้ และผลกระทบต่อตารางฐานข้อมูลให้ผู้ใช้ยืนยันก่อนทุกครั้ง
2. **Vertical Slices:** พัฒนาและทดสอบให้จบทีละโมดูลตามลำดับ:
   - Slice 1: Auth + Profile + Classroom & Join Code
   - Slice 2: Lessons + KaTeX + Interactive Embed + Presentation Mode
   - Slice 3: Question Bank + Rubric Builder + Assessment Setup
   - Slice 4: Student Exam Runner (Auto-save + Image Upload + Server Auto-grade)
   - Slice 5: Teacher Grading Studio + Individual Report + Excel Export
3. **No Silent Mock Data:** ห้ามใส่ข้อมูลจำลอง (Hardcoded Mock Data) ทิ้งไว้ในโค้ด Production ให้เชื่อมต่อกับฐานข้อมูล Supabase จริงตั้งแต่ Slice 1
4. **Type Safety:** สร้าง TypeScript types จาก Schema ของ Supabase และห้ามใช้ `any` ในโค้ดธุรกิจหลัก
5. **UI Language:** อินเทอร์เฟซทั้งหมดสำหรับครูและนักเรียนต้องเป็น **ภาษาไทยที่อ่านเป็นธรรมชาติ** (หลีกเลี่ยงการแปลตรงตัวจากภาษาอังกฤษ) และรองรับฟอนต์ภาษาไทยที่อ่านง่าย (เช่น `IBM Plex Sans Thai` หรือ `Prompt`) คู่กับฟอนต์คณิตศาสตร์ของ KaTeX