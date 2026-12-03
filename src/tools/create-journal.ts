import { z } from "zod";
import { randomUUID } from "crypto";
import { getInvoice } from "../db/queries.js";
import { insertJournalEntry } from "../db/queries.js";
import { ALLOWED_ACCOUNTS, APPROVAL_CONFIG } from "../config/index.js";

export const CreateJournalSchema = z.object({
  invoiceId: z.string().min(1, { message: "invoiceId ต้องระบุ" }),
  debitAccount: z.string().refine((val) => ALLOWED_ACCOUNTS.includes(val as any), {
    message: `บัญชีเดบิตต้องอยู่ในรายการที่อนุญาต`,
  }),
  creditAccount: z.string().refine((val) => ALLOWED_ACCOUNTS.includes(val as any), {
    message: `บัญชีเครดิตต้องอยู่ในรายการที่อนุญาต`,
  }),
  amount: z.number().positive().max(100_000, { message: "จำนวนเงินต้องไม่เกิน 100,000 บาท" }),
});

export async function createJournalHandler(args: z.infer<typeof CreateJournalSchema>) {
  if (args.debitAccount === args.creditAccount) {
    return {
      success: false,
      error: "บัญชีเดบิตและเครดิตต้องไม่เป็นบัญชีเดียวกัน",
    };
  }

  const invoice = await getInvoice(args.invoiceId);
  if (!invoice) {
    return { success: false, error: "ไม่พบบิลที่ระบุ" };
  }

  if (Math.abs(Number(invoice.total_amount) - args.amount) > 0.01) {
    return {
      success: false,
      error: `จำนวนเงิน (${args.amount.toFixed(2)}) ต้องตรงกับยอดบิล (${Number(invoice.total_amount).toFixed(2)})`,
    };
  }

  const isHighValue = args.amount >= APPROVAL_CONFIG.threshold;
  const entryId = randomUUID();

  await insertJournalEntry({
    id: entryId,
    invoiceId: args.invoiceId,
    debitAccount: args.debitAccount,
    creditAccount: args.creditAccount,
    amount: args.amount,
    highValue: isHighValue,
  });

  return {
    success: true,
    data: { entryId, status: "draft", highValue: isHighValue },
  };
}
