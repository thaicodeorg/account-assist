import { ToolRegistry } from "./registry.js";
import { ExtractInvoiceSchema, extractInvoiceHandler } from "./extract-invoice.js";
import { SelfCheckSchema, selfCheckHandler } from "./self-check.js";
import { CreateJournalSchema, createJournalHandler } from "./create-journal.js";
import { SubmitApprovalSchema, submitForApprovalHandler } from "./submit-approval.js";

export function createToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();

  registry.register({
    name: "extract_invoice",
    description: "สกัดข้อมูลจากบิลที่อัปโหลดและบันทึกลงฐานข้อมูล",
    schema: ExtractInvoiceSchema,
    handler: extractInvoiceHandler,
  });

  registry.register({
    name: "self_check",
    description: "ตรวจสอบความถูกต้องของบิลหรือรายการบัญชีในฐานข้อมูล",
    schema: SelfCheckSchema,
    handler: selfCheckHandler,
  });

  registry.register({
    name: "create_journal_entry",
    description: "สร้างร่างรายการบัญชีสถานะ draft",
    schema: CreateJournalSchema,
    handler: createJournalHandler,
  });

  registry.register({
    name: "submit_for_approval",
    description: "ส่งรายการบัญชีไปขออนุมัติ (ใช้ได้เฉพาะหลังผู้ใช้ยืนยันแล้ว)",
    schema: SubmitApprovalSchema,
    handler: submitForApprovalHandler,
  });

  return registry;
}
