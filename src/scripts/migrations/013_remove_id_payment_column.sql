-- Migration to remove id_payment column from banking_transactions table

-- Drop id_payment column if it exists
ALTER TABLE banking_transactions DROP COLUMN IF EXISTS id_payment;

-- Update the updated_at timestamp for all existing banking transactions
UPDATE banking_transactions SET updated_at = CURRENT_TIMESTAMP;
