-- Migration to update transaction_type in banking_transactions table to include 'versement' and 'other'
PRAGMA foreign_keys=off;




-- Recreate indexes and triggers if they existed
CREATE INDEX IF NOT EXISTS idx_banking_transactions_date ON banking_transactions(date);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_type ON banking_transactions(transaction_type);

PRAGMA foreign_keys=on;
