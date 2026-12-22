-- Migration to add payment methods and commission fields to banks table
-- This migration adds the required fields for bank payment methods and commissions

-- Add payment method and commission fields to banks table
ALTER TABLE banks ADD COLUMN cheque_commission REAL DEFAULT 0;
ALTER TABLE banks ADD COLUMN cheque_commission_vat REAL DEFAULT 0;
ALTER TABLE banks ADD COLUMN unpaid_cheque_commission REAL DEFAULT 0;
ALTER TABLE banks ADD COLUMN unpaid_cheque_commission_vat REAL DEFAULT 0;
ALTER TABLE banks ADD COLUMN transfer_commission REAL DEFAULT 0;
ALTER TABLE banks ADD COLUMN transfer_commission_vat REAL DEFAULT 0;

-- Create index for better performance on bank code lookups
CREATE INDEX IF NOT EXISTS idx_banks_code ON banks(code);
