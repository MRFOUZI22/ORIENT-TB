-- Migration to add type column to banking_transactions table
ALTER TABLE banking_transactions ADD COLUMN transaction_type TEXT DEFAULT 'cheque' CHECK (transaction_type IN ('cheque', 'virement'));

-- Update existing records to have 'cheque' as default
UPDATE banking_transactions SET transaction_type = 'cheque' WHERE transaction_type IS NULL;