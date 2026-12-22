-- Migration script for ProjectFact database
-- This script handles database schema updates for existing databases

-- Update existing rows to have unique numbers if number column is empty
UPDATE bordereaux SET number = 'BDR-' || id WHERE number IS NULL OR number = '';

-- Create indexes if they don't exist (these are safe to run multiple times)
CREATE INDEX IF NOT EXISTS idx_bordereaux_number ON bordereaux(number);
-- Removed status column from bordereaux; no status index anymore

-- Rebuild payment_items table to remove unused columns: date, status, sender_account, due_date, type
PRAGMA foreign_keys=off;
CREATE TABLE IF NOT EXISTS payment_items_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bordereau_id INTEGER NOT NULL,
  nomTitre TEXT,
  montant REAL NOT NULL,
  numeroCheque TEXT,
  numeroFacture TEXT,
  client TEXT,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (bordereau_id) REFERENCES bordereaux(id) ON DELETE CASCADE
);
INSERT INTO payment_items_new (id, bordereau_id, nomTitre, montant, numeroCheque, numeroFacture, client, description, created_at, updated_at)
SELECT id, bordereau_id, nomTitre, COALESCE(montant, 0), numeroCheque, numeroFacture, client, description, created_at, updated_at
FROM payment_items;
DROP TABLE payment_items;
ALTER TABLE payment_items_new RENAME TO payment_items;
CREATE INDEX IF NOT EXISTS idx_payment_items_bordereau_id ON payment_items(bordereau_id);


PRAGMA foreign_keys=on;

CREATE TABLE IF NOT EXISTS TAX (
    ID INTEGER PRIMARY KEY AUTOINCREMENT,
    ID_Transaction INTEGER,
    Date TEXT,
    DrawerName TEXT,
    ChequeNumber TEXT,
    Amount REAL,
    FOREIGN KEY (ID_Transaction) REFERENCES banking_transactions(id) ON DELETE CASCADE
);

-- Indexes for TAX table (safe to run multiple times)
CREATE INDEX IF NOT EXISTS idx_tax_id_transaction ON TAX(ID_Transaction);
CREATE INDEX IF NOT EXISTS idx_tax_cheque_number ON TAX(ChequeNumber);
CREATE INDEX IF NOT EXISTS idx_tax_date ON TAX(Date);

-- TVA rates table for managing VAT rates
CREATE TABLE IF NOT EXISTS tva_rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rate REAL NOT NULL,
  label TEXT,
  is_default INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tva_rates_default ON tva_rates(is_default);

-- Ensure at least one default TVA rate exists (19%)
INSERT INTO tva_rates (rate, label, is_default)
SELECT 19, 'TVA 19%', 1
WHERE NOT EXISTS (SELECT 1 FROM tva_rates);