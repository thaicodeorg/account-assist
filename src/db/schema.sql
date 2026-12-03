CREATE DATABASE IF NOT EXISTS accounting_agent CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE accounting_agent;

CREATE TABLE IF NOT EXISTS vendor_invoices (
  id VARCHAR(36) PRIMARY KEY,
  file_url TEXT NOT NULL,
  vendor_name VARCHAR(255) NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  net_amount DECIMAL(12,2) NOT NULL,
  invoice_date DATE NOT NULL,
  status ENUM('extracted', 'verified', 'rejected') DEFAULT 'extracted',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_vendor_name (vendor_name),
  INDEX idx_invoice_date (invoice_date)
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id VARCHAR(36) PRIMARY KEY,
  invoice_id VARCHAR(36) NOT NULL,
  debit_account VARCHAR(100) NOT NULL,
  credit_account VARCHAR(100) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  status ENUM('draft', 'pending_approval', 'approved', 'posted', 'rejected') DEFAULT 'draft',
  high_value BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (invoice_id) REFERENCES vendor_invoices(id),
  INDEX idx_status (status)
);

CREATE TABLE IF NOT EXISTS approval_requests (
  id VARCHAR(36) PRIMARY KEY,
  entry_id VARCHAR(36) NOT NULL,
  requested_by VARCHAR(100) DEFAULT NULL,
  approver_role VARCHAR(50) DEFAULT NULL,
  requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  FOREIGN KEY (entry_id) REFERENCES journal_entries(id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  action VARCHAR(100) NOT NULL,
  table_name VARCHAR(100),
  record_id VARCHAR(36),
  actor VARCHAR(100),
  old_values JSON,
  new_values JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_action (action),
  INDEX idx_record (table_name, record_id)
);
