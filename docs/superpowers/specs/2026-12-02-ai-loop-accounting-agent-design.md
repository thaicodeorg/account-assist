# AI Loop Agent — ระบบผู้ช่วยบันทึกบัญชี (Accounting Agent)

> Design spec สำหรับ Agent ที่ฝังอยู่ในระบบบัญชีองค์กร รันบน Ollama + เชื่อมต่อ MySQL

## Intent and Why

สร้างระบบ Agentic AI ที่ช่วยพนักงานบัญชีในกระบวนการ "รับบิล → สกัดข้อมูล → สร้างรายการบัญชี → ตรวจสอบ → ส่งอนุมัติ" โดย:
- ลดความผิดพลาดจากการกรอกข้อมูลด้วยมือ
- บังคับใช้กระบวนการ 7 ขั้นตอน (ไม่สามารถข้าม `self_check` ได้)
- แยกสิทธิ์ชัดเจน: Agent ทำได้แค่สร้าง draft → มนุษย์ตัดสินใจสุดท้าย
- รันได้ทั้งหมดบนเครื่อง local (ไม่ส่งข้อมูลทางการเงินออกไปภายนอก)

## Goals

1. Agent สื่อสารเป็นภาษาไทย ใช้ภาษากระชับ ระบุหน่วยเงิน (บาท)
2. รองรับ workflow บังคับ 7 ขั้นตอน (extract → self_check → journal → self_check → approval)
3. เรียกใช้เครื่องมือได้ทีละ 1 รายการต่อรอบ แล้วรอผลลัพธ์ก่อนตัดสินใจขั้นต่อไป
4. บันทึกข้อมูลลง MySQL: `vendor_invoices`, `journal_entries`, `approval_requests`
5. ตรวจสอบตนเอง (`self_check`) ตรวจสอบความถูกต้องของข้อมูลก่อนดำเนินการต่อ
6. รันบน Ollama (localhost:11434) ไม่ต้องเชื่อมต่อ cloud API

## Non-Goals

1. ไม่ใช่ระบบอนุมัติอัตโนมัติ — ทุกรายการต้องผ่านมนุษย์ก่อนสถานะเปลี่ยน
2. ไม่ใช่ระบบ OCR โดยตรง — สมมติว่าบิลถูกแปลงเป็น structured data ก่อนส่งให้ Agent
3. ไม่รองรับ multi-currency นอกเหนือจากบาท (THB)
4. ไม่มีหน้าเว็บ UI — เป็น API server / CLI agent เท่านั้น

## Anti-Goals

1. ห้าม Agent ตัดสินใจจ่ายเงินหรือโพสต์รายการบัญชีโดยไม่มีการยืนยันจากมนุษย์
2. ห้ามส่งข้อมูลทางการเงินไปยัง cloud API ภายนอก
3. ห้ามสร้างกฎการจับคู่บัญชีใหม่หรือหมวดหมู่บัญชีที่ไม่มีอยู่ในระบบ
4. ห้ามแก้ไขข้อมูลใน `vendor_invoices` หลังจากบันทึกแล้ว

## Constraints

1. **Environment**: Ollama ที่ `localhost:11434`, รองรับ OpenAI-compatible chat API
2. **Database**: MySQL 8.0+, connection ผ่าน `mysql2`
3. **Schema Validation**: Zod สำหรับกำหนด schema ของเครื่องมือทั้งหมด
4. **Language**: TypeScript, Node.js 20+
5. **Agent Loop**: ต้องใช้ custom loop (ไม่ใช่ Stream/UI) เนื่องจาก Ollama ไม่รองรับ function calling แบบเต็มรูปแบบของ OpenAI
6. **One Tool Per Turn**: ให้ LLM ตอบด้วย JSON ที่ระบุ tool ที่จะเรียก → ระบบ execute → ส่ง result กลับ → รอ LLM ตอบครั้งถัดไป

## Approaches Considered

### Approach A: Pure OpenAI Node SDK + Custom Tool Loop
ใช้ `openai` npm package ชี้ base URL ไปที่ Ollama (`http://localhost:11434/v1`) แล้วสร้าง agent loop เองที่ parse tool_calls จาก response แล้ว execute function ด้วยโค้ดเราเอง
- **Pros**: ควบคุม loop ได้เต็มที่, ไม่ติด dependency ใหญ่, Ollama รองรับ `/v1/chat/completions`
- **Cons**: ต้อง parse tool calls เอง (Ollama รองรับ tools ผ่าน JSON schema แต่การส่งกลับอาจไม่สมบูรณ์เหมือน GPT-4)
- **Trade-off**: เสียเวลาสร้าง loop แต่ได้ความยืดหยุ่นสูง

### Approach B: LangChain/LangGraph with Ollama
ใช้ `@langchain/ollama` + LangGraph สร้าง state machine สำหรับ workflow
- **Pros**: ecosystem ใหญ่, มี concept agent/graph ชัดเจน
- **Cons**: bundle size ใหญ่, abstraction หนา, ไม่ตรงกับ spec ที่ระบุ `@openai/agents` + Zod
- **Trade-off**: สะดวกแต่หนักเกินไปสำหรับ use case นี้

