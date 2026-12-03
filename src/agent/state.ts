import { WorkflowState, StateEvent, AgentContext } from "./types.js";

const STATE_TOOL_MAP: Record<WorkflowState, string[]> = {
  idle: ["extract_invoice"],
  extracting: [],
  checking_invoice: ["self_check"],
  journaling: ["create_journal_entry"],
  checking_journal: ["self_check"],
  awaiting_confirmation: ["submit_for_approval"],
  completed: [],
};

export class StateMachine {
  constructor(public context: AgentContext = { state: "idle" }) {}

  canCall(toolName: string): boolean {
    const allowed = STATE_TOOL_MAP[this.context.state];
    return allowed.includes(toolName);
  }

  transition(event: StateEvent): void {
    const transitions: Record<WorkflowState, Partial<Record<StateEvent["type"], WorkflowState>>> = {
      idle: { EXTRACT: "checking_invoice" },
      extracting: {},
      checking_invoice: {
        CHECK_INVOICE_PASSED: "journaling",
        CHECK_INVOICE_FAILED: "idle",
      },
      journaling: { CREATE_JOURNAL: "checking_journal" },
      checking_journal: {
        CHECK_JOURNAL_PASSED: "awaiting_confirmation",
        CHECK_JOURNAL_FAILED: "journaling",
      },
      awaiting_confirmation: {
        USER_CONFIRMED: "completed",
      },
      completed: { RESET: "idle" },
    };

    const nextState = transitions[this.context.state]?.[event.type];
    if (!nextState) {
      throw new Error(
        `ไม่สามารถเปลี่ยนสถานะจาก "${this.context.state}" ด้วย event "${event.type}" ได้`
      );
    }

    this.context.state = nextState;

    if (event.type === "EXTRACT") this.context.invoiceId = event.invoiceId;
    if (event.type === "CREATE_JOURNAL") this.context.entryId = event.entryId;
    if (event.type === "CHECK_INVOICE_FAILED" || event.type === "CHECK_JOURNAL_FAILED") {
      this.context.lastError = `${event.type}`;
    }
  }

  get requiredNextAction(): string {
    const map: Record<WorkflowState, string> = {
      idle: "รอผู้ใช้อัปโหลดบิล (extract_invoice)",
      extracting: "รอผลการสกัดข้อมูล",
      checking_invoice: "เรียกใช้ self_check ตรวจสอบบิล",
      journaling: "สร้างรายการบัญชี (create_journal_entry)",
      checking_journal: "เรียกใช้ self_check ตรวจสอบรายการบัญชี",
      awaiting_confirmation: "รอผู้ใช้ยืนยันก่อนส่งอนุมัติ",
      completed: "กระบวนการเสร็จสิ้น",
    };
    return map[this.context.state];
  }
}
