import { z } from "zod";
import { randomUUID } from "crypto";
import { getPool } from "../db/connection.js";
import { insertInvoice } from "../db/queries.js";

export const ExtractInvoiceSchema = z.object({
  fileUrl: z.string().min(1, { message: "fileUrl ต้องระบุ" }),
});

export async function extractInvoiceHandler(args: z.infer<typeof ExtractInvoiceSchema>) {
  const invoiceId = randomUUID();

  const mockData = {
    vendorName: "บริษัท ตัวอย่าง จำกัด",
    totalAmount: 1070.00,
    taxAmount: 70.00,
    netAmount: 1000.00,
    invoiceDate: new Date().toISOString().split("T")[0],
  };

  await insertInvoice({
    id: invoiceId,
    fileUrl: args.fileUrl,
    vendorName: mockData.vendorName,
    totalAmount: mockData.totalAmount,
    taxAmount: mockData.taxAmount,
    netAmount: mockData.netAmount,
    invoiceDate: mockData.invoiceDate,
  });

  return {
    success: true,
    data: {
      invoiceId,
      vendorName: mockData.vendorName,
      totalAmount: mockData.totalAmount,
      taxAmount: mockData.taxAmount,
      netAmount: mockData.netAmount,
      invoiceDate: mockData.invoiceDate,
    },
  };
}