### Approach C: Ollama JavaScript SDK + Custom Schema
ใช้ `ollama` npm package โดยตรง แล้วสร้าง tool schema เอง
- **Pros**:  official SDK, native chat API
- **Cons**: ไม่มี built-in tool calling format มาตรฐาน, ต้องสร้าง prompt engineering เอง
- **Trade-off**: ใกล้กับการใช้งานจริงที่สุดแต่ต้อง customize มาก

### Decision: Approach A (OpenAI Node SDK + Custom Loop)
เหตุผล:
1. ตรงกับ spec ที่ระบุ `@openai/agents` + Zod (ใช้ Zod กำหนด schema แล้วแปลงเป็น JSON schema)
2. OpenAI-compatible API ของ Ollama (`/v1/chat/completions`) เสถียรที่สุด
3. Custom loop ช่วยให้ enforce "1 tool per turn" และ workflow 7 ขั้นตอนได้แน่นอน
4. ขนาดเล็ก, ไม่มี dependency ที่ไม่จำเป็น

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│  User (Thai)                                            │
└──────────────┬──────────────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────────────┐
│  Agent Loop (TypeScript)                                │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ System Prompt│  │ Conversation │  │ Tool Router   │  │
│  │ (Thai)      │  │ History      │  │ (4 tools)     │  │
│  └─────────────┘  └──────────────┘  └───────────────┘  │
└──────────────┬──────────────────────┬───────────────────┘
               │                      │
    ┌──────────▼──────────┐  ┌────────▼─────────┐
    │  Ollama (Local LLM) │  │ MySQL Database   │
    │  localhost:11434    │  │  ┌─────────────┐ │
    └─────────────────────┘  │  │vendor_invoices│ │
                             │  │journal_entries│ │
                             │  │approval_reqs │ │
                             │  └─────────────┘ │
                             └──────────────────┘
```

## Parts Decided

1. **System Prompt**: ใช้ Master Prompt ที่ user ให้มา บันทึกเป็นไฟล์ `.md`
2. **Database Schema**: 3 ตารางหลัก (`vendor_invoices`, `journal_entries`, `approval_requests`) + ตาราง `journal_entry_lines` สำหรับรายละเอียด debit/credit
3. **Tools**: 4 tools ตาม spec — `extract_invoice`, `create_journal_entry`, `self_check`, `submit_for_approval`
4. **Agent Loop Pattern**: ReAct-style loop (LLM ตอบ → parse tool call → execute → ส่ง observation → รอ LLM ตัดสินใจครั้งถัดไป)
5. **Response Format**: LLM ต้องตอบเป็น JSON ที่มี `thought` และ `action` (tool call) หรือ `final_response` (ตอบ user)

## What's Left to the Builder

1. การตั้งค่า Ollama model (เราใช้ `llama3.1` หรือ `qwen2.5` เป็น default แต่ user สามารถเปลี่ยนได้)
2. การกำหนด chart of accounts (list บัญชีที่อนุญาต — builder ต้อง hardcode หรือ load จาก config)
3. การ deploy (run as CLI, REST API, หรือ background service)
4. การ handle OCR/file upload (เราสมมติว่า `fileUrl` เป็นข้อมูลที่พร้อมใช้แล้ว)
5. การจัดการ MySQL connection pool และ transaction boundaries
6. การ log/audit trail (ควรมีแต่ไม่บังคับในขั้นตอนแรก)

## Tool Definitions (Zod Schemas)

### `extract_invoice`
```typescript
z.object({
  fileUrl: z.string().url(),
})
```
Returns: `{ invoiceId: string, vendorName: string, amount: number, tax: number, date: string }`

### `self_check`
```typescript
z.object({
  checkType: z.enum(["invoice", "journal_entry"]),
  recordId: z.string(),
})
```
Returns: `{ passed: boolean, issues: string[] }`

### `create_journal_entry`
```typescript
z.object({
  invoiceId: z.string(),
  debitAccount: z.string(),
  creditAccount: z.string(),
  amount: z.number().positive(),
})
```
Returns: `{ entryId: string, status: "draft" }`

### `submit_for_approval`
```typescript
z.object({
  entryId: z.string(),
})
```
Returns: `{ requestId: string, status: "pending_approval" }`

## Workflow Enforcement (สำคัญที่สุด)

ระบบต้อง track state ปัจจุบันของ conversation และบังคับใช้ลำดับขั้นตอน:

```
State Machine:
  IDLE → EXTRACTING (รอ fileUrl)
  EXTRACTING → CHECKING_INVOICE (มี invoiceId)
  CHECKING_INVOICE → JOURNALING (self_check passed)
  JOURNALING → CHECKING_JOURNAL (มี entryId)
  CHECKING_JOURNAL → AWAITING_CONFIRM (self_check passed)
  AWAITING_CONFIRM → COMPLETED (submit_for_approval)
```

Agent ไม่สามารถเรียก tool ที่ไม่ตรงกับ state ปัจจุบันได้
