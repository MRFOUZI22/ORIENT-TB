
PRAGMA foreign_keys=off;


-- Recreate indexes
CREATE INDEX IF NOT EXISTS idx_banking_transactions_bank ON banking_transactions(bank);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_company ON banking_transactions(company);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_date ON banking_transactions(date);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_id_discount ON banking_transactions(id_discount);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_status ON banking_transactions(status);
CREATE INDEX IF NOT EXISTS idx_banking_transactions_type ON banking_transactions(transaction_type);

PRAGMA foreign_keys=on;
