import { getPool } from "./connection.js";

export interface InvoiceRow {
  id: string;
  file_url: string;
  vendor_name: string;
  total_amount: string;
  tax_amount: string;
  net_amount: string;
  invoice_date: Date;
  status: string;
}

export interface JournalEntryRow {
  id: string;
  invoice_id: string;
  debit_account: string;
  credit_account: string;
  amount: string;
  status: string;
  high_value: number;
}

export async function insertInvoice(data: {
  id: string;
  fileUrl: string;
  vendorName: string;
  totalAmount: number;
  taxAmount: number;
  netAmount: number;
  invoiceDate: string;
}): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO vendor_invoices (id, file_url, vendor_name, total_amount, tax_amount, net_amount, invoice_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [data.id, data.fileUrl, data.vendorName, data.totalAmount, data.taxAmount, data.netAmount, data.invoiceDate]
  );
}

export async function getInvoice(id: string): Promise<InvoiceRow | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT id, file_url, vendor_name, total_amount, tax_amount, net_amount, invoice_date, status
     FROM vendor_invoices WHERE id = ?`,
    [id]
  );
  const results = rows as InvoiceRow[];
  return results[0] ?? null;
}

export async function updateInvoiceStatus(id: string, status: string): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `UPDATE vendor_invoices SET status = ? WHERE id = ?`,
    [status, id]
  );
}

export async function insertJournalEntry(data: {
  id: string;
  invoiceId: string;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  highValue: boolean;
}): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO journal_entries (id, invoice_id, debit_account, credit_account, amount, status, high_value)
     VALUES (?, ?, ?, ?, ?, 'draft', ?)`,
    [data.id, data.invoiceId, data.debitAccount, data.creditAccount, data.amount, data.highValue]
  );
}

export async function getJournalEntry(id: string): Promise<JournalEntryRow | null> {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT id, invoice_id, debit_account, credit_account, amount, status, high_value
     FROM journal_entries WHERE id = ?`,
    [id]
  );
  const results = rows as JournalEntryRow[];
  return results[0] ?? null;
}

export async function updateJournalStatus(id: string, status: string): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `UPDATE journal_entries SET status = ? WHERE id = ?`,
    [status, id]
  );
}

export async function insertApprovalRequest(data: {
  id: string;
  entryId: string;
  requestedBy?: string;
  approverRole?: string;
}): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO approval_requests (id, entry_id, requested_by, approver_role, status)
     VALUES (?, ?, ?, ?, 'pending')`,
    [data.id, data.entryId, data.requestedBy ?? null, data.approverRole ?? null]
  );
}

export async function insertAuditLog(data: {
  action: string;
  tableName?: string;
  recordId?: string;
  actor?: string;
  oldValues?: object;
  newValues?: object;
}): Promise<void> {
  const pool = getPool();
  await pool.execute(
    `INSERT INTO audit_log (action, table_name, record_id, actor, old_values, new_values)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.action,
      data.tableName ?? null,
      data.recordId ?? null,
      data.actor ?? null,
      data.oldValues ? JSON.stringify(data.oldValues) : null,
      data.newValues ? JSON.stringify(data.newValues) : null,
    ]
  );
}
