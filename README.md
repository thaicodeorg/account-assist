# AI Accounting Agent 🧮

ระบบผู้ช่วยบันทึกบัญชี AI Agent ที่รันบน **Ollama (Local LLM)** + **MySQL** โดยไม่ต้องพึ่ง OpenAI API Key หรือบริการภายนอก

## ✨ ฟีเจอร์หลัก

- **สกัดข้อมูลบิล** — วิเคราะห์ไฟล์บิล/ใบเสร็จ และแยกข้อมูลสำคัญอัตโนมัติ
- **ตรวจสอบความถูกต้อง** — Self-check 2 รอบ (invoice + journal entry)
- **สร้างรายการบัญชี** — บันทึกบัญชีอัตโนมัติ (debit/credit)
- **ระบบอนุมัติ** — รายการมูลค่าสูงเกิน threshold ต้องผ่าน manager ก่อนโพสต์
- **Audit log** — บันทึกทุกการเปลี่ยนแปลงย้อนกลับได้
- **ทำงานแบบ interactive** — คุยกับ agent ผ่าน CLI แบบ real-time

---

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   User CLI  │────▶│  Agent Loop  │────▶│   Ollama    │
│  (index.ts) │◄────│ (src/agent/) │◄────│ (Local LLM) │
└─────────────┘     └──────┬───────┘     └─────────────┘
                           │
                    ┌──────┴──────┐
                    │ Tool Registry │
                    │(src/tools/)   │
                    └──────┬───────┘
                           │
                    ┌──────┴──────┐
                    │    MySQL    │
                    │(src/db/)    │
                    └─────────────┘
```

---

## 📁 Project Structure

```
account-assist/
├── src/
│   ├── agent/              # Agent loop, state, prompts
│   │   ├── loop.ts         # หัวใจหลัก: วนรับ input → คิด → ตอบ
│   │   ├── prompt.ts       # System prompt ที่ส่งให้ LLM
│   │   ├── state.ts        # จัดการสถานะการสนทนา
│   │   └── types.ts        # TypeScript interfaces
│   ├── tools/              # เครื่องมือที่ agent เรียกใช้
│   │   ├── extract-invoice.ts
│   │   ├── create-journal.ts
│   │   ├── self-check.ts
│   │   ├── submit-approval.ts
│   │   └── registry.ts     # ลงทะเบียนเครื่องมือทั้งหมด
│   ├── db/                 # Database connection & queries
│   │   ├── connection.ts
│   │   ├── queries.ts
│   │   └── schema.sql      # DDL สร้างตาราง
│   ├── config/             # ตั้งค่า environment
│   ├── validators/         # Zod schemas ตรวจข้อมูล
│   └── index.ts            # Entry point (CLI)
├── tests/                  # ยังไม่มี test (รอเติม)
├── docker-compose.yml      # รัน MySQL + Ollama + App
├── Dockerfile
├── package.json
└── tsconfig.json
```

---

## 🚀 Quick Start — Docker Compose (แนะนำ)

```bash
# 1. Clone และเข้าโฟลเดอร์
cd account-assist

# 2. คัดลอก environment
cp .env.example .env

# 3. Build และ run ทั้งหมด
docker compose up -d --build

# 4. ดู logs รอ Ollama pull model เสร็จ
docker compose logs -f app

# 5. เข้าใช้งาน agent
docker attach accounting-agent

# 6. หยุดระบบ
docker compose down
```

### Services

| Service | Container | Port | บทบาท |
|---------|-----------|------|-------|
| `app` | accounting-agent | — | AI Agent (Node.js/TypeScript) |
| `mysql` | accounting-mysql | 3306 | ฐานข้อมูล |
| `ollama` | accounting-ollama | 11434 | Local LLM (llama3.1) |

---

## 💻 Local Development (ไม่ใช้ Docker)

### Prerequisites

- [Node.js](https://nodejs.org/) >= 20.0.0
- [MySQL](https://mysql.com/) 8.0+
- [Ollama](https://ollama.com/) (ติดตั้งและ pull `llama3.1`)

### ขั้นตอน

```bash
# 1. ติดตั้ง dependencies
npm install

# 2. สร้างไฟล์ .env
cp .env.example .env
# แก้ OLLAMA_BASE_URL เป็น http://localhost:11434/v1
# แก้ DB_HOST เป็น localhost

