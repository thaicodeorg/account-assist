import { z } from "zod";
import { randomUUID } from "crypto";
import { getJournalEntry, updateJournalStatus, insertApprovalRequest } from "../db/queries.js";
import { APPROVAL_CONFIG } from "../config/index.js";

export const SubmitApprovalSchema = z.object({
  entryId: z.string().min(1, { message: "entryId ต้องระบุ" }),
});

export async function submitForApprovalHandler(args: z.infer<typeof SubmitApprovalSchema>) {
  const entry = await getJournalEntry(args.entryId);
  if (!entry) {
    return { success: false, error: "ไม่พบรายการบัญชีที่ระบุ" };
  }
  if (entry.status !== "draft") {
    return {
      success: false,
      error: `ไม่สามารถส่งอนุมัติได้: สถานะปัจจุบันเป็น '${entry.status}' (ต้องเป็น 'draft')`,
    };
  }

  const amount = Number(entry.amount);
  const isHighValue = amount >= APPROVAL_CONFIG.threshold;

  await updateJournalStatus(args.entryId, "pending_approval");

  const requestId = randomUUID();
  await insertApprovalRequest({
    id: requestId,
    entryId: args.entryId,
    approverRole: isHighValue ? "manager" : "supervisor",
  });

  return {
    success: true,
    data: {
      requestId,
      status: "pending_approval",
      approverRole: isHighValue ? "manager" : "supervisor",
      amount,
    },
  };
}
