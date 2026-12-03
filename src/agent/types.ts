export type WorkflowState =
  | "idle"
  | "extracting"
  | "checking_invoice"
  | "journaling"
  | "checking_journal"
  | "awaiting_confirmation"
  | "completed";

export type StateEvent =
  | { type: "EXTRACT"; invoiceId: string }
  | { type: "CHECK_INVOICE_PASSED" }
  | { type: "CHECK_INVOICE_FAILED" }
  | { type: "CREATE_JOURNAL"; entryId: string }
  | { type: "CHECK_JOURNAL_PASSED" }
  | { type: "CHECK_JOURNAL_FAILED" }
  | { type: "USER_CONFIRMED" }
  | { type: "RESET" };

export interface AgentContext {
  state: WorkflowState;
  invoiceId?: string;
  entryId?: string;
  lastError?: string;
}