# 3. สร้าง database และตาราง
mysql -u root -p < src/db/schema.sql

# 4. Run dev mode (tsx + watch)
npm run dev

# 5. หรือ build แล้วรัน
npm run build
npm start
```

---

## 🛠️ คำสั่งที่มีประโยชน์

```bash
# Dev mode (hot reload ด้วย tsx)
npm run dev

# Build TypeScript → dist/
npm run build

# Run production build
npm start

# รีสตาร์ทเฉพาะ app (Docker)
docker compose up -d --build app

# เข้า MySQL
docker exec -it accounting-mysql mysql -u agent -p agent_secret

# ดู Ollama models
docker exec accounting-ollama ollama list

# ล้างข้อมูลทั้งหมด (รวม volumes)
docker compose down -v

# รีเซ็ต Ollama model
docker exec accounting-ollama ollama pull llama3.1
```

---

## 🗄️ Database Schema

| ตาราง | หน้าที่ |
|--------|--------|
| `vendor_invoices` | เก็บข้อมูลบิล/ใบเสร็จที่สกัดได้ |
| `journal_entries` | รายการบัญชี (debit/credit) |
| `approval_requests` | คำขออนุมัติสำหรับรายการมูลค่าสูง |
| `audit_log` | บันทึกการเปลี่ยนแปลงทุกอย่าง |

---

## 🔄 Agent Workflow

```
User Input
    │
    ▼
┌─────────────────┐
│ extract_invoice │ ◄── สกัดข้อมูลจากบิล
└────────┬────────┘
         │
    ┌────┴────┐
    ▼         ▼
 success   ล้มเหลว
    │         │
    ▼         ▼
┌────────┐  แจ้ง user
│self_check("invoice")
└────┬───┘
     │
     ▼
┌──────────────────┐
│create_journal_entry│ ◄── สร้างรายการบัญชี (draft)
└────────┬─────────┘
         │
    ┌────┴────┐
    ▼         ▼
 success   ล้มเหลว
    │         │
    ▼         ▼
┌────────┐  แจ้ง user
│self_check("journal")
└────┬───┘
     │
     ▼
  รอ user ยืนยัน
     │
     ▼
┌──────────────────┐
│submit_for_approval│ ◄── ถ้าเกิน threshold ส่งอนุมัติ
└──────────────────┘
```

### คำสั่งใน CLI

| คำสั่ง | ผลลัพธ์ |
|--------|---------|
| `exit` | ออกจากโปรแกรม |
| `reset` | ล้างสถานะการสนทนา (เริ่มใหม่) |

---

## ⚙️ Environment Variables

| ตัวแปร | ค่าเริ่มต้น | คำอธิบาย |
|---------|------------|----------|
| `OLLAMA_MODEL` | llama3.1 | รุ่น LLM ที่ใช้ |
| `OLLAMA_TIMEOUT_MS` | 120000 | Timeout เรียก Ollama (ms) |
| `DB_HOST` | mysql | ที่อยู่ MySQL |
| `DB_NAME` | accounting_agent | ชื่อ database |
| `AGENT_MAX_TURNS` | 10 | จำกัดรอบการคิดของ agent |
| `AGENT_MAX_AMOUNT` | 100000 | วงเงินสูงสุดที่ agent บันทึกได้ |
| `APPROVAL_THRESHOLD` | 1000 | เงินเกินนี้ต้อง manager อนุมัติ |
| `LOG_LEVEL` | info | ระดับ log (debug/info/warn/error) |

---

## 🧪 Testing

```bash
# รัน unit/integration tests (ด้วย Vitest)
npm test
```

> ⚠️ โปรเจกต์นี้ยังไม่มี test case เต็มรูปแบบ แนะนำให้เพิ่มใน `tests/unit/` และ `tests/integration/`

---

## 📝 การพัฒนาต่อ

- [ ] เพิ่ม unit tests สำหรับแต่ละ tool
- [ ] เพิ่ม integration tests สำหรับ agent loop
- [ ] รองรับหลายภาษา (i18n)
- [ ] เพิ่ม web UI (React/Vue)
- [ ] รองรับ model อื่นนอกจาก llama3.1
- [ ] เพิ่มระบบ authentication

---

## 📄 License

MIT
