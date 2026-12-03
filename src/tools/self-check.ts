import { z } from "zod";
import { getInvoice, getJournalEntry, updateInvoiceStatus } from "../db/queries.js";
import { validateInvoice } from "../validators/invoice.js";
import { ALLOWED_ACCOUNTS } from "../config/index.js";

export const SelfCheckSchema = z.object({
  checkType: z.enum(["invoice", "journal_entry"], {
    message: "checkType ต้องเป็น 'invoice' หรือ 'journal_entry'",
  }),
  recordId: z.string().min(1, { message: "recordId ต้องระบุ" }),
});

export async function selfCheckHandler(args: z.infer<typeof SelfCheckSchema>) {
  if (args.checkType === "invoice") {
    const invoice = await getInvoice(args.recordId);
    if (!invoice) {
      return { success: false, error: "ไม่พบบิลที่ระบุ" };
    }

    const result = validateInvoice({
      id: invoice.id,
      vendorName: invoice.vendor_name,
      totalAmount: Number(invoice.total_amount),
      taxAmount: Number(invoice.tax_amount),
      netAmount: Number(invoice.net_amount),
      invoiceDate: invoice.invoice_date.toISOString().split("T")[0],
    });

    if (result.passed) {
      await updateInvoiceStatus(args.recordId, "verified");
    }

    return {
      success: true,
      data: {
        passed: result.passed,
        issues: result.issues,
        record: {
          vendorName: invoice.vendor_name,
          totalAmount: Number(invoice.total_amount),
          taxAmount: Number(invoice.tax_amount),
          netAmount: Number(invoice.net_amount),
          invoiceDate: invoice.invoice_date,
        },
      },
    };
  }

  const entry = await getJournalEntry(args.recordId);
  if (!entry) {
    return { success: false, error: "ไม่พบรายการบัญชีที่ระบุ" };
  }

  const issues: string[] = [];
  if (entry.debit_account === entry.credit_account) {
    issues.push("บัญชีเดบิตและเครดิตต้องไม่เป็นบัญชีเดียวกัน");
  }
  if (!ALLOWED_ACCOUNTS.includes(entry.debit_account as any)) {
    issues.push(`บัญชีเดบิต "${entry.debit_account}" ไม่อยู่ในรายการที่อนุญาต`);
  }
  if (!ALLOWED_ACCOUNTS.includes(entry.credit_account as any)) {
    issues.push(`บัญชีเครดิต "${entry.credit_account}" ไม่อยู่ในรายการที่อนุญาต`);
  }
  if (entry.status !== "draft") {
    issues.push(`สถานะรายการบัญชีต้องเป็น 'draft' (ปัจจุบัน: ${entry.status})`);
  }

  return {
    success: true,
    data: {
      passed: issues.length === 0,
      issues,
      record: {
        invoiceId: entry.invoice_id,
        debitAccount: entry.debit_account,
        creditAccount: entry.credit_account,
        amount: Number(entry.amount),
        status: entry.status,
      },
    },
  };
}
