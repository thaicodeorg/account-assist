import dotenv from "dotenv";

dotenv.config();

export const ALLOWED_ACCOUNTS = [
  "1000-เงินสด",
  "1200-ลูกหนี้การค้า",
  "2100-เจ้าหนี้การค้า",
  "5100-ค่าใช้จ่ายสำนักงาน",
  "5200-ค่าไฟฟ้า-ประปา",
  "5300-ค่าเช่า",
  "5400-ค่าโทรศัพท์-อินเทอร์เน็ต",
  "5500-ค่าเดินทาง",
  "6100-ค่าใช้จ่ายเงินเดือน",
] as const;

export const APPROVAL_CONFIG = {
  threshold: parseFloat(process.env.APPROVAL_THRESHOLD ?? "1000"),
  requireManager: true,
};

export const config = {
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434/v1",
  ollamaModel: process.env.OLLAMA_MODEL ?? "llama3.1",
  ollamaTimeoutMs: parseInt(process.env.OLLAMA_TIMEOUT_MS ?? "120000"),
  dbHost: process.env.DB_HOST ?? "localhost",
  dbPort: parseInt(process.env.DB_PORT ?? "3306"),
  dbUser: process.env.DB_USER ?? "root",
  dbPassword: process.env.DB_PASSWORD ?? "",
  dbName: process.env.DB_NAME ?? "accounting_agent",
  maxAmount: 100_000,
  maxTurns: parseInt(process.env.AGENT_MAX_TURNS ?? "10"),
  logLevel: process.env.LOG_LEVEL ?? "info",
} as const;
