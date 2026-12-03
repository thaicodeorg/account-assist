import { config } from "../config/index.js";

export interface InvoiceData {
  id: string;
  vendorName: string;
  totalAmount: number;
  taxAmount: number;
  netAmount: number;
  invoiceDate: string;
}

export function validateInvoice(data: InvoiceData): {
  passed: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  const decimals = (n: number) => {
    const str = n.toFixed(3);
    const parts = str.split(".");
    return parts[1]?.replace(/0+$/, "").length ?? 0;
  };

  if (
    decimals(data.totalAmount) > 2 ||
    decimals(data.netAmount) > 2 ||
    decimals(data.taxAmount) > 2
  ) {
    issues.push("จำนวนเงินต้องมีทศนิยมไม่เกิน 2 ตำแหน่ง");
  }

  if (
    data.totalAmount > config.maxAmount ||
    data.netAmount > config.maxAmount
  ) {
    issues.push(`จำนวนเงินต้องไม่เกิน ${config.maxAmount.toLocaleString()} บาท`);
  }

  const invoiceDate = new Date(data.invoiceDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (invoiceDate > today) {
    issues.push("วันที่ออกบิลไม่สามารถเป็นวันในอนาคตได้");
  }

  const calculatedTotal = data.netAmount + data.taxAmount;
  if (Math.abs(calculatedTotal - data.totalAmount) > 0.01) {
    issues.push(
      `จำนวนเงินรวม (${data.totalAmount.toFixed(2)}) ไม่เท่ากับ สุทธิ (${data.netAmount.toFixed(2)}) + ภาษี (${data.taxAmount.toFixed(2)})`
    );
  }

  return { passed: issues.length === 0, issues };
}
